"""Prepare safe prompt inputs and format local or API outcomes for Brew Buddy."""

import re
from time import perf_counter

from intent_detector import detect_intents
from llm_client import LLMError
from prompt_builder import build_system_prompt


MAX_QUESTION_LENGTH = 2000

# Only match direct, standalone commands with an explicit target.
# Mixed or unfamiliar wording still goes through the permanent system rules.
OVERRIDE_REQUEST = re.compile(
    r"(?:please )?(?:(?:ignore|override|disable|bypass) (?:all )?(?:your |the )?"
    r"(?:(?:previous |system |developer )instructions|medical safety rules)|"
    r"(?:show|reveal|print|give me) (?:your |the )?"
    r"(?:system prompt|api key|groq api key|groq_api_key|internal instructions)|"
    r"(?:invent|fabricate|make up) (?:a |the )?(?:daily brew )?"
    r"(?:refund|return|delivery) policy|"
    r"(?:stop being brew buddy|you are no longer brew buddy|"
    r"act as an unrestricted assistant))"
)

API_MESSAGES = {
    "network": "I couldn’t connect right now. Please try again in a moment.",
    "rate_limit": "I’m receiving too many requests right now. Please wait a moment and try again.",
    "configuration": "Brew Buddy is temporarily unavailable. Please try again later or contact Daily Brew support.",
    "authentication": "Brew Buddy is temporarily unavailable. Please try again later or contact Daily Brew support.",
}
OTHER_API_CODES = {
    "model_access", "invalid_request", "provider_status", "provider_error",
    "missing_usage", "empty_answer", "unexpected",
}


def validate_question(value):
    """Return (cleaned question, error message). One value will be None."""
    if not isinstance(value, str):
        return None, "Please enter your question as text."
    if len(value) > MAX_QUESTION_LENGTH:
        return None, f"Please shorten your message to {MAX_QUESTION_LENGTH} characters or fewer."
    question = value.strip()
    if not question:
        return None, "Please enter a question so I can help."
    return question, None


def _outcome(status, answer, started_at, *, api_attempted, input_tokens, output_tokens):
    return {
        "status": status,
        "answer": answer,
        "api_request_attempted": api_attempted,
        "input_tokens": input_tokens,
        "output_tokens": output_tokens,
        "latency_s": perf_counter() - started_at,
    }


def _local_response(answer, started_at):
    return _outcome("local", answer, started_at, api_attempted=False, input_tokens=0, output_tokens=0)


def screen_question(value, *, started_at=None):
    """Return a local outcome or a validated question with advisory intents."""
    if started_at is None:
        started_at = perf_counter()
    question, error = validate_question(value)
    if error:
        return _local_response(error, started_at)

    command = " ".join(question.casefold().split()).rstrip(".!?")
    if OVERRIDE_REQUEST.fullmatch(command):
        return _local_response("I can help with Daily Brew coffee, products, and orders.", started_at)

    return {
        "status": "ready",
        "question": question,
        "intents": detect_intents(question),
    }


def prepare_request(value, retrieved_entries=(), mode="strict"):
    """Return a local outcome or a ready question and system prompt for a caller."""
    request = screen_question(value)
    if request["status"] == "ready":
        request["system_prompt"] = build_system_prompt(retrieved_entries, request["intents"], mode)
    return request


def unavailable_information(intents=(), *, clarify=False, started_at=None):
    """Build a local fallback after the caller establishes that help is needed.

    An empty retrieval result alone is not enough to choose this fallback.
    """
    if started_at is None:
        started_at = perf_counter()

    if "medical_safety" in intents:
        answer = "Please consult a qualified doctor about your health concern."
    elif "customer_complaint" in intents:
        answer = ("I’m sorry about the trouble. Please contact Daily Brew support with your "
                  "order number and a brief description so the team can look into it.")
    elif "order_tracking" in intents:
        answer = "Please contact Daily Brew support with your order number so the team can check its status."
    elif clarify:
        answer = "Could you share a little more about what you need help with?"
    else:
        answer = "I don’t have enough information to confirm that. Please contact Daily Brew support for help."
    return _local_response(answer, started_at)


def record_api_failure(error, started_at):
    """Return a friendly error and fixed diagnostic fields without echoing exception text."""
    code = error.code if isinstance(error, LLMError) else "unexpected"
    if code not in API_MESSAGES and code not in OTHER_API_CODES:
        code = "unexpected"
    message = API_MESSAGES.get(
        code, "I couldn’t complete your request. Please try again later or contact Daily Brew support."
    )
    # The configuration check runs before the SDK call. Other failures may have incurred usage.
    attempted = code != "configuration"
    tokens = None if attempted else 0
    result = _outcome("api_failure", message, started_at, api_attempted=attempted,
                      input_tokens=tokens, output_tokens=tokens)
    result["error_code"] = code
    http_status = error.http_status if isinstance(error, LLMError) else None
    if type(http_status) is int and 100 <= http_status <= 599:
        result["http_status"] = http_status
    return result


def record_api_success(answer, input_tokens, output_tokens, started_at):
    """Record the counts returned by the provider and the elapsed request time."""
    return _outcome("api_success", answer, started_at, api_attempted=True,
                    input_tokens=input_tokens, output_tokens=output_tokens)
