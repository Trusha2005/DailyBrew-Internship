# Assignment compliance

Audit date **December 14, 2026 (IST)**. All seven pages of the original assignment PDF were reviewed. The PDF requires Part B plus either A or C. This project selects **B and C**.

## Mandatory implementation and measurement

| Part | Requirement | Location | Verification and result | Status and limitations |
|---|---|---|---|---|
| B | Preserve the five supplied entries | [Knowledge base](../part-b-brew-buddy/kb/knowledge_base.json) | Compared IDs, topics, and text with PDF extraction after normalizing line breaks. All five match. | Verified |
| B | Add 10–15 realistic entries | [Knowledge base](../part-b-brew-buddy/kb/knowledge_base.json) | Validator found 20 unique populated entries. The 15 additions cover brewing, storage, caffeine, product, offers, and orders. | Verified. Additions are fictional. |
| B | Adapt and run supplied full-KB baseline | [baseline.py](../part-b-brew-buddy/baseline.py), [Groq client](../part-b-brew-buddy/llm_client.py) | Source and adapter tests confirm complete context. Saved run contains 15 successful Baseline rows. | Verified. No new live execution. |
| B | Prepare 15 questions, including tricky topics, with expected answers | [Questions](../part-b-brew-buddy/eval/questions.txt), [rubric data](../part-b-brew-buddy/eval/questions.json) | Validator and manual inspection confirmed Q11 medical, Q12 IPL, Q13 angry and Hinglish, Q14 Hinglish, and Q15 unavailable price. | Content verified. Git chronology unavailable. |
| B | Implement and explain one optimization | [retriever.py](../part-b-brew-buddy/retriever.py), [improved.py](../part-b-brew-buddy/improved.py) | Offline tests verify ranked context, up to three entries, and handling of no matches. UI simulator uses the same rules. | Verified. Keyword relevance does not guarantee answer quality. |
| B | Keep answers grounded and avoid medical advice | [Prompt](../part-b-brew-buddy/prompt_builder.py), [safety](../part-b-brew-buddy/safety_handler.py) | Offline checks cover medical, missing context, order handoff, and off-topic rules. Saved results contain proposed quality verdicts. | Controls verified. Human answer review pending. |
| B | Run both modes on the same 15 questions and publish token, time, and INR cost results | [README](../README.md#official-evaluation-results--december-14-2026), [saved data](../part-b-brew-buddy/eval/results/) | Checked both CSVs against official questions and recomputed aggregates. Baseline has 15 successes and Strict has 14. The table uses 14 comparable measured pairs. | Partially complete for all-15 measurements. Strict Q04 received HTTP 429. Full Strict cost is unavailable. |
| B | Independently score good answers out of 15 | [Proposed review](../part-b-brew-buddy/eval/results/live_evaluation_review.md) | Both CSVs contain zero approvals. Proposed 9/15 Baseline and 11/15 Strict remain drafts. | Pending author review of 30 official rows. |
| B | Explain cost formula and keep exercise under ₹200 | [README](../README.md), [saved comparison](../part-b-brew-buddy/eval/results/) | Costs use recorded input and output token units, the saved USD model rates and the dated INR conversion. | Estimates verified as estimates. Unknown Q04 usage and actual invoiced charges remain unverified. |
| C | Extend original order sample to about 1,000 realistic rows with a script | [Generator](../part-c-order-tracking/generate_data.py), [seed files](../part-c-order-tracking/data/) | Dataset validation confirms four original orders and two original tickets, 1,000 orders, 300 customers, and 200 tickets. | Verified. Data is synthetic. |
| C | Search by phone, order ID, or AWB and show all orders newest first | [Order service](../backend/services/order_service.py), [Order Management](../frontend/src/pages/admin/OrderManagement.jsx) | API verifies exact matches for all three methods including the original example. Browser order lookup and handoff display the latest order separately. | Verified |
| C | Show latest order and editable replies for all four statuses | [Rules](../backend/services/reply_service.py), [Support Studio](../frontend/src/pages/admin/SupportTickets.jsx) | Unit tests cover all statuses and missing data. The ticket editor supports edit, copy and reset. | Verified. Drafts are prepared for manual use. |
| C | Flag undelivered shipments after seven days and customers with more than one open ticket | [Alert service](../backend/services/alert_service.py), [Attention Center](../frontend/src/pages/admin/Alerts.jsx) | Tests distinguish exactly seven days from seven days plus one second, exclude missing shipment timestamps, and verify close/reopen removes/restores a flag. | Verified |
| C | Provide web or CLI support interface and explain 100,000-order scaling | [Part C guide](../part-c-order-tracking/README.md) | Protected web UI and repeated temporary 100,000-order SQL benchmark. Query plans confirm exact lookup and scoped history indexes. | Verified locally. No end-to-end production load test. |

## Optional bonuses

| Item | Status | Evidence |
|---|---|---|
| SQLite in Part C | Implemented | [Schema](../part-c-order-tracking/schema.sql) and [validation](../part-c-order-tracking/validate_db.py). |
| Additional Part B optimizations | Optional local handling implemented | [Safety handler](../part-b-brew-buddy/safety_handler.py) can handle selected input and confirmed gaps offline. The official comparison uses Strict. |
| LLM judge and second-country proposal | Optional, not implemented | Human judgment remains the requested scoring route. Hybrid and admin dashboards are separate project enhancements. |

## Submission artifacts

| Requirement | Status | Evidence and remaining work |
|---|---|---|
| Root AI instructions | Ready | [AGENTS.md](../AGENTS.md). |
| Real AI transcripts | Exported, review before sharing | Task 16 exported seven [redacted excerpts](../ai-logs/README.md) from the original Codex thread. |
| Three caught AI mistakes and one independent decision | Needs author verification | [AI notes](../AI_NOTES.md) record three audit observations and the author’s explicit React decision. Confirm the examples reflect what you personally checked. |
| README with setup, results and one-week plan | Present | [README](../README.md). Local startup was exercised. A clean install was not timed. |
| Shared GitHub repository URL | Pending | This workspace has no Git metadata. Repository and history are unavailable to verify. |
| Walkthrough, five minutes maximum | Pending | The [4:45 script](DEMO_VIDEO_SCRIPT.md) covers the demo, results and a slot for a personally verified AI correction. No recording was made. |
