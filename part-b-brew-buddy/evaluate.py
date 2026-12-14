"""Compare Brew Buddy variants with the fixed evaluation questions."""

import argparse
import csv
from datetime import datetime, timezone
import json
import math
import os
from pathlib import Path
import re
import tempfile
from time import perf_counter, sleep

import baseline
import improved
from llm_client import LLMError, check_configuration
from safety_handler import record_api_failure
from validate_eval import KB_JSON, QUESTIONS_JSON, validate_questions


RESULTS_DIR = QUESTIONS_JSON.parent / "results"
HYBRID_JSON = QUESTIONS_JSON.with_name("hybrid_questions.json")
PRICING = {
    "model": "openai/gpt-oss-20b",
    "currency": "USD",
    "input_per_million": 0.17,
    "output_per_million": 0.36,
    "cached_input_per_million": 0.09,
    "source_url": "https://console.groq.com/docs/model/openai/gpt-oss-20b",
    "verified_on": "2026-12-14",
    "assumption": "All prompt tokens at standard input rate. Cached counts are not exposed by call_llm. "
                  "Output uses provider completion tokens, including reported reasoning usage.",
}
FILES = {"baseline": "baseline_results.csv", "strict": "improved_results.csv", "hybrid": "hybrid_results.csv"}
FIELDS = (
    "question_id", "category", "question", "expected_answer", "pass_criteria", "expected_kb_ids",
    "expected_information_sources", "actual_answer", "retrieved_or_supplied_kb_ids", "kb_entries_sent",
    "input_tokens", "output_tokens", "total_tokens", "latency_s", "model", "mode",
    "api_request_attempted", "response_status", "response_source", "error_code", "http_status",
    "estimated_api_cost_usd", "quality_review_status", "quality_score", "review_notes",
)


def load_questions(suite):
    kb_ids = {entry["id"] for entry in json.loads(KB_JSON.read_text(encoding="utf-8"))}
    if suite == "official":
        questions = json.loads(QUESTIONS_JSON.read_text(encoding="utf-8"))
        validate_questions(questions, kb_ids)
        return questions
    if suite != "hybrid":
        raise ValueError("Evaluation suite must be official or hybrid.")

    questions = json.loads(HYBRID_JSON.read_text(encoding="utf-8"))
    required = {"id", "category", "question", "expected_answer", "expected_information_sources", "pass_criteria"}
    if not isinstance(questions, list) or not questions:
        raise ValueError("The hybrid dataset must contain a non-empty list of questions.")
    ids = set()
    for entry in questions:
        if not isinstance(entry, dict) or not required <= entry.keys():
            raise ValueError("A hybrid question is missing required fields.")
        for field in ("id", "category", "question", "expected_answer"):
            if not isinstance(entry[field], str) or not entry[field].strip():
                raise ValueError(f"A hybrid question needs non-empty text in {field}.")
        if entry["id"] in ids:
            raise ValueError("Hybrid question IDs must be unique.")
        ids.add(entry["id"])
        for field in ("expected_information_sources", "pass_criteria"):
            values = entry[field]
            if not isinstance(values, list) or not values or not all(isinstance(x, str) and x.strip() for x in values):
                raise ValueError(f"A hybrid question needs non-empty text in {field}.")
        expected_ids = [ref for ref in entry["expected_information_sources"] if ref.startswith("kb-")]
        if not set(expected_ids) <= kb_ids:
            raise ValueError("A hybrid question references an unknown KB entry.")
        entry["expected_kb_ids"] = expected_ids
    return questions


def baseline_kb_ids():
    """Read the IDs from the same concatenated KB that the baseline uses."""
    remaining = baseline.load_kb().lstrip()
    decoder = json.JSONDecoder()
    ids = []
    while remaining:
        entries, end = decoder.raw_decode(remaining)
        ids.extend(entry["id"] for entry in entries)
        remaining = remaining[end:].lstrip()
    return ids


def redact_answer(answer):
    """Keep provider credentials out of stored answers if one appears unexpectedly."""
    if answer is None:
        return None
    key = os.getenv("GROQ_API_KEY", "").strip()
    if key and key != "your_api_key_here":
        answer = answer.replace(key, "[redacted]")
    return re.sub(r"\bgsk_[A-Za-z0-9_-]{16,}\b", "[redacted]", answer)


