# Daily Brew internship project

Daily Brew is a fictional coffee retailer. This assignment covers Part B, Brew Buddy AI Assistant Optimization, and Part C, the Customer Support Order Tracking Tool. Part A is outside the selected scope.

## Part B goals

- Preserve the supplied baseline's full knowledge-base prompt and implement its provider function with Groq. Capture the provider's input and output token counts and measure latency.
- Keep the five supplied knowledge-base entries and add 10–15 realistic entries about brewing, storage, caffeine, products, offers, and orders. Use JSON for the knowledge base.
- Prepare 15 questions and a one-line expected answer or scoring criterion for each. Include one or two medical questions, an off-topic question, an angry customer, two Hinglish questions, and a question the knowledge base cannot answer.
- Implement keyword retrieval so the optimized assistant sends only two or three relevant entries. Ground answers in those entries, defer unsupported questions to support, and follow the supplied medical-advice and order-handoff rules.
- Run both versions on the same questions and record actual answers, input and output tokens, and latency. Review answers against the written criteria. Report average input and output tokens, estimated cost in rupees per 1,000 questions, average latency, and good answers out of 15. Document the cost formula and price assumptions. Keep API spend well under ₹200.
- A short proposal for supporting a second country is optional.

## Part C goals

- Preserve the four supplied order rows and two ticket rows. Use a script to extend the order dataset to about 1,000 realistic rows.
- Search by phone number, order ID, or AWB. Show all orders for the matched customer, newest first.
- For each open ticket, show the customer's latest order and an editable suggested reply for packed, shipped, delivered, or returned orders.
- Flag undelivered orders shipped more than seven days ago and customers with more than one open ticket. The supplied CSV shows when an order was created. Use a known shipment timestamp for the shipment-age flag and treat missing shipment dates as unknown.
- Use React for the support interface, FastAPI for its endpoints, and SQLite for order data. Explain in the README how search would scale to 100,000 orders and which database indexes support it.

## Stack and workspace

- Windows, PowerShell, Python 3.11.9, and the existing `venv/`.
- React, Vite, Tailwind CSS, Lucide React, Framer Motion, and Recharts for the frontend. Preserve the approved premium coffee-themed design when frontend work starts.
- FastAPI, Uvicorn, and Pydantic for REST endpoints. Groq, python-dotenv, JSON, and keyword retrieval for Brew Buddy.
- CSV for the supplied Part C data and SQLite through Python's `sqlite3` for order storage.
- Git and GitHub for version control and submission.

```text
DailyBrew-Internship/
├── ai-logs/
├── backend/
│   ├── routers/
│   ├── services/
│   └── tests/
├── frontend/
│   ├── public/
│   ├── src/
│   └── tests/
├── part-b-brew-buddy/
│   ├── eval/
│   └── kb/
├── part-c-order-tracking/
│   └── data/
└── venv/
```

Run Python from the project root with `& '.\venv\Scripts\python.exe' --version` in PowerShell. Use that same executable for scripts and `-m pip` commands. Reuse the existing environment and installed packages. Avoid recreating the environment or reinstalling or upgrading dependencies without a demonstrated need.

## REST API

