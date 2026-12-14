"""Read saved evaluation artifacts. This module never runs an evaluation."""

import csv
import json
import math
import re
from datetime import datetime, timezone

from evaluate import FILES, RESULTS_DIR, comparison, load_questions, redact_answer, summarize

from backend.services.knowledge_service import search_entries


PROPOSED_REVIEW = "live_evaluation_review.md"
SCORE_LINE = re.compile(r"\| \*\*(PASS|FAIL)\*\* · (.*) \|$")


def _read_proposals(run, suite):
    try:
        review = (run.parent / PROPOSED_REVIEW).read_text(encoding="utf-8")
    except (OSError, UnicodeError):
        return {}

    # Only show draft reviews for the run that the report actually cites.
    if f"]({run.name}/" not in review:
        return {}
    proposals = {}
    question_id = None
    for line in review.splitlines():
        heading = re.match(r"^### ([QH]\d+) · ", line)
        if heading:
            question_id = heading[1]
        score = SCORE_LINE.search(line)
        if not question_id or not score:
            continue
        if suite == "hybrid" and question_id.startswith("H"):
            mode = "hybrid"
        elif suite == "official" and question_id.startswith("Q") and line.startswith("| Baseline |"):
            mode = "baseline"
        elif suite == "official" and question_id.startswith("Q") and line.startswith("| Improved strict |"):
            mode = "strict"
        else:
            continue
        proposals[mode, question_id] = {"verdict": score[1], "notes": redact_answer(score[2])}
    return proposals


def _number(value, convert):
    if value is None or value == "":
        return None
    parsed = convert(value)
    if not math.isfinite(parsed) or parsed < 0:
        raise ValueError("Invalid saved metric.")
    return parsed


def _list_field(row, name, *, preserve_missing=False):
    raw = row.get(name)
    if preserve_missing and not raw:
        return None
    value = json.loads(raw or "[]")
    if value is None:
        return None
    if not isinstance(value, list) or not all(isinstance(item, str) for item in value):
        raise ValueError("Invalid saved list.")
    return [redact_answer(item) for item in value]


def _read_rows(run, mode, question_ids, proposals):
    rows = []
    try:
        with (run / FILES[mode]).open(encoding="utf-8-sig", newline="") as handle:
            for row in csv.DictReader(handle, strict=True):
                if None in row or any(value is None for value in row.values()):
                    break
                question_id = row["question_id"]
                if len(rows) >= len(question_ids) or question_id != question_ids[len(rows)]:
                    break
                latency = _number(row["latency_s"], float)
                if latency is None:
                    break
                score = row.get("quality_score")
                approved = row.get("quality_review_status") in {"approved", "human_approved"} and score in {"0", "1"}
                rows.append({
                    "question_id": question_id,
                    "mode": mode,
                    "category": redact_answer(row["category"]),
                    "question": redact_answer(row["question"]),
                    "expected_answer": redact_answer(row["expected_answer"]),
                    "actual_answer": redact_answer(row.get("actual_answer") or None),
                    "pass_criteria": _list_field(row, "pass_criteria"),
                    "expected_kb_ids": _list_field(row, "expected_kb_ids"),
                    "expected_information_sources": _list_field(row, "expected_information_sources"),
                    "retrieved_kb_ids": _list_field(row, "retrieved_or_supplied_kb_ids", preserve_missing=True),
                    "kb_entries_sent": _number(row.get("kb_entries_sent"), int),
                    "input_tokens": _number(row.get("input_tokens"), int),
                    "output_tokens": _number(row.get("output_tokens"), int),
                    "total_tokens": _number(row.get("total_tokens"), int),
                    "latency_s": latency,
                    "estimated_api_cost_usd": _number(row.get("estimated_api_cost_usd"), float),
                    "api_called": {"True": True, "False": False}.get(row.get("api_request_attempted")),
                    "response_status": row["response_status"],
                    "response_source": row.get("response_source") or None,
                    "error_code": row.get("error_code") or None,
                    "review_status": "approved" if approved else "pending",
                    "quality_score": int(score) if approved else None,
                    "review_notes": redact_answer(row.get("review_notes") or None) if approved else None,
                    "proposed_review": proposals.get((mode, question_id)),
                })
    except (OSError, ValueError, KeyError, TypeError, csv.Error):
        # Keep any readable prefix if the file is absent or still being written.
        return rows
    return rows


def _pricing(metadata):
    raw = metadata.get("pricing")
    if not isinstance(raw, dict):
        return None
    pricing = {field: raw.get(field) for field in (
        "model", "currency", "input_per_million", "output_per_million",
        "cached_input_per_million", "source_url", "verified_on", "assumption",
    )}
    try:
        for field in ("input_per_million", "output_per_million", "cached_input_per_million"):
            pricing[field] = _number(pricing[field], float)
    except (ValueError, TypeError):
        return None
    if pricing["input_per_million"] is None or pricing["output_per_million"] is None:
        return None
    return pricing


