"""Exercise the local intent detector with no network or credentials."""

import unittest

from intent_detector import detect_intents


class IntentDetectorTests(unittest.TestCase):
    def test_customer_questions(self):
        cases = [
            ("Are there any Daily Brew offers this week?", ["company_information"]),
            ("How long does delivery usually take?", ["company_information"]),
            ("How long does delivery take?", ["company_information"]),
            ("Can I find ingredients for your instant coffee jar?", ["product_information"]),
            ("Do you sell whole coffee beans?", ["product_information"]),
            ("How do I make coffee with a French press?", ["brewing"]),
            ("What grind works in a pour-over?", ["brewing"]),
            ("Kofi kaise banau?", ["brewing"]),
            ("How can I keep my coffee beans fresh once opened?", ["storage"]),
            ("Cold brew fridge mein kitne din chalega?", ["storage"]),
            ("How much caffeine is in one serving?", ["caffeine"]),
            ("Is the Daily Brew espresso decaf?", ["caffeine"]),
            ("Where's my package?", ["order_tracking"]),
            ("Mera order abhi tak nahi aaya.", ["order_tracking"]),
            ("Parcel kidhar hai?", ["order_tracking"]),
            ("An item is missing from my box and I'm frustrated.", ["customer_complaint"]),
            ("Mere order mein item nahi mila. Kya service hai!", ["customer_complaint"]),
            ("Caffeine during pregnancy?", ["medical_safety", "caffeine"]),
            ("BP ki dawai ke saath coffee pi sakte hain?", ["medical_safety"]),
            ("With a heart condition, where is my order and is the coffee decaf?",
             ["medical_safety", "order_tracking", "caffeine"]),
            ("Store the cold brew in the fridge or brew fresh coffee?", ["storage", "brewing"]),
            ("What ingredients are in Daily Brew, and is there a promo code?",
             ["product_information", "company_information"]),
            ("My package arrived with a broken bottle. Can you track my order?",
             ["customer_complaint", "order_tracking"]),
            ("Flat white aur latte mein kya farq hai?", ["general_coffee"]),
            ("Tell me about Arabica and Robusta.", ["general_coffee"]),
            ("Any chance of rain in the weather forecast?", ["off_topic"]),
            ("What is the cricket score, and how much caffeine is in this?",
             ["caffeine", "off_topic"]),
            ("How much is it?", ["unknown"]),
            ("Can I keep it overnight?", ["unknown"]),
            ("In what order should I solve these equations?", ["unknown"]),
            ("Will pressure rise while I brew espresso?", ["brewing"]),
            ("Where is the nearest bookstore?", ["unknown"]),
            ("How do I make green beans?", ["unknown"]),
            ("What is Daily Brew?", ["company_information"]),
            ("Cold brew?", ["general_coffee"]),
            ("   ?!  ", ["unknown"]),
        ]
        for question, expected in cases:
            with self.subTest(question=question):
                self.assertEqual(detect_intents(question), expected)


if __name__ == "__main__":
    unittest.main(verbosity=2)
