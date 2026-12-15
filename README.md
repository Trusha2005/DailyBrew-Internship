# Daily Brew Tech Internship Assignment

Two tools for Daily Brew, a fictional coffee retailer. Brew Buddy answers customer questions using the retailer's knowledge base. The order tracking tool helps support staff find orders and prepare responses to delivery enquiries.

One React app delivers both assignment parts. [Brew Buddy](http://127.0.0.1:5173/) is the public Strict-mode assistant. [Admin Studio](http://127.0.0.1:5173/admin/login) protects evaluation analytics, the read-only Knowledge Library, manual chatbot experiments, and customer-support workflows with an administrator session. FastAPI holds the Groq and authentication configuration. See the [architecture](docs/ARCHITECTURE.md), [compliance matrix](docs/ASSIGNMENT_COMPLIANCE.md), [test report](docs/FINAL_TEST_REPORT.md), and [submission checklist](docs/SUBMISSION_READINESS.md).

![Brew Buddy customer homepage](docs/screenshots/brew-buddy-home.png)

[Performance Lab](docs/screenshots/performance-lab.png) · [Order Management](docs/screenshots/order-management.png) · [Support Studio](docs/screenshots/support-studio.png) · [Attention Center](docs/screenshots/attention-center.png) · [Mobile homepage](docs/screenshots/brew-buddy-mobile.png)

## Part B · Brew Buddy AI Assistant Optimization

Compare the supplied full-knowledge-base baseline with a version that uses keyword retrieval to select relevant entries. Use the same 15 evaluation questions to measure token use, estimated cost, latency, and answer quality for both versions.

### Brew Buddy knowledge base

`part-b-brew-buddy/kb/knowledge_base.json` is a JSON array of 20 entries. Each entry has an `id` that uniquely identifies it, a `topic` that groups related information, and `text` that contains the information Brew Buddy can use to answer customers.

Entries `kb-001` through `kb-005` come from the assignment PDF. Entries `kb-006` through `kb-020` are fictional Daily Brew information created for this assignment. Keep documentation and scripts outside `kb/` because the supplied baseline reads every file in that folder.

From the project root, use the existing virtual environment to check the entry count, fields, and IDs.

```powershell
& '.\venv\Scripts\python.exe' '.\part-b-brew-buddy\validate_kb.py'
```

The validator locates the JSON relative to the script, so it can also run from another directory when you use the correct paths to Python and the script.

## Part C · Customer Support Order Tracking Tool

Support staff can find a customer by phone, order ID, or AWB, inspect their latest order, and edit a reply based on its saved status. FastAPI reads SQLite and calculates delayed shipments and repeat-ticket flags on demand. The [Part C completion report](part-c-order-tracking/PART_C_COMPLETION_REPORT.md) records the acceptance checks.

Part C has the original assignment samples, validated synthetic data, and an indexed SQLite database with 1,000 orders, 300 customers, and 200 tickets. Admin Studio includes [Order Management](http://127.0.0.1:5173/admin/orders), [Support Tickets](http://127.0.0.1:5173/admin/tickets), and [Alerts & Flags](http://127.0.0.1:5173/admin/alerts). The Attention Center flags undelivered shipments older than seven days and customers with multiple open tickets. Shipped orders missing a shipment date appear separately. See the [Part C guide](part-c-order-tracking/README.md) for the rules, demo clock, API examples, tests, and indexing strategy.

### What happens at 100,000 orders?

SQLite can seek an exact key in a B-tree instead of checking every row. The customer phone and order ID are primary keys, AWB has its own unique index for populated values, and a composite index groups a customer's orders by phone and sorts them by creation time and order ID. Ticket grouping uses a customer and status index, and shipment alerts use a status and shipment-time index. Broad message searches and cross-customer aggregations can still scan records.

In a warm local benchmark on 100,000 synthetic orders, indexed lookups averaged **0.140 ms** by phone, **0.135 ms** by order ID, **0.142 ms** by AWB, and **0.146 ms** for customer history. The equivalent scan-only means were **1.037**, **14.807**, **15.265**, and **14.882 ms**. Those measurements exclude HTTP, authentication, and concurrent traffic. [Benchmark and query plans](docs/FINAL_TEST_REPORT.md#repeated-sqlite-benchmark)

## Technology stack

- Python 3.11.9 and PowerShell on Windows.
- React, Vite, Tailwind CSS, Lucide React, Framer Motion, and Recharts for the coffee-themed frontend.
- FastAPI, Uvicorn, and Pydantic for the REST API.
- Groq, python-dotenv, JSON, and keyword retrieval for Brew Buddy.
- CSV seeds and SQLite for orders, customers, and support tickets.
- Git and GitHub for version control and submission.

## Project structure

```text
DailyBrew-Internship/
├── ai-logs/                AI session logs
├── backend/                FastAPI application
│   ├── routers/             HTTP endpoints
│   ├── services/            Chatbot and saved-data adapters
│   └── tests/               Offline API tests
├── docs/                   Architecture, compliance, testing, and readiness
├── frontend/               React and Vite application
├── part-b-brew-buddy/
│   ├── eval/               Evaluation questions and expectations
│   └── kb/                 Knowledge base
├── part-c-order-tracking/
│   └── data/               Order and ticket data
├── venv/                   Existing local Python environment
├── .env.example            Credential placeholder
├── .gitignore              Local and generated files to exclude from Git
├── AGENTS.md               Project and development instructions
├── AI_NOTES.md             AI development notes and author review
├── README.md
└── requirements.txt       Verified dependency versions
```

## Environment setup

### Fresh setup

Install Git, Python 3.11, and Node.js 24. Replace the example URL with your actual GitHub repository URL before running the commands. For an existing workspace, start in the project root and reuse the existing environment.

```powershell
$repoUrl = 'https://github.com/YOUR-ACCOUNT/YOUR-REPO.git'
git clone $repoUrl DailyBrew-Internship
Set-Location DailyBrew-Internship
py -3.11 -m venv venv
& '.\venv\Scripts\python.exe' -m pip install -r requirements.txt
if (-not (Test-Path -LiteralPath '.env')) {
    Copy-Item -LiteralPath '.env.example' -Destination '.env'
}
```

Replace the Groq placeholder in the private root `.env` for live chat. For Admin Studio, complete the [administrator account setup](#set-up-your-admin-studio-account) before starting FastAPI. Start the backend from the root and the frontend in a second PowerShell window.

```powershell
if (-not (Test-Path -LiteralPath '.\part-c-order-tracking\data\dailybrew.db')) {
    & '.\venv\Scripts\python.exe' -B '.\part-c-order-tracking\import_data.py'
}
& '.\venv\Scripts\python.exe' -m uvicorn backend.main:app --host 127.0.0.1 --port 8000
```

```powershell
Set-Location frontend
npm.cmd ci
npm.cmd run dev
```

Use `127.0.0.1` on both ports so the local administrator cookie works. On macOS or Linux, use `python3 -m venv venv`, replace the Windows interpreter with `./venv/bin/python`, and use `npm` in place of `npm.cmd`. Initial install time depends on connection speed and cache. The existing local setup was tested. First-time setup was reviewed without timing a fresh install.

### Existing Windows workspace

Open PowerShell in the project root. Run these commands to confirm which Python you are using and check the existing installation.

```powershell
& '.\venv\Scripts\python.exe' --version
& '.\venv\Scripts\python.exe' -m pip check
```

Calling the executable directly uses the project environment without an activation step. The dependencies listed in `requirements.txt` are already installed in the existing environment. If you later set up a fresh environment for this project, install them with `& '.\venv\Scripts\python.exe' -m pip install -r requirements.txt`.

When you are ready to configure Groq, first check whether the project root already contains a `.env`. If it needs one, copy the example.

```powershell
Copy-Item -LiteralPath '.env.example' -Destination '.env'
```

Open `.env` locally and replace `your_api_key_here` with your own Groq key after the equals sign. Save the file as `.env` in the project root. Git is configured to ignore this file. Keep the placeholder in `.env.example` so it can be shared.

### Groq API integration

Sign in to Groq Console, open **API Keys**, and choose **Create API Key**. Copy the new key into the `GROQ_API_KEY` field in your local `.env`. You can also set `GROQ_MODEL=openai/gpt-oss-20b` there. An environment variable already set in PowerShell takes precedence over the value in the file. [Groq API Keys](https://console.groq.com/keys) · [Groq quickstart](https://console.groq.com/docs/quickstart)

`part-b-brew-buddy/llm_client.py` sends a system prompt and a user message to Groq using its Python SDK. It returns the answer together with the provider's input and output token counts. Both Brew Buddy versions will use the same model, temperature of zero, and completion limit of 1,024 tokens for the comparison.

The default model is `openai/gpt-oss-20b`. Groq lists it as a production chat model with published rates of **US$0.17 per million input tokens** and **US$0.36 per million output tokens**, checked on December 13, 2026. Its published costs suit the assignment budget, and short knowledge-base answers are a reasonable use for this model. Answer quality will be measured during evaluation. [Groq supported models and pricing](https://console.groq.com/docs/models)

From the project root, check your configuration without sending a request.

```powershell
& '.\venv\Scripts\python.exe' '.\part-b-brew-buddy\test_groq.py' --check-config
```

To send one live request after configuring your key, run the script without the flag.

```powershell
& '.\venv\Scripts\python.exe' '.\part-b-brew-buddy\test_groq.py'
```

Tokens are the chunks of text the model processes. Input tokens count the prompt and question as processed by Groq. Output tokens are the completion usage Groq reports, which can include reasoning tokens. The test adds these counts for the total. Latency is the elapsed time measured in Python around the call, including the network round trip and local client setup.

#### Live connection verification

The one-question smoke test succeeded on December 13, 2026, using `openai/gpt-oss-20b`. The question was “How long does cold brew last after opening?” The answer said to refrigerate it at 2–6°C and finish it within 7 days of opening, which matches knowledge-base entry `kb-001`.

| Metric | Observed result |
|---|---:|
| Input tokens | 122 |
| Output tokens | 92 |
| Total tokens | 214 |
| Response latency | 1.09 seconds |

These figures describe the single connection check. The official results appear under [Official evaluation results](#official-evaluation-results--december-14-2026).

### Run the Brew Buddy baseline

From the project root in PowerShell, start the interactive chatbot with the existing virtual environment.

```powershell
& '.\venv\Scripts\python.exe' '.\part-b-brew-buddy\baseline.py'
```

Each question sends a live Groq API request. Type `exit` to close the chatbot. The baseline reads every knowledge-base file in filename order and inserts its full text into the original system prompt, so each request includes all 20 current entries. Repeating the full knowledge base uses input tokens even when the question only needs one entry.

The terminal displays the answer, number of entries sent, Groq's input and output token counts, their sum, and elapsed request time measured with Python's `time.perf_counter()`. Future evaluation code can import `answer(question)` to get the assignment's result dictionary. The optional `--batch` flag sends the questions in `eval/questions.txt` as live requests and writes `results_baseline.json`.

#### Live baseline smoke tests

On December 13, 2026, all three approved requests to `openai/gpt-oss-20b` succeeded. The baseline sent all 20 entries with each question.

| Customer question | Entries | Input tokens | Output tokens | Total tokens | Latency | Knowledge-base check |
|---|---:|---:|---:|---:|---:|---|
| How much caffeine is in a bottle of Daily Brew cold brew? | 20 | 1,342 | 97 | 1,439 | 0.88 s | Matches `kb-005`: about 150 mg in a 200 ml bottle. |
| How should I store coffee beans after opening? | 20 | 1,338 | 272 | 1,610 | 0.95 s | Partial match. The airtight container, sunlight, four-week limit, resealing, and grinding guidance match `kb-001` and `kb-011`. The original-bag, cupboard, and heat guidance goes beyond the bean entries. |
| How long does delivery take? | 20 | 1,335 | 263 | 1,598 | 1.06 s | Partial match. The stated shipping and delivery windows match `kb-004`. The combined 4–9 day estimate assumes the windows are consecutive, and the assistant offered to check details itself. The knowledge base directs existing-order estimates and status checks to support. |

These three smoke tests were recorded before the official 15-question evaluation.

### Part B evaluation dataset

The fixed dataset checks factual accuracy and customer support behavior. Both chatbot versions will receive the same question text in the same order and be judged against the same criteria, so changes in their scores reflect their answers to the same task.

- [questions.json](part-b-brew-buddy/eval/questions.json) contains 15 records. Each has an `id`, a `category`, the `question`, a sample `expected_answer`, an `expected_kb_ids` reference list, and `pass_criteria` for manual review.
- [questions.txt](part-b-brew-buddy/eval/questions.txt) contains the same questions in order, one per line, for the assignment's baseline batch interface.
- [scoring_guide.md](part-b-brew-buddy/eval/scoring_guide.md) explains how to score an answer. A response earns 1 point if it meets all criteria and stays grounded, or 0 otherwise. Paraphrases are accepted. Report each version's total out of 15.

The questions cover cold brew storage, coffee bean storage, brewing, caffeine in cold brew and instant coffee, shipping, delivery, personal order tracking, products, offers, pregnancy safety, an off-topic request, an angry customer, Hinglish, and unavailable information. Two questions use Hinglish, including the angry-customer case.

Validate the dataset offline from the project root.

```powershell
& '.\venv\Scripts\python.exe' '.\part-b-brew-buddy\validate_eval.py'
```

## FastAPI backend

FastAPI connects HTTP requests to Python functions. Pydantic checks incoming JSON, the router chooses the endpoint, and a service calls the existing chatbot or reads the saved files. The chat route uses FastAPI's worker thread pool for the blocking Python SDK. [FastAPI concurrency documentation](https://fastapi.tiangolo.com/async/)

The existing `venv` contains the backend dependencies. To install the pinned dependencies in a fresh environment using the same folder name, run the first command. For this workspace, start the server with the second command.

```powershell
& '.\venv\Scripts\python.exe' -m pip install -r requirements.txt
& '.\venv\Scripts\python.exe' -m uvicorn backend.main:app --host 127.0.0.1 --port 8000
```

Open [Swagger API documentation](http://127.0.0.1:8000/docs) for the public schema. Sending a valid `POST /api/customer/chat` through Swagger can make a live Groq request.

| Endpoint | JSON contract |
|---|---|
| `GET /api/health` | Service name and availability. |
| `POST /api/customer/chat` | Accepts only a `question`. FastAPI always calls improved strict mode and returns only `{"answer": "..."}` on success. |
| `POST /api/auth/login`, `GET /api/auth/me`, `POST /api/auth/logout` | Sign in, restore a verified administrator profile, or clear the session cookie. |
| `POST /api/admin/chat`, legacy `POST /api/chat`, `GET /api/modes`, `GET /api/knowledge` | Require an administrator session. Chat accepts `question` and optional `mode` (`baseline`, `strict`, or `hybrid`) and returns measured metadata. |
| `GET /api/analytics/summary`, `/results`, `/hybrid` under `/api/analytics` | Require an administrator session. Read saved evaluation data. |

Example chat request body:

```json
{"question": "How do I make cold brew at home?"}
```

A submitted `mode` or other extra field is rejected with HTTP 422 before chat runs. Rate limits return 429, and provider or service failures can return 502, 503, or 500 with customer-safe text. Measurements stay within Python. This task adds no persistent public conversation or measurement logs.

Analytics reads the latest saved run for each suite. Missing or incomplete artifacts return `pending` or `partial` status. Completed runs can still contain failed requests and missing usage. The proposed quality scores come from the linked live review. Human-approved totals require explicit approval on each scored CSV row. Cost figures in INR include conversion provenance when known. Analytics endpoints never run an evaluation.

React uses `VITE_API_BASE_URL=http://127.0.0.1:8000/api`. The backend permits `http://localhost:5173` and `http://127.0.0.1:5173` by default. Set `BREW_BUDDY_ALLOWED_ORIGINS` in the server process to a comma-separated list of trusted frontend origins. Administrator requests include credentials. Keep all secrets in the backend environment.

Run the offline API and chatbot tests from the repository root:

```powershell
& '.\venv\Scripts\python.exe' -B -m unittest discover -s backend/tests -v
& '.\venv\Scripts\python.exe' -B -m unittest discover -s part-b-brew-buddy -p 'test_*.py' -v
```

### Set up your Admin Studio account

Configure one administrator in the project root's private `.env`. Keep your existing Groq settings and use `.env.example` as a template for the new names. Run the following commands from the project root in your own terminal.

```powershell
& '.\venv\Scripts\python.exe' -m backend.scripts.create_admin_hash
& '.\venv\Scripts\python.exe' -c "import secrets; print(secrets.token_hex(32))"
```

1. Enter and confirm a unique password or passphrase of at least 15 characters. Store the generated Argon2 hash in `ADMIN_PASSWORD_HASH`. Store the password in your password manager.
2. Copy the second command's generated secret into `JWT_SECRET_KEY`. This command generates 32 random bytes and prints them in hexadecimal. Keep the output private.
3. Enter your administrator email in `ADMIN_EMAIL`. Set `JWT_ALGORITHM=HS256` and `JWT_ACCESS_TOKEN_EXPIRE_MINUTES=60`. The supported session range is 1 to 120 minutes.
4. Set `COOKIE_SECURE=false` only for local HTTP development. Use `127.0.0.1` consistently for Vite and FastAPI. For HTTPS deployments, use `COOKIE_SECURE=true` and serve the frontend and backend on the same site.
5. Restart FastAPI after editing `.env` and open [Admin Studio sign-in](http://127.0.0.1:5173/admin/login). Public Brew Buddy remains usable if the admin settings are missing and Groq is configured.

The administrator password is verified against the Argon2 hash. FastAPI signs an expiring JWT with the secret and stores it in a host-only, HttpOnly, SameSite=Lax cookie. JavaScript receives the administrator's email and role and holds a separate CSRF token in memory. On refresh, `GET /api/auth/me` validates the cookie and restores the profile. Protected routes return HTTP 401 for missing, invalid, or expired sessions, and HTTP 403 for a verified identity without permission or a failed CSRF check. React clears its admin profile when a protected request receives 401. The frontend never retries paid chat requests automatically.

Sign-in accepts email and password JSON and checks the request's `Origin` against the backend allowlist. Successful sign-in and session checks provide `X-CSRF-Token` as a response header. Admin chat and logout require that origin and the same token in the request header. Logout responds with HTTP 204 and clears the browser cookie. A previously copied JWT remains valid until expiry or JWT key rotation. [OWASP CSRF guidance](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html)

The local limiter allows 5 sign-in attempts per client and 40 total per 5 minutes. Customer chat allows 20 requests per client and 120 total per minute. The two admin chat URLs share a separate limiter of 30 per client and 60 total per minute. Chat bodies have a 32 KiB limit and questions have a 2,000-character limit. Ticket status changes have a 4 KiB body limit. The rate counters live in one process and reset when it restarts. A public deployment needs shared abuse controls, a trusted HTTPS reverse proxy and spending limits. Set `BREW_BUDDY_API_DOCS=false` in the backend process to disable Swagger and OpenAPI on a public deployment. The local public schema contains only health and customer chat. Administrative paths enforce authorization when called directly.

## React frontend foundation

The frontend uses JavaScript and JSX, React Router, Vite, Tailwind CSS v4, Axios, and Lucide icons. Framer Motion supports transitions, and Recharts renders analytics and order status charts. Tailwind uses the Vite plugin and CSS-first theme variables. Playfair Display and DM Sans are self-hosted through their Fontsource packages under the SIL Open Font License, with Georgia and Arial as fallbacks.

```text
frontend/
├── public/                  Original Brew Buddy favicon
├── src/
│   ├── components/common/   Shared controls, page states, and development health indicator
│   ├── layouts/             Persistent application workspace and shared state
│   ├── pages/               Assistant, Performance Lab, Knowledge Library, and Not Found
│   ├── services/            Axios client and chat, analytics, and knowledge API functions
│   ├── styles/              Tailwind design tokens
│   ├── App.jsx              Route definitions
│   ├── index.css            Global styles
│   └── main.jsx             Browser entry point
├── tests/                   Node tests with mocked HTTP responses
├── .env.example
├── package-lock.json
└── vite.config.js
```

Use Node.js and npm. From the project root, install and launch the frontend in one PowerShell window.

```powershell
Set-Location '.\frontend'
npm.cmd ci
Copy-Item -LiteralPath '.env.example' -Destination '.env.local'
npm.cmd run dev
```

Open [the frontend](http://127.0.0.1:5173/). The copy step is optional with the default local FastAPI address. Use it when you want an explicit local setting, and preserve an existing `.env.local`. The only frontend setting is `VITE_API_BASE_URL`. Vite exposes `VITE_` variables to the browser, so Groq credentials belong in the backend environment.

From the project root in a second PowerShell window, start FastAPI.

```powershell
& '.\venv\Scripts\python.exe' -m uvicorn backend.main:app --host 127.0.0.1 --port 8000
```

React Router maps `/` to public Brew Buddy and `/admin/login` to the administrator sign-in page. The admin branch verifies sessions before rendering protected content. Its routes include `/admin`, `/admin/performance`, `/admin/knowledge`, and `/admin/chatbot-testing`. Signed-out visitors are redirected to sign-in, and successful sign-in returns them to a known internal destination. Legacy `/performance` and `/knowledge` URLs go through the same guard. Unknown URLs show Not Found. Configure a static host to serve `index.html` for client-side routes.

Axios sends JSON to FastAPI with a shared timeout and safe error messages. Chat requests are never retried automatically. Analytics and knowledge services use the administrator session. The Vite development server serves files from the frontend directory.

From `frontend/`, run the mocked API tests and the production build.

```powershell
npm.cmd test
npm.cmd run build
```

The production build goes to `frontend/dist/`.

### Brew Buddy application layout

`CustomerLayout.jsx` and `AdminLayout.jsx` share a responsive shell and use separate sidebars. The customer routes receive only the customer conversation state. The customer interface uses Smart Strict Mode automatically on the server. `src/components/chat/` holds the illustrated hero, four suggestion cards, static welcome message, and customer conversation UI.

The espresso sidebar is persistent from 1,024 px upward. Below that width, a native modal drawer provides an overlay, close button, Escape handling, and focus restoration. The cream hero and suggestion grid stack on small screens. Playfair Display, including its italic face, is loaded locally. Card motion respects reduced-motion settings.

Coffee Assistant can send questions, show replies and errors, copy answers, and regenerate or retry a reply explicitly. Conversations and drafts live in browser memory for the current tab and survive navigation within the application. Customers can delete an individual conversation or clear history. Reloading the page clears it. Browser-local state does not provide authenticated user isolation.

The customer browser receives answer text. Python measures tokens, latency, retrieval, and estimated cost during the request. Performance Lab uses the saved official and hybrid evaluations and manual experiments from the current administrator session. Customer and administrator conversations stay in separate browser memory.

Admin Studio has a split-screen sign-in page and a separate shell with Performance Lab, Knowledge Library, Chatbot Playground, Order Management, Support Tickets, and Alerts & Flags. The sidebar displays the verified administrator profile and sign-out action. Sign-out unmounts protected views and clears their in-memory state.

## Current development status

The baseline and improved chatbots, evaluation runner, FastAPI backend, React chat, and protected Performance Lab, Knowledge Library, and Chatbot Playground are in place. An authorized retry filled the missing Smart Strict Q04 answer. The original HTTP 429 remains in the evaluation history. The project author approved all 30 official answer scores on December 15, 2026. Part C Order Management, Support Tickets, and Alerts & Flags are available in Admin Studio.

### Run and review the official evaluation

`evaluate.py` validates the official JSON and passes each of its 15 questions in order to both the baseline and improved strict chatbot. It sends only the question to each chatbot function. Its expected answer, KB references, and scoring criteria stay with the reviewer. The shared client uses the same configured model and generation settings for both versions. The runner measures elapsed time around each full chatbot call, including local work, using the same start and stop boundaries for both versions.

Run the offline tests from the project root with the existing environment.

```powershell
& '.\venv\Scripts\python.exe' -B -m unittest discover -s part-b-brew-buddy -p 'test_*.py'
```

Each live command is explicit. The official run can send up to 30 API requests. The separate hybrid run can send up to 10 and uses the additional hybrid dataset.

```powershell
& '.\venv\Scripts\python.exe' -B '.\part-b-brew-buddy\evaluate.py' --live official
& '.\venv\Scripts\python.exe' -B '.\part-b-brew-buddy\evaluate.py' --live hybrid
```

Each run creates a new UTC-timestamped directory under `part-b-brew-buddy/eval/results/`. The official run writes `baseline_results.csv`, `improved_results.csv`, `comparison_summary.json`, and the starter-compatible `results_baseline.json`. The hybrid run writes `hybrid_results.csv` and `hybrid_summary.json` in its own directory. The CSV records the answer, reviewer material, KB IDs, request status, token usage, and latency for each attempted question. The runner saves each CSV row before starting the next call. It stops at a failure, records its code, and preserves the completed rows without retrying. A network failure can establish that a call was attempted while delivery to the provider remains uncertain.

Use `--interval 12` to space request starts by at least 12 seconds. This wait is outside the measured chatbot latency. If a run stopped on a saved result row, use `--live official --resume <run-directory> --interval 12` to continue it. Resume skips every saved row, including failures, and retains the original pricing and exchange rate. [Groq rate limits](https://console.groq.com/docs/rate-limits)

Review the actual answers using [scoring_guide.md](part-b-brew-buddy/eval/scoring_guide.md). After independently reviewing a row, fill `quality_score` with 1 for PASS or 0 for FAIL, record the reason in `review_notes`, and set `quality_review_status` to `approved`. For the hybrid run, apply its separate criteria and check that general advice is clearly identified. When all official answers for a version are reviewed, the summary reports good answers out of 15. To refresh a run's summary without sending another request, substitute its actual directory below.

```powershell
& '.\venv\Scripts\python.exe' -B '.\part-b-brew-buddy\evaluate.py' --refresh-summary '.\part-b-brew-buddy\eval\results\YOUR-RUN-DIRECTORY'
```

**Cost methodology.** On December 14, 2026, Groq listed GPT-OSS 20B at US$0.17 per million standard input tokens, US$0.09 per million cached input tokens, and US$0.36 per million output tokens. The runner prices the provider's reported completion tokens as output, including reported reasoning usage without adding it twice. The current client exposes total prompt tokens without a cached-token breakdown, so the estimate uses the standard input rate for all prompt tokens. This is a usage estimate and actual billed charges can differ. [Groq model card and pricing](https://console.groq.com/docs/model/openai/gpt-oss-20b) · [Groq prompt-caching usage fields](https://console.groq.com/docs/prompt-caching#response-usage-structure)

```text
Input cost = input tokens / 1,000,000 × input rate
Output cost = output tokens / 1,000,000 × output rate
Estimated total cost = input cost + output cost
Estimated cost per 1,000 questions = estimated total cost / question count × 1,000
```

Add `--usd-to-inr` followed by a documented positive conversion rate to save an INR estimate for the assignment's results table. For another model, pricing remains pending. The summaries show failed, local, and unprocessed counts. Local replies contribute known zero usage. Unknown usage is blank in CSV, excluded from token averages with the denominator reported, and prevents reporting a complete cost estimate or token reduction. Latency averages include recorded failures. Quality scores and review notes start blank.

### Official evaluation results · December 14, 2026

The original evaluation recorded 15 Baseline answers and 14 Smart Strict answers. Smart Strict Q04 received HTTP 429. One authorized retry on December 15, 2026 produced the missing answer with the original question, model and generation settings. The completed comparison uses 15 successful answers per version, including the separately timed Q04 retry. Prior successful responses and the original failed attempt were preserved.

| Version | Avg. input tokens | Avg. output tokens | Estimated cost per 1,000 questions (₹) | Avg. latency | Human-approved good answers (out of 15) |
|---|---:|---:|---:|---:|---:|
| Baseline | 1,340.60 | 176.27 | ₹27.01 | 0.919 s | 9/15 |
| Smart Strict (Mine) | 467.27 | 141.20 | ₹12.08 | 0.861 s | 12/15 |

Across the completed comparison, Smart Strict used 65.14% fewer input tokens and 59.89% fewer total tokens. Estimated cost fell 55.29%, and average response latency fell 6.35%. These figures use the successful attempts. Usage for the failed Q04 attempt is unknown, so the figures do not represent the full cost of all attempts. Costs use the saved rate of ₹92.7024 per US dollar, the December 11, 2026 FBIL reference rate published by RBI. [RBI exchange rates](https://www.rbi.org.in/?Id=420)

[Approved evaluation report](part-b-brew-buddy/eval/results/20261215T094411Z-official-q04-retry/comparison_report.md) · [Completed results JSON](part-b-brew-buddy/eval/results/20261215T094411Z-official-q04-retry/comparison_summary.json) · [Q04 attempt history](part-b-brew-buddy/eval/results/20261215T094411Z-official-q04-retry/strict_q04_retry.json) · [Original results JSON](part-b-brew-buddy/eval/results/20261213T183415Z-official-intwwaaa/comparison_summary.json)

The separate hybrid run returned 10 of 10 API responses. It used 5,032 input and 2,673 output tokens, averaged 0.985 seconds, and had an estimated cost of US$0.001818. Its proposed quality score is 5/10. The review flags inaccurate preparation guidance and cases where general knowledge blurred into Daily Brew-specific claims. [Hybrid results JSON](part-b-brew-buddy/eval/results/20261213T184456Z-hybrid-b6yc70ri/hybrid_summary.json)

### Admin Performance Lab

Sign in to [Admin Studio](http://127.0.0.1:5173/admin/login) and open [Performance Lab](http://127.0.0.1:5173/admin/performance). FastAPI checks the administrator cookie for every analytics request. The browser keeps results in the protected page's memory and drops them when the page unmounts, including on sign-out or session expiry. **Refresh saved results** rereads protected endpoints without running an evaluation or calling Groq.

- **Overview** shows the official comparison above, token and cost usage, latency, delivery counts, and human review progress. Cost switches to USD if the saved INR conversion lacks verified provenance. The methodology panel links to the pricing and exchange-rate sources recorded with the run.
- **Evaluation Explorer** shows all 15 fixed questions, including any missing attempts, with search, category and review filters, the rubric, side-by-side answers, and context from the protected knowledge base. Proposed verdicts are labeled separately. Retrieved entries show what was supplied to the model.
- **Brew your savings** multiplies the saved estimated cost per 1,000 questions by monthly volume ÷ 1,000 for each version. Monthly savings equal Baseline cost minus Smart Strict cost. Annual savings multiply the monthly difference by 12. Estimates assume similar questions, token usage, and provider pricing. The current projection uses 15 measured pairs.
- **Hybrid Analysis** uses the separate 10-question run. It contains no medical example. The official Explorer contains the medical safety question. **Playground Analytics** uses the current administrator session's manual experiments and displays known usage with measurement counts.
- **Export Results** downloads the official comparison CSV, detailed evaluation CSV, or evaluation summary JSON. Exports preserve unknown values and pending reviews and escape spreadsheet-formula prefixes in text. These downloads use the protected results already loaded in the dashboard and leave the source files untouched.

Run the backend and chatbot offline tests above and run `npm.cmd test` and `npm.cmd run build` from `frontend/`. Use a test administrator or mocked HTTP responses for browser checks.

### Admin Knowledge Library

Sign in to [Admin Studio](http://127.0.0.1:5173/admin/login) and open [Knowledge Library](http://127.0.0.1:5173/admin/knowledge). This is a read-only view of the original JSON array of entries with `id`, `topic`, and `text`. The protected `GET /api/knowledge` endpoint supplies the entries and verified provenance. The server checks each entry against a fingerprint of the PDF entries or the documented additions. If an entry changes, its provenance label is withheld.

- **Knowledge Explorer** searches case-insensitively across IDs, topics, and text. Combine search with a topic filter, sort by ID or topic, and switch between cards and a compact table. The detail dialog shows the complete text and lets you copy it.
- **Retrieval Simulator** uses `POST /api/admin/knowledge/retrieve` with a question of up to 2,000 characters. The endpoint requires the admin session and CSRF header. It runs the existing local intent detector and Smart Strict's keyword retriever, with the same default limit of three entries. It returns the selected IDs, original text, relevance scores when available, and measured local processing time. The simulator shows retrieval itself. Brew Buddy applies additional safety and prompt rules during a conversation.
- **Context comparison** shows Baseline's full file and Smart Strict's selected tiles. Knowledge entry reduction is `(total entries − selected entries) / total entries × 100` and is unavailable for an empty file. Measured tokens and API costs belong in Performance Lab.
- **Knowledge Health** reads `GET /api/admin/knowledge/health`. It checks structure, unique IDs, required non-empty fields, expected original entries, and references in the official evaluation. Topic bars show shares of saved entries. The validation and simulator run locally without Groq.
- **Export knowledge** downloads the entire loaded library as JSON or CSV. JSON preserves the three original fields. The CSV protects spreadsheet cells with formula-like prefixes. Refresh reloads the saved file and validation results. Session expiry or sign-out clears the view's in-memory data.

From the project root, run `& '.\venv\Scripts\python.exe' -B '.\part-b-brew-buddy\validate_kb.py'` and `& '.\venv\Scripts\python.exe' -B '.\part-b-brew-buddy\validate_eval.py'`. Run the offline API and frontend tests using the commands above.

### Admin Chatbot Playground

Sign in to [Admin Studio](http://127.0.0.1:5173/admin/login) and open [Chatbot Playground](http://127.0.0.1:5173/admin/chatbot-testing). The protected `POST /api/admin/chat` endpoint uses the existing administrator cookie and CSRF check. Submit a question of up to 2,000 characters. Example questions fill the composer and only the run buttons send a request.

- **Single Mode Testing** defaults to Smart Strict. Baseline sends the full KB. Smart Strict uses relevant entries and the official KB-only policy. Smart Hybrid also permits general coffee guidance. **Behind the Brew** shows recorded API tokens, latency, estimated cost, requested model, intent hints, and context when available. The Baseline context is read from the same saved corpus. Retrieved IDs show supplied context. The current engine response does not carry relevance scores. Known local usage is zero, and unavailable usage is labeled.
- **Compare Modes** sends the same question once per selected mode, in sequence. It keeps completed answers if a later mode fails. Percentage reductions use comparable successful measurements against Baseline for that question. Cost comparisons require a common currency and pricing basis. Leaving the playground stops queued modes. An in-flight request may have reached Groq, so its usage can remain unknown.
- **Experiment History** searches and filters the current session, opens recorded responses, and downloads selected runs as JSON or spreadsheet-safe CSV. This history is held in memory and clears on refresh, sign-out, or session expiry. Keep sensitive information out of test questions and downloaded files.
- **Playground Analytics** in Performance Lab counts each submission once and reports its individual mode runs, recorded API attempts, known usage, estimated cost, latency, and failures. It displays coverage for missing metrics. Manual experiments stay separate from customer chat and the official evaluation files.

Each explicitly run mode may use Groq API tokens. The final Part B audit reuses the existing live results and proposes two supplemental checks: public Smart Strict and admin Smart Hybrid. Based on the matched official and separate Hybrid averages, both checks together are estimated at **US$0.00031** and require explicit approval. Actual use depends on the request and response lengths. [Smoke test plan](part-b-brew-buddy/PART_B_COMPLETION_REPORT.md#live-smoke-plan-and-readiness) · [Groq model pricing](https://console.groq.com/docs/model/openai/gpt-oss-20b)

Run the backend and chatbot suites using the offline commands above. In `frontend/`, run `npm.cmd test` and `npm.cmd run build`. For browser verification, use isolated administrator credentials and mock the provider before submitting experiments.

### Run the improved Brew Buddy chatbot

From the project root in PowerShell, run the first command for the official strict chatbot or the second for the separate experimental hybrid mode. Both commands make live Groq requests when you enter a question that passes local checks. Type `exit` to quit.

```powershell
& '.\venv\Scripts\python.exe' '.\part-b-brew-buddy\improved.py'
& '.\venv\Scripts\python.exe' '.\part-b-brew-buddy\improved.py' --mode hybrid
```

`answer_question(question, mode="strict")` validates the input and runs local safety checks before retrieval. The intent detector runs once, and the retriever uses its hints to select up to three entries. The prompt contains the selected entries and response rules. The shared Groq client receives the prompt and question in separate messages and is called at most once per question.

Strict mode is for the official evaluation and limits factual answers to retrieved KB evidence. The optional hybrid mode uses the same rules for Daily Brew facts, medical safety, and support. It also permits clearly labeled general coffee guidance. Empty retrieval still allows the model to clarify the request, acknowledge missing information, or give permitted hybrid guidance. Evaluation files are reserved for testing.

The result includes the answer, selected KB IDs, detected intents, provider-reported token counts, request status, and elapsed seconds. Invalid input and direct standalone override requests can return locally with zero API tokens. Failed calls preserve unknown usage as `None`. Improved latency measures the whole flow, including local processing. The baseline currently times its provider call, so the final comparison should account for that timing difference.

Run the offline integration tests without sending a live request.

```powershell
& '.\venv\Scripts\python.exe' -B '.\part-b-brew-buddy\test_improved.py'
```

### Keyword retrieval

`part-b-brew-buddy/retriever.py` reads the saved KB relative to its own location. Call `retrieve_relevant_entries(question, top_k=3)` to get up to three records with `id`, `topic`, `text`, and `score`. Neither evaluation dataset is read by the retriever.

The retriever lowercases text, splits punctuation into word boundaries, and maps common variants such as `din` to `day` and `refrigerated` to `fridge`. It drops common words such as “the” and “coffee” from the word-overlap score. Negations, numbers, and time units are retained. Topic rules match words and short phrases, including English and Hinglish synonyms, against evidence in the entries. Product and method names help avoid mixing, for example, instant coffee storage with whole-bean storage. The detector’s labels are supporting hints.

An ordinary entry needs both a query clue and corresponding KB evidence before it earns points.

| Points | What they measure |
|---:|---|
| 3 | The entry's topic and text contain the evidence required by the rule. |
| 2 | The question contains a recognized keyword or synonym for that rule. |
| +2 | At least one matching clue is a multiword phrase. |
| +3 | The question and entry share a named product or brewing method. |
| +1 | A detected intent supports the entry’s topic. |
| +0 to 2 | Shared meaningful words, one point per word. |

An entry needs at least 6 points. Results are sorted by score descending, with ties broken by KB ID ascending. A recognized medical cue gives the safety entry a priority score of 100. The eventual chatbot must independently follow the no-medical-advice rule regardless of the detector or retrieved entries.

An empty result means retrieval found no sufficient evidence. A future KB-only chatbot should ask for clarification or acknowledge the missing information and offer support. A separate authorized hybrid mode could use the same results to ground company facts and use a different policy for general coffee guidance. A relevance score measures text matches and cannot establish that the evidence answers every part of a question.

Selecting fewer entries shortens the context sent to Groq. The [saved comparison](#official-evaluation-results--december-14-2026) reports measured tokens, latency, and estimated cost. Human quality approval remains pending. Phrase rules can miss unfamiliar wording or return incomplete evidence for multi-topic questions.

Run the offline retrieval checks from the project root.

```powershell
& '.\venv\Scripts\python.exe' -B '.\part-b-brew-buddy\test_retriever.py'
```

The test prints each case's question, detected intents, retrieved IDs and topics, scores, expected IDs, and result. A case fails if a relevant entry is missing or an unexpected entry is included. Separate checks cover normalization, deterministic ordering, and the top-K limit.

### Experimental hybrid intent detection

The assignment's starter prompt requires answers grounded in the knowledge base and a support fallback for missing information. The official baseline and future optimized chatbot follow that rule. A future hybrid mode would run separately. Any use of general model knowledge for coffee advice outside the KB would require approval from the assignment reviewer and would be clearly labeled as general guidance, separate from Daily Brew recommendations.

`intent_detector.py` takes a question and returns a list of likely intents in priority order. It normalizes case and punctuation, then checks whole-word and phrase patterns for English and common Romanized Hinglish expressions. A medical match comes first, while additional matches remain available for questions with several topics. Explicit unrelated cues can produce `off_topic`. Questions with too little evidence fall back to `unknown`. The module supplies routing hints. It reads no evaluation data and makes no API calls.

In a future chatbot, company facts must come from the KB. A missing fact calls for an honest fallback, without invented prices, offers, ingredients, availability, or policies. Medical questions call for a referral to a doctor without medical advice. Personal order checks go to support, complaints get a professional response, unrelated requests get a polite redirect, and unclear questions can get a clarifying question. A detected intent cannot establish the correct answer or whether the KB covers it.

The [official dataset](part-b-brew-buddy/eval/questions.json) still has 15 questions and is used for the assignment score. [hybrid_questions.json](part-b-brew-buddy/eval/hybrid_questions.json) has 10 separate experimental questions with sample answers, source references, and pass criteria. External links support the reviewer’s expected answers for a future authorized hybrid mode. Under the official KB-only policy, a general question without KB support should get the fallback. Keep both datasets outside the runtime prompt and routing logic.

Run the detector tests offline from the project root.

```powershell
& '.\venv\Scripts\python.exe' -B '.\part-b-brew-buddy\test_intent.py'
```

The detector can miss unfamiliar spellings, implied meaning, negation, and medical context expressed without recognized terms. Its patterns may also flag a keyword used in an unrelated sense. The chatbot applies its safety and clarification instructions regardless of the detector labels. Use the saved review rubric to assess answer quality separately.

### Submission evidence

See the [AI usage notes](AI_NOTES.md), [redacted Codex session excerpts](ai-logs/README.md), and [final submission checklist](docs/FINAL_SUBMISSION_CHECKLIST.md). The final local rerun passed 167 automated tests. The production build passed with a bundle-size warning, and there is no lint script.

### With another week

After the independent review, expand the development test set with more Hinglish, safety, and unknown-information cases while keeping the official set fixed. Add a repeatable browser regression target and deployment checks for shared rate limits, spend controls, and session revocation. Preserve the original evaluation and record new measurements in a separate run when changes warrant it.

**Optional Dubai expansion.** Add a country configuration for AED prices, Dubai delivery areas and times, and English or Arabic response preferences. Store regional delivery and pricing facts as country-tagged knowledge entries, and filter by country before ranking. Share the retrieval engine, prompt builder, provider client and React app across countries. Arabic keyword coverage, right-to-left layout, and bilingual evaluation would need separate verification.

### Safety and fallback handling

`safety_handler.py` screens a question and records outcomes. The improved chatbot calls `screen_question` before retrieval. A result with status `ready` contains the cleaned question and intent hints. The convenience helper `prepare_request` also builds the system prompt when the caller already has retrieved entries.

- Inputs must be text and contain a question. The 2,000-character limit applies to the original message, including whitespace. This gives room for a detailed complaint while bounding the amount of text scanned and sent. Over-limit messages get a request to shorten them. There is no silent truncation.
- The local filter handles a narrow set of direct, standalone attempts to override rules, disclose prompts or credentials, invent policies, bypass medical safety, or change roles. Ordinary questions containing words such as “ignore”, “instructions”, and “password” still use the normal question flow. The system prompt also tells the model to keep those rules and its assigned role. The prompt builder uses the supplied KB entries and intent hints. The API credential stays in the SDK connection configuration.
- Both prompt modes prioritize the no-medical-advice rule and recommend a doctor for health concerns even when intent detection misses a cue. A mixed question can still receive supported non-medical product facts. Empty retrieval and uncertain intents leave the question eligible for the model. Strict mode requires KB-grounded facts, while the optional hybrid mode allows clearly labeled general coffee guidance.
- Call `unavailable_information` when the application has established that it needs a fallback or clarification. It can offer support for unknown company information, acknowledge complaints, or direct customers to support with an order number. It claims no ticket, transfer, live order check, or compensation.

| Outcome status | Request tracking | Token tracking |
|---|---|---|
| `local` | No API request attempted | 0 input and 0 output |
| `api_success` | Request attempted | Counts returned by Groq |
| `api_failure` | Request may have been attempted. Local configuration failures stop before the SDK call. | Unknown counts are `None`. A known pre-request configuration failure records zero. |

All completed outcomes record measured elapsed seconds using `time.perf_counter()`. Pass the start time from before the SDK call to `record_api_success` or `record_api_failure`. API errors return a friendly customer message and a stable diagnostic code, plus an HTTP status when available. Display the answer to customers and keep diagnostic fields for developers. The fallback does not echo raw exception text.

```powershell
& '.\venv\Scripts\python.exe' -B '.\part-b-brew-buddy\test_safety_handler.py'
```

The tests exercise local routing and simulated provider failures. They do not establish how a live model will respond to novel or disguised attacks. The filter and model instructions are complementary safeguards, and the official baseline evaluation flow uses its existing implementation.
