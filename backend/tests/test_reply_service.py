"""Verify rule-based replies independently of HTTP and provider services."""

import unittest
from datetime import datetime

from backend.services.reply_service import generate_reply


class ReplyTests(unittest.TestCase):
    def reply(self, status=None, message="Where is my order?", channel="whatsapp", name="Avery Patel", **fields):
        order = {"order_id": "CUSTOM-1", "status": status, "courier": None, "awb": None,
                 "shipped_at": None, "delivered_at": None, **fields}
        return generate_reply(
            {"ticket_id": "ANY-1", "customer_name": name, "channel": channel, "message": message,
             "latest_order": order if status else None},
            reference=datetime(2026, 12, 14, 12),
        )

    def test_packed_and_whatsapp_tone(self):
        result = self.reply("packed")
        self.assertIn("Hi Avery Patel", result["suggested_reply"])
        self.assertIn("CUSTOM-1 is packed", result["suggested_reply"])
        self.assertIsNone(result["suggested_subject"])
        self.assertNotIn("\n", result["suggested_reply"])
        self.assertEqual(result["generation_method"], "rule_based")

    def test_shipped_uses_real_courier_awb_and_known_delay(self):
        draft = self.reply("shipped", courier="DTDC", awb="TEST-123", shipped_at="2026-12-06T09:30:00")["suggested_reply"]
        for value in ("DTDC", "TEST-123", "6 Dec 2026", "taking longer"):
            self.assertIn(value, draft)
        for date in (None, "2026-12-07T12:00:00"):
            draft = self.reply("shipped", shipped_at=date, created_at="2026-10-01T00:00:00")["suggested_reply"]
            self.assertIn("tracking number is not available", draft)
            self.assertNotIn("taking longer", draft)
            self.assertNotIn("None", draft)

    def test_delivered_discrepancy_even_with_refund_request(self):
        result = self.reply("delivered", "I haven't received it, refund please", delivered_at="2026-12-08T10:00:00")
        self.assertIn("Our records mark order CUSTOM-1 as delivered", result["suggested_reply"])
        self.assertIn("investigate the discrepancy", result["suggested_reply"])
        self.assertIn("8 Dec 2026", result["suggested_reply"])
        self.assertTrue(result["requires_manual_review"])

    def test_returned_email_avoids_refund_promises(self):
        result = self.reply("returned", "paise wapas chahiye", channel="email")
        self.assertIn("marked as returned", result["suggested_reply"])
        self.assertIn("Kind regards,", result["suggested_reply"])
        self.assertIn("CUSTOM-1", result["suggested_subject"])
        self.assertEqual(result["complaint_type"], "refund_request")
        self.assertNotIn("refund issued", result["suggested_reply"])

    def test_missing_order_or_name_and_unknown_status(self):
        for result in (self.reply(name=None), self.reply("unknown")):
            self.assertTrue(result["requires_manual_review"])
            self.assertIn("confirm the order ID", result["suggested_reply"])
            self.assertIsNone(result["order"])
            self.assertNotIn("CUSTOM-1", result["suggested_reply"])

    def test_product_issues_flag_review_and_hinglish_is_supported(self):
        for complaint, kind in (("My package arrived damaged", "damaged_product"), ("Galat product aaya", "wrong_product"),
                                ("Tracking number mil sakta hai?", "order_status"), ("Mera order abhi tak nahi aaya", "missing_delivery")):
            result = self.reply("packed", complaint)
            self.assertEqual(result["complaint_type"], kind)
            self.assertEqual(result["requires_manual_review"], kind in {"damaged_product", "wrong_product"})
