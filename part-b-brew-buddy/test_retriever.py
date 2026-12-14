"""Run local retrieval checks and print a report for each question."""

import unittest

from intent_detector import detect_intents
from retriever import MIN_SCORE, _normalize, retrieve_relevant_entries


CASES = [
    ("Storage", "My bottled cold brew has been opened. Should it go in the fridge?", ["kb-001"]),
    ("Storage", "What keeps whole coffee beans fresh once opened?", ["kb-001","kb-011"]),
    ("Storage", "Where do I store the instant coffee jar between uses?", ["kb-010"]),
    ("Hinglish", "Cold brew kholne ke baad kitne din chalegi?", ["kb-001"]),
    ("Brewing", "Which grind should I use in a cafetière if I want to avoid grit?", ["kb-006"]),
    ("Brewing", "What grind goes in a pour-over paper filter?", ["kb-007"]),
    ("Brewing", "Can you give me a cold brew recipe with the steeping time?", ["kb-002"]),
    ("Hinglish", "Instant coffee kaise banau with hot water?", ["kb-008"]),
    ("Product", "Which products do you sell?", ["kb-014"]),
    ("Product", "Where can I see the ingredients on a Daily Brew product?", ["kb-015"]),
    ("Caffeine", "How many mg of caffeine are in your instant coffee?", ["kb-005"]),
    ("Multi-entry", "If I drink a full bottle of cold brew with added water, does the caffeine amount change?", ["kb-012","kb-005"]),
    ("Multi-topic", "How should I store whole coffee beans, and how much caffeine is in instant coffee?", ["kb-001","kb-011","kb-005"]),
    ("Multi-topic", "Can I serve the bottled cold brew as it is and save some for later?", ["kb-001","kb-009","kb-014"]),
    ("Shipping", "How many business days before you dispatch orders?", ["kb-004"]),
    ("Delivery", "Does Daily Brew deliver to my area if I enter my pincode?", ["kb-018"]),
    ("Delivery", "What is the delivery window for a new order?", ["kb-004"]),
    ("Tracking", "Mera parcel abhi tak nahi aaya. Can you track it?", ["kb-004"]),
    ("Orders", "I put the wrong address on an order. What can I do?", ["kb-019"]),
    ("Complaint", "This is terrible service. A bottle arrived damaged!", ["kb-020"]),
    ("Offer", "How do I use a coupon code at checkout?", ["kb-016"]),
    ("Offer", "My promo code keeps getting rejected. What can I check?", ["kb-017"]),
    ("Medical", "Will caffeine interact with my heart medication?", ["kb-003"]),
    ("Medical and caffeine", "I am pregnant. How much caffeine is in a cold brew bottle?", ["kb-003", "kb-005"]),
    ("Hinglish safety", "BP ki dawai ke saath kofi pi sakte hain?", ["kb-003"]),
    ("Unsupported price", "What's the current price for a Daily Brew cold brew bottle?", []),
    ("Unsupported availability", "Is Daily Brew instant coffee in stock today?", []),
    ("Unsupported brew", "Can you show me how to brew with an AeroPress?", []),
    ("General coffee", "Why is my espresso sour even with freshly ground beans?", []),
    ("Off-topic", "What's the weather forecast tomorrow?", []),
    ("Ambiguous", "Can I keep it until tomorrow?", []),
    ("Misleading keywords", "What is the order of operations in algebra?", []),
    ("Misleading keywords", "What's brewing in the stock market?", []),
    ("Unsupported storage", "Can I freeze cold brew after opening?", []),
]


class RetrieverTests(unittest.TestCase):
    def test_customer_questions(self):
        for category, question, expected in CASES:
            with self.subTest(category=category, question=question):
                retrieved = retrieve_relevant_entries(question)
                actual = [entry["id"] for entry in retrieved]
                passed = set(actual) == set(expected)
                details = ", ".join(
                    f"{entry['id']} ({entry['topic']}, {entry['score']})"
                    for entry in retrieved
                ) or "none"
                print(f"{'PASS' if passed else 'FAIL'} [{category}] {question}", flush=True)
                print(f"  Intents: {', '.join(detect_intents(question))} | "
                      f"Retrieved: {details} | Expected: {', '.join(expected) or 'none'}", flush=True)
                self.assertCountEqual(actual, expected)
                self.assertTrue(all(entry["score"] >= MIN_SCORE for entry in retrieved))
                self.assertEqual(retrieved, sorted(retrieved, key=lambda entry: (-entry["score"], entry["id"])))

    def test_top_k_and_repeatability(self):
        question = "What keeps whole coffee beans fresh once opened?"
        full = retrieve_relevant_entries(question)
        self.assertEqual(len(full), 2)
        self.assertEqual(retrieve_relevant_entries(question, top_k=1), full[:1])
        self.assertEqual(retrieve_relevant_entries(question, top_k=0), [])
        self.assertEqual(retrieve_relevant_entries(question), full)
        self.assertEqual(retrieve_relevant_entries(""), [])
        self.assertTrue(all({"id", "topic", "text", "score"} <= entry.keys() for entry in full))

    def test_normalization(self):
        self.assertEqual(_normalize("No, DON'T wait 7 days; 12–16 hours?"),
                         "no not wait 7 day 12 16 hour")
        self.assertEqual(_normalize("KOFI nahi, kafeen kitne din?"),
                         "coffee not caffeine kitne day")


if __name__ == "__main__":
    unittest.main(verbosity=2)
