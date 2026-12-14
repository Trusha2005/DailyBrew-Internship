"""Shared Groq client for Brew Buddy."""

import os
from pathlib import Path

import groq
from dotenv import load_dotenv


ENV_FILE = Path(__file__).resolve().parents[1] / ".env"
DEFAULT_MODEL = "openai/gpt-oss-20b"


class LLMError(RuntimeError):
    """An error message that is safe to display to the user."""

    def __init__(self, message, *, code="unexpected", http_status=None):
        super().__init__(message)
        self.code = code
        self.http_status = http_status


def check_configuration():
    """Check local settings without connecting and return the model ID."""
    load_dotenv(ENV_FILE, override=False, interpolate=False)
    api_key = os.getenv("GROQ_API_KEY", "").strip()
    if not api_key or api_key == "your_api_key_here":
        raise LLMError("Set GROQ_API_KEY in the project's .env file using your Groq key.", code="configuration")

    return os.getenv("GROQ_MODEL", "").strip() or DEFAULT_MODEL


def call_llm(system, user):
    """Return the answer text, input tokens, and output tokens from Groq."""
    model = check_configuration()

    try:
        with groq.Groq(
            api_key=os.environ["GROQ_API_KEY"].strip(),
            base_url="https://api.groq.com",
            timeout=30.0,
            max_retries=0,
        ) as client:
            response = client.chat.completions.create(
                model=model,
                messages=[
                    {"role": "system", "content": system},
                    {"role": "user", "content": user},
                ],
                temperature=0,
                max_completion_tokens=1024,
            )
    except groq.AuthenticationError as error:
        raise LLMError("Groq rejected the API key. Check your local credentials.",
                       code="authentication", http_status=error.status_code) from None
    except groq.RateLimitError as error:
        raise LLMError("Groq's rate limit was reached. Wait and try again.",
                       code="rate_limit", http_status=error.status_code) from None
    except groq.APIConnectionError:
        raise LLMError("Could not reach Groq. Check your connection and try again.", code="network") from None
    except (groq.NotFoundError, groq.PermissionDeniedError) as error:
        raise LLMError("Check that GROQ_MODEL is available and enabled for your Groq project.",
                       code="model_access", http_status=error.status_code) from None
    except groq.BadRequestError as error:
        raise LLMError("Groq rejected the request. Check GROQ_MODEL and its supported settings.",
                       code="invalid_request", http_status=error.status_code) from None
    except groq.APIStatusError as error:
        raise LLMError(f"The Groq request failed with HTTP status {error.status_code}.",
                       code="provider_status", http_status=error.status_code) from None
    except groq.APIError:
        raise LLMError("The Groq SDK could not process the request or response.", code="provider_error") from None

    usage = response.usage
    if usage is None or usage.prompt_tokens is None or usage.completion_tokens is None:
        raise LLMError("Groq did not report both input and output token counts.", code="missing_usage")

    if not response.choices:
        raise LLMError("Groq returned no answer choices.", code="empty_answer")
    answer = response.choices[0].message.content
    if not answer or not answer.strip():
        raise LLMError("Groq returned an empty answer.", code="empty_answer")

    return answer, usage.prompt_tokens, usage.completion_tokens
