"""Administrator-only support ticket reads and status updates."""

import sqlite3
from contextlib import contextmanager
from typing import Annotated

from fastapi import APIRouter, HTTPException, Query

from database import DB_PATH, connect_database
from backend.order_schemas import SortOrder
from backend.services import reply_service, ticket_service
from backend.ticket_schemas import (
    SuggestedReply, TicketChannel, TicketDetails, TicketPage, TicketStatus,
    TicketStatusResult, TicketSummary, TicketUpdate,
)


router = APIRouter(prefix="/admin/tickets", tags=["Support tickets"])


@contextmanager
def ticket_database(*, write=False):
    try:
        with connect_database(DB_PATH, read_only=not write, create=False) as connection:
            connection.execute("BEGIN IMMEDIATE" if write else "BEGIN")
            yield connection
    except sqlite3.Error:
        raise HTTPException(status_code=503, detail="Support ticket database is temporarily unavailable.") from None


def require_ticket(result):
    if result is None:
        raise HTTPException(status_code=404, detail="Support ticket not found.")
    return result


@router.get("", response_model=TicketPage)
def tickets(
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = 20,
    status: TicketStatus | None = None,
    channel: TicketChannel | None = None,
    q: Annotated[str, Query(max_length=120)] = "",
    customer_phone: Annotated[str | None, Query(pattern=r"^[0-9]{10}$")] = None,
    sort_order: SortOrder = "desc",
):
    with ticket_database() as connection:
        return ticket_service.list_tickets(connection, page, page_size, status, channel, q.strip(), sort_order,
                                           customer_phone=customer_phone)


@router.get("/summary", response_model=TicketSummary)
def summary():
    with ticket_database() as connection:
        return ticket_service.ticket_summary(connection)


@router.get("/{ticket_id}", response_model=TicketDetails)
def details(ticket_id: str):
    with ticket_database() as connection:
        return require_ticket(ticket_service.ticket_details(connection, ticket_id))


@router.get("/{ticket_id}/suggested-reply", response_model=SuggestedReply)
def suggested_reply(ticket_id: str):
    with ticket_database() as connection:
        ticket = require_ticket(ticket_service.ticket_details(connection, ticket_id))
    if ticket["status"] != "open":
        raise HTTPException(status_code=409, detail="Reopen the ticket to generate a reply.")
    return reply_service.generate_reply(ticket)


@router.patch("/{ticket_id}/status", response_model=TicketStatusResult)
def update_status(ticket_id: str, change: TicketUpdate):
    with ticket_database(write=True) as connection:
        return require_ticket(ticket_service.update_status(connection, ticket_id, change.status))