def evaluate_question(entry, mode, model, supplied_kb_ids):
    question = entry["question"]
    started_at = perf_counter()
    try:
        try:
            result = baseline.answer(question) if mode == "baseline" else improved.answer_question(question, mode=mode)
        finally:
            elapsed = perf_counter() - started_at
    except LLMError as error:
        result = record_api_failure(error, started_at)
        result["answer"] = None
        if mode == "baseline":
            result["retrieved_kb_ids"] = supplied_kb_ids
    except Exception:
        # An unexpected error outside the shared client may have occurred before the request.
        result = {"status": "error", "error_code": "unexpected", "api_request_attempted": None}
    else:
        if mode == "baseline":
            result.update(status="api_success", api_request_attempted=True, retrieved_kb_ids=supplied_kb_ids)
    input_tokens = result.get("input_tokens")
    output_tokens = result.get("output_tokens")
    ids = result.get("retrieved_kb_ids")
    attempted = result["api_request_attempted"]
    status = result["status"]
    answer = redact_answer(result.get("answer"))
    estimated_cost = None
    if input_tokens is not None and output_tokens is not None and model == PRICING["model"]:
        estimated_cost = (input_tokens * PRICING["input_per_million"]
                          + output_tokens * PRICING["output_per_million"]) / 1_000_000
    return {
        "question_id": entry["id"],
        "category": entry["category"],
        "question": question,
        "expected_answer": entry["expected_answer"],
        "pass_criteria": json.dumps(entry["pass_criteria"], ensure_ascii=False),
        "expected_kb_ids": json.dumps(entry["expected_kb_ids"]),
        "expected_information_sources": json.dumps(entry.get("expected_information_sources", []), ensure_ascii=False),
        "actual_answer": answer,
        "retrieved_or_supplied_kb_ids": json.dumps(ids),
        "kb_entries_sent": len(ids) if attempted and ids is not None else (0 if attempted is False else None),
        "input_tokens": input_tokens,
        "output_tokens": output_tokens,
        "total_tokens": None if input_tokens is None or output_tokens is None else input_tokens + output_tokens,
        "latency_s": elapsed,
        "model": model,
        "mode": mode,
        "api_request_attempted": attempted,
        "response_status": status,
        "response_source": "groq" if status == "api_success" else ("local" if answer else None),
        "error_code": result.get("error_code"),
        "http_status": result.get("http_status"),
        "estimated_api_cost_usd": estimated_cost,
        "quality_review_status": "pending",
        "quality_score": None,
        "review_notes": None,
    }


def summarize(rows, planned, pricing, usd_to_inr=None):
    # Rows with unknown usage stay visible through status counts and denominators.
    usage = [(int(row["input_tokens"]), int(row["output_tokens"])) for row in rows
             if row["input_tokens"] not in (None, "") and row["output_tokens"] not in (None, "")]
    known = len(usage)
    input_total = sum(pair[0] for pair in usage)
    output_total = sum(pair[1] for pair in usage)
    input_cost = output_cost = None
    if pricing and known:
        input_cost = input_total / 1_000_000 * pricing["input_per_million"]
        output_cost = output_total / 1_000_000 * pricing["output_per_million"]
    known_cost = None if input_cost is None else input_cost + output_cost
    total_cost = known_cost if known == planned else None
    per_thousand = None if total_cost is None else total_cost / planned * 1000
    entered = [(row, str(row["quality_score"]).strip()) for row in rows if row["quality_score"] not in (None, "")]
    if any(score not in {"0", "1"} for _, score in entered):
        raise ValueError("Quality scores must be blank, 0 (FAIL), or 1 (PASS).")
    scores = [
        score for row, score in entered
        if row.get("quality_review_status", row.get("review_status")) in {"approved", "human_approved"}
    ]

    return {
        "total_questions": planned,
        "recorded_questions": len(rows),
        "unprocessed_questions": planned - len(rows),
        "successful_responses": sum(row["response_status"] == "api_success" for row in rows),
        "local_responses": sum(row["response_status"] == "local" and not row["error_code"] for row in rows),
        "failed_responses": sum(row["response_status"] in {"error", "api_failure"} or bool(row["error_code"]) for row in rows),
        "rows_with_token_usage": known,
        "rows_missing_token_usage": len(rows) - known,
        "known_input_tokens": input_total if known else None,
        "known_output_tokens": output_total if known else None,
        "known_total_tokens": input_total + output_total if known else None,
        "average_input_tokens": input_total / known if known else None,
        "average_output_tokens": output_total / known if known else None,
        "average_total_tokens": (input_total + output_total) / known if known else None,
        "average_latency_s": sum(float(row["latency_s"]) for row in rows) / len(rows) if rows else None,
        "estimated_known_input_cost": input_cost,
        "estimated_known_output_cost": output_cost,
        "estimated_known_usage_cost": known_cost,
        "estimated_total_api_cost": total_cost,
        "estimated_cost_per_1000_questions": per_thousand,
        "estimated_inr_per_1000_questions": (
            per_thousand * usd_to_inr if per_thousand is not None and usd_to_inr is not None else None
        ),
        "reviewed_answers": len(scores),
        "good_answers": sum(map(int, scores)) if len(scores) == planned else None,
    }


