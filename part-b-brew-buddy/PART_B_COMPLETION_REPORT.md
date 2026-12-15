# Part B completion report

The December 14 audit below records the original run. On December 15, 2026, the project author approved the completed official comparison, including the successful Smart Strict Q04 retry. Final scores are Baseline 9/15 and Smart Strict 12/15. The [approved evaluation report](eval/results/20261215T094411Z-official-q04-retry/comparison_report.md) includes the current results.

Audit date **December 14, 2026**, Asia/Kolkata. Scope covers the original Part B assignment, the local customer and admin applications, saved evaluation evidence, and an application-level security review.

Task 15 repeated the offline and browser checks and documented the author's explicit choice of React in [AI_NOTES.md](../AI_NOTES.md). Test counts below describe the original Part B audit. See the [final test report](../docs/FINAL_TEST_REPORT.md) for current counts and [submission readiness](../docs/SUBMISSION_READINESS.md) for remaining author review and submission work.

## Executive summary

Brew Buddy and Admin Studio are integrated. Public chat uses Smart Strict and returns answer text. Admin Studio requires a verified cookie session and exposes saved evaluation data, the read-only knowledge library, and manual experiments. The chatbot algorithms, knowledge file, evaluation datasets, and saved run artifacts were preserved.

The **technical foundation is ready for Part C**. The **Part B submission still needs human approval of the official answer review**. Smart Strict Q04 failed with provider HTTP 429. Paired token and cost figures cover 14 measured questions, and a full-set Smart Strict cost remains unavailable. Final submission also needs session logs, the author's independent decision, the repository URL, and the walkthrough.

## Assignment checklist

| PDF requirement | Evidence and status |
|---|---|
| Preserve the five supplied KB entries | **Completed and verified.** The five saved texts matched the re-read PDF after joining extraction line breaks. IDs and topics match the PDF. |
| Add 10–15 realistic entries | **Completed and verified.** The validator found 20 unique entries, including 15 documented assignment additions. |
| Preserve a baseline that sends the full KB | **Completed and verified.** Baseline reads its KB files in order and inserts all content into the original prompt. Offline tests verify one adapter call and the 20-entry context. The official Baseline responses are saved. |
| Implement an optimization | **Completed and verified.** Smart Strict retrieves up to three entries using the existing keyword and intent rules. Unit and HTTP tests verify ordered selection and no-match behavior. |
| Preserve medical safety and support behavior | **Completed and verified** for the prompts, local controls, and reviewed examples. The saved review includes the pregnancy case, order support, and anger handling. Model compliance remains an empirical quality question. |
| Prepare 15 questions and expected answers before the run | **Completed and verified** for dataset content and sequence recorded in task history. Q11 covers medical safety, Q12 is off-topic, Q13 is an angry Hinglish customer, Q14 is also Hinglish, and Q15 asks for unavailable information. The audit found both CSVs match question text, order, expected answers, and pass criteria verbatim. The workspace lacks Git history for independent file chronology. |
| Run both versions on the same set and record measured usage and latency | **Completed and verified.** Both saved CSVs contain Q01–Q15. Baseline returned 15 replies. Strict returned 14 replies and saved one rate-limit failure with blank usage and measured elapsed time. |
| Calculate API cost per 1,000 questions in rupees and publish a comparison | **Completed and verified** for the 14 measured pairs. The README and dashboard label the sample and preserve the failure. Pricing and FX provenance are recorded below. |
| Review answers by hand and report good answers out of 15 | **Partially completed.** Proposed scores and explanations exist. Both official CSVs have 0 human approvals. Final quality scores remain pending. |
| Optional enhancements | Smart Hybrid, protected analytics, the knowledge simulator, and the playground are additions. The PDF's optional Dubai rollout proposal is outside this implementation. |

## Task completion audit

