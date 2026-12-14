"""Indexed ticket reads and compact, transactional status changes."""

import re


TICKETS_WITH_CUSTOMERS = """
    SELECT support_tickets.*, customers.customer_name
    FROM support_tickets JOIN customers USING (customer_phone)
"""
# Standard assignment IDs, plus explicitly labelled custom IDs.
REFERENCE_PATTERN = re.compile(
    r"\b(?:SYN-DB\d+|DB\d+)\b|\border\s*#\s*([A-Za-z0-9][A-Za-z0-9_-]{0,63})"
    r"|\border\s*(?:id|number)\s*[:#]\s*([A-Za-z0-9][A-Za-z0-9_-]{0,63})"
    r"|\border\s+(?:id|number)\s+((?=[A-Za-z0-9_-]*\d)[A-Za-z0-9][A-Za-z0-9_-]{0,63})\b",
    re.IGNORECASE,
)


def escape_like(value):
    return value.replace("!", "!!").replace("%", "!%").replace("_", "!_")


def list_tickets(connection, page, page_size, status, channel, query, sort, *, customer_phone=None):
    conditions, parameters = [], []
    if status:
        conditions.append("support_tickets.status = ?")
        parameters.append(status)
    if channel:
        conditions.append("support_tickets.channel = ?")
        parameters.append(channel)
    if customer_phone:
        conditions.append("support_tickets.customer_phone = ?")
        parameters.append(customer_phone)
    if query:
        columns = ("ticket_id", "customer_name", "customer_phone", "message")
        conditions.append("(" + " OR ".join(f"{column} LIKE ? ESCAPE '!'" for column in columns) + ")")
        parameters.extend([f"%{escape_like(query)}%"] * len(columns))

    where = " WHERE " + " AND ".join(conditions) if conditions else ""
    total = connection.execute(
        "SELECT COUNT(*) FROM support_tickets JOIN customers USING (customer_phone)" + where, parameters
    ).fetchone()[0]
    direction = "ASC" if sort == "asc" else "DESC"
    pages = (total + page_size - 1) // page_size
    rows = []
    if page <= pages:
        rows = connection.execute(
            TICKETS_WITH_CUSTOMERS + where
            + f" ORDER BY support_tickets.created_at {direction}, ticket_id {direction} LIMIT ? OFFSET ?",
            (*parameters, page_size, (page - 1) * page_size),
        ).fetchall()
    return {"items": [dict(row) for row in rows], "page": page, "page_size": page_size,
            "total_items": total, "total_pages": pages}


def ticket_summary(connection):
    row = connection.execute("""
        SELECT COUNT(*) AS total_tickets,
            COUNT(CASE WHEN status = 'open' THEN 1 END) AS open_tickets,
            COUNT(CASE WHEN status = 'closed' THEN 1 END) AS closed_tickets,
            COUNT(CASE WHEN channel = 'whatsapp' THEN 1 END) AS whatsapp_tickets,
            COUNT(CASE WHEN channel = 'email' THEN 1 END) AS email_tickets
        FROM support_tickets
    """).fetchone()
    percent = round(100 * row["closed_tickets"] / row["total_tickets"], 2) if row["total_tickets"] else 0
    return {**dict(row), "closed_ticket_percentage": percent}


def ticket_details(connection, ticket_id):
    ticket = connection.execute(TICKETS_WITH_CUSTOMERS + " WHERE ticket_id = ?", (ticket_id,)).fetchone()
    if ticket is None:
        return None
    phone = ticket["customer_phone"]
    # Same customer-history ordering as Order Management, without fetching every order.
    latest = connection.execute("""
        SELECT * FROM orders WHERE customer_phone = ?
        ORDER BY created_at DESC, order_id COLLATE NOCASE DESC LIMIT 1
    """, (phone,)).fetchone()
    count = connection.execute("SELECT COUNT(*) FROM orders WHERE customer_phone = ?", (phone,)).fetchone()[0]
    references = {next((part for part in match.groups() if part), match.group()).upper()
                  for match in REFERENCE_PATTERN.finditer(ticket["message"])}
    mismatch = bool(latest and references - {latest["order_id"].upper()})
    warnings = []
    if mismatch:
        warnings.append("The complaint mentions an order ID different from the latest order. Confirm the order before replying.")
    if not latest:
        warnings.append("This customer has no saved order history. Confirm the order before replying.")
    return {**dict(ticket), "latest_order": dict(latest) if latest else None, "customer_order_count": count,
            "warnings": warnings, "requires_order_confirmation": mismatch}


def update_status(connection, ticket_id, status):
    with connection:
        row = connection.execute(
            "UPDATE support_tickets SET status = ? WHERE ticket_id = ? RETURNING ticket_id, status",
            (status, ticket_id),
        ).fetchone()
    return dict(row) if row else None
