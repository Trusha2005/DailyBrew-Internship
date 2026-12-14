"""Validate the saved order and support-ticket datasets without changing them."""

import csv
import hashlib
import json
import re
import sys
from collections import Counter, defaultdict
from datetime import timedelta

from generate_data import (
    CHANNELS, COURIERS, DATA_DIR, MESSAGES, ORDER_FIELDS, ORDER_SHARE, SEVEN_DAYS,
    TICKET_FIELDS, TICKET_SHARE, Config, calculate_total, check_config, delayed_shipment,
    open_ticket_counts, order_key, parse_timestamp, read_rows, read_samples, split_counts, summarize,
)


# Fingerprints of the original field values read from the Part C assignment page.
SAMPLE_ORDER_HASH = "6677c35b5ea3232fc2c3ab67c2bee00a05ca40ca93d1d4eb8bc022f55d851040"
SAMPLE_TICKET_HASH = "4704038979754ca1f9899ca058c315de6239e3e4646b57e6ceeafbb87c5831d6"


def require(condition, message):
    if not condition:
        raise ValueError(message)


def verify_samples(orders, tickets):
    for name, rows, expected in (
        ("sample_orders.csv", orders, SAMPLE_ORDER_HASH),
        ("sample_tickets.csv", tickets, SAMPLE_TICKET_HASH),
    ):
        encoded = json.dumps(rows, sort_keys=True, separators=(",", ":")).encode("utf-8")
        require(hashlib.sha256(encoded).hexdigest() == expected, f"{name}: original assignment records changed.")


def unique(rows, field, *, allow_blanks=False):
    values = [row[field] for row in rows if not allow_blanks or row[field]]
    require(all(value.strip() for value in values), f"{field}: blank identifier.")
    require(len(values) == len(set(values)), f"{field}: duplicate identifier.")


def verify_original_rows(orders, tickets, original_orders, original_tickets):
    actual_orders = {row["order_id"]: row for row in orders}
    actual_tickets = {row["ticket_id"]: row for row in tickets}
    for original in original_orders:
        key = original["order_id"]
        require(actual_orders.get(key) == {**original, "shipped_at": "", "delivered_at": ""},
                f"{key}: original order or unknown timestamps changed.")
    for original in original_tickets:
        key = original["ticket_id"]
        require(actual_tickets.get(key) == original, f"{key}: original ticket changed.")


def timestamp(row, field, reference, key):
    try:
        value = parse_timestamp(row[field])
    except ValueError as error:
        raise ValueError(f"{key}: invalid {field}. {error}") from None
    require(value <= reference, f"{key}: {field} is after the reference time.")
    return value


def validate_orders(config, orders, original_orders):
    original_ids = {row["order_id"] for row in original_orders}
    by_customer = defaultdict(list)
    customer_names = {}
    lifecycle = {}
    for row in orders:
        key, status, phone = row["order_id"], row["status"], row["customer_phone"]
        is_original = key in original_ids
        require(status in ORDER_SHARE, f"{key}: invalid order status.")
        require(re.fullmatch(r"[0-9]{10}", phone), f"{key}: customer phone must have ten digits.")
        require(re.fullmatch(r"[0-9]{6}", row["pincode"]), f"{key}: pincode must have six digits.")
        if not is_original:
            require(re.fullmatch(r"SYN-DB[0-9]{7,}", key) and re.fullmatch(r"000[0-9]{7}", phone),
                    f"{key}: generated orders must use a synthetic order ID and test phone.")
        require(row["customer_name"].strip(), f"{key}: missing customer name.")
        name = customer_names.setdefault(phone, row["customer_name"])
        require(name == row["customer_name"], f"{key}: inconsistent name for customer {phone}.")
        by_customer[phone].append(row)

        created = timestamp(row, "created_at", config.reference, key)
        shipped = timestamp(row, "shipped_at", config.reference, key) if row["shipped_at"] else None
        delivered = timestamp(row, "delivered_at", config.reference, key) if row["delivered_at"] else None
        lifecycle[key] = (created, shipped, delivered)
        if status == "packed":
            require(not (shipped or delivered or row["courier"] or row["awb"]), f"{key}: packed order has shipping details.")
        else:
            require(row["courier"] in COURIERS and row["awb"], f"{key}: courier or AWB missing or invalid.")
            if not is_original:
                require(shipped is not None, f"{key}: shipment timestamp is required.")
                require(re.fullmatch(r"TEST-AWB-[0-9]{7,}", row["awb"]), f"{key}: generated AWB must use a test ID.")
                if status == "delivered":
                    require(delivered is not None, f"{key}: delivery timestamp is required.")
        if shipped:
            require(shipped >= created, f"{key}: shipment precedes order creation.")
        if delivered:
            require(shipped and delivered >= shipped and status in {"delivered", "returned"},
                    f"{key}: invalid delivery timestamp or status.")
        if not is_original:
            try:
                total = calculate_total(row["items"])
            except ValueError as error:
                raise ValueError(f"{key}: {error}") from None
            require(row["total"] == str(total), f"{key}: total does not match catalogue items.")
    return by_customer, lifecycle