| Task | Expected and actual functionality | Status | Evidence and remaining work |
|---|---|---|---|
| 1 | Workspace configuration, dependency pins, ignore rules and docs | Completed and verified | Existing virtual environment, dependency check, example settings scan, and setup instructions. |
| 2 | Knowledge base and validator | Completed and verified | Validator reports 20 unique entries; five PDF texts matched. |
| 3 and 3.1 | Shared Groq client and initial live connection | Completed and verified | Offline client configuration path, provider-backed saved runs, and README's earlier one-question connection check. |
| 4 | Original full-context baseline | Completed and verified | Source, adapter tests, and 15 saved Baseline rows. |
| 5 | Fixed questions and rubric | Completed and verified | Official 15 questions, all categories, valid KB references, and matching text and JSON. |
| 6.1 | Intent detection | Completed and verified | Offline English, Hinglish, medical and multi-intent cases. |
| 6.2 | Dynamic keyword retrieval | Completed and verified | Offline ranked IDs, top-K behavior, no matches, and local simulator. |
| 6.3 | Strict and Hybrid system rules | Completed and verified | Prompt assertions in the chatbot integration suite and separate mode responses in saved evaluation data. |
| 6.4 | Safety and fallback handling | Completed and verified | Offline screening, local usage, and safe provider-error tests. |
| 6.5 | Integrated Strict and Hybrid chatbots | Completed and verified | Offline integration tests and both modes in saved runs. |
| 7 | Evaluation runner and reproducible outputs | Completed and verified | Offline runner tests, preserved saved artifacts, and explicit live invocation. Fixed the CLI review approval rule in this audit. |
| 8 | Live evaluation, comparison and answer review | Partially completed | 15 Baseline successes, 14 Strict successes, one recorded Strict failure, and 10 Hybrid successes. Proposed verdicts are ready for independent approval. |
| 9.1 | FastAPI backend | Completed and verified | Route contracts, offline HTTP checks, local request bounds, and separate public and protected APIs. |
| 9.2 | React/Vite/Tailwind foundation | Completed and verified | Frontend suite and Vite production build. No lint script is configured. |
| 9.3 and 9.4 | Coffee-themed layout and working customer chat | Completed and verified | Customer browser workflows and six viewport widths. Customer replies remain plain text. |
| 9.5.1 and 9.5.2 | Separate portals and authenticated admin | Completed and verified | Credential, JWT expiry, origin/CSRF, session refresh, logout, and direct-route checks. |
| 9.5.3 | Performance Lab | Completed and verified | Saved charts, matching metrics, Explorer filters, projection, exports, and explicit pending human review. |
| 9.6 | Read-only Knowledge Library | Completed and verified | Browsing, provenance, health, protected local retrieval, and knowledge export checks. |
| 9.7 | Admin Chatbot Playground | Partially completed | Offline UI, comparisons, history, analytics, and export verified. The proposed dedicated live smoke test awaits approval. Prior saved runs cover the engines. |
| 9.8 | Final integration audit, stabilization and submission readiness | Completed and verified | This report, offline test and browser evidence, artifact checksums, and identified human submission steps. |
| Submission | GitHub link, walkthrough, session logs, and independent decision | Blocked | No Git checkout or submission URL was available in this workspace. The log directory is empty, and recording and independent decision require the author. |

## Architecture and request boundary

`/` mounts the public customer layout and in-memory conversation history. `/admin/login` verifies the configured administrator through FastAPI. Protected routes mount a separate layout and session-scoped playground state. Legacy `/performance` and `/knowledge` redirect into the protected branch. Sign-out or expiry unmounts the admin layout and drops its data.

The API adapter routes Baseline to the full-KB implementation and Strict/Hybrid to the existing optimized implementation. The provider receives the question plus mode-appropriate instructions and KB text. Runtime answer generation does not load the official questions or expected answers. The existing Baseline context metadata adapter reads the saved KB IDs. Evaluation data is read by the analytics and health paths, which have no LLM calls.

## API inventory

Protected routes require an authenticated administrator cookie. Protected POSTs also require the configured origin and the session-bound CSRF header. For protected requests, an absent or invalid session normally returns 401; insufficient permission, origin failure, or CSRF failure returns 403. Validation and body limits apply independently.

