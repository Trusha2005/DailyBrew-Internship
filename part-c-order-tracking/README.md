# Part C · Synthetic order and support ticket data

Part C gives Daily Brew support staff protected workspaces for order search, customer history, ticket management, editable suggested replies, and alerts. The original CSV fixtures seed the SQLite database.

## Data files

| File | Contents |
|---|---|
| [sample_orders.csv](data/sample_orders.csv) | Four order records from the Part C assignment. |
| [sample_tickets.csv](data/sample_tickets.csv) | Two support tickets from the assignment. |
| [orders.csv](data/orders.csv) | Expanded orders, including all sample records, sorted by `created_at DESC, order_id DESC`. |
| [tickets.csv](data/tickets.csv) | Expanded tickets, including both samples, sorted newest first and then by ticket ID descending. |
| [dataset_summary.json](data/dataset_summary.json) | Generation settings, measured counts and distributions, order value, and validation status. |

**All additions are synthetic.** Generated phone identifiers are 10-character strings in the `000xxxxxxx` test range. Preserve the leading zeros when importing or viewing the CSV. A customer phone identifier links orders and tickets and always uses the same name. The generated names are fictional combinations and may repeat across customers. Pincodes are six-digit fixture values. Generated AWBs use `TEST-AWB-`; courier names are labels for test data. The six assignment records keep their supplied identifiers and text.

Original order columns are `order_id`, `customer_phone`, `customer_name`, `created_at`, `status`, `courier`, `awb`, `pincode`, `items`, and `total`. The expanded file adds `shipped_at` and `delivered_at`. Both stay blank on all four originals because the PDF supplies neither. Ticket columns are `ticket_id`, `customer_phone`, `created_at`, `channel`, `message`, and `status`.

## Product assumptions

Each generated order has one to three catalogue products with one to four units per line. The code multiplies quantity by unit price and sums the lines in whole rupees. Multiple lines use the separator ` | `, for example `Beans 250g x2 | Instant Coffee x1`.

| Synthetic product | Unit price |
|---|---:|
| Cold Brew 6-pack | ₹540 |
| Beans 250g | ₹399 |
| Instant Coffee | ₹249 |
| Hazelnut Cold Brew 6-pack | ₹570 |
| Dark Roast Beans 250g | ₹449 |
| Coffee Starter Combo | ₹799 |

These prices support the fixture totals only. The last three products are additions for the dataset. The Part B chatbot keeps its own knowledge base.

## Lifecycle and support scenarios

`created_at` is when the order was placed. `shipped_at` is when transit began. `delivered_at` records delivery when known. Packed orders have no courier, AWB, or shipment dates. Generated shipped orders have a courier, unique AWB, and shipment date. Delivered orders also have a delivery date. Generated returned orders have a shipment date and leave delivery unknown. Dates are second-precision ISO 8601 local timestamps in **Asia/Kolkata (UTC+05:30)**. The original rows retain the PDF's offset-free format. The default reference is **December 14, 2026 at noon IST**. A date-only `--reference` uses noon IST.

The delayed shipment rule is **shipped status, known `shipped_at`, and age strictly greater than seven days**. This uses the fixed dataset reference rather than the current clock. The age of a shipped order with a blank shipment timestamp is reported separately. Closed tickets are excluded from the multiple-open-ticket count.

Default fixture examples:

| Record | Scenario |
|---|---|
| `SYN-DB0000004` | Exactly seven days in transit. No delay flag. |
| `SYN-DB0000229` | Seven days and one second in transit. Delay flag. |
| `SYN-DB0000091` | Exactly six days in transit. No delay flag. |
| `SYN-DB0000005` | Delivered after nine days in transit. No delay flag. |
| `SYN-DB0000003` | Packed nine days before the reference. No delay flag. |
| `DB10231` | Original shipped order. Shipment age is unknown. |
| `0000000001` | Three open tickets. Two orders share a timestamp, and `SYN-DB0000002` sorts first by ID. |
| `0000000002` | Exactly two open tickets and multiple orders. |
| `0000000025` | One open and two closed tickets. No multiple-open-ticket flag. |
| `0000000026` | Zero open tickets. |

