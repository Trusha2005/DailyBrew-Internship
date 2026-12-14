CREATE TABLE customers (
    customer_phone TEXT PRIMARY KEY NOT NULL
        CHECK (length(customer_phone) = 10 AND customer_phone NOT GLOB '*[^0-9]*'),
    customer_name TEXT NOT NULL CHECK (length(trim(customer_name)) > 0)
) STRICT;

CREATE TABLE orders (
    order_id TEXT COLLATE NOCASE PRIMARY KEY NOT NULL CHECK (length(trim(order_id)) > 0),
    customer_phone TEXT NOT NULL REFERENCES customers(customer_phone),
    created_at TEXT NOT NULL CHECK (strftime('%Y-%m-%dT%H:%M:%S', created_at) IS created_at),
    status TEXT NOT NULL CHECK (status IN ('packed', 'shipped', 'delivered', 'returned')),
    courier TEXT CHECK (length(trim(courier)) > 0),
    awb TEXT COLLATE NOCASE CHECK (length(trim(awb)) > 0),
    pincode TEXT NOT NULL CHECK (length(pincode) = 6 AND pincode NOT GLOB '*[^0-9]*'),
    items TEXT NOT NULL CHECK (length(trim(items)) > 0),
    total INTEGER NOT NULL CHECK (total >= 0),
    shipped_at TEXT CHECK (
        shipped_at IS NULL OR (
            strftime('%Y-%m-%dT%H:%M:%S', shipped_at) IS shipped_at AND shipped_at >= created_at
        )
    ),
    delivered_at TEXT CHECK (
        delivered_at IS NULL OR (
            strftime('%Y-%m-%dT%H:%M:%S', delivered_at) IS delivered_at
            AND status IN ('delivered', 'returned')
            AND shipped_at IS NOT NULL AND delivered_at >= shipped_at
        )
    ),
    -- Original shipped and delivered orders can have unknown event dates.
    CHECK (
        (status = 'packed' AND courier IS NULL AND awb IS NULL AND shipped_at IS NULL)
        OR (status <> 'packed' AND courier IS NOT NULL AND awb IS NOT NULL)
    )
) STRICT;

CREATE TABLE support_tickets (
    ticket_id TEXT PRIMARY KEY NOT NULL CHECK (length(trim(ticket_id)) > 0),
    customer_phone TEXT NOT NULL REFERENCES customers(customer_phone),
    created_at TEXT NOT NULL CHECK (strftime('%Y-%m-%dT%H:%M:%S', created_at) IS created_at),
    channel TEXT NOT NULL CHECK (channel IN ('whatsapp', 'email')),
    message TEXT NOT NULL CHECK (length(trim(message)) > 0),
    status TEXT NOT NULL CHECK (status IN ('open', 'closed'))
) STRICT;

CREATE INDEX idx_orders_customer_history ON orders(customer_phone, created_at DESC, order_id DESC);
CREATE UNIQUE INDEX idx_orders_awb ON orders(awb) WHERE awb IS NOT NULL;
CREATE INDEX idx_orders_status_created ON orders(status, created_at DESC, order_id DESC);
CREATE INDEX idx_orders_created ON orders(created_at DESC, order_id DESC);
CREATE INDEX idx_orders_status_shipped ON orders(status, shipped_at);
CREATE INDEX idx_tickets_customer_status ON support_tickets(customer_phone, status);
CREATE INDEX idx_tickets_status_created ON support_tickets(status, created_at DESC, ticket_id DESC);
