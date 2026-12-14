"""Generate a repeatable synthetic dataset for the internal support tool."""

import argparse
import csv
import json
from collections import Counter
from dataclasses import dataclass
from datetime import datetime, timedelta
from pathlib import Path
from random import Random
from tempfile import TemporaryDirectory


DATA_DIR = Path(__file__).resolve().parent / "data"
SAMPLE_ORDER_FIELDS = (
    "order_id", "customer_phone", "customer_name", "created_at", "status",
    "courier", "awb", "pincode", "items", "total",
)
ORDER_FIELDS = (*SAMPLE_ORDER_FIELDS, "shipped_at", "delivered_at")
TICKET_FIELDS = ("ticket_id", "customer_phone", "created_at", "channel", "message", "status")
OUTPUT_NAMES = ("orders.csv", "tickets.csv", "dataset_summary.json")
ORDER_SHARE = {"delivered": 55, "shipped": 25, "packed": 15, "returned": 5}
TICKET_SHARE = {"open": 60, "closed": 40}
COURIERS = ("Delhivery", "BlueDart", "DTDC", "XpressBees")
CHANNELS = ("whatsapp", "email")
PRODUCTS = {
    "Cold Brew 6-pack": 540, "Beans 250g": 399, "Instant Coffee": 249,
    "Hazelnut Cold Brew 6-pack": 570, "Dark Roast Beans 250g": 449, "Coffee Starter Combo": 799,
}
FIRST_NAMES = ("Aarav", "Aditi", "Anika", "Dev", "Diya", "Ishan", "Kabir", "Kavya",
               "Mehul", "Naina", "Neel", "Priya", "Riya", "Sana", "Tara", "Ved")
LAST_NAMES = ("Batra", "Desai", "Iyer", "Jain", "Khanna", "Menon", "Nair", "Rao",
              "Shah", "Singh", "Sood", "Verma")
PINCODES = ("110017", "400050", "560034", "600028", "411004", "700019", "500034", "380015")
MESSAGES = {
    "packed": (
        "My order is still showing packed. When will it ship?",
        "I need this soon. Could you check when it will leave the warehouse?",
        "Order abhi packed hai. Kab ship hoga?",
    ),
    "shipped": (
        "Where is my order?",
        "My coffee hasn't arrived yet.",
        "Could you share my tracking number?",
        "Why is my delivery taking so long?",
        "Mera order abhi tak nahi aaya.",
        "Tracking number mil sakta hai?",
        "Order kab deliver hoga?",
    ),
    "delivered": (
        "My order shows delivered but I haven't received it.",
        "I received the wrong product. Could you help?",
        "My package arrived damaged.",
        "Parcel mil gaya, par ek item missing hai.",
    ),
    "returned": (
        "Tracking shows my order was returned. What happens next?",
        "I need help with an order that went back to the sender.",
        "Order return dikh raha hai. Aage kya karun?",
    ),
}
SEVEN_DAYS = timedelta(days=7)


@dataclass(frozen=True)
class Config:
    seed: int = 42
    order_count: int = 1000
    customer_count: int = 300
    ticket_count: int = 200
    reference: datetime = datetime(2026, 12, 14, 12)


def parse_timestamp(value):
    """Read canonical ISO 8601 local time with seconds."""
    moment = datetime.fromisoformat(value)
    if moment.isoformat(timespec="seconds") != value or moment.tzinfo is not None:
        raise ValueError("Use YYYY-MM-DDTHH:MM:SS in Asia/Kolkata local time.")
    return moment


def parse_reference(value):
    return parse_timestamp(value + "T12:00:00" if len(value) == 10 else value)


def read_rows(path, fields):
    with path.open(encoding="utf-8-sig", newline="") as handle:
        reader = csv.DictReader(handle, strict=True)
        if reader.fieldnames != list(fields):
            raise ValueError(f"{path.name}: columns must be {', '.join(fields)}.")
        rows = []
        for row in reader:
            if None in row or None in row.values():
                raise ValueError(f"{path.name}: wrong number of fields near line {reader.line_num}.")
            rows.append(row)
        return rows


def read_samples(directory):
    return (read_rows(directory / "sample_orders.csv", SAMPLE_ORDER_FIELDS),
            read_rows(directory / "sample_tickets.csv", TICKET_FIELDS))


