"""Run a one-question Groq smoke test."""

import argparse
from time import perf_counter

from llm_client import LLMError, call_llm, check_configuration


SYSTEM_PROMPT = (
    "You are Brew Buddy, a friendly coffee assistant. "
    "Answer using the provided information only. "
    "Daily Brew cold brew must be refrigerated at 2–6°C "
    "and consumed within 7 days of opening."
)
QUESTION = "How long does cold brew last after opening?"


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check-config", action="store_true", help="Check settings offline.")
    args = parser.parse_args()

    try:
        model = check_configuration()
        if args.check_config:
            print(f"Configuration check passed. Model: {model}. No API request sent.")
            return 0

        started = perf_counter()
        answer, input_tokens, output_tokens = call_llm(SYSTEM_PROMPT, QUESTION)
        elapsed = perf_counter() - started
    except LLMError as error:
        print(f"Groq test failed: {error}")
        return 1

    print(f"Model: {model}")
    print(f"Answer: {answer}")
    print(f"Input tokens: {input_tokens}")
    print(f"Output tokens: {output_tokens}")
    print(f"Total tokens: {input_tokens + output_tokens}")
    print(f"Response latency: {elapsed:.2f} seconds")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