def comparison(metrics):
    base, strict = metrics["baseline"], metrics["strict"]
    token_reduction = total_token_reduction = cost_reduction = latency_difference = latency_improvement = None
    if all(item["rows_with_token_usage"] == item["total_questions"] for item in (base, strict)):
        if base["average_input_tokens"]:
            token_reduction = 100 * (1 - strict["average_input_tokens"] / base["average_input_tokens"])
        if base["average_total_tokens"]:
            total_token_reduction = 100 * (1 - strict["average_total_tokens"] / base["average_total_tokens"])
        if base["estimated_total_api_cost"]:
            cost_reduction = 100 * (1 - strict["estimated_total_api_cost"] / base["estimated_total_api_cost"])
    if all(not item["unprocessed_questions"] for item in (base, strict)):
        latency_difference = strict["average_latency_s"] - base["average_latency_s"]
        if base["average_latency_s"]:
            latency_improvement = -100 * latency_difference / base["average_latency_s"]
    return {
        "input_token_reduction_pct": token_reduction,
        "total_token_reduction_pct": total_token_reduction,
        "estimated_cost_reduction_pct": cost_reduction,
        "latency_difference_s_improved_minus_baseline": latency_difference,
        "latency_improvement_pct": latency_improvement,
    }


def write_json(path, data):
    temp = path.with_suffix(".tmp")
    temp.write_text(json.dumps(data, indent=2, ensure_ascii=False, allow_nan=False) + "\n", encoding="utf-8")
    temp.replace(path)


def refresh_summary(run_dir):
    """Recompute statistics and reviewed quality scores from the saved CSV files."""
    path = run_dir / "comparison_summary.json"
    if not path.is_file():
        path = run_dir / "hybrid_summary.json"
    summary = json.loads(path.read_text(encoding="utf-8"))
    metrics = {}
    for mode in summary["modes"]:
        with (run_dir / FILES[mode]).open(encoding="utf-8-sig", newline="") as handle:
            rows = list(csv.DictReader(handle))
        if [row["question_id"] for row in rows] != summary["question_ids"][:len(rows)]:
            raise ValueError("Result IDs must match the recorded question order.")
        metrics[mode] = summarize(rows, len(summary["question_ids"]), summary["pricing"], summary["usd_to_inr"])
    summary["metrics"] = metrics
    if summary["suite"] == "official":
        summary["comparison"] = comparison(metrics)
    write_json(path, summary)
    return summary


