"""Verify exact alert boundaries and dynamic flags using a temporary SQLite database."""

from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch

from backend.routers import alerts, tickets
from database import connect_database
from import_data import import_database
from test_auth import AuthFixture


ROOT = "/api/admin/alerts"
DELAYED = ROOT + "/delayed-shipments"
FLAGS = ROOT + "/flagged-customers"
UNKNOWN = ROOT + "/unknown-shipment-dates"


class AlertTests(AuthFixture):
    def setUp(self):
        super().setUp()
        temp = Path(self.enterContext(TemporaryDirectory()))
        self.database = temp / "alerts.db"
        import_database(target=self.database)
        self.enterContext(patch.object(alerts, "DB_PATH", self.database))
        self.enterContext(patch.object(tickets, "DB_PATH", self.database))

    def test_all_routes_require_admin_and_database_failure_is_safe(self):
        for endpoint in (ROOT + "/summary", DELAYED, FLAGS, UNKNOWN):
            self.assertEqual(self.client.get(endpoint).status_code, 401)
        self.login()
        with patch.object(alerts, "DB_PATH", self.database.with_name("missing.db")):
            response = self.client.get(ROOT + "/summary")
        self.assertEqual(response.status_code, 503)
        self.assertNotIn("missing", response.text)

    def test_demo_reference_and_seed_summary(self):
        self.login()
        summary = self.client.get(ROOT + "/summary").json()
        self.assertEqual(summary["reference_at"], "2026-12-14T12:00:00+05:30")
        self.assertEqual(summary["reference_mode"], "demo")
        self.assertEqual([summary[key] for key in (
            "delayed_shipment_count", "flagged_customer_count", "high_priority_shipment_count",
            "high_priority_customer_count", "high_priority_count", "unknown_shipment_count",
        )], [30, 31, 16, 2, 18, 1])
        self.assertEqual(self.client.get(ROOT + "/summary").json(), summary)

    def test_seven_day_boundary_and_excluded_statuses(self):
        self.login()
        response = self.client.get(DELAYED, params={"page_size": 100}).json()
        rows = {record["order_id"]: record for record in response["items"]}
        self.assertEqual(len(rows), 30)
        boundary = rows["SYN-DB0000229"]
        self.assertEqual(boundary["shipment_age_seconds"], 604801)
        self.assertEqual(boundary["seconds_beyond_threshold"], 1)
        self.assertEqual(boundary["priority"], "medium")
        # Exactly seven days, six days, slow delivered, original packed/returned/unknown.
        for order_id in ("SYN-DB0000004", "SYN-DB0000191", "SYN-DB0000005", "DB10233", "DB10234", "DB10231"):
            self.assertNotIn(order_id, rows)
        unknown = self.client.get(UNKNOWN).json()["items"]
        self.assertEqual([row["order_id"] for row in unknown], ["DB10231"])
        self.assertEqual(unknown[0]["priority"], "unknown")
        self.assertIsNone(unknown[0]["shipped_at"])

    def test_aware_equivalent_reference_and_fractional_boundary(self):
        self.login()
        same = self.client.get(DELAYED, params={"mode": "current", "reference_at": "2026-12-14T06:30:00Z"})
        self.assertEqual(same.status_code, 200)
        self.assertEqual(same.json()["reference_at"], "2026-12-14T12:00:00+05:30")
        self.assertEqual(same.json()["total_items"], 30)
        later = self.client.get(DELAYED, params={
            "mode": "current", "reference_at": "2026-12-14T06:30:00.500Z", "q": "SYN-DB0000004",
        }).json()
        self.assertEqual(later["items"][0]["seconds_beyond_threshold"], 0.5)
        invalid = [
            {"mode": "current", "reference_at": "2026-12-14T12:00:00"},
            {"mode": "demo", "reference_at": "2026-12-14T06:30:00Z"},
            {"page_size": 101}, {"page": 0}, {"q": "x" * 121}, {"sort_order": "sideways"}, {"priority": "urgent"},
        ]
        for params in invalid:
            self.assertEqual(self.client.get(DELAYED, params=params).status_code, 422)

    def test_fourteen_day_threshold_priority_search_and_paging(self):
        with connect_database(self.database, read_only=False) as db, db:
            db.execute("UPDATE orders SET created_at = ?, shipped_at = ? WHERE order_id = ?",
                       ("2026-11-30T10:00:00", "2026-11-30T12:00:00", "SYN-DB0000229"))
        self.login()
        for query in ("TEST-AWB-0000229", "Priya Verma", "0000000232", "SYN-DB0000229"):
            rows = self.client.get(DELAYED, params={"q": query, "priority": "high"}).json()["items"]
            record = next(row for row in rows if row["order_id"] == "SYN-DB0000229")
            self.assertEqual(record["priority"], "high")
            self.assertEqual(record["shipment_age_seconds"], 14 * 86400)
        first = self.client.get(DELAYED, params={"page_size": 7}).json()["items"]
        second = self.client.get(DELAYED, params={"page_size": 7, "page": 2}).json()["items"]
        rows = first + second
        self.assertEqual(len({row["order_id"] for row in rows}), 14)
        self.assertEqual(rows, sorted(rows, key=lambda row: (row["shipped_at"], row["order_id"])))
        for query in ("%", "_", "'; --"):
            self.assertEqual(self.client.get(DELAYED, params={"q": query}).json()["items"], [])

    def test_customer_flags_count_only_open_and_preload_latest_order(self):
        self.login()
        rows = self.client.get(FLAGS, params={"page_size": 100}).json()["items"]
        self.assertEqual(len({row["customer_phone"] for row in rows}), 31)
        by_phone = {row["customer_phone"]: row for row in rows}
        with connect_database(self.database) as db:
            expected = list(db.execute("""
                SELECT customer_phone, SUM(status = 'open') AS opens, SUM(status = 'closed') AS closed
                FROM support_tickets GROUP BY customer_phone
            """))
        self.assertTrue(any(row["opens"] == 0 for row in expected))
        self.assertTrue(any(row["opens"] == 1 and row["closed"] >= 2 for row in expected))
        for row in expected:
            phone = row["customer_phone"]
            if row["opens"] <= 1:
                self.assertNotIn(phone, by_phone)
                continue
            flag = by_phone[phone]
            self.assertEqual(flag["open_ticket_count"], row["opens"])
            self.assertEqual(flag["closed_ticket_count"], row["closed"])
            self.assertEqual(len(flag["open_ticket_ids"]), row["opens"])
            self.assertEqual(flag["priority"], "high" if row["opens"] >= 3 else "medium")
            self.assertEqual(flag["latest_order"]["customer_phone"], phone)
        self.assertEqual([row["open_ticket_count"] for row in rows], sorted(
            (row["open_ticket_count"] for row in rows), reverse=True))
        picked = by_phone["0000000006"]
        self.assertTrue(any(row["customer_phone"] == picked["customer_phone"] for row in
                            self.client.get(FLAGS, params={"q": picked["customer_name"], "priority": "medium"}).json()["items"]))

    def test_close_and_reopen_updates_flag_and_customer_ticket_scope(self):
        phone = "0000000006"
        headers = self.csrf_headers()
        initial = self.client.get(FLAGS, params={"q": phone}).json()["items"][0]
        self.assertEqual(initial["open_ticket_count"], 2)
        ticket = initial["open_ticket_ids"][0]
        scope = {"customer_phone": phone, "status": "open"}
        listing = self.client.get("/api/admin/tickets", params=scope).json()
        self.assertEqual(len(listing["items"]), 2)
        self.assertTrue(all(row["customer_phone"] == phone for row in listing["items"]))
        path = f"/api/admin/tickets/{ticket}/status"
        self.assertEqual(self.client.patch(path, json={"status": "closed"}, headers=headers).status_code, 200)
        self.assertEqual(self.client.get(FLAGS, params={"q": phone}).json()["items"], [])
        self.assertEqual(self.client.get(ROOT + "/summary").json()["flagged_customer_count"], 30)
        self.assertEqual(self.client.get("/api/admin/tickets", params=scope).json()["total_items"], 1)
        self.assertEqual(self.client.patch(path, json={"status": "open"}, headers=headers).status_code, 200)
        self.assertEqual(self.client.get(FLAGS, params={"q": phone}).json()["items"][0]["open_ticket_count"], 2)
        self.assertEqual(self.client.get(ROOT + "/summary").json()["flagged_customer_count"], 31)
