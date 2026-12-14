# Sends the whole knowledge base for every question.
import argparse
import json
import time
from pathlib import Path

from llm_client import LLMError, call_llm


BASE_DIR = Path(__file__).resolve().parent
KB_DIR = BASE_DIR / "kb"
QUESTIONS_FILE = BASE_DIR / "eval" / "questions.txt"
RESULTS_FILE = BASE_DIR / "results_baseline.json"


def _read_kb():
    paths = sorted(path for path in KB_DIR.glob("*") if path.is_file())
    if not paths:
        raise ValueError(f"No knowledge-base files found in {KB_DIR}.")

    text = ""
    entry_count = 0
    for path in paths:
        contents = path.read_text(encoding="utf-8")
        try:
            entries = json.loads(contents)
        except json.JSONDecodeError as error:
            raise ValueError(f"Invalid JSON in {path.name}, line {error.lineno}: {error.msg}.") from None
        if not isinstance(entries, list):
            raise ValueError(f"{path.name} must contain a JSON array of knowledge-base entries.")
        entry_count += len(entries)
        text += contents + "\n"

    if entry_count == 0:
        raise ValueError("The knowledge-base files contain no entries.")
    return text, entry_count


def load_kb():
    """Return the full knowledge base as one string, in filename order."""
    text, _ = _read_kb()
    return text


SYSTEM_PROMPT = """You are Brew Buddy, the friendly assistant for Daily Brew coffee.
Answer ONLY using the knowledge base below. If the answer is not in it, say you are not sure and offer to connect the customer to the support team.
Never give medical advice.

KNOWLEDGE BASE:
{kb}
"""


def _answer_with_count(question):
    if not question.strip():
        raise ValueError("Enter a customer question before requesting an answer.")

    kb, entry_count = _read_kb()
    system = SYSTEM_PROMPT.format(kb=kb)
    start = time.perf_counter()
    text, tok_in, tok_out = call_llm(system, question)
    return {
        "question": question,
        "answer": text,
        "input_tokens": tok_in,
        "output_tokens": tok_out,
        "latency_s": round(time.perf_counter() - start, 2),
    }, entry_count


def answer(question):
    """Answer one question using the assignment's original result fields."""
    result, _ = _answer_with_count(question)
    return result


def main():
    parser = argparse.ArgumentParser(description="Run the Brew Buddy baseline.")
    parser.add_argument("--batch", action="store_true", help="Run eval/questions.txt and save JSON results.")
    args = parser.parse_args()

    try:
        if args.batch:
            questions = [
                line.strip()
                for line in QUESTIONS_FILE.read_text(encoding="utf-8").splitlines()
                if line.strip()
            ]
            results = [answer(question) for question in questions]
            RESULTS_FILE.write_text(json.dumps(results, indent=2, ensure_ascii=False), encoding="utf-8")
            print("done:", len(results), "questions")
            return 0

        print("Brew Buddy baseline. Type exit to quit.")
        while True:
            question = input("Customer question: ").strip()
            if question.lower() == "exit":
                return 0
            if not question:
                print("Enter a customer question or type exit.")
                continue

            result, entry_count = _answer_with_count(question)
            print(f"Answer: {result['answer']}")
            print(f"Knowledge-base entries included: {entry_count}")
            print(f"Input tokens: {result['input_tokens']}")
            print(f"Output tokens: {result['output_tokens']}")
            print(f"Total tokens: {result['input_tokens'] + result['output_tokens']}")
            print(f"Response latency: {result['latency_s']:.2f} seconds")
    except EOFError:
        return 0
    except (LLMError, OSError, ValueError) as error:
        print(f"Baseline failed: {error}")
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
