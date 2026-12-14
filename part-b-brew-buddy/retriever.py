"""Select relevant Brew Buddy knowledge-base entries without making API calls."""

import json
import re
from pathlib import Path

from intent_detector import detect_intents


KB_PATH = Path(__file__).resolve().parent / "kb" / "knowledge_base.json"
MIN_SCORE = 6
STOP_WORDS = set(
    "a an the and or i my me you your our it its this that these those is are was were "
    "be been do does did to of in on at for from with can could would should how what "
    "which when where please tell coffee daily brew hai hain mein me ka ki ke ko aur".split()
)
WORD_ALIASES = {
    "kofi": "coffee", "cafein": "caffeine", "caffein": "caffeine", "kafeen": "caffeine",
    "refrigerator": "fridge", "refrigerated": "fridge", "refrigerate": "fridge",
    "beans": "bean", "bottles": "bottle", "grounds": "ground", "orders": "order",
    "shipping": "ship", "shipped": "ship", "ships": "ship",
    "days": "day", "weeks": "week", "hours": "hour", "minutes": "minute",
    "din": "day", "ghante": "hour", "paani": "water",
    "cant": "cannot", "dont": "not", "nahi": "not", "nahin": "not",
    "emulsifier": "ingredient",
}

# Entities prevent, for example, instant coffee storage from matching bean storage.
ENTITY_PHRASES = {
    "cold_brew": ("cold brew",),
    "whole_beans": ("coffee bean", "whole bean", "whole coffee bean", "bag of bean"),
    "instant": ("instant coffee", "instant jar"),
    "french_press": ("french press", "cafetière", "cafetiere"),
    "pour_over": ("pour over",),
    "aeropress": ("aeropress", "aero press"),
    "moka_pot": ("moka pot", "moka express"),
    "espresso": ("espresso",),
    "milk_drinks": ("latte", "flat white", "cappuccino", "mocha"),
}

# Each rule needs both a customer clue and matching evidence in the KB text.
# Clues include synonyms and Hinglish. Evidence describes what's actually taught.
RULES = (
    (("storage",), ("store", "storage", "fridge", "fresh", "airtight", "after opening",
                     "once opened", "after i open", "stay good", "kitne day", "chalega",
                     "chalegi", "kaise rakhu", "save some for later", "reseal"),
     ("fridge", "airtight", "dry cupboard")),
    (("brewing",), ("how do i make", "how to make", "how can i make", "how do i brew",
                     "how to brew", "kaise bana", "kaise banau", "kaise banaye",
                     "french press", "pour over", "cafetiere", "cafetière", "brew recipe",
                     "recipe for cold brew", "brew at home", "brew ratio", "steep", "1 8", "grind",
                     "coarse", "medium ground", "plunger", "filter", "parts of water"),
     ("steep", "paper filter")),
    (("preparation",), ("how do i make", "how do i prepare", "how to prepare", "kaise bana",
                         "kaise banau", "kaise banaye", "dissolve", "stir", "hot instant coffee"),
     ("stir the instant coffee",)),
    (("preparation", "products"), ("ready to drink", "straight from", "drink it as it is",
                                    "drink it straight", "need to brew", "without equipment",
                                    "serve", "serving suggestion"),
     ("ready to drink", "straight from the bottle")),
    (("caffeine",), ("caffeine",), ("mg caffeine",)),
    (("caffeine",), ("over ice", "dilute", "dilution", "add water", "adding water", "added water",
                      "add milk", "adding milk", "added milk", "concentration", "ice change"),
     ("caffeine concentration",)),
    (("caffeine",), ("home brewed cup", "from whole bean", "coffee i brew",
                      "varies", "brewed from", "at home"),
     ("no fixed caffeine figure",)),
    (("products",), ("what do you sell", "do you sell", "product range", "which products",
                     "what kinds of coffee", "what types of coffee", "kya milta hai",
                     "what coffee do you offer"),
     ("offers bottled cold brew",)),
    (("products",), ("ingredients", "ingredient", "pack size", "label", "jar size", "emulsifier"),
     ("product label", "product listing")),
    (("orders",), ("when will my order ship", "when do you ship", "when will it ship", "ship time",
                   "dispatch", "ship after", "delivery take", "delivery time", "delivery window",
                   "deliver in", "how long for delivery", "kitne day mein deliver",
                   "delivery kitne day", "business day"),
     ("order ship", "delivery takes")),
    (("orders",), ("track", "tracking", "order status", "where is my order", "wheres my package",
                   "where is my parcel", "hasnt arrived", "has not arrived", "not aaya",
                   "not mila", "kidhar", "kahan", "awb", "late", "overdue", "still waiting"),
     ("for order status",)),
    (("shipping",), ("pin code", "pincode", "serviceable", "deliver to my area",
                     "deliver to my address", "delivery estimate"),
     ("pin code at checkout",)),
    (("orders",), ("wrong address", "incorrect address", "address galat", "change my address",
                   "change the address", "update my address", "change the delivery address",
                   "change my delivery address", "change delivery address"),
     ("change the delivery address",)),
    (("orders",), ("missing item", "item missing", "item is missing", "item was missing",
                   "item not mila", "damaged", "broken bottle", "bottle broke", "item missing hai"),
     ("item is missing or damaged",)),
    (("offers",), ("enter a code", "enter my promo code", "enter my coupon", "enter the code", "apply a promo code",
                   "use a coupon", "use my promo", "code at checkout", "promo code use",
                   "minimum order", "offer terms", "code expire", "expiry"),
     ("enter it at checkout",)),
    (("offers",), ("code not working", "code wont work", "code failed", "code does not apply",
                   "code doesnt apply", "code rejected", "code keeps getting rejected",
                   "code not lag", "promo code error", "coupon invalid"),
     ("promo code does not apply",)),
)

