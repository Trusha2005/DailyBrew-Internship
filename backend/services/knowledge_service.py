"""Load and search the original knowledge base."""

import json
from time import perf_counter

from intent_detector import detect_intents
from retriever import retrieve_relevant_entries
from validate_eval import QUESTIONS_JSON, validate_questions
from validate_kb import KB_PATH, check_entries

from backend.schemas import KnowledgeEntry, KnowledgeHealthResponse, RetrievalResponse
from backend.services.knowledge_provenance import ORIGINAL_IDS, entry_origin


def _read_entries():
    return json.loads(KB_PATH.read_text(encoding="utf-8"))


def search_entries(search: str = "", topic: str = "") -> list[KnowledgeEntry]:
    records = _read_entries()
    checks = check_entries(records)
    if not all(passed for key, passed in checks.items() if key != "expected_ids"):
        raise ValueError("Invalid knowledge base structure.")
    search = search.strip().casefold()
    topic = topic.strip().casefold()
    entries = [KnowledgeEntry.model_validate(record) for record in records]
    return [
        entry for entry in entries
        if (not topic or entry.topic.casefold() == topic)
        and (not search or any(search in field.casefold() for field in (entry.id, entry.topic, entry.text)))
    ]


def simulate_retrieval(question: str) -> RetrievalResponse:
    total = len(search_entries())
    cleaned = question.strip()
    # Use the same intent hints and the retriever's default top_k as improved.py.
    started = perf_counter()
    intents = detect_intents(cleaned)
    entries = retrieve_relevant_entries(cleaned, intents=intents)
    elapsed_ms = (perf_counter() - started) * 1000
    return RetrievalResponse(
        question=question, intents=intents, total_entries=total, retrieved_count=len(entries),
        retrieved_kb_ids=[entry["id"] for entry in entries], entries=entries,
        latency_ms=elapsed_ms, status="matched" if entries else "no_match",
    )


def knowledge_health() -> KnowledgeHealthResponse:
    try:
        records = _read_entries()
    except OSError:
        return KnowledgeHealthResponse(status="unavailable", checks={})
    except ValueError:
        return KnowledgeHealthResponse(status="failed", checks={"json_structure": False})

    checks = check_entries(records)
    checks["original_entries"] = None
    checks["evaluation_references"] = None
    # Structure must be sound before examining provenance or question references.
    if all(passed for key, passed in checks.items() if key not in {
        "expected_ids", "original_entries", "evaluation_references",
    }):
        entries = [KnowledgeEntry.model_validate(entry) for entry in records]
        checks["original_entries"] = {entry.id for entry in entries if entry_origin(entry) == "original"} == ORIGINAL_IDS
        try:
            questions = json.loads(QUESTIONS_JSON.read_text(encoding="utf-8"))
            validate_questions(questions, {entry.id for entry in entries})
        except OSError:
            pass
        except ValueError:
            checks["evaluation_references"] = False
        else:
            checks["evaluation_references"] = True

    status = "failed" if False in checks.values() else "unavailable" if None in checks.values() else "passed"
    return KnowledgeHealthResponse(status=status, checks=checks)