Generated support messages come from a small English and Hinglish template bank. They include polite questions, urgency, confusion, and frustration. The generator chooses text for the customer's latest order and timestamps the ticket at or after its latest known milestone and at or before the reference. Ticket status is a snapshot. There is no ticket-to-order field in the assignment schema.

## Generate and validate

From the project root in PowerShell, use the existing Python environment.

```powershell
& '.\venv\Scripts\python.exe' -B '.\part-c-order-tracking\generate_data.py'
& '.\venv\Scripts\python.exe' -B '.\part-c-order-tracking\validate_data.py'
& '.\venv\Scripts\python.exe' -B -m unittest discover -s part-c-order-tracking -p 'test_generate_data.py' -v
```

The default generation uses seed `42`, 1,000 orders, 300 customers, and 200 tickets. The shipped dataset already contains those outputs. Generation refuses to replace any existing output unless you explicitly pass `--force`. The optional parameters are `--seed`, `--orders`, `--customers`, `--tickets`, and `--reference`. For example, to intentionally replace the generated files with the default configuration:

```powershell
& '.\venv\Scripts\python.exe' -B '.\part-c-order-tracking\generate_data.py' --seed 42 --orders 1000 --customers 300 --tickets 200 --reference '2026-12-14T12:00:00' --force
```

Paths resolve from the scripts. Custom counts must leave enough records for all scenarios, including at least 29 customers, at least two orders beyond the customer count, a target of at least 33 shipped rows, and targets of at least 44 open and 2 closed tickets. Keep the reference at or after the last original sample timestamp. Each output uses the same seed, ordered inputs and fixed reference to reproduce identical bytes on the project Python version. The original samples are read-only inputs during generation.

### How the Python code works

- `build_dataset()` checks the settings, starts a seeded random generator, and passes it to the order and ticket builders. `generate_orders()` reserves scenario rows first, then distributes the remaining orders and sorts them. `generate_tickets()` reserves the open-ticket fixtures, finds each customer's latest order, and fills the remaining rows from templates.
- `calculate_total()` adds the price of each item line. `delayed_shipment()` uses the shipment event and the fixed reference. `open_ticket_counts()` counts only open tickets. `summarize()` measures the final rows and records the run configuration.
- `write_dataset()` checks the original samples and validates the generated records before publishing the outputs. `validate_directory()` reloads the CSVs, checks source fingerprints, counts, identifiers, timestamps, totals, links, and edge cases, then recalculates the summary. It returns a nonzero exit code on a validation failure. The tests generate copies in temporary directories.

## Default run

Validation passed with **1,000 orders**, **300 customers** (272 with multiple orders), and **200 tickets**. There are 550 delivered, 250 shipped, 150 packed, and 50 returned orders. The tickets include 120 open, 80 closed, 104 WhatsApp, and 96 email. There are 30 delayed shipments, 31 customers with multiple open tickets, and three non-packed original orders with unknown shipment timestamps. Exactly one of those three is currently classified as shipped. The total order value is ₹864,961. See the [generated summary](data/dataset_summary.json) for measured courier counts.

The shipment lifecycle and support-ticket timestamps are fixture snapshots. The PDF supplies no return event dates, ticket closure times, or shipment dates for the original orders.

## Admin Studio Order Management

Start FastAPI and React using the [root setup instructions](../README.md), then sign in at `/admin/login`. Open **Order Management** in the Customer Support navigation or visit `/admin/orders`. The dashboard uses the existing admin session cookie. Signing out or receiving a protected HTTP 401 removes the protected view and its order state. Order records stay in page memory.

- **Overview** displays totals from `GET /api/admin/orders/summary`, including status counts, total order value, and average order value in INR. These are recorded order amounts across all statuses.
- **Find an order** submits an exact phone, order ID, or AWB search. Try `DB10231`, `9876500011`, or `DL883201`. All three resolve to the same customer. The API sorts their complete history and returns `DB10233` as the latest order. The order ID and AWB searches also highlight `DB10231` as the matched order.
- **All orders** requests one server-side page at a time. Change status, sort, or page size to load the first page of the new result set. Use **Customer history** on a row to load that customer's history.
- **View details** opens a keyboard-accessible drawer with the customer name, order fields, and journey. Press Escape to dismiss it. Timeline dates come from SQLite and display in India Standard Time. The interface labels unknown dates and unassigned tracking fields. No live courier lookup runs.
- **CSV exports** download either the displayed page or the selected customer's history. These files can contain customer phone numbers. Store and share them only with authorized staff. Exports quote fields and escape spreadsheet formulas. Spreadsheet imports may need the phone and pincode columns set to text to preserve leading zeros.

