"""Exercise administrator knowledge endpoints without contacting the model."""

import json
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch

from backend.services import knowledge_service
from intent_detector import detect_intents
from retriever import retrieve_relevant_entries
from test_auth import AuthFixture, ORIGIN


RETRIEVE = "/api/admin/knowledge/retrieve"
HEALTH = "/api/admin/knowledge/health"


class KnowledgeLibraryTests(AuthFixture):
    def test_public_requests_are_denied_and_post_requires_csrf(self):
        payload = {"question": "How do I brew a French press?"}
        self.assertEqual(self.client.get("/api/knowledge").status_code, 401)
        self.assertEqual(self.client.get(HEALTH).status_code, 401)
        self.assertEqual(self.client.post(RETRIEVE, json=payload).status_code, 401)
        headers = self.csrf_headers()
        self.assertEqual(self.client.post(RETRIEVE, json=payload, headers={"Origin": ORIGIN}).status_code, 403)
        self.assertEqual(self.client.post(RETRIEVE, json=payload, headers={**headers, "Origin": "https://untrusted.example"}).status_code, 403)
        self.assertEqual(self.client.post(RETRIEVE, json=payload, headers=headers).status_code, 200)

    def test_saved_provenance_and_health(self):
        self.login()
        res = self.client.get("/api/knowledge")
        knowledge = res.json()
        self.assertEqual(res.headers["cache-control"], "no-store")
        self.assertEqual(knowledge["count"], len(knowledge["entries"]))
        self.assertEqual(knowledge["entries"], json.loads(knowledge_service.KB_PATH.read_text(encoding="utf-8")))
        self.assertEqual(list(knowledge["provenance"].values()).count("original"), 5)
        self.assertEqual(list(knowledge["provenance"].values()).count("additional"), 15)
        health = self.client.get(HEALTH).json()
        self.assertEqual(health["status"], "passed")
        self.assertTrue(all(health["checks"].values()))

    def test_simulator_returns_real_scores_and_rows_for_arbitrary_and_hinglish_questions(self):
        headers = self.csrf_headers()
        for question in ("  Which grind for a cafetiere?  ", "Cold brew kholne ke baad kitne din chalegi?",
                         "Can I drink coffee during pregnancy?", "What is the capital of Poland?"):
            with self.subTest(question=question):
                intents = detect_intents(question.strip())
                expected = retrieve_relevant_entries(question.strip(), intents=intents)
                response = self.client.post(RETRIEVE, json={"question": question}, headers=headers)
                self.assertEqual(response.status_code, 200)
                result = response.json()
                self.assertEqual(result["question"], question)
                self.assertEqual(result["intents"], intents)
                self.assertEqual(result["entries"], expected)
                self.assertEqual(result["retrieved_kb_ids"], [item["id"] for item in expected])
                self.assertEqual(result["retrieved_count"], len(expected))
                self.assertEqual(result["total_entries"], 20)
                self.assertGreaterEqual(result["latency_ms"], 0)
                self.assertEqual(result["status"], "matched" if expected else "no_match")
        self.assertEqual(result["retrieved_count"], 0)
        self.assertNotIn("answer", result)
        self.assertNotIn("system_prompt", result)

    def test_bounds_and_absent_scores(self):
        headers = self.csrf_headers()
        for payload in ({"question": "  "}, {"question": "x" * 2001}, {"question": None}, {"question": "coffee", "mode": "hybrid"}):
            self.assertEqual(self.client.post(RETRIEVE, json=payload, headers=headers).status_code, 422)
        response = self.client.post(RETRIEVE, json={"question": "x" * 40_000}, headers=headers)
        self.assertEqual(response.status_code, 413)
        with patch.object(knowledge_service, "retrieve_relevant_entries",
                          return_value=[{"id": "kb-001", "topic": "storage", "text": "Fixture"}]) as retrieval:
            result = self.client.post(RETRIEVE, json={"question": "Storage?"}, headers=headers).json()
        self.assertIsNone(result["entries"][0]["score"])
        retrieval.assert_called_once_with("Storage?", intents=detect_intents("Storage?"))

    def test_health_reports_unavailable_bad_json_changed_provenance_and_references(self):
        headers = self.csrf_headers()
        data = json.loads(knowledge_service.KB_PATH.read_text(encoding="utf-8"))
        directory = self.enterContext(TemporaryDirectory())
        kb = Path(directory) / "test.json"
        with patch.object(knowledge_service, "KB_PATH", kb):
            self.assertEqual(self.client.get(HEALTH).json()["status"], "unavailable")
            self.assertEqual(self.client.get("/api/knowledge").status_code, 503)
            self.assertEqual(self.client.post(RETRIEVE, json={"question": "Cold brew?"}, headers=headers).status_code, 503)
            kb.write_text("{broken", encoding="utf-8")
            self.assertEqual(self.client.get(HEALTH).json(), {"status": "failed", "checks": {"json_structure": False}})
            kb.write_text("[]", encoding="utf-8")
            self.assertEqual(self.client.get("/api/knowledge").json()["entries"], [])
            self.assertEqual(self.client.get(HEALTH).json()["status"], "failed")
            data[0]["text"] = "Changed text"
            kb.write_text(json.dumps(data), encoding="utf-8")
            self.assertNotIn("kb-001", self.client.get("/api/knowledge").json()["provenance"])
            self.assertFalse(self.client.get(HEALTH).json()["checks"]["original_entries"])
            kb.write_text(json.dumps(data[1:]), encoding="utf-8")
            self.assertFalse(self.client.get(HEALTH).json()["checks"]["evaluation_references"])
