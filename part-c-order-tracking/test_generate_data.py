"""Offline tests for the generator, using only temporary output folders."""

import copy
import json
import os
import shutil
import subprocess
import sys
import tempfile
import unittest
from collections import Counter, defaultdict
from dataclasses import replace
from datetime import datetime, timedelta
from pathlib import Path

from generate_data import (
    DATA_DIR, OUTPUT_NAMES, PRODUCTS, Config, build_dataset, calculate_total, delayed_shipment,
    open_ticket_counts, order_key, parse_reference, parse_timestamp, read_samples, write_dataset,
)
from validate_data import validate_directory, validate_records, verify_samples


class DatasetTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.config = Config()
        cls.sample_orders, cls.sample_tickets = read_samples(DATA_DIR)
        cls.orders, cls.tickets = build_dataset(cls.config, cls.sample_orders, cls.sample_tickets)

    def temp_folder(self):
        directory = Path(self.enterContext(tempfile.TemporaryDirectory()))
        for name in ("sample_orders.csv", "sample_tickets.csv"):
            shutil.copyfile(DATA_DIR / name, directory / name)
        return directory

    def validate(self, orders, tickets):
        validate_records(self.config, orders, tickets, self.sample_orders, self.sample_tickets)

    def test_original_samples_match_expanded_columns(self):
        verify_samples(self.sample_orders, self.sample_tickets)
        self.assertEqual(len(self.sample_orders), 4)
        self.assertEqual(len(self.sample_tickets), 2)
        for original in self.sample_orders:
            actual = next(row for row in self.orders if row["order_id"] == original["order_id"])
            self.assertEqual(actual, {**original, "shipped_at": "", "delivered_at": ""})
        for original in self.sample_tickets:
            self.assertIn(original, self.tickets)

    def test_default_counts_and_status_distributions(self):
        self.validate(self.orders, self.tickets)
        self.assertEqual(len(self.orders), 1000)
        self.assertEqual(len(self.tickets), 200)
        self.assertEqual(len({row["customer_phone"] for row in self.orders}), 300)
        self.assertEqual(Counter(row["status"] for row in self.orders),
                         {"delivered": 550, "shipped": 250, "packed": 150, "returned": 50})
        self.assertEqual(Counter(row["status"] for row in self.tickets), {"open": 120, "closed": 80})

    def test_custom_configuration_satisfies_scenarios(self):
        ref = parse_reference("2026-12-20")
        config = Config(seed=9, order_count=140, customer_count=29, ticket_count=80, reference=ref)
        orders, tickets = build_dataset(config, self.sample_orders, self.sample_tickets)
        validate_records(config, orders, tickets, self.sample_orders, self.sample_tickets)
        self.assertEqual(ref, datetime(2026, 12, 20, 12))
        self.assertEqual((len(orders), len(tickets)), (140, 80))

    def test_generation_is_byte_for_byte_deterministic(self):
        first, second = self.temp_folder(), self.temp_folder()
        write_dataset(first, self.config)
        write_dataset(second, self.config)
        for name in OUTPUT_NAMES:
            self.assertEqual((first / name).read_bytes(), (second / name).read_bytes())
        write_dataset(second, replace(self.config, seed=43), force=True)
        self.assertNotEqual((first / "orders.csv").read_bytes(), (second / "orders.csv").read_bytes())

    def test_identifiers_are_unique_and_customer_names_are_consistent(self):
        for rows, field in ((self.orders, "order_id"), (self.tickets, "ticket_id")):
            self.assertEqual(len(rows), len({row[field] for row in rows}))
        awbs = [row["awb"] for row in self.orders if row["awb"]]
        self.assertEqual(len(awbs), len(set(awbs)))
        names = defaultdict(set)
        for row in self.orders:
            names[row["customer_phone"]].add(row["customer_name"])
            if row["order_id"].startswith("SYN-"):
                self.assertRegex(row["customer_phone"], r"^000[0-9]{7}$")
                if row["awb"]:
                    self.assertTrue(row["awb"].startswith("TEST-AWB-"))
        self.assertTrue(all(len(values) == 1 for values in names.values()))

    def test_totals_are_sums_of_catalogue_quantities(self):
        self.assertEqual(calculate_total("Cold Brew 6-pack x2 | Beans 250g x1"), 1479)
        for row in self.orders:
            if row["order_id"].startswith("SYN-"):
                expected = sum(PRODUCTS[name] * int(count) for name, count in
                               (item.rsplit(" x", 1) for item in row["items"].split(" | ")))
                self.assertEqual(int(row["total"]), expected)
        for items in ("Unknown x1", "Beans 250g x0", "Beans 250g xNaN"):
            with self.assertRaises(ValueError):
                calculate_total(items)

    def test_lifecycle_is_ordered_and_bounded(self):
        for row in self.orders:
            created = parse_timestamp(row["created_at"])
            self.assertLessEqual(created, self.config.reference)
            if row["status"] == "packed":
                self.assertFalse(any(row[field] for field in ("shipped_at", "delivered_at", "courier", "awb")))
            elif row["order_id"].startswith("SYN-"):
                shipped = parse_timestamp(row["shipped_at"])
                self.assertLessEqual(created, shipped)
                self.assertLessEqual(shipped, self.config.reference)
                if row["status"] == "delivered":
                    self.assertLessEqual(shipped, parse_timestamp(row["delivered_at"]))
                if row["status"] == "shipped":
                    self.assertEqual(row["delivered_at"], "")

    def test_ticket_references_and_order_tiebreak(self):
        by_customer = defaultdict(list)
        for row in self.orders:
            by_customer[row["customer_phone"]].append(row)
        for ticket in self.tickets:
            available = [row for row in by_customer[ticket["customer_phone"]]
                         if row["created_at"] <= ticket["created_at"]]
            self.assertTrue(available)
            self.assertEqual(available[0], max(available, key=order_key))
        tied = by_customer["0000000001"]
        self.assertEqual(tied[0]["created_at"], tied[1]["created_at"])
        self.assertGreater(tied[0]["order_id"], tied[1]["order_id"])
        self.assertEqual({rows[0]["status"] for rows in by_customer.values()}, {"packed", "shipped", "delivered", "returned"})

    def test_shipment_boundaries_and_unknown_original_timestamp(self):
        ref = self.config.reference
        shipped = [row for row in self.orders if row["status"] == "shipped" and row["shipped_at"]]
        for age, delayed in ((timedelta(days=6), False), (timedelta(days=7), False),
                             (timedelta(days=7, seconds=1), True)):
            match = next(row for row in shipped if parse_timestamp(row["shipped_at"]) == ref - age)
            self.assertIs(delayed_shipment(match, ref), delayed)
        old_packed = next(row for row in self.orders if row["status"] == "packed" and
                          parse_timestamp(row["created_at"]) < ref - timedelta(days=7))
        late_delivery = next(row for row in self.orders if row["status"] == "delivered" and row["shipped_at"] and
                             parse_timestamp(row["delivered_at"]) - parse_timestamp(row["shipped_at"]) > timedelta(days=7))
        unknown = next(row for row in self.orders if row["order_id"] == "DB10231")
        self.assertEqual(unknown["shipped_at"], "")
        for row in (old_packed, late_delivery, unknown):
            self.assertFalse(delayed_shipment(row, ref))
        self.assertGreaterEqual(sum(delayed_shipment(row, ref) for row in self.orders), 30)

    def test_open_ticket_flags_skip_closed_tickets(self):
        counts = open_ticket_counts(self.tickets)
        phones = {row["customer_phone"] for row in self.orders}
        closed_only_extras = [row for row in self.tickets if row["customer_phone"] == "0000000025" and row["status"] == "closed"]
        self.assertEqual(len(closed_only_extras), 2)
        self.assertEqual(counts["0000000025"], 1)
        self.assertGreaterEqual(sum(count > 1 for count in counts.values()), 20)
        self.assertTrue(any(counts[phone] == 0 for phone in phones))
        self.assertTrue(any(count == 2 for count in counts.values()))
        self.assertTrue(any(count >= 3 for count in counts.values()))

    def test_summary_matches_saved_records_and_detects_changes(self):
        directory = self.temp_folder()
        summary = write_dataset(directory, self.config)
        self.assertEqual(validate_directory(directory), summary)
        self.assertEqual(summary["total_order_value_inr"], sum(int(row["total"]) for row in self.orders))
        self.assertEqual(summary["courier_distribution"], Counter(row["courier"] or "not_assigned" for row in self.orders))
        self.assertEqual(summary["ticket_channel_distribution"], Counter(row["channel"] for row in self.tickets))
        self.assertEqual(summary["unknown_shipment_timestamps"], 3)
        self.assertEqual(summary["shipped_orders_with_unknown_shipped_at"], 1)
        summary["total_orders"] -= 1
        (directory / "dataset_summary.json").write_text(json.dumps(summary), encoding="utf-8")
        with self.assertRaisesRegex(ValueError, "saved statistics"):
            validate_directory(directory)

    def test_invalid_configuration(self):
        options = [
            {"seed": -1}, {"order_count": 200}, {"customer_count": 28}, {"ticket_count": 50},
            {"reference": datetime(2026, 11, 20)}, {"reference": datetime(2026, 12, 14, microsecond=1)},
        ]
        for changes in options:
            with self.subTest(changes=changes), self.assertRaises(ValueError):
                build_dataset(replace(self.config, **changes), self.sample_orders, self.sample_tickets)
        for date in ("2026-12-14T12:00:00+05:30", "2026-12-32"):
            with self.assertRaises(ValueError):
                parse_reference(date)

    def test_overwrite_requires_force_and_sample_files_are_preserved(self):
        directory = self.temp_folder()
        samples = {name: (directory / name).read_bytes() for name in ("sample_orders.csv", "sample_tickets.csv")}
        write_dataset(directory, self.config)
        before = {name: (directory / name).read_bytes() for name in OUTPUT_NAMES}
        with self.assertRaises(FileExistsError):
            write_dataset(directory, replace(self.config, seed=43))
        self.assertEqual(before, {name: (directory / name).read_bytes() for name in OUTPUT_NAMES})
        write_dataset(directory, replace(self.config, seed=43), force=True)
        self.assertEqual(samples, {name: (directory / name).read_bytes() for name in samples})
        self.assertEqual(validate_directory(directory)["random_seed"], 43)

    def test_invalid_order_records_are_rejected(self):
        examples = [
            ("awb", lambda orders, row: next(x["awb"] for x in orders if x["awb"] and x != row), "duplicate"),
            ("total", lambda orders, row: "0", "total does not match"),
            ("shipped_at", lambda orders, row: "2026-01-01T12:00:00", "precedes"),
            ("delivered_at", lambda orders, row: self.config.reference.isoformat(), "delivery timestamp"),
            ("pincode", lambda orders, row: "12", "pincode"),
        ]
        for field, bad_value, message in examples:
            with self.subTest(field=field):
                orders = copy.deepcopy(self.orders)
                row = next(row for row in orders if row["order_id"].startswith("SYN-") and row["status"] == "shipped")
                row[field] = bad_value(orders, row)
                with self.assertRaisesRegex(ValueError, message):
                    self.validate(orders, self.tickets)

    def test_invalid_ticket_and_changed_samples_are_rejected(self):
        tickets = copy.deepcopy(self.tickets)
        ticket = next(row for row in tickets if row["ticket_id"].startswith("SYN-"))
        ticket["customer_phone"] = "0009999999"
        with self.assertRaisesRegex(ValueError, "unknown customer reference"):
            self.validate(self.orders, tickets)
        orders = copy.deepcopy(self.sample_orders)
        orders[0]["created_at"] = "2026-11-21T10:12:00"
        with self.assertRaisesRegex(ValueError, "original assignment records changed"):
            verify_samples(orders, self.sample_tickets)

    def test_import_is_read_only_and_cli_validation_fails_for_missing_files(self):
        empty = Path(self.enterContext(tempfile.TemporaryDirectory()))
        scripts = ("generate_data.py", "validate_data.py")
        for name in scripts:
            shutil.copyfile(DATA_DIR.parent / name, empty / name)
        run = subprocess.run(
            [sys.executable, "-B", "-c", "import generate_data, validate_data; "
             "from pathlib import Path; validate_data.DATA_DIR = Path.cwd(); "
             "raise SystemExit(validate_data.main())"],
            cwd=empty, env=os.environ | {"PYTHONPATH": str(empty)},
            capture_output=True, text=True, check=False,
        )
        self.assertNotEqual(run.returncode, 0)
        self.assertIn("Validation failed:", run.stderr)
        self.assertEqual({path.name for path in empty.iterdir()}, set(scripts))


if __name__ == "__main__":
    unittest.main()