From the repository root, verify the database and protected API:

```powershell
& '.\venv\Scripts\python.exe' -B '.\part-c-order-tracking\validate_db.py'
& '.\venv\Scripts\python.exe' -B -m unittest discover -s backend/tests -p 'test_orders.py' -v
& '.\venv\Scripts\python.exe' -B -m unittest discover -s backend/tests -v
```

From `frontend/`, run `npm.cmd test` and `npm.cmd run build`. The project currently has no lint script. Order Management is read-only, and the sample dataset is synthetic. Its counts and order journey reflect the saved database snapshot.

## Admin Studio Support Tickets

Sign in to Admin Studio and open **Support Tickets** at `/admin/tickets`. Filter by status or channel, change date order, or search by ticket ID, customer name, phone, or message. The inbox requests one page from FastAPI at a time. Selecting a ticket shows the original message as text and the latest order from SQLite. The latest order sorts by creation timestamp and then order ID, both descending. The detail card links to full customer history in Order Management.

Opening an open ticket loads an English **editable draft**. Templates use the verified packed, shipped, delivered, or returned status. They include carrier, AWB, and event dates where available. The shipment delay check uses the actual shipment timestamp and compares it with the current time in India. Phrase rules recognize some English and Hinglish complaints, including requests that need manual review. These rules are advisory. A recognized order ID that differs from the latest order triggers a warning and a draft asking the customer to confirm the order. A ticket without an explicit reference can still concern an older order, so check the draft against the original message before using it.

**Generate Reply** reads the current ticket and latest order again. **Reset Draft** restores the saved suggestion for the current editor. **Copy Reply** copies the current text, and email drafts also offer a separate subject. Edited drafts are held in page memory and cleared when leaving the page or signing out. A change to the selected ticket or draft template prompts before discarding edits. Replies are prepared for manual use through the administrator's normal support channel.

Every endpoint below uses the existing administrator cookie. PATCH also requires a trusted origin and the session's `X-CSRF-Token` header.

| Endpoint | Behavior |
|---|---|
| `GET /api/admin/tickets` | Page size 20 by default, maximum 100. Optional `page`, `page_size`, `status`, `channel`, `q`, and `sort_order`. |
| `GET /api/admin/tickets/summary` | Total, status and channel counts, and closed ticket percentage. |
| `GET /api/admin/tickets/{ticket_id}` | Original message, customer, latest order, order count, and any order-association warning. |
| `GET /api/admin/tickets/{ticket_id}/suggested-reply` | Rule-based draft and review warnings. Returns 409 for a closed ticket. |
| `PATCH /api/admin/tickets/{ticket_id}/status` | Accepts a JSON body with `status` set to `open` or `closed`. The UI asks for confirmation. |

The CSVs are initial seed data. Ticket status changes are committed in a SQLite transaction and reflected immediately in the inbox and summary. The closed ticket percentage describes inbox status. Use `validate_db.py --allow-ticket-status-changes` on an operational database to validate every seed field except ticket status. The import continues to require exact seed rows. A forced import rebuilds the database from CSV and resets operational ticket statuses.

Ticket search escapes SQL wildcard characters and binds the search values as parameters. A substring search over message text can scan rows. At larger volumes, SQLite FTS could index message text for word-based searching. Case history and external messaging are outside this workspace.

Run ticket and reply tests with the root virtual environment:

```powershell
& '.\venv\Scripts\python.exe' -B -m unittest discover -s backend/tests -p 'test_ticket*.py' -v
& '.\venv\Scripts\python.exe' -B -m unittest discover -s backend/tests -p 'test_reply_service.py' -v
& '.\venv\Scripts\python.exe' -B '.\part-c-order-tracking\validate_db.py' --allow-ticket-status-changes
```

