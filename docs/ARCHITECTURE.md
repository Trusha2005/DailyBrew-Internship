# Daily Brew architecture

```mermaid
flowchart LR
    Public["Public Brew Buddy"] -->|Question| API["FastAPI"]
    Admin["Protected Admin Studio"] -->|Admin cookie and CSRF on writes| API
    API -->|Strict public chat| Retrieval["Intent and keyword retrieval"]
    API -->|Protected experiments| Modes["Baseline, Strict, or Hybrid"]
    Modes -->|Strict or Hybrid| Retrieval
    Modes -->|Baseline| Full["Full knowledge base"]
    Retrieval -->|Selected entries| Groq["Groq client"]
    Full --> Groq
    API -->|Analytics reads| Eval["Saved evaluation results"]
    API -->|Order, ticket and alert routes| DB["SQLite"]
```

## Portals and authentication

React Router renders the public customer portal at `/` and the protected admin views under `/admin`. Axios sends credentials only for administrator requests. The login service checks a private Argon2 hash, signs an expiring JWT, and sets an HttpOnly cookie. Protected requests check the JWT on the server. Writes verify both the configured origin and a session-bound CSRF header. Sign-out clears browser session state. See the [security review](FINAL_TEST_REPORT.md#security-review) for remaining deployment limits.

## Chat and evaluation

FastAPI accepts a question and enforces Strict for the public route. The Strict and Hybrid implementations detect intent, retrieve matching entries, build the prompt, and apply local safety and fallback rules. Hybrid allows clearly labeled general coffee guidance. Baseline retains the supplied full-context prompt. Shared provider code records provider-reported input and completion usage and uses the same settings for both official modes.

The offline evaluation runner and mode adapters use the same ordered questions for Baseline and Strict. The runner writes outputs and usage into run-specific CSVs. Performance Lab reads the saved runs, keeps proposed scores distinct from human approval, and separates Hybrid and temporary playground results. Public chat history and authenticated admin experiments have separate in-memory state.

## SQLite and support flows

```mermaid
erDiagram
    CUSTOMERS ||--o{ ORDERS : places
    CUSTOMERS ||--o{ SUPPORT_TICKETS : opens
```

Customer phone numbers are stored as text. An exact phone, order ID, or AWB search resolves to one customer. The order list sorts by creation time and then order ID, and the indexed history query returns the latest order first. Order amounts are stored as integer rupees.

Support Studio retrieves the ticket and the latest order, then builds an editable rule-based reply. It warns when a recognized order reference differs from the latest record. Confirmed close or reopen actions update SQLite in a transaction. Seed CSVs remain the starting dataset.

Attention Center compares a known shipment timestamp against a single reference clock. Delayed, repeated-ticket, and missing-date records are derived from SQLite reads. Ticket updates affect the next alert fetch. The [Part C guide](../part-c-order-tracking/README.md) documents schemas, endpoints and indexes.

```mermaid
flowchart TD
    Identifier["Phone, order ID, or AWB"] --> Lookup["Exact indexed lookup"]
    Lookup --> Customer["Resolve customer phone"]
    Customer --> History["Read all orders, newest first"]
    History --> Latest["Select latest order"]
    Ticket["Open support ticket"] --> Latest
    Latest --> Draft["Status template and editable draft"]
    Shipment["Known shipped_at and undelivered order"] --> Age["Compare against reference time"]
    Age --> Flags["Delayed shipment list"]
    Counts["Open tickets grouped by customer"] --> Flags2["Multiple-ticket flag"]
```
