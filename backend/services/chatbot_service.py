"""Call the existing chatbot once and normalize the result for the web API."""

import os
from time import perf_counter

import baseline
import improved
from evaluate import PRICING, baseline_kb_ids, redact_answer
from llm_client import DEFAULT_MODEL, LLMError
from safety_handler import record_api_failure

from backend.schemas import ChatMode, ChatResponse


def chat(question: str, mode: ChatMode) -> ChatResponse:
    started_at = perf_counter()
    try:
        if mode == "baseline":
            result = baseline.answer(question)
            result.update(status="api_success", api_request_attempted=True)
            try:
                # Inspect the same saved corpus that the Baseline reader uses.
                supplied_ids = baseline_kb_ids()
            except (OSError, ValueError, KeyError, TypeError):
                pass
            else:
                result.update(retrieved_kb_ids=supplied_ids, kb_entry_count=len(supplied_ids))
        else:
            result = improved.answer_question(question, mode=mode)
    except LLMError as error:
        result = record_api_failure(error, started_at)
    except Exception:
        # The call path is unknown here. Leave usage and API-attempt status unset.
        result = {"status": "error", "error_code": "unexpected", "answer": "Brew Buddy could not complete that request."}

    input_tokens = result.get("input_tokens")
    output_tokens = result.get("output_tokens")
    total_tokens = None
    estimated_cost = None
    pricing_basis = None
    attempted = result.get("api_request_attempted")
    model = (os.getenv("GROQ_MODEL", "").strip() or DEFAULT_MODEL) if attempted else None
    if input_tokens is not None and output_tokens is not None:
        total_tokens = input_tokens + output_tokens
        if total_tokens == 0 and attempted is False:
            estimated_cost = 0.0
        elif model == PRICING["model"]:
            estimated_cost = (
                input_tokens * PRICING["input_per_million"]
                + output_tokens * PRICING["output_per_million"]
            ) / 1_000_000
            pricing_basis = f"{model}:standard:{PRICING['input_per_million']}:{PRICING['output_per_million']}"

    answer = redact_answer(result.get("answer"))
    status = result["status"]
    source = "groq" if status == "api_success" else ("local" if answer else None)
    return ChatResponse(
        question=redact_answer(question),
        answer=answer,
        mode=mode,
        intents=result.get("intents"),
        retrieved_kb_ids=result.get("retrieved_kb_ids"),
        retrieved_count=result.get("kb_entry_count"),
        input_tokens=input_tokens,
        output_tokens=output_tokens,
        total_tokens=total_tokens,
        latency_s=perf_counter() - started_at,
        estimated_cost=estimated_cost,
        pricing_basis=pricing_basis,
        model=redact_answer(model),
        response_source=source,
        api_called=attempted,
        response_status=status,
        error_code=result.get("error_code"),
    )


def http_status(result: ChatResponse) -> int:
    if result.error_code == "rate_limit":
        return 429
    if result.error_code in {"configuration", "authentication", "network", "kb_unavailable"}:
        return 503
    if result.response_status == "api_failure":
        return 502
    if result.response_status == "error":
        return 500
    return 200