## Admin Studio Alerts & Flags

Sign in at `/admin/login`, then open **Alerts & Flags** at `/admin/alerts`. The Attention Center reads SQLite each time you enter or refresh it. Search and pagination run on the server. Shipment rows open the shared order drawer or customer history. Flagged customers can open Order Management or a Support Studio inbox initially restricted to that customer's open tickets by exact phone match.

| Category | Rule | Priority |
|---|---|---|
| Delayed shipments | Status is shipped, delivery is unrecorded, and the known `shipped_at` is strictly more than seven days old | Medium until fourteen days, high at fourteen days and above |
| Flagged customers | At least two open tickets for the same customer phone | Medium for two, high for three or more |
| Unknown shipment dates | Status is shipped and the shipment timestamp is missing | Neutral data-quality label |

The order creation timestamp records when an order was placed. Shipment age starts at `shipped_at`. Exactly seven days is outside the delay rule. The seed order `SYN-DB0000229` is seven days and one second old at demo time and qualifies. The original shipped order `DB10231` lacks a shipment timestamp and appears under Unknown Shipment Dates.

**Dataset demo time** reads the fixed reference from `data/dataset_summary.json`. The default dataset reference is **14 December 2026, 12:00 noon IST**. **Current time** captures the server clock and pins the category pages to the summary reference until the next refresh. Stored shipment timestamps are interpreted in India Standard Time, UTC+05:30. Both modes use the same synthetic records. Customer flags reflect current ticket status in SQLite in either mode. Closing and reopening tickets changes the results on the next read without regenerating the dataset. The seeded reference currently yields 30 delayed shipments, 31 flagged customers, 18 high-priority alert records (16 shipment alerts and 2 customer flags), and one unknown shipment date. The combined high-priority count measures alert records rather than unique customers.

All four endpoints are administrator-only GET requests. Read requests use the existing admin cookie. Each response includes its reference mode and timestamp.

| Endpoint under `/api/admin/alerts` | Query parameters |
|---|---|
| `/summary` | `mode=demo\|current`, optional timezone-aware `reference_at` for current mode |
| `/delayed-shipments` | Same clock options plus `page`, `page_size`, `q`, `priority=high\|medium`, and `sort_order=asc\|desc` |
| `/flagged-customers` | Same list options, with open ticket count and latest open ticket date determining sort order |
| `/unknown-shipment-dates` | Same list options except priority, with sort based on order creation date |

SQLite counts delayed orders with an indexed range on status and shipment time using `idx_orders_status_shipped`. Customer flags group tickets by phone with `idx_tickets_customer_status`. The latest order for customers on the selected page uses `idx_orders_customer_history`, and the open ticket IDs are fetched in a batch for that page. `EXPLAIN QUERY PLAN` confirmed these index choices and reported temporary sorting for timestamp ties or aggregate ordering. At about 100,000 orders the shipment query still has an indexed range. Measure the actual alert workload at that volume before changing indexes or replacing offset pagination with keyset pagination. Substring searches can scan matching rows, and the customer aggregate reads the ticket index.

Run the alert tests with `& '.\venv\Scripts\python.exe' -B -m unittest discover -s backend/tests -p 'test_alerts.py' -v`. Use the full backend suite, frontend tests and build, and the operational database validation command above for regression checks. The dashboard calculates on entry and refresh. It uses saved SQLite records and does not contact courier services or send notifications.

## SQLite database

The [database schema](schema.sql) creates three tables. A primary key identifies one row. A foreign key makes an order or ticket reference an existing customer's phone identifier. Each customer can have several orders and several tickets.

| Table | Fields |
|---|---|
| `customers` | `customer_phone` (TEXT primary key), `customer_name` |
| `orders` | `order_id` (case-insensitive TEXT primary key), `customer_phone`, `created_at`, `status`, `courier`, `awb`, `pincode`, `items`, `total`, `shipped_at`, `delivered_at` |
| `support_tickets` | `ticket_id` (TEXT primary key), `customer_phone`, `created_at`, `channel`, `message`, `status` |

