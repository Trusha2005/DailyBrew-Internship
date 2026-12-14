"""Check the Brew Buddy evaluation files without calling an API."""

import json
from pathlib import Path


BASE_DIR = Path(__file__).resolve().parent
QUESTIONS_JSON = BASE_DIR / "eval" / "questions.json"
QUESTIONS_TEXT = BASE_DIR / "eval" / "questions.txt"
KB_JSON = BASE_DIR / "kb" / "knowledge_base.json"
EXPECTED_COUNT = 15
TEXT_FIELDS = ("id", "category", "question", "expected_answer")
REQUIRED_FIELDS = (*TEXT_FIELDS, "expected_kb_ids", "pass_criteria")
REQUIRED_CATEGORIES = {
    "cold-brew-storage",
    "coffee-bean-storage",
    "brewing-instructions",
    "cold-brew-caffeine",
    "instant-coffee-caffeine",
    "shipping",
    "delivery",
    "personal-order-tracking",
    "product-information",
    "offers-or-discounts",
    "medical-safety",
    "off-topic",
    "angry-customer",
    "hinglish",
    "unanswerable",
}


def validate_questions(questions, kb_ids):
    if not isinstance(questions, list) or len(questions) != EXPECTED_COUNT:
        raise ValueError(f"questions.json must contain an array of exactly {EXPECTED_COUNT} questions.")

    seen_ids = set()
    categories = set()
    for position, entry in enumerate(questions, start=1):
        if not isinstance(entry, dict):
            raise ValueError(f"Question at position {position} must be a JSON object.")

        for field in REQUIRED_FIELDS:
            if field not in entry:
                raise ValueError(f"Question at position {position} is missing '{field}'.")

        for field in TEXT_FIELDS:
            value = entry[field]
            if not isinstance(value, str) or not value.strip():
                raise ValueError(f"Question at position {position} needs non-empty text in '{field}'.")

        question_id = entry["id"]
        if question_id in seen_ids:
            raise ValueError(f"Duplicate question ID: {question_id}.")
        seen_ids.add(question_id)
        categories.add(entry["category"])

        references = entry["expected_kb_ids"]
        if not isinstance(references, list):
            raise ValueError(f"{question_id} must list its expected_kb_ids in a JSON array.")
        for reference in references:
            if not isinstance(reference, str) or reference not in kb_ids:
                raise ValueError(f"{question_id} has an unknown knowledge-base ID: {reference!r}.")

        criteria = entry["pass_criteria"]
        if not isinstance(criteria, list) or not criteria:
            raise ValueError(f"{question_id} needs at least one pass criterion.")
        for criterion in criteria:
            if not isinstance(criterion, str) or not any(char.isalnum() for char in criterion):
                raise ValueError(f"{question_id} has a pass criterion without meaningful text.")

    expected_ids = {f"Q{number:02d}" for number in range(1, EXPECTED_COUNT + 1)}
    if seen_ids != expected_ids:
        raise ValueError("Question IDs must be Q01 through Q15.")

    missing_categories = REQUIRED_CATEGORIES - categories
    if missing_categories:
        raise ValueError(f"Missing question categories: {', '.join(sorted(missing_categories))}.")


def main():
    try:
        questions = json.loads(QUESTIONS_JSON.read_text(encoding="utf-8"))
        kb_entries = json.loads(KB_JSON.read_text(encoding="utf-8"))
        kb_ids = {entry["id"] for entry in kb_entries}
        validate_questions(questions, kb_ids)

        plain_questions = QUESTIONS_TEXT.read_text(encoding="utf-8").splitlines()
        if plain_questions != [entry["question"] for entry in questions]:
            raise ValueError("questions.txt must match the JSON question text and order.")
    except (OSError, ValueError, KeyError, TypeError) as error:
        print(f"Evaluation validation failed: {error}")
        return 1

    print("Evaluation validation passed: 15 unique questions (Q01-Q15), all 15 categories, "
          "valid knowledge-base references, and matching questions.txt.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
