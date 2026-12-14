"""Read orders and customer history using parameterized SQLite queries."""

import re
from decimal import Decimal, ROUND_HALF_UP

from database import CUSTOMER_BY_PHONE, CUSTOMER_HISTORY, ORDER_BY_AWB, ORDER_BY_ID

from backend.order_schemas import OrderStatus, SearchType, SortBy, SortOrder


LOOKUPS = {"phone": CUSTOMER_BY_PHONE, "order_id": ORDER_BY_ID, "awb": ORDER_BY_AWB}
PHONE_PATTERN = re.compile(r"[0-9]{10}")
IDENTIFIER_PATTERN = re.compile(r"[A-Za-z0-9][A-Za-z0-9_-]{0,63}")
SORT_COLUMNS = {"created_at": "created_at", "order_id": "order_id", "total": "total"}
SORT_DIRECTIONS = {"asc": "ASC", "desc": "DESC"}


class AmbiguousOrderSearch(ValueError):
    pass


def clean_identifier(value, *, phone=False):
    value = value.strip()
    pattern = PHONE_PATTERN if phone else IDENTIFIER_PATTERN
    if not pattern.fullmatch(value):
        raise ValueError("Enter a 10-digit phone number." if phone else "Enter a valid order ID or AWB.")
    return value


def customer_history(connection, phone):
    customer = connection.execute(CUSTOMER_BY_PHONE, (phone,)).fetchone()
    if customer is None:
        return None
    orders = [dict(row) for row in connection.execute(CUSTOMER_HISTORY, (phone,))]
    return {
        "customer": dict(customer), "latest_order": orders[0] if orders else None,
        "total_orders": len(orders), "orders": orders,
    }


def search(connection, query, search_type: SearchType):
    query = clean_identifier(query, phone=search_type == "phone")
    candidates = tuple(LOOKUPS) if search_type == "auto" else (search_type,)
    matches = []
    for field in candidates:
        if field == "phone" and not PHONE_PATTERN.fullmatch(query):
            continue
        row = connection.execute(LOOKUPS[field], (query,)).fetchone()
        if row is not None:
            matches.append((field, row))

    if len(matches) > 1:
        raise AmbiguousOrderSearch("This value matches multiple identifier types. Choose phone, order ID, or AWB.")
    if not matches:
        return None
    field, match = matches[0]
    history = customer_history(connection, match["customer_phone"])
    return {
        **history, "search_query": query, "search_type": field,
        "matched_order": None if field == "phone" else dict(match),
    }


def order_details(connection, order_id):
    row = connection.execute("""
        SELECT orders.*, customers.customer_name
        FROM orders JOIN customers USING (customer_phone)
        WHERE orders.order_id COLLATE NOCASE = ?
    """, (order_id,)).fetchone()
    return dict(row) if row is not None else None


def list_orders(connection, page, page_size, status: OrderStatus | None, sort_by: SortBy, sort_order: SortOrder):
    where, params = (" WHERE status = ?", (status,)) if status else ("", ())
    total = connection.execute("SELECT COUNT(*) FROM orders" + where, params).fetchone()[0]
    pages = (total + page_size - 1) // page_size
    items = []
    if page <= pages:
        column, direction = SORT_COLUMNS[sort_by], SORT_DIRECTIONS[sort_order]
        # Identifier text comes from fixed allowlists. User values stay in parameters.
        ordering = f"{column} {direction}"
        if sort_by != "order_id":
            ordering += f", order_id {direction}"
        sql = f"""
            SELECT orders.*, customers.customer_name
            FROM orders JOIN customers USING (customer_phone)
            {where} ORDER BY {ordering} LIMIT ? OFFSET ?
        """
        items = [dict(row) for row in connection.execute(sql, (*params, page_size, (page - 1) * page_size))]
    return {"items": items, "page": page, "page_size": page_size, "total_items": total, "total_pages": pages}


def order_summary(connection):
    totals = connection.execute("""
        SELECT COUNT(*) AS total_orders, COALESCE(SUM(total), 0) AS total_order_value,
            COUNT(CASE WHEN status = 'packed' THEN 1 END) AS packed,
            COUNT(CASE WHEN status = 'shipped' THEN 1 END) AS shipped,
            COUNT(CASE WHEN status = 'delivered' THEN 1 END) AS delivered,
            COUNT(CASE WHEN status = 'returned' THEN 1 END) AS returned
        FROM orders
    """).fetchone()
    count, value = totals["total_orders"], totals["total_order_value"]
    average = (Decimal(value) / count).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP) if count else None
    return {
        **dict(totals), "total_customers": connection.execute("SELECT COUNT(*) FROM customers").fetchone()[0],
        "average_order_value": float(average) if average is not None else None,
    }
