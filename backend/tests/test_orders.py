"""Verify protected order reads with a temporary SQLite database."""

from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch

from backend.routers import orders
from database import connect_database
from import_data import import_database
from test_auth import AuthFixture


ROOT = "/api/admin/orders"
PHONE = "9876500011"
HISTORY = f"/api/admin/customers/{PHONE}/orders"


class OrderAPITests(AuthFixture):
    def setUp(self):
        super().setUp()
        directory = Path(self.enterContext(TemporaryDirectory()))
        self.database = directory / "orders.db"
        import_database(target=self.database)
        self.enterContext(patch.object(orders, "DB_PATH", self.database))

    def test_all_routes_are_private(self):
        for path, params in (
            (ROOT, {}), (ROOT + "/summary", {}), (ROOT + "/DB10231", {}),
            (ROOT + "/search", {"q": PHONE}), (HISTORY, {}),
        ):
            self.assertEqual(self.client.get(path, params=params).status_code, 401)
        self.assertEqual(self.client.get("/api/orders").status_code, 404)
        self.assertNotIn(ROOT, self.client.get("/openapi.json").json()["paths"])

    def test_explicit_and_auto_search_return_full_history(self):
        self.login()
        for query, search_type, actual_type, matched in (
            (" " + PHONE + " ", "phone", "phone", None),
            ("db10231", "order_id", "order_id", "DB10231"),
            ("dl883201", "awb", "awb", "DB10231"),
            ("DL883201", "auto", "awb", "DB10231"),
            (PHONE, "auto", "phone", None),
            ("DB10231", "auto", "order_id", "DB10231"),
        ):
            with self.subTest(query=query, search_type=search_type):
                response = self.client.get(ROOT + "/search", params={"q": query, "search_type": search_type})
                self.assertEqual(response.status_code, 200)
                data = response.json()
                self.assertEqual(data["search_query"], query.strip())
                self.assertEqual(data["search_type"], actual_type)
                self.assertEqual(data["customer"], {"customer_name": "Asha R", "customer_phone": PHONE})
                self.assertEqual(data["matched_order"]["order_id"] if data["matched_order"] else None, matched)
                self.assertEqual(data["latest_order"]["order_id"], "DB10233")
                self.assertEqual([row["order_id"] for row in data["orders"]], ["DB10233", "DB10231"])
                self.assertEqual(data["total_orders"], 2)

    def test_history_preserves_phone_zeroes_and_timestamp_tiebreak(self):
        self.login()
        response = self.client.get("/api/admin/customers/0000000001/orders")
        self.assertEqual(response.status_code, 200)
        history = response.json()
        self.assertEqual(history["customer"]["customer_phone"], "0000000001")
        first, second = history["orders"]
        self.assertEqual(first["created_at"], second["created_at"])
        self.assertGreater(first["order_id"], second["order_id"])
        self.assertEqual(history["latest_order"], first)

    def test_order_details_and_missing_values(self):
        self.login()
        response = self.client.get(ROOT + "/db10231")
        self.assertEqual(response.status_code, 200)
        order = response.json()
        self.assertEqual(order["customer_name"], "Asha R")
        self.assertEqual(order["total"], 540)
        self.assertEqual(order["awb"], "DL883201")
        self.assertIsNone(order["shipped_at"])
        self.assertIsNone(order["delivered_at"])
        self.assertEqual(response.headers["cache-control"], "no-store")
        self.assertEqual(self.client.get(ROOT + "/DB00000").status_code, 404)
        self.assertEqual(self.client.get("/api/admin/customers/0009999999/orders").status_code, 404)
        self.assertEqual(self.client.get(ROOT + "/search", params={"q": "987650", "search_type": "auto"}).status_code, 404)

    def test_search_validation_and_sort_allowlist(self):
        self.login()
        for params in (
            {"q": " "}, {"q": PHONE, "search_type": "unknown"},
            {"q": "987650", "search_type": "phone"}, {"q": "DB'10231"}, {"q": "DB%10231"},
        ):
            self.assertEqual(self.client.get(ROOT + "/search", params=params).status_code, 422)
        for params in (
            {"page": 0}, {"page_size": 0}, {"page_size": 101}, {"status": "unknown"},
            {"sort_by": "total DESC"}, {"sort_order": "sideways"},
        ):
            self.assertEqual(self.client.get(ROOT, params=params).status_code, 422)
        self.assertEqual(self.client.get(ROOT + "/summary").json()["total_orders"], 1000)

    def test_ambiguous_auto_requires_explicit_search_type(self):
        self.login()
        numeric_id = "0000000001"
        with connect_database(self.database, read_only=False) as connection, connection:
            connection.execute(
                "INSERT INTO orders SELECT ?, customer_phone, created_at, status, courier, awb, "
                "pincode, items, total, shipped_at, delivered_at FROM orders WHERE order_id = ?",
                (numeric_id, "DB10233"),
            )
        response = self.client.get(ROOT + "/search", params={"q": numeric_id})
        self.assertEqual(response.status_code, 409)
        self.assertNotIn(PHONE, response.text)
        explicit = self.client.get(ROOT + "/search", params={"q": numeric_id, "search_type": "order_id"})
        self.assertEqual(explicit.json()["customer"]["customer_phone"], PHONE)

    def test_list_pagination_filter_and_sorting(self):
        self.login()
        default = self.client.get(ROOT).json()
        self.assertTrue(all(row["customer_name"] for row in default["items"]))
        self.assertEqual((default["page"], default["page_size"], default["total_items"], default["total_pages"]), (1, 20, 1000, 50))
        for sort_by in ("created_at", "order_id", "total"):
            params = {"status": "packed", "page_size": 7, "sort_by": sort_by, "sort_order": "asc"}
            first = self.client.get(ROOT, params=params).json()
            second = self.client.get(ROOT, params={**params, "page": 2}).json()
            items = first["items"] + second["items"]
            self.assertEqual((first["total_items"], first["total_pages"]), (150, 22))
            self.assertEqual(len({item["order_id"] for item in items}), 14)
            self.assertTrue(all(item["status"] == "packed" for item in items))
            self.assertEqual(items, sorted(items, key=lambda row: (row[sort_by], row["order_id"])))
        beyond = self.client.get(ROOT, params={"page": 99999999}).json()
        self.assertEqual(beyond["items"], [])
        self.assertEqual(beyond["total_items"], 1000)

    def test_database_summary_is_calculated(self):
        self.login()
        response = self.client.get(ROOT + "/summary")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), {
            "total_orders": 1000, "total_customers": 300, "packed": 150, "shipped": 250,
            "delivered": 550, "returned": 50, "total_order_value": 864961,
            "average_order_value": 864.96, "currency": "INR",
        })

    def test_missing_or_invalid_database_returns_safe_503(self):
        self.login()
        missing = self.database.with_name("missing.db")
        with patch.object(orders, "DB_PATH", missing):
            response = self.client.get(ROOT)
        self.assertEqual(response.status_code, 503)
        self.assertFalse(missing.exists())
        corrupt = self.database.with_name("invalid.db")
        corrupt.write_bytes(b"Not a SQLite database")
        with patch.object(orders, "DB_PATH", corrupt):
            response = self.client.get(ROOT + "/summary")
        self.assertEqual(response.status_code, 503)
        self.assertEqual(response.json(), {"detail": "Order database is temporarily unavailable."})
