"""Exercise the real permission dependency through internal and public routes."""

from unittest.mock import patch

from backend.request_limits import RequestLimiter
from backend.schemas import ChatResponse
from test_auth import AuthFixture, ORIGIN


QUESTION = "How long does cold brew last?"
INTERNAL_GETS = ("/api/modes", "/api/knowledge", "/api/analytics/summary",
                 "/api/analytics/results", "/api/analytics/hybrid")


class AdminPermissionsTests(AuthFixture):
    def test_config_missing_fails_closed_and_customer_chat_remains_public(self):
        self.app.state.admin_settings = None
        self.assertEqual(self.login().status_code, 503)
        for path in INTERNAL_GETS:
            self.assertEqual(self.client.get(path).status_code, 401)
        result = ChatResponse(question=QUESTION, mode="strict", answer="Fixture answer",
                              latency_s=0.1, response_status="api_success", input_tokens=50)
        with patch("backend.services.chatbot_service.chat", return_value=result) as chat:
            reply = self.client.post("/api/customer/chat", json={"question": QUESTION})
            for mode in ("baseline", "hybrid"):
                self.assertEqual(self.client.post("/api/customer/chat", json={"question": QUESTION, "mode": mode}).status_code, 422)
        self.assertEqual(reply.json(), {"answer": "Fixture answer"})
        chat.assert_called_once_with(QUESTION, "strict")

    def test_authorized_reads_and_all_chat_modes(self):
        headers = self.csrf_headers()
        for path in INTERNAL_GETS:
            response = self.client.get(path)
            self.assertEqual(response.status_code, 200)
            self.assertEqual(response.headers["cache-control"], "no-store")
        with patch("backend.services.chatbot_service.chat") as chat:
            for path, mode in (("/api/admin/chat", "baseline"), ("/api/admin/chat", "strict"), ("/api/chat", "hybrid")):
                chat.return_value = ChatResponse(question=QUESTION, mode=mode, answer="Fixture", latency_s=0.2,
                                                 response_status="api_success", input_tokens=20)
                payload = {"question": QUESTION, "mode": mode}
                self.assertEqual(self.client.post(path, headers={"Origin": ORIGIN}, json=payload).status_code, 403)
                response = self.client.post(path, headers=headers, json=payload)
                self.assertEqual(response.status_code, 200)
                self.assertEqual(response.json()["input_tokens"], 20)
                chat.assert_called_with(QUESTION, mode)
            self.assertEqual(chat.call_count, 3)

    def test_customer_bytes_and_rate_limits_block_before_chat(self):
        result = ChatResponse(question=QUESTION, mode="strict", answer="Fixture",
                              latency_s=0.1, response_status="local")
        with patch("backend.services.chatbot_service.chat", return_value=result) as chat:
            response = self.client.post("/api/customer/chat", content=iter([b" " * 20_000, b" " * 20_000]))
            self.assertEqual(response.status_code, 413)
            for _ in range(20):
                self.assertEqual(self.client.post("/api/customer/chat", json={"question": QUESTION}).status_code, 200)
            blocked = self.client.post("/api/customer/chat", json={"question": QUESTION})
        self.assertEqual(blocked.status_code, 429)
        self.assertEqual(chat.call_count, 20)

    def test_admin_chat_aliases_share_body_and_request_limits(self):
        headers = self.csrf_headers()
        self.app.state.admin_chat_limiter = RequestLimiter(per_client=1, total=2, window_seconds=60)
        result = ChatResponse(question=QUESTION, mode="strict", answer="Fixture",
                              latency_s=0.1, response_status="local")
        with patch("backend.services.chatbot_service.chat", return_value=result) as chat:
            for path in ("/api/admin/chat", "/api/chat"):
                oversized = self.client.post(path, json={"question": "a" * 33_000}, headers=headers)
                self.assertEqual(oversized.status_code, 413)
            allowed = self.client.post("/api/admin/chat", json={"question": QUESTION}, headers=headers)
            limited = self.client.post("/api/chat", json={"question": QUESTION}, headers=headers)
        self.assertEqual(allowed.status_code, 200)
        self.assertEqual(limited.status_code, 429)
        self.assertEqual(limited.headers["retry-after"], "60")
        chat.assert_called_once_with(QUESTION, "strict")
