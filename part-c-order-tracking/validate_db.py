"""Compare SQLite contents with the validated CSV source records."""

import argparse
import csv
import sqlite3
import sys

from database import DB_PATH, connect_database
from generate_data import DATA_DIR, TICKET_FIELDS
from validate_data import load_validated_dataset


DB_ORDER_FIELDS = (
    "order_id", "customer_phone", "created_at", "status", "courier", "awb",
    "pincode", "items", "total", "shipped_at", "delivered_at",
)
OPTIONAL_ORDER_FIELDS = {"courier", "awb", "shipped_at", "delivered_at"}
INDEXES = {
    "idx_orders_customer_history", "idx_orders_awb", "idx_orders_status_created",
    "idx_orders_created", "idx_orders_status_shipped",
    "idx_tickets_customer_status", "idx_tickets_status_created",
}


def order_values(row):
    values = {field: row[field] for field in DB_ORDER_FIELDS}
    for field in OPTIONAL_ORDER_FIELDS:
        values[field] = values[field] or None
    values["total"] = int(values["total"])
    return tuple(values.values())


def compare_table(connection, table, fields, expected):
    # Table and column names come only from the module's static schema.
    actual = [tuple(row) for row in connection.execute(f"SELECT {', '.join(fields)} FROM {table}")]
    if len(actual) != len(expected) or set(actual) != set(expected):
        raise ValueError(f"{table} differs from the validated CSV dataset.")


def validate_database(path, orders, tickets, *, allow_ticket_status_changes=False):
    customers = {row["customer_phone"]: row["customer_name"] for row in orders}
    with connect_database(path) as connection:
        connection.execute("BEGIN")
        for kind, expected in (
            ("table", {"customers", "orders", "support_tickets"}),
            ("index", INDEXES),
        ):
            names = {row[0] for row in connection.execute("SELECT name FROM sqlite_master WHERE type = ?", (kind,))}
            if not expected <= names:
                raise ValueError(f"Missing SQLite {kind}s: {', '.join(sorted(expected - names))}.")
        if [row[0] for row in connection.execute("PRAGMA integrity_check")] != ["ok"]:
            raise ValueError("SQLite integrity check failed.")
        if connection.execute("PRAGMA foreign_key_check").fetchone() is not None:
            raise ValueError("SQLite foreign key check failed.")

        compare_table(connection, "customers", ("customer_phone", "customer_name"), list(customers.items()))
        compare_table(connection, "orders", DB_ORDER_FIELDS, [order_values(row) for row in orders])
        ticket_fields = tuple(field for field in TICKET_FIELDS if field != "status" or not allow_ticket_status_changes)
        compare_table(connection, "support_tickets", ticket_fields,
                      [tuple(row[field] for field in ticket_fields) for row in tickets])
        if connection.execute("SELECT 1 FROM support_tickets WHERE status NOT IN ('open', 'closed') OR status IS NULL").fetchone():
            raise ValueError("Invalid operational ticket status.")

        # Verify uniqueness independently of row comparison, including case-insensitive identifiers.
        for table, column in (("orders", "order_id"), ("orders", "awb"), ("support_tickets", "ticket_id")):
            duplicate = connection.execute(
                f"SELECT 1 FROM {table} WHERE {column} IS NOT NULL GROUP BY {column} HAVING COUNT(*) > 1"
            ).fetchone()
            if duplicate:
                raise ValueError(f"Duplicate values in {table}.{column}.")
    return {"customers": len(customers), "orders": len(orders), "support_tickets": len(tickets)}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--allow-ticket-status-changes", action="store_true",
                        help="Validate a live database that may have closed or reopened tickets.")
    options = parser.parse_args()
    try:
        orders, tickets, _ = load_validated_dataset(DATA_DIR)
        counts = validate_database(DB_PATH, orders, tickets, allow_ticket_status_changes=options.allow_ticket_status_changes)
    except (OSError, ValueError, sqlite3.Error, csv.Error) as error:
        print(f"Database validation failed: {error}", file=sys.stderr)
        return 1
    print(f"Database validation passed: {counts['customers']} customers, {counts['orders']} orders, "
          f"{counts['support_tickets']} tickets. Integrity and foreign key checks passed.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
