"""Validate the CSV input, build a temporary database, and publish it safely."""

import argparse
import csv
import os
import sqlite3
from pathlib import Path
from tempfile import TemporaryDirectory

from database import DB_PATH, SCHEMA_PATH, connect_database
from generate_data import DATA_DIR, TICKET_FIELDS
from validate_data import load_validated_dataset
from validate_db import DB_ORDER_FIELDS, order_values, validate_database


def create_database(path, orders, tickets):
    customers = {}
    for row in orders:
        previous = customers.setdefault(row["customer_phone"], row["customer_name"])
        if previous != row["customer_name"]:
            raise ValueError("The CSV contains conflicting names for a customer.")

    schema = SCHEMA_PATH.read_text(encoding="utf-8")
    with connect_database(path, read_only=False) as connection, connection:
        # Include schema creation in the same transaction as all three inserts.
        connection.executescript("BEGIN IMMEDIATE;\n" + schema)
        connection.executemany(
            "INSERT INTO customers (customer_phone, customer_name) VALUES (?, ?)", customers.items(),
        )
        columns = ", ".join(DB_ORDER_FIELDS)
        placeholders = ", ".join("?" for _ in DB_ORDER_FIELDS)
        connection.executemany(
            f"INSERT INTO orders ({columns}) VALUES ({placeholders})", map(order_values, orders),
        )
        connection.executemany(
            "INSERT INTO support_tickets (ticket_id, customer_phone, created_at, channel, message, status) "
            "VALUES (?, ?, ?, ?, ?, ?)",
            (tuple(row[field] for field in TICKET_FIELDS) for row in tickets),
        )


def import_database(data_dir=DATA_DIR, target=DB_PATH, *, force=False):
    if target.exists() and not force:
        raise FileExistsError("Database already exists. Use --force to rebuild it deliberately.")
    orders, tickets, _ = load_validated_dataset(data_dir)
    # Create beside the destination so publishing stays on the same filesystem.
    with TemporaryDirectory(dir=target.parent) as directory:
        temporary = Path(directory) / target.name
        create_database(temporary, orders, tickets)
        counts = validate_database(temporary, orders, tickets)
        if force:
            temporary.replace(target)
        elif os.name == "nt":
            # Windows rename fails rather than replacing an existing destination.
            temporary.rename(target)
        else:
            # An atomic link fails if another importer published first.
            os.link(temporary, target)
    return counts


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--force", action="store_true", help="Replace the existing database after validation succeeds.")
    args = parser.parse_args()
    try:
        counts = import_database(force=args.force)
    except (OSError, ValueError, sqlite3.Error, csv.Error) as error:
        parser.exit(1, f"Import failed: {error}\n")
    print(f"Imported {counts['customers']} customers, {counts['orders']} orders, "
          f"and {counts['support_tickets']} support tickets. Database integrity checks passed.")


if __name__ == "__main__":
    main()