TOPIC_INTENTS = {
    "brewing": {"brewing"}, "preparation": {"brewing", "product_information"},
    "storage": {"storage"}, "caffeine": {"caffeine"}, "products": {"product_information"},
    "orders": {"order_tracking", "customer_complaint", "company_information"},
    "shipping": {"order_tracking", "company_information"}, "offers": {"company_information"},
}
PRODUCT_TOPICS = {"brewing", "preparation", "storage", "caffeine", "products"}


def _normalize(text: str) -> str:
    text = text.casefold().replace("’", "").replace("'", "")
    words = re.findall(r"[^\W_]+", text)
    return " ".join(WORD_ALIASES.get(word, word) for word in words)


def _matches(text, phrases):
    """Find contiguous phrases with word boundaries in normalized text."""
    return [phrase for phrase in phrases if f" {_normalize(phrase)} " in f" {text} "]


def _entities(text):
    return {name for name, phrases in ENTITY_PHRASES.items() if _matches(text, phrases)}


def _score_entry(entry, query_matches, question_words, question_entities, intents):
    topic = entry["topic"]
    text = _normalize(entry["text"])
    if topic == "health-safety":
        # Give the KB safety policy priority when the detector recognizes a cue.
        return 100 if "medical_safety" in intents else 0

    entry_entities = _entities(text)
    shared_entities = question_entities & entry_entities
    if topic in PRODUCT_TOPICS and question_entities and entry_entities and not shared_entities:
        return 0
    if topic == "storage" and (not question_entities or {"freeze", "freezer"} & question_words):
        return 0
    if topic == "brewing" and not question_entities:
        return 0
    if topic == "caffeine":
        if "caffeine" not in question_words and "caffeine" not in intents:
            return 0
        if "medical_safety" in intents and not {"much", "amount", "mg", "kitna", "kitni"} & question_words:
            return 0

    evidence = [
        clue
        for topics, clues, source_phrases in query_matches
        if topic in topics and _matches(text, source_phrases)
        for clue in clues
    ]
    if not evidence:
        return 0

    overlap = question_words & (set(text.split()) - STOP_WORDS)
    return (
        3  # KB topic plus matching evidence
        + 2  # a recognized keyword or synonym in the question
        + 2 * any(" " in clue for clue in evidence)
        + 3 * bool(shared_entities)
        + int(bool(TOPIC_INTENTS.get(topic, set()) & intents))
        + min(2, len(overlap))
    )


def retrieve_relevant_entries(question: str, top_k: int = 3, *, intents=None) -> list[dict]:
    """Return ranked KB records with a score, or an empty list for weak matches."""
    if top_k < 1:
        return []

    text = _normalize(question)
    question_words = set(text.split()) - STOP_WORDS
    question_entities = _entities(text)
    intents = set(detect_intents(question) if intents is None else intents)
    query_matches = []
    for topics, clues, source_phrases in RULES:
        matches = _matches(text, clues)
        if matches:
            query_matches.append((topics, matches, source_phrases))

    entries = json.loads(KB_PATH.read_text(encoding="utf-8"))
    results = []
    for entry in entries:
        score = _score_entry(entry, query_matches, question_words, question_entities, intents)
        if score >= MIN_SCORE:
            results.append({**entry, "score": score})

    results.sort(key=lambda entry: (-entry["score"], entry["id"]))
    return results[:top_k]