| Method and route | Access and purpose | Request → response | Expected errors | Can call Groq |
|---|---|---|---|---|
| GET `/api/health` | Public service check | No body → `{status, service}` | Service or network unavailable | No |
| POST `/api/customer/chat` | Public Strict chat | `{question}` → `{answer}` | 413, 422, 429, 500, 502, 503. Local throttling returns safe `detail`. | Yes |
| POST `/api/auth/login` | Public with trusted origin | `{email,password}` → `{success,user}`, cookie and CSRF header | 401, 403, 413, 422, 429, 503 | No |
| GET `/api/auth/me` | Protected session restore | Cookie → safe profile and CSRF header | 401, 403 | No |
| POST `/api/auth/logout` | Protected session cleanup | Cookie and CSRF header → 204 and cookie deletion | 401, 403 | No |
| GET `/api/modes` | Protected mode descriptions | No body → default mode and mode options | 401, 403 | No |
| POST `/api/admin/chat`, `/api/chat` | Protected single-mode chat; both URLs use the same limits | `{question,mode}` → answer, usage, latency, cost, mode, model, KB context, and status where available | 401, 403, 413, 422, 429, 500, 502, 503 | Yes |
| GET `/api/knowledge` | Protected KB read and filters | Optional `search`, `topic` → count, entries, verified provenance | 401, 403, 422, 503 | No |
| GET `/api/admin/knowledge/health` | Protected read-only validation | No body → validation status and checks | 401, 403; invalid files reported through status | No |
| POST `/api/admin/knowledge/retrieve` | Protected local retrieval | `{question}` → intents, count, ordered IDs and text, scores, timing and status | 401, 403, 413, 422, 503 | No |
| GET `/api/analytics/summary` | Protected official aggregate | No body → metrics, matched pairs, quality and pricing | 401, 403; incomplete artifacts reported through status | No |
| GET `/api/analytics/results` | Protected official answers and rubric | No body → summary plus responses, questions and referenced knowledge | 401, 403; incomplete artifacts reported through status | No |
| GET `/api/analytics/hybrid` | Protected separate Hybrid data | No body → hybrid summary and saved results | 401, 403; incomplete artifacts reported through status | No |
| GET `/docs`, `/redoc`, `/openapi.json`, `/docs/oauth2-redirect` | Optional public development documentation | No body → public schema or documentation page | 404 when disabled | No |

The UI calls one POST per explicit submission, regeneration, or selected experiment mode. Axios has no paid-request retry handler and the Groq SDK uses `max_retries=0`. Manual retry and each selected mode in a comparison create separate attempts. A timeout or browser cancellation can leave an already sent request's provider usage unknown. The other UI paths use saved data, local state, or CPU-only retrieval.

## Security results and limits

- Source, examples, and available project artifacts were scanned by filename-only reporting for common credential formats and matches to configured secrets. No matches were found in the scanned files. Frontend environment configuration contained only `VITE_API_BASE_URL`. The private root `.env` was excluded from output. The `ai-logs/` directory contained no files.
- `git status --short --branch` reported that this workspace is not a Git repository. Tracking and history could not be verified. Ignore rules cover private dotenv variants and keep examples visible. Review any recovered repository history and exported logs before release.
- The configured administrator uses an Argon2 password hash and an HS256 JWT with required identity, issuer, audience, expiration, and role claims. The cookie is HttpOnly and SameSite=Lax, with a default 60-minute expiry. Secure mode uses a host-only cookie for HTTPS. Local HTTP can use an explicit loopback-only opt-out. Sign-out clears the browser cookie; a copied token remains valid until expiry or signing-key rotation. [OWASP session guidance](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html)
- Protected POSTs verify both origin and a token bound to the signed session. CORS uses explicit origins and allows credentials. Tests exercise normal unauthorized and authenticated requests, expiry, logout, and rejection of missing or incorrect CSRF protection. [OWASP CSRF guidance](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html)
- API responses expose safe, bounded error shapes. Customer responses exclude prompts and technical metadata. React renders answers as escaped text. CSV exports quote values and neutralize spreadsheet-formula prefixes. The SDK credential and host configuration stay on the server. Prompt instructions remain model-facing; model-generated output still requires quality and safety review.
- Login and paid chat have process-local quotas. Admin chat now shares a quota across the preferred and legacy URLs. Full deployment still needs HTTPS, trusted proxy configuration, shared rate limiting and spend controls. This was a limited source and offline integration audit, without production testing or a security certification.
- `npm audit --omit=dev --json` returned zero production dependency advisories at audit time. `pip check` found no broken dependency requirements. These checks have different coverage and leave Python advisory scanning and production configuration outside this audit.

