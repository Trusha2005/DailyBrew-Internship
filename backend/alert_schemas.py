"""Response contracts for the internal Attention Center."""

from datetime import datetime
from typing import Generic, Literal, TypeVar

from pydantic import BaseModel

from backend.order_schemas import OrderDetails, OrderWithCustomer


ReferenceMode = Literal["demo", "current"]
Priority = Literal["medium", "high"]
Row = TypeVar("Row")


class AlertReference(BaseModel):
    reference_mode: ReferenceMode
    reference_at: datetime


class AlertSummary(AlertReference):
    delayed_shipment_count: int
    flagged_customer_count: int
    high_priority_shipment_count: int
    high_priority_customer_count: int
    high_priority_count: int
    unknown_shipment_count: int
    delay_days: int
    high_delay_days: int
    open_ticket_threshold: int
    high_open_ticket_threshold: int


class DelayedShipment(OrderWithCustomer):
    shipment_age_seconds: float
    seconds_beyond_threshold: float
    priority: Priority
    reason: str


class UnknownShipment(OrderWithCustomer):
    priority: Literal["unknown"]
    reason: str


class FlaggedCustomer(BaseModel):
    customer_phone: str
    customer_name: str
    open_ticket_count: int
    closed_ticket_count: int
    total_ticket_count: int
    latest_open_ticket_at: str
    latest_order: OrderDetails | None
    open_ticket_ids: list[str]
    priority: Priority
    reason: str


class AlertPage(AlertReference, Generic[Row]):
    items: list[Row]
    page: int
    page_size: int
    total_items: int
    total_pages: int