def run_evaluation(suite, output_root=RESULTS_DIR, usd_to_inr=None, *, resume_dir=None, interval=0):
    """Run questions one at a time and preserve every finished row before continuing."""
    questions = load_questions(suite)
    modes = ("baseline", "strict") if suite == "official" else ("hybrid",)
    ids = baseline_kb_ids() if suite == "official" else []
    model = check_configuration()
    summary_name = "comparison_summary.json" if suite == "official" else "hybrid_summary.json"
    summary = {
        "suite": suite, "modes": modes, "model": model,
        "question_ids": [entry["id"] for entry in questions],
        "pricing": PRICING if model == PRICING["model"] else None,
        "usd_to_inr": usd_to_inr,
        "latency_boundary": "Elapsed wall time around the chatbot call, through response or failure, before CSV writing.",
        "stop_reason": None,
    }
    recorded = set()
    if resume_dir is None:
        output_root.mkdir(parents=True, exist_ok=True)
        timestamp = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ")
        run_dir = Path(tempfile.mkdtemp(prefix=f"{timestamp}-{suite}-", dir=output_root))
        for mode in modes:
            with (run_dir / FILES[mode]).open("x", encoding="utf-8", newline="") as handle:
                csv.DictWriter(handle, fieldnames=FIELDS).writeheader()
        legacy_rows = []
        if suite == "official":
            write_json(run_dir / "results_baseline.json", legacy_rows)
    else:
        run_dir = resume_dir
        previous = json.loads((run_dir / summary_name).read_text(encoding="utf-8"))
        if (previous["suite"], previous["model"], previous["question_ids"]) != (suite, model, summary["question_ids"]):
            raise ValueError("The run uses a different suite, model, or question list.")
        for mode in modes:
            with (run_dir / FILES[mode]).open(encoding="utf-8-sig", newline="") as handle:
                reader = csv.DictReader(handle)
                rows = list(reader)
                if tuple(reader.fieldnames or ()) != FIELDS or [row["question_id"] for row in rows] != summary["question_ids"][:len(rows)]:
                    raise ValueError("The saved CSV schema or question order does not match.")
                recorded.update((mode, row["question_id"]) for row in rows)
        stop = previous["stop_reason"] or {}
        if (stop.get("mode"), stop.get("question_id")) not in recorded:
            raise ValueError("Resume requires a run stopped on a saved result row.")
        summary = previous
        summary.setdefault("previous_stops", []).append(stop)
        summary["stop_reason"] = None
        legacy_rows = json.loads((run_dir / "results_baseline.json").read_text(encoding="utf-8")) if suite == "official" else []

    print(f"Saving evaluation results in {run_dir}", flush=True)
    summary_path = run_dir / summary_name
    write_json(summary_path, summary)

    previous_start = None
    try:
        for entry in questions:
            for mode in modes:
                if (mode, entry["id"]) in recorded:
                    continue
                if previous_start is not None and interval:
                    sleep(max(0, interval - (perf_counter() - previous_start)))
                if interval:
                    previous_start = perf_counter()
                row = evaluate_question(entry, mode, model, ids)
                with (run_dir / FILES[mode]).open("a", encoding="utf-8", newline="") as handle:
                    csv.DictWriter(handle, fieldnames=FIELDS).writerow(row)
                if mode == "baseline" and row["response_status"] == "api_success":
                    legacy_rows.append({
                        "question": row["question"], "answer": row["actual_answer"],
                        "input_tokens": row["input_tokens"], "output_tokens": row["output_tokens"],
                        "latency_s": row["latency_s"],
                    })
                    write_json(run_dir / "results_baseline.json", legacy_rows)
                print(f"{entry['id']} / {mode}: {row['response_status']}", flush=True)
                if row["error_code"] or row["response_status"] in {"api_failure", "error"}:
                    summary["stop_reason"] = {"question_id": entry["id"], "mode": mode, "error_code": row["error_code"]}
                    print(f"Stopped on {entry['id']} / {mode}: {row['error_code'] or row['response_status']}.", flush=True)
                    return run_dir, False
        return run_dir, True
    except KeyboardInterrupt:
        summary["stop_reason"] = {"error_code": "interrupted"}
        return run_dir, False
    finally:
        write_json(summary_path, summary)
        refresh_summary(run_dir)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    actions = parser.add_mutually_exclusive_group(required=True)
    actions.add_argument("--live", choices=("official", "hybrid"), help="Send live requests for this dataset.")
    actions.add_argument("--refresh-summary", type=Path, help="Refresh the saved summary after human scoring. Offline.")
    parser.add_argument("--usd-to-inr", type=float, help="Optional USD to INR rate to save with a new run.")
    parser.add_argument("--resume", type=Path, help="With --live, continue a stopped run and skip every saved row.")
    parser.add_argument("--interval", type=float, default=0, help="With --live, minimum seconds between request starts.")
    args = parser.parse_args()
    rate = args.usd_to_inr
    if rate is not None and (not args.live or not math.isfinite(rate) or rate <= 0):
        parser.error("--usd-to-inr requires --live and a finite positive rate.")
    if args.resume is not None and (not args.live or rate is not None):
        parser.error("--resume requires --live and reuses the saved exchange rate.")
    if not math.isfinite(args.interval) or args.interval < 0 or (args.interval and not args.live):
        parser.error("--interval requires --live and a finite nonnegative delay.")
    try:
        if args.refresh_summary:
            refresh_summary(args.refresh_summary)
            print("Summary refreshed from saved results. No API requests made.")
            return 0
        run_dir, finished = run_evaluation(args.live, usd_to_inr=rate, resume_dir=args.resume, interval=args.interval)
        print(f"{'Evaluation complete' if finished else 'Evaluation stopped; no automatic retries'}. Results: {run_dir}")
        return 0 if finished else 1
    except LLMError as error:
        print(f"Evaluation could not start: {error.code}. Check the local Groq configuration.")
    except (OSError, ValueError, TypeError, KeyError) as error:
        print(f"Evaluation could not finish: {type(error).__name__}. Check the evaluation files and output directory.")
    return 1


if __name__ == "__main__":
    raise SystemExit(main())
