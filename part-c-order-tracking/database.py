"""SQLite connection settings and the indexed queries shared with the benchmark."""

import sqlite3
from contextlib import closing, contextmanager
from pathlib import Path


BASE_DIR = Path(__file__).resolve().parent
DB_PATH = BASE_DIR / "data" / "dailybrew.db"
SCHEMA_PATH = BASE_DIR / "schema.sql"

CUSTOMER_BY_PHONE = "SELECT customer_phone, customer_name FROM customers WHERE customer_phone = ?"
ORDER_BY_ID = "SELECT * FROM orders WHERE order_id COLLATE NOCASE = ?"
ORDER_BY_AWB = "SELECT * FROM orders WHERE awb COLLATE NOCASE = ?"
CUSTOMER_HISTORY = """
    SELECT * FROM orders WHERE customer_phone = ?
    ORDER BY created_at DESC, order_id COLLATE NOCASE DESC
"""


@contextmanager
def connect_database(path=DB_PATH, *, read_only=True, allow_thread_handoff=False, create=True):
    """Open one connection and close it even when a query raises an error."""
    mode = "ro" if read_only else ("rwc" if create else "rw")
    uri = path.resolve().as_uri() + f"?mode={mode}"
    with closing(sqlite3.connect(uri, uri=True, check_same_thread=not allow_thread_handoff)) as connection:
        connection.row_factory = sqlite3.Row
        connection.execute("PRAGMA foreign_keys = ON")
        yield connection
