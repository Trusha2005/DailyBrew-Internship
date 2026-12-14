"""Exercise the evaluation runner without network requests or real scores."""

from contextlib import redirect_stdout
import csv
from io import StringIO
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import call, patch

import evaluate
from llm_client import LLMError


def read_csv(path):
    with path.open(encoding="utf-8", newline="") as handle:
        return list(csv.DictReader(handle))


def read_json(path):
    return json.loads(path.read_text(encoding="utf-8"))


def baseline_reply(question):
    return {"answer": "Simulated baseline answer", "input_tokens": 100, "output_tokens": 20, "latency_s": 99}


def improved_reply(question, mode):
    return {
        "answer": "Simulated improved answer",
        "input_tokens": 50,
        "output_tokens": 10,
        "latency_s": 99,
        "retrieved_kb_ids": ["kb-001"],
        "status": "api_success",
        "api_request_attempted": True,
    }


class EvaluationTests(unittest.TestCase):
    def setUp(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.root = Path(directory.name)
        configuration = patch("evaluate.check_configuration", return_value=evaluate.PRICING["model"])
        configuration.start()
        self.addCleanup(configuration.stop)
        self.official = evaluate.load_questions("official")

    def run_quietly(self, suite):
        with redirect_stdout(StringIO()):
            return evaluate.run_evaluation(suite, output_root=self.root)

    def test_official_questions_match_and_files_keep_review_pending(self):
        with (
            patch("evaluate.baseline.answer", side_effect=baseline_reply) as base,
            patch("evaluate.improved.answer_question", side_effect=improved_reply) as optimized,
            patch("evaluate.perf_counter", side_effect=[0.0, 0.5] * 30),
        ):
            directory, finished = self.run_quietly("official")
        self.assertTrue(finished)
        self.assertEqual(len(self.official), 15)
        self.assertEqual(base.call_args_list, [call(entry["question"]) for entry in self.official])
        self.assertEqual(optimized.call_args_list, [call(entry["question"], mode="strict") for entry in self.official])

        summary = read_json(directory / "comparison_summary.json")
        self.assertEqual(set(summary["metrics"]), {"baseline", "strict"})
        for mode in ("baseline", "strict"):
            rows = read_csv(directory / evaluate.FILES[mode])
            self.assertEqual(len(rows), 15)
            for row, original in zip(rows, self.official):
                self.assertEqual(row["question_id"], original["id"])
                self.assertEqual(row["expected_answer"], original["expected_answer"])
                self.assertEqual(json.loads(row["pass_criteria"]), original["pass_criteria"])
                self.assertEqual(json.loads(row["expected_kb_ids"]), original["expected_kb_ids"])
                self.assertEqual(row["quality_score"], "")
                self.assertEqual(row["quality_review_status"], "pending")
                self.assertEqual(row["review_notes"], "")
                self.assertEqual(row["response_source"], "groq")
                self.assertAlmostEqual(float(row["estimated_api_cost_usd"]),
                                       (100 * 0.17 + 20 * 0.36) / 1_000_000 / (1 if mode == "baseline" else 2))
                self.assertEqual(float(row["latency_s"]), 0.5)
                self.assertEqual(int(row["kb_entries_sent"]), 20 if mode == "baseline" else 1)
            self.assertIsNone(summary["metrics"][mode]["good_answers"])
        legacy = read_json(directory / "results_baseline.json")
        self.assertEqual(len(legacy), 15)
        self.assertEqual(set(legacy[0]), {"question", "answer", "input_tokens", "output_tokens", "latency_s"})
        self.assertAlmostEqual(summary["comparison"]["input_token_reduction_pct"], 50)
        self.assertAlmostEqual(summary["comparison"]["total_token_reduction_pct"], 50)
        self.assertAlmostEqual(summary["comparison"]["estimated_cost_reduction_pct"], 50)
        self.assertEqual(summary["comparison"]["latency_difference_s_improved_minus_baseline"], 0)
        self.assertEqual(summary["comparison"]["latency_improvement_pct"], 0)

    def test_local_response_uses_zero_usage_and_no_entries_sent(self):
        local = {
            "status": "local", "answer": "Simulated local response", "api_request_attempted": False,
            "input_tokens": 0, "output_tokens": 0, "retrieved_kb_ids": [],
        }
        with patch("evaluate.improved.answer_question", return_value=local):
            row = evaluate.evaluate_question(self.official[0], "strict", evaluate.PRICING["model"], [])
        self.assertEqual(row["total_tokens"], 0)
        self.assertEqual(row["response_source"], "local")
        self.assertEqual(row["estimated_api_cost_usd"], 0)
        self.assertEqual(row["kb_entries_sent"], 0)
        self.assertFalse(row["api_request_attempted"])
        stats = evaluate.summarize([row], 1, evaluate.PRICING)
        self.assertEqual(stats["local_responses"], 1)
        self.assertEqual(stats["estimated_total_api_cost"], 0)
        self.assertEqual(stats["successful_responses"], 0)

    def test_failure_preserves_earlier_rows_without_retry_or_fake_usage(self):
        def rate_limit(question, mode):
            directory = next(self.root.iterdir())
            self.assertEqual(len(read_csv(directory / "baseline_results.csv")), 1)
            self.assertEqual(mode, "strict")
            raise LLMError("private-fixture-value", code="rate_limit", http_status=429)

        with (
            patch("evaluate.baseline.answer", side_effect=baseline_reply) as base,
            patch("evaluate.improved.answer_question", side_effect=rate_limit) as optimized,
        ):
            directory, finished = self.run_quietly("official")
        self.assertFalse(finished)
        base.assert_called_once()
        optimized.assert_called_once()
        row, = read_csv(directory / "improved_results.csv")
        self.assertEqual(row["response_status"], "api_failure")
        self.assertEqual(row["http_status"], "429")
        self.assertEqual(row["estimated_api_cost_usd"], "")
        self.assertTrue(all(row[field] == "" for field in ("input_tokens", "output_tokens", "total_tokens", "actual_answer")))
        summary = read_json(directory / "comparison_summary.json")
        self.assertEqual(summary["stop_reason"]["error_code"], "rate_limit")
        self.assertEqual(summary["metrics"]["strict"]["rows_missing_token_usage"], 1)
        self.assertEqual(summary["metrics"]["strict"]["unprocessed_questions"], 14)
        self.assertIsNone(summary["metrics"]["strict"]["estimated_cost_per_1000_questions"])
        self.assertIsNone(summary["comparison"]["input_token_reduction_pct"])
        self.assertNotIn("private-fixture-value", str(summary) + str(row))
        self.assertEqual(len(read_json(directory / "results_baseline.json")), 1)

    def test_cost_uses_per_million_rates_and_explicit_exchange_rate(self):
        row = {"input_tokens": 1_000_000, "output_tokens": 500_000, "latency_s": 2,
               "response_status": "api_success", "error_code": None, "quality_score": None}
        stats = evaluate.summarize([row], 1, evaluate.PRICING, usd_to_inr=90)
        self.assertAlmostEqual(stats["estimated_known_input_cost"], 0.17)
        self.assertAlmostEqual(stats["estimated_known_output_cost"], 0.18)
        self.assertAlmostEqual(stats["estimated_total_api_cost"], 0.35)
        self.assertAlmostEqual(stats["estimated_cost_per_1000_questions"], 350)
        self.assertAlmostEqual(stats["estimated_inr_per_1000_questions"], 31_500)
        self.assertEqual(stats["average_total_tokens"], 1_500_000)
        self.assertIsNone(evaluate.summarize([row], 1, None)["estimated_total_api_cost"])
        partial = evaluate.summarize([row, {**row, "response_status": "api_failure",
                                           "input_tokens": None, "output_tokens": None}], 2, evaluate.PRICING)
        self.assertEqual(partial["failed_responses"], 1)
        self.assertEqual(partial["rows_missing_token_usage"], 1)
        self.assertAlmostEqual(partial["estimated_known_usage_cost"], 0.35)
        self.assertIsNone(partial["estimated_total_api_cost"])

    def test_resume_skips_successful_and_failed_rows(self):
        with (
            patch("evaluate.baseline.answer", side_effect=baseline_reply),
            patch("evaluate.improved.answer_question", side_effect=LLMError("test", code="rate_limit")),
        ):
            directory, finished = self.run_quietly("official")
        self.assertFalse(finished)
        with (
            patch("evaluate.baseline.answer", side_effect=baseline_reply) as base,
            patch("evaluate.improved.answer_question", side_effect=improved_reply) as strict,
            patch("evaluate.sleep") as delay,
            redirect_stdout(StringIO()),
        ):
            resumed, finished = evaluate.run_evaluation("official", resume_dir=directory, interval=12)
        self.assertTrue(finished)
        self.assertEqual(resumed, directory)
        self.assertEqual(base.call_count, 14)
        self.assertEqual(strict.call_count, 14)
        self.assertEqual(delay.call_count, 27)
        strict.assert_any_call(self.official[1]["question"], mode="strict")
        rows = read_csv(directory / "improved_results.csv")
        self.assertEqual(len(rows), 15)
        self.assertEqual(rows[0]["response_status"], "api_failure")
        summary = read_json(directory / "comparison_summary.json")
        self.assertEqual(summary["previous_stops"][0]["error_code"], "rate_limit")
        self.assertEqual(summary["metrics"]["strict"]["rows_missing_token_usage"], 1)
        self.assertIsNone(summary["comparison"]["estimated_cost_reduction_pct"])

    def test_returned_api_failure_tracks_selected_context_and_unknown_usage(self):
        failure = {
            **improved_reply("", "strict"),
            "status": "api_failure", "error_code": "network",
            "input_tokens": None, "output_tokens": None,
        }
        with patch("evaluate.improved.answer_question", return_value=failure):
            row = evaluate.evaluate_question(self.official[0], "strict", evaluate.PRICING["model"], [])
        self.assertTrue(row["api_request_attempted"])
        self.assertEqual(row["kb_entries_sent"], 1)
        self.assertEqual(row["response_status"], "api_failure")
        self.assertEqual(row["error_code"], "network")
        self.assertIsNone(row["total_tokens"])

    def test_hybrid_is_separate_and_run_paths_are_unique(self):
        questions = evaluate.load_questions("hybrid")
        with (
            patch("evaluate.baseline.answer") as baseline_mock,
            patch("evaluate.improved.answer_question", side_effect=improved_reply) as optimized,
        ):
            first, done = self.run_quietly("hybrid")
            second, done_again = self.run_quietly("hybrid")
        self.assertTrue(done and done_again)
        self.assertNotEqual(first, second)
        baseline_mock.assert_not_called()
        self.assertEqual(optimized.call_args_list, [call(entry["question"], mode="hybrid") for entry in questions] * 2)
        self.assertEqual({path.name for path in first.iterdir()}, {"hybrid_results.csv", "hybrid_summary.json"})
        summary = read_json(first / "hybrid_summary.json")
        self.assertNotIn("comparison", summary)
        self.assertEqual(summary["metrics"]["hybrid"]["recorded_questions"], 10)

    def test_refresh_summary_calculates_human_scores_only_from_saved_rows(self):
        with (
            patch("evaluate.baseline.answer", side_effect=baseline_reply),
            patch("evaluate.improved.answer_question", side_effect=improved_reply),
        ):
            directory, _ = self.run_quietly("official")
        path = directory / "baseline_results.csv"
        rows = read_csv(path)
        for index, row in enumerate(rows):
            row["quality_score"] = "1" if index < 12 else "0"
            row["review_notes"] = "Simulated reviewer note"
            row["quality_review_status"] = "approved" if index else "pending"
        with path.open("w", encoding="utf-8", newline="") as handle:
            writer = csv.DictWriter(handle, fieldnames=evaluate.FIELDS)
            writer.writeheader()
            writer.writerows(rows)
        with patch("evaluate.check_configuration") as configuration:
            summary = evaluate.refresh_summary(directory)
            self.assertEqual(summary["metrics"]["baseline"]["reviewed_answers"], 14)
            self.assertIsNone(summary["metrics"]["baseline"]["good_answers"])
            rows[0]["quality_review_status"] = "approved"
            with path.open("w", encoding="utf-8", newline="") as handle:
                writer = csv.DictWriter(handle, fieldnames=evaluate.FIELDS)
                writer.writeheader()
                writer.writerows(rows)
            summary = evaluate.refresh_summary(directory)
        configuration.assert_not_called()
        self.assertEqual(summary["metrics"]["baseline"]["good_answers"], 12)
        self.assertIsNone(summary["metrics"]["strict"]["good_answers"])

    def test_redacts_credentials_in_actual_answer(self):
        fixture = "offline-fake-credential"
        with (
            patch.dict("os.environ", {"GROQ_API_KEY": fixture}),
            patch("evaluate.baseline.answer", return_value={**baseline_reply(""), "answer": f"Match {fixture}."}),
        ):
            row = evaluate.evaluate_question(self.official[0], "baseline", evaluate.PRICING["model"], ["kb-001"])
        self.assertEqual(row["actual_answer"], "Match [redacted].")

    def test_cli_requires_explicit_live_or_offline_action(self):
        with patch("sys.argv", ["evaluate.py"]), patch("evaluate.run_evaluation") as run:
            with redirect_stdout(StringIO()), patch("sys.stderr", new=StringIO()), self.assertRaises(SystemExit) as exit_status:
                evaluate.main()
        self.assertEqual(exit_status.exception.code, 2)
        run.assert_not_called()


if __name__ == "__main__":
    unittest.main(verbosity=2)
