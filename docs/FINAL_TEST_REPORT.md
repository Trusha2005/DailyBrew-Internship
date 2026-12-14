# Final application test report

**December 14, 2026 (IST).** Windows build 26200, PowerShell, Python 3.11.9, SQLite 3.45.1, Node.js 24.15.0, npm 11.12.1, and headless Chrome. FastAPI and Vite ran locally with isolated admin credentials. Test writes targeted temporary SQLite databases. Provider tests used mocks, and the actual Groq SDK was blocked in the browser fixture.

## Automated checks

| Command | Result |
|---|---|
| `& '.\venv\Scripts\python.exe' -B '.\part-b-brew-buddy\validate_kb.py'` | Passed. Twenty populated, unique records. Independent PDF comparison matched all five supplied entries. |
| `& '.\venv\Scripts\python.exe' -B '.\part-b-brew-buddy\validate_eval.py'` | Passed. Fifteen questions and valid KB references. |
| `& '.\venv\Scripts\python.exe' -B -m unittest discover -s part-b-brew-buddy -p 'test_*.py' -v` | 34 passed. Intent, retrieval, safety, prompt integration, model response handling, and evaluation runner. |
| `& '.\venv\Scripts\python.exe' -B '.\part-b-brew-buddy\test_groq.py' --check-config` | Passed offline for the configured model. No provider request. |
| `& '.\venv\Scripts\python.exe' -B '.\part-c-order-tracking\validate_data.py'` | Passed. 1,000 orders, 300 customers, and 200 tickets. |
| `& '.\venv\Scripts\python.exe' -B '.\part-c-order-tracking\validate_db.py' --allow-ticket-status-changes` | Passed. Integrity and foreign keys passed. Operational ticket status is permitted to differ from CSV seeds. |
| `& '.\venv\Scripts\python.exe' -B -m unittest discover -s part-c-order-tracking -q` | 24 passed. Deterministic generator, import/rollback and original-row preservation. |
| `& '.\venv\Scripts\python.exe' -B -m unittest discover -s backend/tests -q` | 68 passed. Authentication, public and protected chat, analytics, knowledge, orders, replies, tickets, alerts, CSRF and request bounds. |
| `npm.cmd --prefix frontend test` | 41 passed. API service, error handling, metadata, cost formats, filters, state and exports. |
| `& '.\venv\Scripts\python.exe' -m pip check` and `npm.cmd --prefix frontend ls --depth=0` | Passed. Python requirements are consistent and the declared frontend dependencies are installed. |
| `npm.cmd --prefix frontend run build` | Passed. Vite warned about an approximately 516 kB minified entry chunk. |
| `npm.cmd --prefix frontend run lint --if-present` | Skipped by npm because the project has no lint script. |

**167 automated tests passed, zero failures and zero framework-reported skips.** Separate validators and build checks are outside that count. Starlette emitted the existing TestClient dependency deprecation warning. Dependency consistency checks do not replace an advisory scan. The existing environment was reused, and a clean network installation was not timed.

## Browser checks

The browser fixture exercises the real application and protected APIs. Customer and playground responses in this run are simulated provider responses. Saved Performance Lab and Knowledge Library data are real project artifacts. Part C ticket writes occurred only in the copied database.

