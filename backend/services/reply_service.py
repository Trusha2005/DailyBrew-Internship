"""Build editable replies from verified ticket and order fields."""

import re
from datetime import datetime, timedelta, timezone

from generate_data import delayed_shipment


IST = timezone(timedelta(hours=5, minutes=30))
COMPLAINT_PHRASES = {
    "refund_request": ("refund", "paise wapas", "money back"),
    "damaged_product": ("damaged", "broken", "leaking", "toota", "tuta", "phoota"),
    "wrong_product": ("wrong product", "wrong item", "instead of", "galat product", "galat item", "galat samaan"),
    "missing_delivery": ("haven t received", "have not received", "hasn t arrived", "never got",
                         "did not receive", "didn t receive", "not received", "abhi tak nahi aaya", "nahi mila"),
    "delivery_delay": ("late", "delay", "taking so long", "kab deliver", "abhi tak", "der ho"),
    "order_status": ("where is my order", "tracking", "order status", "order kahan", "awb"),
}
REVIEW_REPLIES = {
    "refund_request": "Our support team can review your refund request and explain the available next steps.",
    "damaged_product": "I'm sorry the product arrived damaged. Our support team can review what happened and discuss the next steps.",
    "wrong_product": "I'm sorry you received a different product. Our support team can compare what arrived with your order.",
}


def complaint_categories(message):
    normalized = " " + " ".join(re.findall(r"[a-z0-9]+", message.lower())) + " "
    return [category for category, phrases in COMPLAINT_PHRASES.items()
            if any(f" {phrase} " in normalized for phrase in phrases)]


def order_reply(order, missing_delivery, reference):
    order_id, status = order["order_id"], order["status"]
    if status == "packed":
        return f"Order {order_id} is packed. Shipment and tracking details are not available yet. Thank you for your patience."
    if status == "shipped":
        courier = f" with {order['courier']}" if order.get("courier") else ""
        date = date_text(order.get("shipped_at"))
        when = f" on {date}" if date else ""
        reply = f"Order {order_id} shipped{courier}{when}."
        if order.get("awb"):
            reply += f" You can use AWB {order['awb']} to check shipment information."
        else:
            reply += " A tracking number is not available in our records."
        if delayed_shipment(order, reference):
            reply += " I'm sorry the shipment is taking longer than expected."
        return reply
    if status == "delivered":
        date = date_text(order.get("delivered_at"))
        when = f" on {date}" if date else ""
        reply = f"Our records mark order {order_id} as delivered{when}."
        if missing_delivery:
            reply += " I understand you haven't received it despite that status. Our support team can investigate the discrepancy."
        return reply
    if status == "returned":
        return f"I'm sorry for the inconvenience. Order {order_id} is marked as returned. Our support team can review the return and discuss the available next steps."
    return None


def date_text(value):
    if not value:
        return None
    date = datetime.fromisoformat(value)
    return date.strftime("%d %b %Y").lstrip("0")


def generate_reply(ticket, *, reference=None):
    reference = reference or datetime.now(IST).replace(tzinfo=None)
    categories = complaint_categories(ticket["message"])
    complaint = categories[0] if categories else "general_complaint"
    name = (ticket.get("customer_name") or "").strip()
    warnings = list(ticket.get("warnings", []))
    order = None if ticket.get("requires_order_confirmation") else ticket.get("latest_order")
    body = order_reply(order, "missing_delivery" in categories, reference) if order else None
    template = order["status"] if body else "confirm_order"
    if not body:
        order = None
        body = "Could you share or confirm the order ID so our support team can check the right order?"
        if not warnings:
            warnings.append("The order or its status could not be verified. Review the draft before using it.")
    if complaint in REVIEW_REPLIES:
        warnings.append("Review the customer's request before making any commitment.")
        body += " " + REVIEW_REPLIES[complaint]
    if order and order["status"] == "delivered" and "missing_delivery" in categories:
        warnings.append("The customer reports non-delivery. Investigate the difference from the saved delivery status.")
    if not name:
        warnings.append("The customer name is unavailable. Check the recipient before using this draft.")

    greeting = f"Hi {name}," if name else "Hello,"
    subject = None
    text = f"{greeting} thanks for getting in touch. I understand your concern. {body}"
    if ticket["channel"] == "email":
        text = f"{greeting}\n\nThank you for contacting Daily Brew. I understand your concern. {body}\n\nKind regards,\nDaily Brew Support"
        subject = f"Daily Brew support for order {order['order_id']}" if order else "Following up on your Daily Brew support request"
    return {
        "ticket_id": ticket["ticket_id"], "customer_name": name, "channel": ticket["channel"],
        "order_id": order["order_id"] if order else None, "order_status": order["status"] if order else None,
        "order": order, "complaint_type": complaint, "suggested_reply": text, "suggested_subject": subject,
        "template_type": template, "requires_manual_review": bool(warnings), "warnings": warnings,
        "generation_method": "rule_based",
    }