Phone identifiers stay as text, including leading zeros. Order totals use integer rupees, since every CSV total is a whole number. Empty courier, AWB, shipment, and delivery fields become SQL `NULL`. The schema checks identifiers, order milestones, statuses, and ticket channels. Foreign keys are enabled on each connection and protect referenced customers from deletion. [SQLite foreign keys](https://sqlite.org/foreignkeys.html)

The database ships as [data/dailybrew.db](data/dailybrew.db). To initialize it from the validated CSVs on a fresh setup, run these commands from the project root. The first command refuses to replace an existing database. Use `--force` only when you intend to rebuild from CSV.

```powershell
& '.\venv\Scripts\python.exe' -B '.\part-c-order-tracking\import_data.py'
& '.\venv\Scripts\python.exe' -B '.\part-c-order-tracking\validate_db.py'
```

`load_validated_dataset()` supplies the rows from the same read it validates. `create_database()` deduplicates customer rows, uses bound parameters for inserts, and adds the schema and rows in one transaction. A failed insert rolls everything back. `validate_database()` compares every stored field with the CSVs and checks expected tables, indexes, identifier uniqueness, SQLite integrity, and foreign keys. `import_database()` publishes the temporary database only after those checks pass. Even a forced rebuild keeps the current database if staging or validation fails. The importer leaves the CSVs in place. Close processes holding the database open if Windows reports a sharing conflict during replacement.

`connect_database()` uses script-relative paths, returns `sqlite3.Row` objects, and closes the connection when the operation ends. The API opens a separate read-only connection and transaction per request. FastAPI can start and finish the dependency on different worker threads, but each connection serves only its own request. Startup never creates or regenerates the database. A missing or unreadable database yields a safe HTTP 503.

### Administrator order API

Restart FastAPI after updating the code. Sign in to Admin Studio before calling these endpoints. All are read-only GET routes protected by the existing administrator JWT cookie. Normal unauthenticated reads return 401. For local testing, run the following examples in the browser console from Admin Studio after signing in. They use the existing cookie automatically and require no credential values in the commands. Use the same host for both servers, such as `127.0.0.1`.

```javascript
const api = 'http://127.0.0.1:8000/api/admin';
const get = async (path) => {
  const response = await fetch(api + path, { credentials: 'include' });
  return { status: response.status, data: await response.json() };
};
await get('/orders/search?q=DB10231&search_type=order_id');
await get('/orders/search?q=9876500011&search_type=phone');
await get('/orders/search?q=DL883201&search_type=awb');
await get('/customers/9876500011/orders');
```

| Endpoint | Result |
|---|---|
| `GET /api/admin/orders/search?q=DB10231&search_type=auto` | Resolved search type, customer, matched order when applicable, latest order, count, and complete history. `auto` checks all eligible identifier types. If more than one matches, the API returns 409 and asks for an explicit type. |
| `GET /api/admin/orders?page=1&page_size=20&status=shipped&sort_by=created_at&sort_order=desc` | `items`, `page`, `page_size`, `total_items`, `total_pages`. Status is optional. Other sorts are `order_id` and `total`, with `asc` or `desc`. Page sizes range from 1 to 100, and pages past the end return an empty list. Creation date and value sorts use order ID in the same direction to break ties. |
| `GET /api/admin/orders/summary` | Counts by status, customer count, total order value, average order value, and `INR`. |
| `GET /api/admin/orders/DB10231` | Single-order details, including nullable tracking and lifecycle fields. |
| `GET /api/admin/customers/9876500011/orders` | Customer details, full history, count, and latest order. |

For the first example, `search_type` is `order_id`, `matched_order.order_id` is `DB10231`, `latest_order.order_id` is `DB10233`, and `total_orders` is 2. History always sorts by creation time descending, then order ID descending. Order IDs and AWBs are exact, case-insensitive ASCII matches. Phone lookup requires 10 digits and keeps leading zeros. Invalid parameters return 422, absent matches return 404, and database failures return 503. The API uses a sort allowlist and bound SQL parameters. The app avoids custom logging of phone numbers. If you use real data later, remember that default server access logs can record query strings and URL paths. For a local run without those lines, start Uvicorn with `--no-access-log`.

The imported fixture reports **1,000 orders, 300 customers, ₹864,961 total order value, and ₹864.96 average order value**. These order values include packed, shipped, and returned orders. The average rounds to two decimal places; sums use exact integers.

### Index design and recorded benchmark

An index is a sorted lookup structure SQLite can use to jump to matching rows. A composite index stores several columns in a defined order, which lets SQLite filter on the leading column and often return the rows in the requested order. [SQLite query planner](https://sqlite.org/queryplanner.html)

| Index or primary key | Query supported |
|---|---|
| Customer phone primary key | Exact phone lookup |
| Order ID primary key | Exact case-insensitive order lookup |
| `idx_orders_awb` | Case-insensitive AWB lookup and uniqueness, excluding nulls |
| `idx_orders_customer_history` | Customer history ordered by creation date and order ID |
| `idx_orders_status_created` and `idx_orders_created` | Filtered and unfiltered newest-first order listings |
| `idx_orders_status_shipped` | Future shipped-age queries |
| `idx_tickets_customer_status`, `idx_tickets_status_created` | Future per-customer ticket counts and status-ordered ticket lists |

Run the benchmark and tests with:

```powershell
& '.\venv\Scripts\python.exe' -B '.\part-c-order-tracking\benchmark_search.py' --large
& '.\venv\Scripts\python.exe' -B -m unittest discover -s part-c-order-tracking -v
& '.\venv\Scripts\python.exe' -B -m unittest discover -s backend/tests -v
```

The recorded run used Windows build 26200, Python 3.11.9, and SQLite 3.45.1. Each row reports 72 executions from 24 seeded representative values repeated three times after warm-up. Times are in milliseconds, measured by `time.perf_counter()` around SQL execution and fetching rows. The two temporary databases held identical 100,000-order, 30,000-customer fixtures, with the same queries and verified equivalent answers. The benchmark left the 1,000-order application database untouched.

| Dataset | Query | Mean | Median | Min | Max | P95 |
|---|---|---:|---:|---:|---:|---:|
| 1,000 indexed | Phone | 0.1392 | 0.1326 | 0.1120 | 0.2912 | 0.2050 |
| 1,000 indexed | Order ID | 0.1484 | 0.1420 | 0.1193 | 0.2634 | 0.2091 |
| 1,000 indexed | AWB | 0.1320 | 0.1251 | 0.1125 | 0.1888 | 0.1713 |
| 1,000 indexed | History | 0.1281 | 0.1239 | 0.1113 | 0.1673 | 0.1559 |
| 100,000 indexed | Phone | 0.1893 | 0.1815 | 0.1558 | 0.3067 | 0.2653 |
| 100,000 indexed | Order ID | 0.1960 | 0.1798 | 0.1549 | 0.4420 | 0.2823 |
| 100,000 indexed | AWB | 0.1753 | 0.1621 | 0.1464 | 0.2446 | 0.2341 |
| 100,000 indexed | History | 0.1701 | 0.1653 | 0.1460 | 0.2623 | 0.2003 |
| 100,000 scan-only | Phone | 1.3138 | 1.2672 | 1.0861 | 1.9804 | 1.5880 |
| 100,000 scan-only | Order ID | 19.3499 | 18.9221 | 16.3153 | 23.8322 | 22.5325 |
| 100,000 scan-only | AWB | 18.2436 | 17.9586 | 15.4748 | 23.7278 | 21.5143 |
| 100,000 scan-only | History | 16.3169 | 15.9306 | 14.6002 | 20.5304 | 19.6569 |

`EXPLAIN QUERY PLAN` reported `SEARCH` using `sqlite_autoindex_customers_1` for phone, `sqlite_autoindex_orders_1` for order ID, `idx_orders_awb` for AWB, and `idx_orders_customer_history` for history. The scan-only database reported `SCAN` and needed a temporary sort for history. [SQLite query plan output](https://sqlite.org/eqp.html)

For 100,000 orders, exact identifiers and scoped histories use the indexed paths. An indexed history lookup retrieves only that customer's rows. Large offset pages and exact totals still do work as data grows. Use cursor pagination on creation date and order ID if deep pages become frequent, and measure workloads before adding a total-value index or cached statistics. This benchmark covers single-process SQL with warm caches and replicated test histories. HTTP, authentication, response serialization, and concurrency can change end-to-end latency.
