"""Validate the structure of the Brew Buddy knowledge base."""

import json
from pathlib import Path


KB_PATH = Path(__file__).resolve().parent / "kb" / "knowledge_base.json"
EXPECTED_COUNT = 20
REQUIRED_FIELDS = ("id", "topic", "text")


def check_entries(entries):
    """Return individual checks so the CLI and admin API report the same rules."""
    array = isinstance(entries, list)
    objects = array and all(isinstance(entry, dict) for entry in entries)
    required = objects and all(all(field in entry for field in REQUIRED_FIELDS) for entry in entries)

    def nonempty(value):
        return isinstance(value, str) and bool(value.strip())

    ids = [entry["id"] for entry in entries] if required else []
    valid_ids = required and all(nonempty(value) for value in ids)
    expected_ids = {f"kb-{number:03d}" for number in range(1, EXPECTED_COUNT + 1)}
    return {
        "json_structure": objects,
        "required_fields": required,
        "unique_ids": valid_ids and len(set(ids)) == len(ids),
        "nonempty_topics": required and all(nonempty(entry["topic"]) for entry in entries),
        "nonempty_text": required and all(nonempty(entry["text"]) for entry in entries),
        "nonempty_values": required and all(nonempty(value) for entry in entries for value in entry.values()),
        "expected_ids": valid_ids and set(ids) == expected_ids and len(entries) == EXPECTED_COUNT,
    }


def main():
    try:
        entries = json.loads(KB_PATH.read_text(encoding="utf-8"))
    except (OSError, ValueError) as error:
        print(f"Validation failed: could not read the knowledge base: {error}")
        return 1

    failed = [name.replace("_", " ") for name, passed in check_entries(entries).items() if not passed]
    if failed:
        print(f"Validation failed: {', '.join(failed)}.")
        return 1

    print(f"Validation passed: {EXPECTED_COUNT} entries with unique IDs from kb-001 to kb-020.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