def _exchange_rate(metadata):
    try:
        rate = _number(metadata.get("usd_to_inr"), float)
    except (ValueError, TypeError):
        rate = None
    # Provenance of the conversion recorded in the Task 8 review.
    dated = rate == 92.7024
    return {
        "usd_to_inr": rate,
        "source": "FBIL reference rate, published by RBI" if dated else None,
        "source_url": "https://www.rbi.org.in/?Id=420" if dated else None,
        "date": "2026-12-11" if dated else None,
        "status": "verified" if dated else ("source_unavailable" if rate else "unavailable"),
    }


def _quality(rows, planned):
    proposed = [row["proposed_review"]["verdict"] for row in rows if row["proposed_review"]]
    approved = [row["quality_score"] for row in rows if row["quality_score"] is not None]
    return {
        "status": "approved" if len(approved) == planned else "pending",
        "out_of": planned,
        "proposed_good_answers": proposed.count("PASS") if len(proposed) == planned else None,
        "human_approved_good_answers": sum(approved) if len(approved) == planned else None,
        "human_reviewed_count": len(approved),
        "human_approved_pass_count": approved.count(1),
        "human_approved_fail_count": approved.count(0),
    }


def _matched_pairs(rows, pricing, rate):
    available = {
        mode: {
            row["question_id"]: row for row in records
            if row["response_status"] == "api_success"
            and row["input_tokens"] is not None and row["output_tokens"] is not None
        }
        for mode, records in rows.items()
    }
    pairs = sorted(available["baseline"].keys() & available["strict"].keys())
    if not pairs:
        return None
    metrics = {
        mode: summarize([records[key] for key in pairs], len(pairs), pricing, rate)
        for mode, records in available.items()
    }
    return {"question_count": len(pairs), "question_ids": pairs, "metrics": metrics, "comparison": comparison(metrics)}


def _run_start(run):
    if run:
        try:
            stamp = datetime.strptime(run.name.split("-", 1)[0], "%Y%m%dT%H%M%SZ")
            return stamp.replace(tzinfo=timezone.utc).isoformat()
        except ValueError:
            pass
    return None


def _official_questions():
    """Include the fixed rubric so an unattempted question can still be explored."""
    try:
        questions = load_questions("official")
    except (OSError, ValueError, KeyError, TypeError):
        return []
    return [{
        "question_id": entry["id"],
        "category": redact_answer(entry["category"]),
        "question": redact_answer(entry["question"]),
        "expected_answer": redact_answer(entry["expected_answer"]),
        "pass_criteria": [redact_answer(item) for item in entry["pass_criteria"]],
    } for entry in questions]


def evaluation(suite, *, include_results=False):
    """Return the latest run with separate pending, proposed and approved states."""
    modes = ("baseline", "strict") if suite == "official" else ("hybrid",)
    planned = 15 if suite == "official" else 10
    run = max((path for path in RESULTS_DIR.glob(f"*-{suite}-*") if path.is_dir()), default=None)
    metadata = {}
    if run:
        summary_name = "comparison_summary.json" if suite == "official" else "hybrid_summary.json"
        try:
            saved = json.loads((run / summary_name).read_text(encoding="utf-8"))
            if isinstance(saved, dict) and saved.get("suite") == suite:
                metadata = saved
        except (OSError, ValueError):
            pass

    ids = metadata.get("question_ids")
    usable_ids = isinstance(ids, list) and len(ids) == planned and all(isinstance(key, str) for key in ids)
    proposals = _read_proposals(run, suite) if run and usable_ids else {}
    rows = {
        mode: _read_rows(run, mode, ids, proposals) if run and usable_ids else []
        for mode in modes
    }
    pricing = _pricing(metadata)
    exchange_rate = _exchange_rate(metadata)
    rate = exchange_rate["usd_to_inr"]
    metrics = {mode: summarize(records, planned, pricing, rate) for mode, records in rows.items()}
    complete = all(len(records) == planned for records in rows.values())
    data = {
        "suite": suite,
        "status": "complete" if complete else ("partial" if any(rows.values()) else "pending"),
        "run_id": run.name if run else None,
        "started_at": _run_start(run),
        "model": redact_answer(metadata.get("model")) if isinstance(metadata.get("model"), str) else None,
        "metrics": metrics,
        "quality": {mode: _quality(records, planned) for mode, records in rows.items()},
        "pricing": pricing,
        "exchange_rate": exchange_rate,
    }
    if suite == "official":
        data["comparison"] = comparison(metrics)
        data["matched_successful_pairs"] = _matched_pairs(rows, pricing, rate)
    if include_results:
        data["results"] = rows
        if suite == "official":
            data["questions"] = _official_questions()
        referenced = {key for records in rows.values() for row in records for key in row["retrieved_kb_ids"] or []}
        try:
            data["knowledge_entries"] = {entry.id: entry.model_dump() for entry in search_entries() if entry.id in referenced}
        except (OSError, ValueError):
            data["knowledge_entries"] = {}
    return data