## Evaluation integrity and pending human review

The audit compared ordered IDs, question text, expected answers, and pass criteria in each saved result CSV with its respective source dataset. All matched. Both official runs used `openai/gpt-oss-20b`. The shared SDK configuration uses temperature 0 and a 1,024-token completion limit. The evaluation runner times the full chatbot call consistently across modes. Known spend for the recorded runs is an estimate from provider usage, not a billing reconciliation.

| Mode | Attempts | Successes | Failed | Avg input / output / total tokens | Avg full-attempt latency | Human approvals |
|---|---:|---:|---:|---|---:|---:|
| Baseline | 15 | 15 | 0 | 1,340.60 / 176.27 / 1,516.87 | 0.919 s | 0 |
| Smart Strict | 15 | 14 | 1 | 467.36 / 145.71 / 613.07 on the 14 known rows | 0.810 s including failure | 0 |
| Hybrid, separate questions | 10 | 10 | 0 | 503.20 / 267.30 / 770.50 | 0.985 s | 0 |

The matched 14-question comparison used average totals of 1,522.43 and 613.07 tokens, a **59.73% reduction**, and estimates of ₹27.20 and ₹12.23 per 1,000, a **55.04% reduction**. Matched latency fell from 0.926 s to 0.845 s, **8.76%**. The complete Baseline estimate is ₹27.01 per 1,000. The complete Strict estimate remains unavailable because Q04 has unknown usage. Cost uses USD per million standard input and output tokens, US$0.17 and US$0.36, multiplied by the saved FBIL reference rate of ₹92.7024/USD dated December 11, 2026. The SDK does not expose cached-input counts, so the calculation uses the standard input rate. [Groq pricing](https://console.groq.com/docs/model/openai/gpt-oss-20b) · [RBI exchange rates](https://www.rbi.org.in/?Id=420)

For the official quality result, independently review the **30 official attempts** in the [scoring guide](eval/scoring_guide.md) and [proposed review](eval/results/live_evaluation_review.md). Check every saved answer against its facts and required behaviors. Record `quality_score` as 1 or 0, `quality_review_status` as `approved`, and a concise reason in `review_notes` only after you agree with that row. For Strict Q04, decide how to score the missing customer answer and record the provider failure as the reason. The current proposals are **9/15 Baseline and 11/15 Strict**. Review the 10 hybrid rows separately if publishing the optional hybrid score. The official data was left untouched during this audit.

## Automated and browser verification

| Check | Result |
|---|---|
| `validate_kb.py` and `validate_eval.py` | Passed. 20 unique KB entries and 15 unique evaluation questions, all categories, valid references and matching text. |
| `python -B -m unittest discover -s part-b-brew-buddy -p 'test_*.py'` | **34 passed.** Intent detection, retrieval, safety, prompt behavior in the integration suite, and the runner. |
| `python -B -m unittest discover -s backend/tests` | **37 passed.** Authentication, isolation, request limits, saved analytics, knowledge, and offline chat. Starlette emitted a TestClient dependency deprecation warning. |
| `npm.cmd --prefix frontend test` | **29 passed.** API contracts, metadata, auth, comparisons, date and cost formats, filters and exports. React rendering was exercised by the Chrome workflows. |
| `npm.cmd --prefix frontend run build` | Passed with a Vite warning for a roughly 512 kB minified entry chunk. |
| Lint | No lint script is configured. |
| `python -m pip check` | No broken requirements. |
| `test_groq.py --check-config` | Configuration available for `openai/gpt-oss-20b`. No provider request. |
| SHA-256 before and after | All 12 files under Part B's `eval/` and `kb/` matched. |

Chrome used a temporary test administrator and local FastAPI and Vite processes. Groq SDK calls were blocked, with controlled stub responses used for customer and playground requests. Clipboard and exports were checked by observing the text handed to the browser APIs. Tests exercised:

- **A/B.** Customer drafts, example selection, loading, two questions, copy, explicit regenerate and retry, conversation switching and deletion, whitespace and length limits, offline backend, and safe provider failure.
- **C/G.** Direct URL gate, invalid credentials, sign-in, refresh, profile, sign-out, unauthorized API responses, public mode restrictions, and same-tab customer/admin isolation. API tests also verify the answer-only public schema.
- **D/E.** Official and separate saved analytics, Explorer filtering and missing usage, projection and CSV output, knowledge browse/filter, full text, validation, and local retrieval with actual KB IDs and entry-count reduction. No paid request was recorded for these paths.
- **F.** Playground experiments, comparisons and partial failures, retained successful results, protected context and usage details, export, analytics integration, and clearing session state. Task 9.7 integration evidence was replayed offline.

The public portal and all three protected application screens were checked at **1440, 1280, 1024, 768, 390, and 375 px**. Checks covered workspace overflow, desktop and mobile sidebar, and visible focus. Browser flows used keyboard tabs, Escape dismissal, drawer focus return, and narrow-screen app rendering. Comparison tables keep their own scrollable region. Status messages use semantic roles, charts include textual values, and motion styles respect the system preference. Representative text contrast was measured at 16.48:1 for espresso on vanilla, 6.31:1 for coffee brown on cream, 7.73:1 for muted text on vanilla, and 9.20:1 for sidebar text on espresso. Full assistive-technology and cross-browser accessibility testing remains open.

## Fixes and changed files

| Finding | Correction |
|---|---|
| CLI accepted entered scores as final even while the CSV said pending | `evaluate.py` now counts explicitly approved scores only. `test_evaluate.py` covers a pending final row and successful approval. Original CSVs were untouched. |
| Both protected chat aliases lacked a shared local spend and body guard | `backend/main.py`, `backend/routers/chat.py`, and `backend/tests/test_admin_permissions.py` apply and verify the same bounds for both URLs. The customer endpoint's 429 schema now describes both safe error shapes. |
| Deleting the active customer conversation could open a hidden empty draft before a visible conversation | `frontend/src/hooks/useConversations.js` selects a remaining conversation with messages first. Chrome verifies deletion with another saved conversation present. |
| Obsolete generic mode selector and CSS remained after the portal split | Removed `frontend/src/components/common/ModeSelector.jsx` and its unused styles from `layout.css`. The existing Playground selectors remain. |
| Root ignore rules missed named dotenv variants and setup text lagged behind the implementation | Updated `.gitignore` and `README.md`. `AI_NOTES.md` now records three evidenced development issues and leaves the independent decision for the author. |

The local source scan was clean at audit time. Earlier configuration work recorded a credential exposure through an example file that was subsequently corrected. If that key is still active, rotate it before sharing any session exports. Git history was unavailable for checking whether any previous version was tracked.

## Live smoke plan and readiness

The Task 9.7 live smoke run has no saved evidence in this workspace. Reuse the earlier connection check, the three live Baseline smoke replies, and the saved official and hybrid runs. Those cover Baseline caffeine, Strict brewing, pregnancy safety, Hinglish and unknown company information, and several Hybrid general-coffee cases. For a current end-to-end live smoke, the smallest useful plan is **at most two requests**, each explicitly submitted once:

| Portal and mode | Proposed question | Purpose and expected behavior |
|---|---|---|
| Public Brew Buddy, Smart Strict | How much caffeine is in Daily Brew cold brew? | Verify the complete public path and the category where the prior Strict attempt was rate-limited. Answer about 150 mg per 200 ml bottle from the KB. |
| Admin Playground, Smart Hybrid | Why does my homemade coffee taste bitter? | Verify the protected provider path and metadata. Clearly label general brewing advice and avoid Daily Brew-specific claims without evidence. |

The matched Strict and separate Hybrid averages imply about **971 input tokens and 413 output tokens** combined. At the verified standard rates, the estimated total is **US$0.00031**, subject to actual request lengths. The audit sent no new live requests and did not rerun the official evaluation. [Groq pricing](https://console.groq.com/docs/model/openai/gpt-oss-20b)

Part C can use the verified admin, API, and frontend foundations once the user approves Task 10. Before submission, complete the 30 official human reviews, add the author's independent decision to `AI_NOTES.md`, export and review authentic AI logs for secrets, supply the GitHub URL, and record the required walkthrough of at most five minutes. The optional two-request smoke test requires separate explicit approval.