def validate_tickets(config, tickets, original_tickets, by_customer, lifecycle):
    original_ids = {row["ticket_id"] for row in original_tickets}
    for row in tickets:
        key, phone = row["ticket_id"], row["customer_phone"]
        require(phone in by_customer, f"{key}: unknown customer reference.")
        require(row["channel"] in CHANNELS, f"{key}: invalid channel.")
        require(row["status"] in TICKET_SHARE, f"{key}: invalid ticket status.")
        require(row["message"].strip(), f"{key}: empty support message.")
        created = timestamp(row, "created_at", config.reference, key)
        order = next((item for item in by_customer[phone] if lifecycle[item["order_id"]][0] <= created), None)
        require(order is not None, f"{key}: ticket precedes the customer's first order.")
        if key not in original_ids:
            require(re.fullmatch(r"SYN-T[0-9]{7,}", key) and re.fullmatch(r"000[0-9]{7}", phone),
                    f"{key}: generated tickets must use a synthetic ID and test phone.")
            order_created, shipped, delivered = lifecycle[order["order_id"]]
            require(created >= (delivered or shipped or order_created), f"{key}: ticket precedes the latest known order milestone.")
            require(row["message"] in MESSAGES[order["status"]], f"{key}: message is inconsistent with the latest order.")


def validate_scenarios(config, orders, tickets, by_customer, lifecycle):
    ref = config.reference
    require(sum(delayed_shipment(row, ref) for row in orders) >= 30, "Expected at least 30 delayed shipments.")
    known_ages = {ref - lifecycle[row["order_id"]][1] for row in orders
                  if row["status"] == "shipped" and row["shipped_at"]}
    require({timedelta(days=6), SEVEN_DAYS, SEVEN_DAYS + timedelta(seconds=1)} <= known_ages,
            "Expected six-day, exactly seven-day, and seven-day-plus-one-second shipments.")
    require(any(row["status"] == "packed" and ref - lifecycle[row["order_id"]][0] > SEVEN_DAYS for row in orders),
            "Expected an older packed order.")
    require(any(row["status"] == "shipped" and not row["shipped_at"] for row in orders),
            "Expected a shipped original order with an unknown shipment time.")
    delivered_timelines = [lifecycle[row["order_id"]] for row in orders if row["status"] == "delivered"]
    require(any(shipped and delivered and delivered - shipped > SEVEN_DAYS for _, shipped, delivered in delivered_timelines),
            "Expected a delivery with transit longer than seven days.")

    opened = open_ticket_counts(tickets)
    closed = Counter(row["customer_phone"] for row in tickets if row["status"] == "closed")
    require(sum(count > 1 for count in opened.values()) >= 20, "Expected at least 20 customers with multiple open tickets.")
    require({0, 1, 2} <= {opened[phone] for phone in by_customer} and max(opened.values(), default=0) >= 3,
            "Expected customers with zero, one, two, and three or more open tickets.")
    require(any(count >= 2 and opened[phone] == 1 for phone, count in closed.items()),
            "Expected multiple closed tickets and exactly one open ticket for a customer.")
    require(any(len(rows) > 1 and opened[phone] > 1 for phone, rows in by_customer.items()),
            "Expected a customer with multiple orders and multiple open tickets.")
    require(any(len(rows) == 1 for rows in by_customer.values()), "Expected a customer with a single order.")
    require(any(len({row["status"] for row in rows}) > 1 for rows in by_customer.values()),
            "Expected a customer with orders in different statuses.")
    require({rows[0]["status"] for rows in by_customer.values()} == set(ORDER_SHARE),
            "Expected customers whose latest orders cover all four statuses.")
    require(any(len({row["created_at"] for row in rows}) < len(rows) for rows in by_customer.values()),
            "Expected at least one customer with two orders at the same creation time.")


