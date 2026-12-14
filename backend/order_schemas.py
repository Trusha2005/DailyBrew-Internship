"""Request choices and response contracts for administrator order reads."""

from typing import Literal

from pydantic import BaseModel


SearchType = Literal["auto", "phone", "order_id", "awb"]
OrderStatus = Literal["packed", "shipped", "delivered", "returned"]
SortBy = Literal["created_at", "order_id", "total"]
SortOrder = Literal["asc", "desc"]


class CustomerDetails(BaseModel):
    customer_phone: str
    customer_name: str


class OrderDetails(BaseModel):
    order_id: str
    customer_phone: str
    created_at: str
    status: OrderStatus
    courier: str | None
    awb: str | None
    pincode: str
    items: str
    total: int
    shipped_at: str | None
    delivered_at: str | None


class CustomerHistory(BaseModel):
    customer: CustomerDetails
    latest_order: OrderDetails | None
    total_orders: int
    orders: list[OrderDetails]


class OrderWithCustomer(OrderDetails):
    customer_name: str


class OrderSearchResult(CustomerHistory):
    search_query: str
    search_type: Literal["phone", "order_id", "awb"]
    matched_order: OrderDetails | None


class OrderPage(BaseModel):
    items: list[OrderWithCustomer]
    page: int
    page_size: int
    total_items: int
    total_pages: int


class OrderSummary(BaseModel):
    total_orders: int
    total_customers: int
    packed: int
    shipped: int
    delivered: int
    returned: int
    total_order_value: int
    average_order_value: float | None
    currency: Literal["INR"] = "INR"
