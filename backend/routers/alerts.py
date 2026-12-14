"""Read dynamically calculated alerts from a consistent SQLite snapshot."""

import sqlite3
from contextlib import contextmanager
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import AwareDatetime

from database import DB_PATH, connect_database
from backend.alert_schemas import (
    AlertPage, AlertSummary, DelayedShipment, FlaggedCustomer, Priority, ReferenceMode, UnknownShipment,
)
from backend.order_schemas import SortOrder
from backend.services import alert_service


router = APIRouter(prefix="/admin/alerts", tags=["Alerts and flags"])


def clock(mode: ReferenceMode = "demo", reference_at: AwareDatetime | None = None):
    if mode == "demo" and reference_at is not None:
        raise HTTPException(status_code=422, detail="Demo mode uses the dataset reference timestamp.")
    try:
        reference = alert_service.resolve_reference(mode, reference_at)
        # Keep supported dates clear of the minimum datetime and maintain normal timestamp widths.
        if not 1900 <= reference.year <= 9998:
            raise HTTPException(status_code=422, detail="Reference timestamp is outside the supported range.")
    except (OSError, ValueError, KeyError, TypeError, OverflowError):
        raise HTTPException(status_code=503, detail="The alert reference clock is unavailable.") from None
    return {"reference_mode": mode, "reference_at": reference}


Reference = Annotated[dict, Depends(clock)]
Page = Annotated[int, Query(ge=1)]
PageSize = Annotated[int, Query(ge=1, le=100)]
Search = Annotated[str, Query(max_length=120)]


@contextmanager
def alert_database():
    try:
        with connect_database(DB_PATH) as connection:
            connection.execute("BEGIN")
            yield connection
    except sqlite3.Error:
        raise HTTPException(status_code=503, detail="The alert database is temporarily unavailable.") from None


@router.get("/summary", response_model=AlertSummary)
def summary(reference: Reference):
    with alert_database() as connection:
        data = alert_service.alert_summary(connection, reference["reference_at"])
    return {**reference, **data}


@router.get("/delayed-shipments", response_model=AlertPage[DelayedShipment])
def delayed(
    reference: Reference, page: Page = 1, page_size: PageSize = 20,
    q: Search = "", sort_order: SortOrder = "asc", priority: Priority | None = None,
):
    with alert_database() as connection:
        data = alert_service.shipment_page(connection, reference["reference_at"], page, page_size,
                                           q.strip(), sort_order, priority)
    return {**reference, **data}


@router.get("/flagged-customers", response_model=AlertPage[FlaggedCustomer])
def customers(
    reference: Reference, page: Page = 1, page_size: PageSize = 20,
    q: Search = "", sort_order: SortOrder = "desc", priority: Priority | None = None,
):
    with alert_database() as connection:
        data = alert_service.customer_flag_page(connection, page, page_size, q.strip(), sort_order, priority)
    return {**reference, **data}


@router.get("/unknown-shipment-dates", response_model=AlertPage[UnknownShipment])
def unknown(
    reference: Reference, page: Page = 1, page_size: PageSize = 20,
    q: Search = "", sort_order: SortOrder = "desc",
):
    with alert_database() as connection:
        data = alert_service.shipment_page(connection, reference["reference_at"], page, page_size,
                                           q.strip(), sort_order, unknown=True)
    return {**reference, **data}
