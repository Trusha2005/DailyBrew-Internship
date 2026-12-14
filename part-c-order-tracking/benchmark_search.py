"""Measure the order API's core SQL queries against indexed and scan-only tables."""

import argparse
import math
import platform
import sqlite3
from pathlib import Path
from random import Random
from statistics import mean, median
from tempfile import TemporaryDirectory
from time import perf_counter

from database import (
    CUSTOMER_BY_PHONE, CUSTOMER_HISTORY, DB_PATH, ORDER_BY_AWB, ORDER_BY_ID, SCHEMA_PATH, connect_database,
)
from validate_db import DB_ORDER_FIELDS


def get_workloads(connection, samples):
    rng = Random(42)
    workloads = []
    for label, sql, keys in (
        ("Phone", CUSTOMER_BY_PHONE, "SELECT customer_phone FROM customers ORDER BY customer_phone"),
        ("Order ID", ORDER_BY_ID, "SELECT order_id FROM orders ORDER BY order_id"),
        ("AWB", ORDER_BY_AWB, "SELECT awb FROM orders WHERE awb IS NOT NULL ORDER BY awb"),
        ("History", CUSTOMER_HISTORY, "SELECT customer_phone FROM customers ORDER BY customer_phone"),
    ):
        values = [row[0] for row in connection.execute(keys)]
        queries = rng.sample(values, min(samples, len(values)))
        if not queries:
            raise ValueError(f"No benchmark values for {label}.")
        workloads.append((label, sql, queries))
    return workloads


def measure(connection, label, sql, values, rounds):
    plan = [row["detail"] for row in connection.execute("EXPLAIN QUERY PLAN " + sql, (values[0],))]
    print(f"  {label} plan: {' | '.join(plan)}")
    for value in values:
        connection.execute(sql, (value,)).fetchall()
    elapsed = []
    for _ in range(rounds):
        for value in values:
            started = perf_counter()
            connection.execute(sql, (value,)).fetchall()
            elapsed.append((perf_counter() - started) * 1000)
    elapsed.sort()
    p95 = elapsed[math.ceil(len(elapsed) * .95) - 1]
    print(f"  {label:<8} n={len(elapsed):3}   mean={mean(elapsed):.4f}   median={median(elapsed):.4f}"
          f"   min={elapsed[0]:.4f}   max={elapsed[-1]:.4f}   p95={p95:.4f}")


def run_benchmark(connection, title, workloads, rounds):
    orders = connection.execute("SELECT COUNT(*) FROM orders").fetchone()[0]
    customers = connection.execute("SELECT COUNT(*) FROM customers").fetchone()[0]
    print(f"{title}: {orders:,} orders, {customers:,} customers. Times in ms.")
    for label, sql, values in workloads:
        measure(connection, label, sql, values, rounds)


def build_large_databases(source, indexed_path, scan_path):
    customers = source.execute("SELECT * FROM customers ORDER BY customer_phone").fetchall()
    orders = source.execute("SELECT * FROM orders ORDER BY order_id").fetchall()
    copies = max(1, 100_000 // len(orders))
    with connect_database(indexed_path, read_only=False) as indexed, indexed:
        indexed.executescript("BEGIN;\n" + SCHEMA_PATH.read_text(encoding="utf-8"))
        for batch in range(copies):
            phones = {row["customer_phone"]: f"{batch:05d}{position:05d}"
                      for position, row in enumerate(customers, 1)}
            indexed.executemany(
                "INSERT INTO customers VALUES (?, ?)",
                ((phones[row["customer_phone"]], row["customer_name"]) for row in customers),
            )
            records = []
            for original in orders:
                row = dict(original)
                row["order_id"] = f"B{batch:05d}-{row['order_id']}"
                row["customer_phone"] = phones[row["customer_phone"]]
                if row["awb"]:
                    row["awb"] = f"B{batch:05d}-{row['awb']}"
                records.append(tuple(row[field] for field in DB_ORDER_FIELDS))
            indexed.executemany("INSERT INTO orders VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)", records)

    with connect_database(scan_path, read_only=False) as scan, scan:
        scan.execute("ATTACH DATABASE ? AS fixture", (indexed_path.as_uri() + "?mode=ro",))
        scan.execute("BEGIN")
        scan.execute("CREATE TABLE customers AS SELECT * FROM fixture.customers")
        scan.execute("CREATE TABLE orders AS SELECT * FROM fixture.orders")


def verify_same_results(indexed, scan, workloads):
    for label, sql, values in workloads:
        for value in values:
            expected = [tuple(row) for row in indexed.execute(sql, (value,))]
            actual = [tuple(row) for row in scan.execute(sql, (value,))]
            if expected != actual:
                raise ValueError(f"Benchmark workloads differ for {label}.")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--large", action="store_true", help="Also benchmark matched temporary databases with about 100,000 orders.")
    parser.add_argument("--samples", type=int, default=24)
    parser.add_argument("--rounds", type=int, default=3)
    args = parser.parse_args()
    if args.samples < 1 or args.rounds < 1:
        parser.error("samples and rounds must be positive.")

    print(f"{platform.platform()}, Python {platform.python_version()}, SQLite {sqlite3.sqlite_version}")
    print("Single process, warmed query caches, includes fetching rows, excludes connections, HTTP and auth.")
    try:
        with connect_database(DB_PATH) as source:
            run_benchmark(source, "Application database (read-only)", get_workloads(source, args.samples), args.rounds)
            if args.large:
                with TemporaryDirectory() as folder:
                    indexed_path, scan_path = Path(folder) / "indexed.db", Path(folder) / "scan.db"
                    build_large_databases(source, indexed_path, scan_path)
                    with connect_database(indexed_path) as indexed, connect_database(scan_path) as scan:
                        workloads = get_workloads(indexed, args.samples)
                        verify_same_results(indexed, scan, workloads)
                        run_benchmark(indexed, "Temporary indexed database", workloads, args.rounds)
                        run_benchmark(scan, "Temporary scan-only copy", workloads, args.rounds)
    except (OSError, ValueError, sqlite3.Error) as error:
        parser.exit(1, f"Benchmark failed: {error}\n")


if __name__ == "__main__":
    main()
