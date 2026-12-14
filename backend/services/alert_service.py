"""Calculate live alert views from orders and tickets without storing alert rows."""

import json
from datetime import datetime, timedelta, timezone

from database import BASE_DIR
from backend.services.ticket_service import escape_like


DEMO_SOURCE = BASE_DIR / "data" / "dataset_summary.json"
IST = timezone(timedelta(hours=5, minutes=30))
DELAY_DAYS = 7
HIGH_DELAY_DAYS = 14
MIN_OPEN_TICKETS = 2
HIGH_OPEN_TICKETS = 3

DELAYED_CONDITION = """
    orders.status = 'shipped' AND orders.delivered_at IS NULL
    AND orders.shipped_at IS NOT NULL AND orders.shipped_at < :delay_cutoff
"""
UNKNOWN_CONDITION = "orders.status = 'shipped' AND orders.delivered_at IS NULL AND orders.shipped_at IS NULL"
CUSTOMER_FLAGS = """
    SELECT customer_phone,
        COUNT(CASE WHEN status = 'open' THEN 1 END) AS open_ticket_count,
        COUNT(CASE WHEN status = 'closed' THEN 1 END) AS closed_ticket_count,
        COUNT(*) AS total_ticket_count,
        MAX(CASE WHEN status = 'open' THEN created_at END) AS latest_open_ticket_at
    FROM support_tickets GROUP BY customer_phone
    HAVING open_ticket_count >= :minimum_open
"""


def resolve_reference(mode, reference_at=None):
    if mode == "current":
        return (reference_at or datetime.now(IST)).astimezone(IST)
    dataset = json.loads(DEMO_SOURCE.read_text(encoding="utf-8"))
    if dataset.get("timezone") != "Asia/Kolkata":
        raise ValueError("The demonstration clock requires Asia/Kolkata seed metadata.")
    return datetime.fromisoformat(dataset["reference_timestamp"]).replace(tzinfo=IST)


def cutoffs(reference):
    local = reference.astimezone(IST).replace(tzinfo=None)
    return {
        "delay_cutoff": (local - timedelta(days=DELAY_DAYS)).isoformat(),
        "high_cutoff": (local - timedelta(days=HIGH_DELAY_DAYS)).isoformat(),
    }


def alert_summary(connection, reference):
    order_counts = connection.execute(f"""
        SELECT
            (SELECT COUNT(*) FROM orders WHERE {DELAYED_CONDITION}) AS delayed_shipment_count,
            (SELECT COUNT(*) FROM orders WHERE {DELAYED_CONDITION}
                AND orders.shipped_at <= :high_cutoff) AS high_priority_shipment_count,
            (SELECT COUNT(*) FROM orders WHERE {UNKNOWN_CONDITION}) AS unknown_shipment_count
    """, cutoffs(reference)).fetchone()
    customer_counts = connection.execute(f"""
        SELECT COUNT(*) AS flagged_customer_count,
            COUNT(CASE WHEN open_ticket_count >= :high_open THEN 1 END) AS high_priority_customer_count
        FROM ({CUSTOMER_FLAGS})
    """, {"minimum_open": MIN_OPEN_TICKETS, "high_open": HIGH_OPEN_TICKETS}).fetchone()
    return {
        **dict(order_counts), **dict(customer_counts),
        "high_priority_count": order_counts["high_priority_shipment_count"] + customer_counts["high_priority_customer_count"],
        "delay_days": DELAY_DAYS, "high_delay_days": HIGH_DELAY_DAYS,
        "open_ticket_threshold": MIN_OPEN_TICKETS, "high_open_ticket_threshold": HIGH_OPEN_TICKETS,
    }


def add_search(conditions, params, query, columns):
    if query:
        terms = [f"{column} LIKE :search ESCAPE '!'" for column in columns]
        conditions.append("(" + " OR ".join(terms) + ")")
        params["search"] = f"%{escape_like(query)}%"


def paged_query(connection, *, source, columns, conditions, params, ordering, page, size):
    where = " WHERE " + " AND ".join(conditions) if conditions else ""
    total = connection.execute("SELECT COUNT(*) " + source + where, params).fetchone()[0]
    total_pages = (total + size - 1) // size
    rows = []
    if page <= total_pages:
        rows = connection.execute(f"SELECT {columns} {source} {where} ORDER BY {ordering} LIMIT :size OFFSET :offset",
                                  {**params, "size": size, "offset": (page - 1) * size}).fetchall()
    return rows, {"page": page, "page_size": size, "total_items": total, "total_pages": total_pages}


