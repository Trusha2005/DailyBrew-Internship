"""Administrator-only order and customer reads."""

import sqlite3
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query

from database import DB_PATH, connect_database

from backend.order_schemas import (
    CustomerHistory, OrderPage, OrderSearchResult, OrderStatus, OrderSummary, OrderWithCustomer,
    SearchType, SortBy, SortOrder,
)
from backend.services import order_service


router = APIRouter(prefix="/admin", tags=["Order management"])


def get_database():
    try:
        # FastAPI can enter, use, and exit a synchronous dependency on different worker threads.
        with connect_database(DB_PATH, allow_thread_handoff=True) as connection:
            # Multiple queries in a response see the same database snapshot.
            connection.execute("BEGIN")
            yield connection
    except sqlite3.Error:
        raise HTTPException(status_code=503, detail="Order database is temporarily unavailable.") from None


DatabaseConnection = Annotated[sqlite3.Connection, Depends(get_database)]


@router.get("/orders/search", response_model=OrderSearchResult)
def search_orders(database: DatabaseConnection, q: Annotated[str, Query(max_length=128)], search_type: SearchType = "auto"):
    try:
        result = order_service.search(database, q, search_type)
    except order_service.AmbiguousOrderSearch as error:
        raise HTTPException(status_code=409, detail=str(error)) from None
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from None
    if result is None:
        raise HTTPException(status_code=404, detail="No order or customer matched that identifier.")
    return result


@router.get("/orders", response_model=OrderPage)
def orders(
    database: DatabaseConnection,
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = 20,
    status: OrderStatus | None = None,
    sort_by: SortBy = "created_at",
    sort_order: SortOrder = "desc",
):
    return order_service.list_orders(database, page, page_size, status, sort_by, sort_order)


@router.get("/orders/summary", response_model=OrderSummary)
def summary(database: DatabaseConnection):
    return order_service.order_summary(database)


@router.get("/orders/{order_id}", response_model=OrderWithCustomer)
def order(order_id: str, database: DatabaseConnection):
    try:
        identifier = order_service.clean_identifier(order_id)
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from None
    result = order_service.order_details(database, identifier)
    if result is None:
        raise HTTPException(status_code=404, detail="Order not found.")
    return result


@router.get("/customers/{customer_phone}/orders", response_model=CustomerHistory)
def customer_orders(customer_phone: str, database: DatabaseConnection):
    try:
        phone = order_service.clean_identifier(customer_phone, phone=True)
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from None
    result = order_service.customer_history(database, phone)
    if result is None:
        raise HTTPException(status_code=404, detail="Customer not found.")
    return result