| Workflow | Browser and offline evidence |
|---|---|
| Customer | Suggestion fills composer. Enter submits and Shift+Enter inserts a line break. Loading, two arbitrary questions, simulated provider failure, explicit retry, simulated clipboard denial, new conversations and history were exercised. The public API contract exposes only answer text. |
| Administrator | Direct protected navigation redirects, wrong credentials are rejected, valid test sign-in returns to protected routes, and sign-out clears page state. Cookie, expiration and CSRF edge cases are also covered by the backend suite. |
| AI management | Performance Lab rendered the saved 59.73% matched total-token reduction. Knowledge Simulator selected the actual `kb-002` brewing passage. Playground compared Baseline and Strict with mock responses and retained experiment history. Detailed export, cost calculator, Hybrid and KB health contracts were covered in local tests and the [earlier Part B browser audit](../part-b-brew-buddy/PART_B_COMPLETION_REPORT.md#automated-and-browser-verification). |
| Order investigation | Browser replay verified original phone, order ID and AWB lookups, filters, paging, sorting, keyboard drawer dismissal, unknown shipment dates, and both CSV scopes. The alert-to-order drawer and customer history navigation also passed. |
| Support and flags | Browser replay verified T501 and T502, real clipboard copy of both edited drafts, confirmed reset, mocked stale and failed writes, and expiry. The exact alert customer scope showed only that customer's open cases. Closing one synthetic ticket dropped the flagged-customer count from 31 to 30, and reopening restored the original status and count. |
| Responsive | All nine major pages at 1440, 1280, 1024, 768, 390 and 375 px. The browser checked container overflow and exercised mobile menu Escape. The Alert workflow also checked narrow records, stale-tab cancellation, failure/recovery and expiry. |
| Accessibility | Source inspection checked labels, keyboard handlers, focus indicators, status announcements, plain-text rendering, meaningful badge labels and reduced motion. Keyboard and narrow-screen spot checks ran in Chrome. Full screen-reader, contrast sweep and cross-browser certification remain unverified. |

No redesign was made during Task 15. No new paid evaluation, production deployment, or external notification ran.

## Security review

- Administrator authentication uses Argon2 verification, an HS256 JWT with issuer, audience, expiration and role checks, an HttpOnly SameSite=Lax cookie, and a session-bound CSRF header on writes. HTTPS mode uses a Secure host-only cookie. Local HTTP is explicitly loopback-only. Signing out clears the cookie. A copied JWT can remain usable until expiry or key rotation. [OWASP session guidance](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html) · [OWASP CSRF guidance](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html)
- All API families were classified and their route registration reviewed. Direct unauthorized checks cover each feature family. Internal order, ticket, alert and evaluation data stay inside the administrator boundary. Authenticated API responses use no-store. Detailed search inputs can still appear in default server access logs. Use `--no-access-log` for demonstrations with sensitive data.
- Public chat permits 20 requests per client and 120 total per minute in one process. Login and admin chat have separate limits. Public and admin chat are capped at 32 KiB with a 2,000-character question limit. The provider SDK does not retry. Shared rate controls, spending limits, trusted proxy behavior and production security remain unverified.
- Parameter binding and validated sorting choices protect SQL queries. Ticket status changes use a transaction. The UI renders messages and model responses as text, and spreadsheet exports quote data and neutralize formula prefixes. Prompt rules reduce but cannot eliminate model-level risks.
- A credential-pattern scan of 175 selected source, documentation, evaluation, and fixture files found no matches. The private root `.env` was left untouched and excluded from the scan. Both environment examples contain placeholders and ignore rules cover local dotenv files. There is no local Git metadata, so tracked files and historical credentials could not be verified. No transcripts were present. Confirm rotation of the historically exposed key before publishing any logs or Git history.

| API route group | Access |
|---|---|
| `GET /api/health`, `POST /api/customer/chat` | Public |
| `POST /api/auth/login` | Public entry with trusted origin and throttling |
| `GET /docs`, `GET /openapi.json`, default related documentation routes | Public when local API documentation is enabled. Only public API schema is shown. |
| `/api/auth/me`, `/api/auth/logout` | Authenticated admin session |
| `/api/admin/chat`, `/api/chat`, `/api/modes`, `/api/knowledge`, `/api/admin/knowledge/*`, `/api/analytics/*` | Admin only |
| `/api/admin/orders*`, `/api/admin/customers/{customer_phone}/orders`, `/api/admin/tickets*`, `/api/admin/alerts/*` | Admin only |

### Corrections

- The existing body limiter covered POST routes but omitted ticket status PATCH requests. FastAPI could buffer and parse an oversized body before ordinary status validation. The middleware now caps those writes at 4 KiB. An offline test verifies HTTP 413 and that the status service is not called.
- Setup instructions lacked a guarded SQLite import in the main quick start, and the root configuration example named administrator fields only in documentation. Added the import step for a missing database and blank or example-valued admin settings. Temporary imports succeeded in regression tests. The existing database and private environment were preserved.
- The author's React decision is now documented from their actual instruction. AI-discovered examples are identified as audit findings so the author can verify them before claiming personal review.

## Repeated SQLite benchmark

Run `& '.\venv\Scripts\python.exe' -B '.\part-c-order-tracking\benchmark_search.py' --large`. Each row uses 72 warmed query executions and row fetching. The 100,000-order indexed and scan-only databases are equivalent temporary fixtures. The 1,000-order application database was opened read-only.

| Lookup | 1,000-order mean ms | 100,000 indexed mean / p95 ms | 100,000 scan-only mean / p95 ms |
|---|---:|---:|---:|
| Phone | 0.1229 | 0.1401 / 0.1785 | 1.0366 / 1.1092 |
| Order ID | 0.1568 | 0.1346 / 0.1593 | 14.8065 / 16.0492 |
| AWB | 0.1354 | 0.1415 / 0.1699 | 15.2647 / 16.3283 |
| History | 0.1300 | 0.1461 / 0.1794 | 14.8819 / 16.1822 |

Query plans used the phone and order primary keys, the unique non-empty AWB index, and the ordered customer-history index. Operational query plans used the shipment status/date index for delayed shipments and the customer/status ticket index for flag grouping and scoped ticket reads. Aggregate sorting can still use temporary storage. The measured 100,000-order queries exclude HTTP, auth, cold start and concurrency. Ticket and alert queries were inspected with `EXPLAIN QUERY PLAN` without a large timing benchmark.

## Outstanding evidence

Both official CSVs contain zero human approvals. Strict Q04 recorded a provider 429 and missing usage. The matched table remains valid for 14 successful pairs, while the original 15-attempt report retains the failure. No Task 15 provider costs were incurred. Submission also needs the author's scoring and AI-note verification, genuine session logs, a shareable repository, and the walkthrough.

## Task 16 verification

The offline checks were rerun with the existing environment and returned the same 167 passing tests. Separate KB, evaluation dataset, synthetic data, SQLite integrity/foreign-key and dependency checks passed. The build passed with the same warning and lint remains unconfigured. Nine fresh screenshots were captured in local Chrome with a temporary account and no live provider requests. Seven genuine Codex phase excerpts were exported and redacted. See the current [submission checklist](FINAL_SUBMISSION_CHECKLIST.md) for remaining evidence.
