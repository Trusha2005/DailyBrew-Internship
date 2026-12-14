"""Run Brew Buddy with local retrieval and strict or hybrid response rules."""

import argparse
import json
from time import perf_counter

from llm_client import call_llm
from prompt_builder import MODE_RULES, build_system_prompt
from retriever import retrieve_relevant_entries
from safety_handler import (
    record_api_failure,
    record_api_success,
    screen_question,
    unavailable_information,
)


def answer_question(question, mode="strict"):
    """Return Brew Buddy's answer, retrieval details, and request measurements."""
    started_at = perf_counter()
    if mode not in MODE_RULES:
        raise ValueError("Prompt mode must be 'strict' or 'hybrid'.")

    result = screen_question(question, started_at=started_at)
    intents = result.get("intents", [])
    entries = []
    if result["status"] == "ready":
        question = result["question"]
        try:
            entries = retrieve_relevant_entries(question, intents=intents)
        except (OSError, UnicodeError, json.JSONDecodeError):
            result = unavailable_information(intents, started_at=started_at)
            result["error_code"] = "kb_unavailable"
        else:
            system_prompt = build_system_prompt(entries, intents, mode)
            try:
                answer, input_tokens, output_tokens = call_llm(system_prompt, question)
            except Exception as error:
                # Record a safe failure even if the provider call raises an unexpected error.
                result = record_api_failure(error, started_at)
            else:
                result = record_api_success(answer, input_tokens, output_tokens, started_at)

    input_tokens = result["input_tokens"]
    output_tokens = result["output_tokens"]
    return {
        **result,
        "question": question if isinstance(question, str) else None,
        "mode": mode,
        "intents": intents,
        "retrieved_kb_ids": [entry["id"] for entry in entries],
        "kb_entry_count": len(entries),
        "total_tokens": None if input_tokens is None or output_tokens is None else input_tokens + output_tokens,
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--mode", choices=MODE_RULES, default="strict", help="Answer policy (default: strict).")
    args = parser.parse_args()

    print(f"Brew Buddy improved ({args.mode} mode). Type exit to quit.")
    while True:
        try:
            question = input("Customer question: ")
        except EOFError:
            return 0
        if question.strip().casefold() == "exit":
            return 0

        result = answer_question(question, mode=args.mode)
        print(f"Answer: {result['answer']}")
        print(f"Status: {result['status']}")
        print(f"Selected knowledge-base entries: {result['kb_entry_count']}")
        for label, key in (("Input tokens", "input_tokens"), ("Output tokens", "output_tokens"),
                           ("Total tokens", "total_tokens")):
            tokens = result[key]
            print(f"{label}: {'unknown' if tokens is None else tokens}")
        print(f"Total response latency: {result['latency_s']:.3f} seconds")


if __name__ == "__main__":
    raise SystemExit(main())