def split_counts(total, shares):
    """Round proportions while keeping the requested total exact."""
    counts = {key: total * share // 100 for key, share in shares.items()}
    priority = sorted(shares, key=lambda key: -(total * shares[key] % 100))
    for key in priority[:total - sum(counts.values())]:
        counts[key] += 1
    return counts


def check_config(config, sample_orders, sample_tickets):
    for field in ("seed", "order_count", "customer_count", "ticket_count"):
        value = getattr(config, field)
        if type(value) is not int or value < 0:
            raise ValueError(f"{field} must be a non-negative integer.")
    if not 29 <= config.customer_count <= 9_999_999:
        raise ValueError("Customer count must be between 29 and 9,999,999 for the scenario fixtures.")
    if config.order_count < config.customer_count + 2 or split_counts(config.order_count, ORDER_SHARE)["shipped"] < 33:
        raise ValueError("Order count must cover all customers, repeat orders, and at least 33 shipped rows.")
    ticket_targets = split_counts(config.ticket_count, TICKET_SHARE)
    if ticket_targets["open"] < 44 or ticket_targets["closed"] < 2:
        raise ValueError("Ticket count must allow at least 44 open and 2 closed tickets for the scenario fixtures.")
    if not isinstance(config.reference, datetime) or config.reference.tzinfo or config.reference.microsecond:
        raise ValueError("Reference timestamp must use local time with second precision.")
    if config.reference < max(parse_timestamp(row["created_at"]) for row in sample_orders + sample_tickets):
        raise ValueError("Reference timestamp may not be earlier than an original sample record.")


def order_key(row):
    return row["created_at"], row["order_id"]


def delayed_shipment(row, reference):
    return (row["status"] == "shipped" and bool(row["shipped_at"])
            and reference - parse_timestamp(row["shipped_at"]) > SEVEN_DAYS)


def open_ticket_counts(tickets):
    return Counter(row["customer_phone"] for row in tickets if row["status"] == "open")


def calculate_total(items):
    total = 0
    for item in items.split(" | "):
        product, separator, count = item.rpartition(" x")
        if not separator or product not in PRODUCTS or count not in {"1", "2", "3", "4"}:
            raise ValueError("items must use catalogue names and quantities from 1 through 4.")
        total += PRODUCTS[product] * int(count)
    return total


def make_customers(count, rng):
    return [
        (f"000{number:07d}", f"{rng.choice(FIRST_NAMES)} {rng.choice(LAST_NAMES)}", rng.choice(PINCODES))
        for number in range(1, count + 1)
    ]


def make_order(number, customer, status, timeline, rng):
    phone, name, pincode = customer
    created, shipped, delivered = timeline
    cart = rng.sample(list(PRODUCTS), rng.choices([1, 2, 3], weights=[75, 22, 3])[0])
    quantities = rng.choices([1, 2, 3, 4], weights=[70, 23, 6, 1], k=len(cart))
    items = " | ".join(f"{product} x{quantity}" for product, quantity in zip(cart, quantities))
    return {
        "order_id": f"SYN-DB{number:07d}", "customer_phone": phone, "customer_name": name,
        "created_at": created.isoformat(), "status": status,
        "courier": rng.choice(COURIERS) if shipped else "",
        "awb": f"TEST-AWB-{number:07d}" if shipped else "",
        "pincode": pincode, "items": items, "total": str(calculate_total(items)),
        "shipped_at": shipped.isoformat() if shipped else "",
        "delivered_at": delivered.isoformat() if delivered else "",
    }


def random_timeline(status, reference, rng):
    if status == "packed":
        return reference - timedelta(hours=rng.randint(2, 120)), None, None
    if status == "shipped":
        shipped = reference - timedelta(hours=rng.randint(2, 164))
        return shipped - timedelta(hours=rng.randint(3, 36)), shipped, None
    delivered = reference - timedelta(hours=rng.randint(2, 24 * 40))
    shipped = delivered - timedelta(hours=rng.randint(24, 144))
    created = shipped - timedelta(hours=rng.randint(3, 36))
    return created, shipped, delivered if status == "delivered" else None


def generate_orders(config, originals, customers, rng):
    ref = config.reference
    tie_time = ref - timedelta(days=5)
    exact = ref - SEVEN_DAYS
    late_delivery_start = ref - timedelta(days=13)
    # The first customer has two order statuses and a tie that must sort by ID.
    plans = [
        (customers[0], "packed", (tie_time, None, None)),
        (customers[0], "returned", (tie_time, tie_time + timedelta(hours=10), None)),
        (customers[20], "packed", (ref - timedelta(days=9), None, None)),
        (customers[21], "shipped", (exact - timedelta(hours=12), exact, None)),
        (customers[22], "delivered", (late_delivery_start - timedelta(days=1),
                                     late_delivery_start, late_delivery_start + timedelta(days=9))),
        (customers[23], "returned", random_timeline("returned", ref, rng)),
    ]
    orders = [{**row, "shipped_at": "", "delivered_at": ""} for row in originals]
    for number, (customer, status, timeline) in enumerate(plans, 1):
        orders.append(make_order(number, customer, status, timeline, rng))

    remaining = Counter(split_counts(config.order_count, ORDER_SHARE))
    remaining.subtract(row["status"] for row in orders)
    ages = [timedelta(days=6), SEVEN_DAYS + timedelta(seconds=1)]
    ages.extend(timedelta(days=rng.randint(8, 24), hours=rng.randint(0, 23)) for _ in range(29))
    pending = [("shipped", (ref - age - timedelta(hours=12), ref - age, None)) for age in ages]
    remaining["shipped"] -= len(ages)
    pending.extend((status, None) for status in remaining.elements())
    rng.shuffle(pending)

    pinned = {customer[0] for customer, _, _ in plans}
    unassigned = [customer for customer in customers if customer[0] not in pinned]
    rng.shuffle(unassigned)
    repeat_pool = [customer for customer in customers if customer[0] not in pinned]
    for index, (status, timeline) in enumerate(pending):
        customer = unassigned[index] if index < len(unassigned) else rng.choice(repeat_pool)
        number = index + len(plans) + 1
        orders.append(make_order(number, customer, status, timeline or random_timeline(status, ref, rng), rng))
    return sorted(orders, key=order_key, reverse=True)


def generate_tickets(config, originals, customers, orders, rng):
    latest = {}
    for row in orders:  # Already newest first, including the order-ID tiebreak.
        latest.setdefault(row["customer_phone"], row)

    phones = [customer[0] for customer in customers]
    plan = [(phones[0], "open")] + [(phone, "open") for phone in phones[:20] for _ in range(2)]
    plan.extend([(phones[24], "open"), (phones[24], "closed"), (phones[24], "closed")])
    remaining = Counter(split_counts(config.ticket_count, TICKET_SHARE))
    remaining.subtract(row["status"] for row in originals)
    remaining.subtract(status for _, status in plan)
    pool = phones[20:24] + phones[26:]  # Protect the three-ticket, one-open, and zero-open fixtures.
    plan.extend((rng.choice(pool), status) for status in remaining.elements())
    rng.shuffle(plan)

    tickets = list(originals)
    for number, (phone, status) in enumerate(plan, 1):
        order = latest[phone]
        event_time = parse_timestamp(order["delivered_at"] or order["shipped_at"] or order["created_at"])
        window = int((config.reference - event_time).total_seconds())
        created = event_time + timedelta(seconds=rng.randint(0, window))
        tickets.append({
            "ticket_id": f"SYN-T{number:07d}", "customer_phone": phone, "created_at": created.isoformat(),
            "channel": rng.choice(CHANNELS), "message": rng.choice(MESSAGES[order["status"]]), "status": status,
        })
    return sorted(tickets, key=lambda row: (row["created_at"], row["ticket_id"]), reverse=True)


def build_dataset(config, sample_orders, sample_tickets):
    check_config(config, sample_orders, sample_tickets)
    rng = Random(config.seed)
    original_customers = {row["customer_phone"] for row in sample_orders}
    customers = make_customers(config.customer_count - len(original_customers), rng)
    orders = generate_orders(config, sample_orders, customers, rng)
    return orders, generate_tickets(config, sample_tickets, customers, orders, rng)


def summarize(config, orders, tickets, sample_orders, sample_tickets):
    order_counts = Counter(row["customer_phone"] for row in orders)
    return {
        "synthetic": True, "random_seed": config.seed, "reference_timestamp": config.reference.isoformat(),
        "timezone": "Asia/Kolkata", "configured_counts": {
            "orders": config.order_count, "customers": config.customer_count, "tickets": config.ticket_count,
        },
        "total_orders": len(orders), "original_orders": len(sample_orders), "generated_orders": len(orders) - len(sample_orders),
        "unique_customers": len(order_counts), "customers_with_multiple_orders": sum(n > 1 for n in order_counts.values()),
        "order_status_distribution": dict(Counter(row["status"] for row in orders)),
        "courier_distribution": dict(Counter(row["courier"] or "not_assigned" for row in orders)),
        "total_order_value_inr": sum(int(row["total"]) for row in orders),
        "total_support_tickets": len(tickets), "original_tickets": len(sample_tickets),
        "generated_tickets": len(tickets) - len(sample_tickets),
        "ticket_status_distribution": dict(Counter(row["status"] for row in tickets)),
        "ticket_channel_distribution": dict(Counter(row["channel"] for row in tickets)),
        "customers_with_multiple_open_tickets": sum(n > 1 for n in open_ticket_counts(tickets).values()),
        "delayed_shipments": sum(delayed_shipment(row, config.reference) for row in orders),
        "unknown_shipment_timestamps": sum(row["status"] != "packed" and not row["shipped_at"] for row in orders),
        "shipped_orders_with_unknown_shipped_at": sum(row["status"] == "shipped" and not row["shipped_at"] for row in orders),
        "validation_status": "passed",
    }


def write_dataset(directory, config, *, force=False):
    # Import locally so the validator can share the CSV schema and calculation helpers.
    from validate_data import validate_records, verify_samples

    targets = [directory / name for name in OUTPUT_NAMES]
    if not force and any(path.exists() for path in targets):
        raise FileExistsError("A generated output already exists. Use --force to regenerate it.")
    sample_orders, sample_tickets = read_samples(directory)
    verify_samples(sample_orders, sample_tickets)
    orders, tickets = build_dataset(config, sample_orders, sample_tickets)
    validate_records(config, orders, tickets, sample_orders, sample_tickets)
    summary = summarize(config, orders, tickets, sample_orders, sample_tickets)

    # Stage every file first. Publish the summary last so it describes the completed dataset.
    with TemporaryDirectory(dir=directory) as temp:
        temp = Path(temp)
        for name, rows, fields in (("orders.csv", orders, ORDER_FIELDS), ("tickets.csv", tickets, TICKET_FIELDS)):
            with (temp / name).open("w", encoding="utf-8", newline="") as handle:
                writer = csv.DictWriter(handle, fields, lineterminator="\n")
                writer.writeheader()
                writer.writerows(rows)
        (temp / "dataset_summary.json").write_text(json.dumps(summary, indent=2, sort_keys=True) + "\n", encoding="utf-8", newline="\n")
        created = []
        try:
            for target in targets:
                source = temp / target.name
                if force:
                    source.replace(target)
                else:
                    with target.open("xb") as handle:
                        created.append(target)
                        handle.write(source.read_bytes())
        except OSError:
            for target in created:
                target.unlink()
            raise
    return summary


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--seed", type=int, default=Config.seed)
    parser.add_argument("--orders", type=int, default=Config.order_count)
    parser.add_argument("--customers", type=int, default=Config.customer_count)
    parser.add_argument("--tickets", type=int, default=Config.ticket_count)
    parser.add_argument("--reference", default=Config.reference.isoformat(), help="Local ISO date or timestamp. Dates use noon IST.")
    parser.add_argument("--force", action="store_true", help="Replace generated outputs only.")
    args = parser.parse_args()
    try:
        config = Config(args.seed, args.orders, args.customers, args.tickets, parse_reference(args.reference))
        summary = write_dataset(DATA_DIR, config, force=args.force)
    except (OSError, ValueError, csv.Error) as error:
        parser.exit(1, f"Generation failed: {error}\n")
    print(f"Generated {summary['total_orders']} orders and {summary['total_support_tickets']} tickets in {DATA_DIR}.")


if __name__ == "__main__":
    main()
