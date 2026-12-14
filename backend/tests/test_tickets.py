"""Exercise real admin authorization and SQLite using a temporary imported database."""

from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch

from backend.routers import tickets
from database import connect_database
from import_data import import_database
from test_auth import AuthFixture, ORIGIN
from validate_data import load_validated_dataset
from validate_db import validate_database
from generate_data import DATA_DIR

ROOT = "/api/admin/tickets"


class TicketApiTests(AuthFixture):
    def setUp(self):
        super().setUp()
        temp = Path(self.enterContext(TemporaryDirectory()))
        self.database = temp / "tickets.db"
        import_database(target=self.database)
        self.enterContext(patch.object(tickets, "DB_PATH", self.database))

    def test_ticket_routes_are_private_and_scope_is_internal(self):
        for route in ("", "/summary", "/T501", "/T501/suggested-reply"):
            self.assertEqual(self.client.get(ROOT + route).status_code, 401)
        self.assertEqual(self.client.patch(ROOT + "/T501/status", json={"status": "closed"}).status_code, 401)
        self.assertEqual(self.client.get("/api/tickets").status_code, 404)

    def test_summary_and_empty_database(self):
        self.login()
        response = self.client.get(ROOT + "/summary")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), {
            "total_tickets": 200, "open_tickets": 120, "closed_tickets": 80,
            "whatsapp_tickets": 104, "email_tickets": 96, "closed_ticket_percentage": 40,
        })
        with connect_database(self.database, read_only=False) as connection, connection:
            connection.execute("DELETE FROM support_tickets")
        self.assertEqual(self.client.get(ROOT + "/summary").json()["closed_ticket_percentage"], 0)
        self.assertEqual(self.client.get(ROOT).json()["items"], [])

    def test_search_fields_and_literal_wildcards(self):
        self.login()
        for value in (" t501 ", "9876500011", "asha r", "where is my order??"):
            items = self.client.get(ROOT, params={"q": value}).json()["items"]
            self.assertIn("T501", [item["ticket_id"] for item in items])
        for value in ("%", "_", "'; --"):
            self.assertEqual(self.client.get(ROOT, params={"q": value}).json()["items"], [])
        self.assertEqual(self.client.get(ROOT, params={"q": "a" * 121}).status_code, 422)
        self.assertEqual(self.client.get(ROOT, params={"page_size": 101}).status_code, 422)

    def test_filtered_page_and_stable_sort(self):
        self.login()
        params = {"channel": "email", "status": "closed", "sort_order": "asc", "page_size": 4}
        first = self.client.get(ROOT, params=params).json()
        second = self.client.get(ROOT, params={**params, "page": 2}).json()
        rows = first["items"] + second["items"]
        self.assertEqual(len({row["ticket_id"] for row in rows}), 8)
        self.assertTrue(all(row["channel"] == "email" and row["status"] == "closed" for row in rows))
        self.assertEqual(rows, sorted(rows, key=lambda row: (row["created_at"], row["ticket_id"])))

    def test_original_details_and_order_association(self):
        self.login()
        packed = self.client.get(ROOT + "/T501").json()
        self.assertEqual((packed["message"], packed["customer_name"], packed["customer_phone"]),
                         ("where is my order??", "Asha R", "9876500011"))
        self.assertEqual(packed["customer_order_count"], 2)
        self.assertEqual(packed["latest_order"]["order_id"], "DB10233")
        returned = self.client.get(ROOT + "/T502").json()
        self.assertEqual(returned["latest_order"]["order_id"], "DB10234")
        self.assertEqual(returned["message"], "I never got my coffee, refund please")
        self.assertEqual(self.client.get(ROOT + "/unknown").status_code, 404)
        packed_reply = self.client.get(ROOT + "/T501/suggested-reply").json()
        returned_reply = self.client.get(ROOT + "/T502/suggested-reply").json()
        self.assertEqual((packed_reply["template_type"], returned_reply["template_type"]), ("packed", "returned"))

    def test_other_order_reference_prevents_wrong_order_claims(self):
        with connect_database(self.database, read_only=False) as connection, connection:
            connection.execute("UPDATE support_tickets SET message = ? WHERE ticket_id = 'T501'",
                               ("I need help with DB10231.",))
        self.login()
        self.assertTrue(self.client.get(ROOT + "/T501").json()["warnings"])
        reply = self.client.get(ROOT + "/T501/suggested-reply").json()
        self.assertTrue(reply["requires_manual_review"])
        self.assertIsNone(reply["order_id"])
        self.assertNotIn("DB10233", reply["suggested_reply"])

    def test_status_change_checks_origin_csrf_and_refreshes_actual_summary(self):
        headers = self.csrf_headers()
        path = ROOT + "/T501/status"
        self.assertEqual(self.client.patch(path, json={"status": "closed"}, headers={"Origin": ORIGIN}).status_code, 403)
        self.assertEqual(self.client.patch(path, json={"status": "closed"}, headers={**headers, "Origin": "http://bad.test"}).status_code, 403)
        self.assertEqual(self.client.patch(path, json={"status": "deleted"}, headers=headers).status_code, 422)
        self.assertEqual(self.client.patch(path, json={"status": "closed", "message": "override"}, headers=headers).status_code, 422)
        preflight = self.client.options(path, headers={
            "Origin": ORIGIN, "Access-Control-Request-Method": "PATCH", "Access-Control-Request-Headers": "X-CSRF-Token",
        })
        self.assertEqual(preflight.status_code, 200)
        for _ in range(2):
            response = self.client.patch(path, json={"status": "closed"}, headers=headers)
            self.assertEqual(response.json(), {"ticket_id": "T501", "status": "closed"})
        self.assertEqual(self.client.get(ROOT + "/summary").json()["closed_ticket_percentage"], 40.5)
        self.assertEqual(self.client.get(ROOT + "/T501/suggested-reply").status_code, 409)
        orders, seeds, _ = load_validated_dataset(DATA_DIR)
        with self.assertRaises(ValueError):
            validate_database(self.database, orders, seeds)
        validate_database(self.database, orders, seeds, allow_ticket_status_changes=True)
        self.assertEqual(self.client.patch(path, json={"status": "open"}, headers=headers).status_code, 200)
        self.assertEqual(self.client.get(ROOT + "/T501/suggested-reply").status_code, 200)
        validate_database(self.database, orders, seeds)

    def test_database_failure_does_not_create_a_file(self):
        headers = self.csrf_headers()
        missing = self.database.with_name("missing.db")
        with patch.object(tickets, "DB_PATH", missing):
            self.assertEqual(self.client.get(ROOT).status_code, 503)
            self.assertEqual(self.client.patch(ROOT + "/T501/status", json={"status": "closed"}, headers=headers).status_code, 503)
        self.assertFalse(missing.exists())

    def test_ticket_status_rejects_oversized_bodies_before_database_access(self):
        headers = self.csrf_headers()
        with patch.object(tickets.ticket_service, "update_status") as update:
            response = self.client.patch(
                ROOT + "/T501/status", json={"status": "x" * 4096}, headers=headers,
            )
        self.assertEqual(response.status_code, 413)
        self.assertEqual(response.json(), {"detail": "Request body is too large."})
        update.assert_not_called()