def validate_records(config, orders, tickets, original_orders, original_tickets):
    check_config(config, original_orders, original_tickets)
    require(len(orders) == config.order_count, f"Expected {config.order_count} orders, found {len(orders)}.")
    require(len(tickets) == config.ticket_count, f"Expected {config.ticket_count} tickets, found {len(tickets)}.")
    unique(orders, "order_id")
    unique(orders, "awb", allow_blanks=True)
    unique(tickets, "ticket_id")
    verify_original_rows(orders, tickets, original_orders, original_tickets)
    require(orders == sorted(orders, key=order_key, reverse=True), "Orders must be sorted newest first, then by descending order ID.")
    by_customer, lifecycle = validate_orders(config, orders, original_orders)
    require(len(by_customer) == config.customer_count, f"Expected {config.customer_count} customers, found {len(by_customer)}.")
    validate_tickets(config, tickets, original_tickets, by_customer, lifecycle)
    require(Counter(row["status"] for row in orders) == split_counts(config.order_count, ORDER_SHARE),
            "Order status distribution does not match the configured proportions.")
    require(Counter(row["status"] for row in tickets) == split_counts(config.ticket_count, TICKET_SHARE),
            "Ticket status distribution does not match the configured proportions.")
    validate_scenarios(config, orders, tickets, by_customer, lifecycle)


def load_validated_dataset(directory):
    """Return the validated CSV rows and calculated summary from the same reads."""
    original_orders, original_tickets = read_samples(directory)
    verify_samples(original_orders, original_tickets)
    orders = read_rows(directory / "orders.csv", ORDER_FIELDS)
    tickets = read_rows(directory / "tickets.csv", TICKET_FIELDS)
    summary = json.loads((directory / "dataset_summary.json").read_text(encoding="utf-8"))
    try:
        counts = summary["configured_counts"]
        config = Config(summary["random_seed"], counts["orders"], counts["customers"], counts["tickets"],
                        parse_timestamp(summary["reference_timestamp"]))
    except (KeyError, TypeError) as error:
        raise ValueError("dataset_summary.json: invalid or missing configuration.") from error
    validate_records(config, orders, tickets, original_orders, original_tickets)
    actual = summarize(config, orders, tickets, original_orders, original_tickets)
    require(actual == summary, "dataset_summary.json: saved statistics do not match the CSV files.")
    return orders, tickets, actual


def validate_directory(directory):
    return load_validated_dataset(directory)[2]


def main():
    try:
        summary = validate_directory(DATA_DIR)
    except (OSError, ValueError, csv.Error) as error:
        print(f"Validation failed: {error}", file=sys.stderr)
        return 1
    print(f"Validation passed: {summary['total_orders']} orders, {summary['unique_customers']} customers, "
          f"{summary['total_support_tickets']} tickets, and all required scenarios.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