- Start the development server from the repository root with `& '.\venv\Scripts\python.exe' -m uvicorn backend.main:app --host 127.0.0.1 --port 8000`. Swagger and JSON request and response contracts are available at [localhost Swagger](http://127.0.0.1:8000/docs).
- Run backend tests with `& '.\venv\Scripts\python.exe' -B -m unittest discover -s backend/tests -v`. Keep API tests offline and mock the existing chatbot or its provider call.
- Keep the existing chatbot engine under Part B. In the backend, routers handle HTTP, schemas validate JSON, and services adapt the engine and saved files. Use synchronous routes for blocking SDK and disk operations so FastAPI can run them off the event loop.
- Public React uses `GET /api/health` and `POST /api/customer/chat`. The public chat body contains only a question. FastAPI enforces strict mode and returns only customer-safe answer text. The Python measurement logic stays internal.
- Protect `/api/admin/chat`, legacy `/api/chat`, `/api/modes`, `/api/knowledge`, `/api/admin/knowledge/*`, `/api/analytics/*`, and future Part C APIs with the same `require_admin` dependency. Keep customer chat public, rate-limited, and strict. Analytics reads saved runs and distinguishes proposed scores from explicit human approvals.
- Use `/api/auth/login`, `/api/auth/me`, and `/api/auth/logout` with the environment-configured Argon2 account and signed, expiring JWT cookie. Keep the JWT HttpOnly. Require a trusted origin for login and both a trusted origin and the session-bound CSRF header for protected writes. Keep CORS explicit and credentials scoped to admin calls in React.
- Follow the README for the password-hash and secret generation commands and local cookie configuration. Keep HTTPS and Secure cookies for deployments, and disable public Swagger with the documented setting. Process-local limits and expiry are the demonstration safeguards. Logout clears the browser cookie and cannot revoke a copied JWT.
- Use `requirements.txt` for dependency setup and the README for request and response examples, CORS settings, and development-server limitations.

## Frontend conventions

- Use JavaScript and JSX in `frontend/`, npm with the committed lockfile, Vite, React Router, and Tailwind CSS v4. Keep new theme tokens in `src/styles/tokens.css` and global styles in `src/index.css`.
- Keep route views in `src/pages/`, structural wrappers in `src/layouts/`, and reusable controls in `src/components/common/`. Preserve the approved coffee palette, local fonts, keyboard focus, mobile layout, and reduced-motion support.
- Keep public Brew Buddy at `/` and internal views under `/admin`. Keep customer history in browser memory and separate from the playground state. Authentication mocks belong only in isolated tests. Keep order and support ticket data in protected page state. Ticket status updates require the existing session-bound CSRF header. Reply drafts are rule-based and stay in memory.
- Put endpoint calls in `src/services/` and use the shared Axios client. Treat the FastAPI responses as the source of truth. Preserve unknown metrics and pending review states, and avoid retrying chat POST requests automatically.
- Keep Performance Lab under the protected admin branch and hold saved analytics in page memory. Compare Baseline and Smart Strict on the same official sample with missing and failed attempts visible. Keep hybrid and playground data separate, label proposed reviews, and escape spreadsheet formulas in CSV text.
- Keep Knowledge Library read-only and use the protected API to load the original KB. The retrieval simulator calls the local detector and retriever with the chatbot's existing configuration. Show reductions in knowledge entry counts and reserve measured tokens and cost for Performance Lab.
- Keep Playground history in authenticated admin layout memory. Only explicit experiments call the protected chat endpoint. Compare modes sequentially, preserve failed runs and unknown usage, and clear experiment state when admin access ends. Keep manual experiments and exports separate from official evaluations.
- Use `VITE_API_BASE_URL` for the public API URL. Keep Groq credentials and AI processing in Python. Render chatbot responses as text or through a safe renderer.
- Run `npm.cmd ci`, `npm.cmd test`, and `npm.cmd run build` from `frontend/`. Start with `npm.cmd run dev`. Mock chat requests during offline tests and use only the health endpoint for the development connection check.

## Development rules

- Work on one approved task at a time. Verify and report the outcome, then wait for the user's approval before starting the next task. Ask before committing or pushing.
- Use descriptive names, short focused functions, straightforward control flow, and comments that explain the reason for a choice. Explain important code and technical decisions in terms a beginner can follow.
- Review existing files before editing. Preserve the supplied starter logic and sample rows. Keep the optimized assistant separate from the baseline and make generated data traceable to the supplied samples.
- Test each implemented feature through its normal entry point. Include representative inputs and relevant edge cases. Record the commands, actual outcomes, and checks that remain pending. Explain errors, assumptions, and limitations honestly.
- Never fabricate evaluation results, token counts, costs, or AI mistakes. Capture real evidence and document how you verified it.
- Load credentials from local environment variables or a private `.env`. Keep real keys out of code, tracked files, screenshots, logs, and output. Use placeholders in examples. Review session logs for secrets before sharing them.
- Keep submission materials current as work progresses. The final repository needs this file, AI session logs, an `AI_NOTES.md` based on actual work, and a README with setup in under five minutes, measured results, and what you would do with another week. The submission also needs a GitHub link and a walkthrough of at most five minutes that shows the demo, the Part B results, and an AI mistake you caught.
