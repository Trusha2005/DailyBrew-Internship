"""Find likely customer intents using local English and Hinglish clues."""

import re


# Order matters. The first match is the primary hint, and the rest are retained.
INTENT_PATTERNS = {
    "medical_safety": (
        r"\b(pregnan\w*|garbhavati|garbhwati|breastfeed\w*|doctor|dawai|dava|"
        r"medication\w*|medicines?|blood pressure|high bp|bp ki|heart (condition|problem|disease|rate)|diabetes)\b"
    ),
    "customer_complaint": (
        r"\b(damaged|broken bottle|refund|unacceptable|terrible service|"
        r"missing (item|product)|(?:item|product) (?:is |was )?missing|wrong item|"
        r"(?:item|product) (?:nahi|nahin) mila|kya service|so frustrated)\b"
    ),
    "order_tracking": (
        r"\b(track(?:ing)? (?:my |the )?(?:order|parcel|package|shipment)|"
        r"(?:where is|wheres) (?:my|the) (?:order|parcel|package)|"
        r"order (?:status|number|id)|awb|"
        r"(?:my|mera|mera wala) (?:order|parcel|package)\b.{0,45}"
        r"\b(?:arriv\w*|deliver\w*|ship\w*|late|stuck|kahan|kidhar|kab|nahi|nahin)|"
        r"(?:order|parcel|package)\b.{0,24}\b(?:kahan|kidhar|nahi aaya|nahin aaya|hasnt arrived|wheres?)|"
        r"change (?:the |my )?delivery address)\b"
    ),
    "caffeine": r"\b(caffeine|caffein|cafein|decaf|decaffeinated|kafeen)\b",
    "storage": (
        r"\b(store|storage|refrigerat\w*|fridge|freeze|shelf life|airtight|"
        r"(?:stay|stays) fresh|keep\b.{0,35}\bfresh|last after opening|after i open|once opened|save (?:some|it) for later|"
        r"(?:kitne|kitni) din|chalega|chalegi|kaise rakhu|kahan rakh\w*)\b"
    ),
    "brewing": (
        r"\b(french press|pour over|aeropress|aero press|moka pot|steep\w*|"
        r"grind\w*|brew\w*|extract\w*|plunger|"
        r"(?:how (?:do i|to) (?:make|prepare))|kaise bana\w*|banane ka)\b"
    ),
    "product_information": (
        r"\b(ingredient\w*|ready to drink|pack size|available|in stock|stock me|"
        r"jar size|product range|do you sell|kis size|kya milta hai|which (?:products|flavou?rs))\b"
    ),
    "company_information": (
        r"\b(promo code|coupon code|discount|offer|shipping fee|shipping cost|"
        r"return policy|refund policy|delivery (?:time|fee|window|charge|(?:usually |typically )?take)|"
        r"kitne ka|kitna paisa|current price|pin code|pincode|business days)\b"
    ),
    "off_topic": r"\b(ipl|cricket score|football score|weather forecast|stock market|movie tickets)\b",
}

COFFEE_CONTEXT = re.compile(
    r"\b(coffee|kofi|cold brew|caffeine|espresso|latte|cappuccino|flat white|"
    r"mocha|arabica|robusta|french press|pour over|aero ?press|moka pot)\b"
)
BRAND_CONTEXT = re.compile(r"\bdaily brew\b")
CONTEXT_NEEDED = {"storage", "brewing", "product_information"}


def detect_intents(question: str) -> list[str]:
    """Return ordered intent hints, with medical safety first when detected."""
    # Normalize spelling case, punctuation, hyphens, and apostrophe variants.
    normalized = question.casefold().replace("’", "").replace("'", "")
    normalized = " ".join(re.findall(r"\w+", normalized))
    has_coffee = bool(COFFEE_CONTEXT.search(normalized))
    has_brand = bool(BRAND_CONTEXT.search(normalized))

    # These names contain "brew" even in questions about price or storage.
    topic_text = re.sub(r"\b(daily brew|cold brew)\b", "coffee", normalized)
    intents = []
    for intent, pattern in INTENT_PATTERNS.items():
        if intent in CONTEXT_NEEDED and not (has_coffee or has_brand):
            continue
        text = topic_text if intent == "brewing" else normalized
        if re.search(pattern, text):
            intents.append(intent)

    if intents:
        return intents
    if has_brand:
        return ["company_information"]
    if has_coffee:
        return ["general_coffee"]
    return ["unknown"]