def shipment_page(connection, reference, page, size, query, sort, priority=None, *, unknown=False):
    params = {} if unknown else cutoffs(reference)
    conditions = [UNKNOWN_CONDITION if unknown else DELAYED_CONDITION]
    if priority == "high":
        conditions.append("orders.shipped_at <= :high_cutoff")
    if priority == "medium":
        conditions.append("orders.shipped_at > :high_cutoff")
    add_search(conditions, params, query, ("order_id", "customer_name", "orders.customer_phone", "awb"))
    date = "created_at" if unknown else "shipped_at"
    direction = "ASC" if sort == "asc" else "DESC"
    rows, pagination = paged_query(
        connection, source="FROM orders JOIN customers USING (customer_phone)",
        columns="orders.*, customers.customer_name", conditions=conditions, params=params,
        ordering=f"orders.{date} {direction}, orders.order_id ASC", page=page, size=size,
    )
    items = []
    for row in rows:
        item = dict(row)
        if unknown:
            item.update(priority="unknown", reason="Shipment timestamp unavailable.")
        else:
            shipped = datetime.fromisoformat(row["shipped_at"]).replace(tzinfo=IST)
            elapsed = (reference - shipped).total_seconds()
            item.update(
                shipment_age_seconds=elapsed,
                seconds_beyond_threshold=elapsed - timedelta(days=DELAY_DAYS).total_seconds(),
                priority="high" if elapsed >= timedelta(days=HIGH_DELAY_DAYS).total_seconds() else "medium",
                reason=f"Shipped more than {DELAY_DAYS} days ago and still undelivered.",
            )
        items.append(item)
    return {**pagination, "items": items}


def customer_flag_page(connection, page, size, query, sort, priority):
    params = {"minimum_open": MIN_OPEN_TICKETS, "high_open": HIGH_OPEN_TICKETS}
    conditions = []
    if priority == "high":
        conditions.append("flags.open_ticket_count >= :high_open")
    if priority == "medium":
        conditions.append("flags.open_ticket_count < :high_open")
    add_search(conditions, params, query, ("customers.customer_name", "flags.customer_phone"))
    direction = "ASC" if sort == "asc" else "DESC"
    rows, pagination = paged_query(
        connection, source=f"FROM ({CUSTOMER_FLAGS}) AS flags JOIN customers USING (customer_phone)",
        columns="flags.*, customers.customer_name",
        conditions=conditions, params=params, page=page, size=size,
        ordering=f"flags.open_ticket_count {direction}, flags.latest_open_ticket_at {direction}, flags.customer_phone ASC",
    )
    if not rows:
        return {**pagination, "items": []}

    # Fetch page associations in two batches rather than issuing queries per customer.
    phones = [row["customer_phone"] for row in rows]
    ticket_ids = {phone: [] for phone in phones}
    placeholders = ", ".join("?" for _ in phones)
    for ticket in connection.execute(f"""
        SELECT customer_phone, ticket_id FROM support_tickets
        WHERE status = 'open' AND customer_phone IN ({placeholders})
        ORDER BY customer_phone, created_at DESC, ticket_id DESC
    """, phones):
        ticket_ids[ticket["customer_phone"]].append(ticket["ticket_id"])

    latest = {row["customer_phone"]: dict(row) for row in connection.execute(f"""
        SELECT orders.* FROM customers
        JOIN orders ON orders.order_id = (
            SELECT recent.order_id FROM orders AS recent
            WHERE recent.customer_phone = customers.customer_phone
            ORDER BY recent.created_at DESC, recent.order_id DESC LIMIT 1
        )
        WHERE customers.customer_phone IN ({placeholders})
    """, phones)}
    items = []
    for row in rows:
        item = dict(row)
        item["latest_order"] = latest.get(item["customer_phone"])
        item["open_ticket_ids"] = ticket_ids[item["customer_phone"]]
        item["priority"] = "high" if item["open_ticket_count"] >= HIGH_OPEN_TICKETS else "medium"
        item["reason"] = f"{item['open_ticket_count']} open support tickets for this customer."
        items.append(item)
    return {**pagination, "items": items}
