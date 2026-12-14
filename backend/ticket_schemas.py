"""API contracts for administrator ticket management."""

from typing import Literal

from pydantic import BaseModel, ConfigDict

from backend.order_schemas import OrderDetails


TicketStatus = Literal["open", "closed"]
TicketChannel = Literal["whatsapp", "email"]


class Ticket(BaseModel):
    ticket_id: str
    customer_phone: str
    customer_name: str
    created_at: str
    channel: TicketChannel
    message: str
    status: TicketStatus


class TicketDetails(Ticket):
    latest_order: OrderDetails | None
    customer_order_count: int
    warnings: list[str]
    requires_order_confirmation: bool = False


class TicketPage(BaseModel):
    items: list[Ticket]
    page: int
    page_size: int
    total_items: int
    total_pages: int


class TicketSummary(BaseModel):
    total_tickets: int
    open_tickets: int
    closed_tickets: int
    whatsapp_tickets: int
    email_tickets: int
    closed_ticket_percentage: float


class TicketUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    status: TicketStatus


class TicketStatusResult(TicketUpdate):
    ticket_id: str


class SuggestedReply(BaseModel):
    ticket_id: str
    customer_name: str
    channel: TicketChannel
    order_id: str | None
    order_status: str | None
    order: OrderDetails | None
    complaint_type: str
    suggested_reply: str
    suggested_subject: str | None
    template_type: str
    requires_manual_review: bool
    warnings: list[str]
    generation_method: Literal["rule_based"] = "rule_based"
