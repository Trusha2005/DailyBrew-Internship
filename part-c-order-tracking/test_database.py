"""Exercise imports and SQLite constraints in temporary directories."""

import sqlite3
import unittest
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch

from database import connect_database
from generate_data import DATA_DIR
from import_data import create_database, import_database
from validate_data import load_validated_dataset
from validate_db import validate_database


class DatabaseTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.orders, cls.tickets, _ = load_validated_dataset(DATA_DIR)

    def setUp(self):
        self.directory = Path(self.enterContext(TemporaryDirectory()))
        self.path = self.directory / "test.db"

    def test_import_matches_every_source_field_and_preserves_nulls(self):
        counts = import_database(DATA_DIR, self.path)
        self.assertEqual(counts, {"customers": 300, "orders": 1000, "support_tickets": 200})
        self.assertEqual(validate_database(self.path, self.orders, self.tickets), counts)
        with connect_database(self.path) as connection:
            row = connection.execute("SELECT * FROM orders WHERE order_id = ?", ("DB10231",)).fetchone()
            self.assertEqual(row["awb"], "DL883201")
            self.assertIsNone(row["shipped_at"])
            self.assertIsNone(row["delivered_at"])
            packed = connection.execute("SELECT courier, awb FROM orders WHERE order_id = ?", ("DB10233",)).fetchone()
            self.assertEqual(tuple(packed), (None, None))
            self.assertIsNotNone(connection.execute("SELECT 1 FROM customers WHERE customer_phone = ?", ("0000000001",)).fetchone())

    def test_duplicate_order_rolls_back_schema_and_rows(self):
        with self.assertRaises(sqlite3.IntegrityError):
            create_database(self.path, [*self.orders, self.orders[0]], self.tickets)
        with connect_database(self.path) as connection:
            self.assertEqual(connection.execute("SELECT COUNT(*) FROM sqlite_master WHERE type = 'table'").fetchone()[0], 0)

    def test_duplicate_ticket_is_rejected(self):
        with self.assertRaises(sqlite3.IntegrityError):
            create_database(self.path, self.orders, [*self.tickets, self.tickets[0]])

    def test_conflicting_customer_names_are_rejected(self):
        renamed = {**self.orders[0], "order_id": "NAME-CHECK", "customer_name": "Conflicting name"}
        with self.assertRaisesRegex(ValueError, "conflicting"):
            create_database(self.path, [*self.orders, renamed], self.tickets)
        self.assertFalse(self.path.exists())

    def test_foreign_keys_and_case_insensitive_awb_uniqueness(self):
        import_database(DATA_DIR, self.path)
        with connect_database(self.path, read_only=False) as connection:
            self.assertEqual(connection.execute("PRAGMA foreign_keys").fetchone()[0], 1)
            for sql, parameters in (
                ("UPDATE orders SET customer_phone = ? WHERE order_id = ?", ("0009999998", "DB10231")),
                ("UPDATE support_tickets SET customer_phone = ? WHERE ticket_id = ?", ("0009999998", "T501")),
                ("UPDATE orders SET awb = ? WHERE order_id = ?", ("dl883201", "DB10232")),
                ("UPDATE orders SET total = ? WHERE order_id = ?", (-1, "DB10231")),
                ("DELETE FROM customers WHERE customer_phone = ?", ("9876500011",)),
            ):
                with self.subTest(sql=sql), self.assertRaises(sqlite3.IntegrityError):
                    connection.execute(sql, parameters)

    def test_rebuild_preserves_existing_bytes_if_validation_fails(self):
        import_database(DATA_DIR, self.path)
        before = self.path.read_bytes()
        with self.assertRaises(FileExistsError):
            import_database(DATA_DIR, self.path)
        with patch("import_data.validate_database", side_effect=ValueError("Fixture validation failure")):
            with self.assertRaisesRegex(ValueError, "Fixture"):
                import_database(DATA_DIR, self.path, force=True)
        self.assertEqual(self.path.read_bytes(), before)
        self.assertEqual(import_database(DATA_DIR, self.path, force=True)["orders"], 1000)

    def test_read_only_open_does_not_create_file(self):
        with self.assertRaises(sqlite3.OperationalError):
            with connect_database(self.path):
                pass
        self.assertFalse(self.path.exists())

    def test_validation_detects_incorrect_monetary_value(self):
        import_database(DATA_DIR, self.path)
        with connect_database(self.path, read_only=False) as connection, connection:
            connection.execute("UPDATE orders SET total = ? WHERE order_id = ?", (999, "DB10231"))
        with self.assertRaisesRegex(ValueError, "orders differs"):
            validate_database(self.path, self.orders, self.tickets)


if __name__ == "__main__":
    unittest.main()
