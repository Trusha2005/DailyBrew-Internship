# Interview preparation

Use the short answers as a starting point. Explain the trade-off in your own words and open the linked file when asked to show evidence. The provider-backed results are saved. Your independent quality scores are pending until you review the 30 official rows.

## Part B · Brew Buddy

| Question | Simple explanation | Interview-ready answer | Project reference |
|---|---|---|---|
| What is a knowledge base? | A small collection of reference facts. | “Brew Buddy’s JSON knowledge base has 20 entries. Five came from the brief, and 15 are fictional additions for the assignment. Entries have IDs, topics, and text.” | [knowledge_base.json](../part-b-brew-buddy/kb/knowledge_base.json) |
| What is an LLM? | A model trained to predict language tokens. | “The model generates a response from the question and its instructions. Fluent language can still contain errors, so I give it reference facts and evaluate the answers.” | [llm_client.py](../part-b-brew-buddy/llm_client.py) |
| What is a token? | A piece of text processed by the model. | “A token can be a word or part of one. I use the provider’s prompt and completion counts instead of counting words.” | [llm_client.py](../part-b-brew-buddy/llm_client.py) |
| What is Groq? | The hosted inference provider. | “Groq runs the same model for the baseline and Strict mode. The API returns the answer and usage, and FastAPI keeps the API key on the server.” | [llm_client.py](../part-b-brew-buddy/llm_client.py) |
| What is a system prompt? | Instructions and context sent with the customer question. | “I set the assistant’s behavior, include selected facts, and ask it to defer unsupported questions. The customer question is sent separately.” | [prompt_builder.py](../part-b-brew-buddy/prompt_builder.py) |
| What is the baseline? | The comparison version using the starter design. | “It sends the full knowledge base for every question. I keep that behavior so there’s a meaningful starting point for the comparison.” | [baseline.py](../part-b-brew-buddy/baseline.py) |
| Why does the full KB cost more? | Every supplied passage contributes input tokens. | “The baseline resends facts even when they are unrelated. On matched cases, average input was about 1,341 tokens versus 467 for Strict.” | [Results](../README.md#official-evaluation-results--december-14-2026) |
| How does keyword retrieval work? | It matches normalized question terms against entry topics and phrases. | “I score entries with keyword and topic cues, sort the matches deterministically, and return up to three. No convincing match can mean zero entries.” | [retriever.py](../part-b-brew-buddy/retriever.py) |
| Why retrieve only relevant entries? | Smaller context saves input and reduces unrelated facts. | “The trade-off is that keyword ranking can miss new wording or part of a compound question. The simulator makes the selected context visible.” | [retriever.py](../part-b-brew-buddy/retriever.py), [simulator](../frontend/src/components/knowledge/RetrievalSimulator.jsx) |
| What is intent detection? | Lightweight cues about what the user is asking. | “I detect cues such as storage, orders, or medical safety. They can overlap and help retrieval and prompt rules. A cue is not proof of what the user meant.” | [intent_detector.py](../part-b-brew-buddy/intent_detector.py) |
| What is Strict mode? | Company answers are constrained to supplied facts. | “Strict is the public and official comparison mode. It uses selected entries and defers unsupported company questions.” | [improved.py](../part-b-brew-buddy/improved.py), [customer router](../backend/routers/customer.py) |
| What is Hybrid mode? | Verified company context plus labeled general coffee guidance. | “Hybrid is an administrator experiment on a separate evaluation set. I keep it out of the official Strict comparison.” | [prompt_builder.py](../part-b-brew-buddy/prompt_builder.py), [Hybrid questions](../part-b-brew-buddy/eval/hybrid_questions.json) |
| How are medical questions handled? | Safety rules avoid individual medical advice. | “The prompt and checks route medical concerns to appropriate professional advice. They can still share an independently supported product fact such as caffeine content.” | [safety_handler.py](../part-b-brew-buddy/safety_handler.py), [prompt_builder.py](../part-b-brew-buddy/prompt_builder.py) |
| How do you reduce hallucinations? | Limit claims to selected evidence and use a support fallback. | “Retrieval and grounding give the model fewer opportunities to guess, but they are not guarantees. I inspect unsupported responses and compare answers with a rubric.” | [scoring guide](../part-b-brew-buddy/eval/scoring_guide.md) |
| How did you evaluate answer quality? | Compare both answers against question-specific acceptance criteria. | “I use 15 fixed questions, including medical, off-topic, angry, Hinglish, and unsupported cases. I distinguish proposed scores from human approval. Strict Q04 recorded HTTP 429, so its missing answer and usage stay visible.” | [questions](../part-b-brew-buddy/eval/questions.json), [proposed review](../part-b-brew-buddy/eval/results/live_evaluation_review.md) |
| How is cost calculated? | Multiply measured tokens by each model rate and convert currency. | “I calculate USD usage as input at $0.17 and output at $0.36 per million tokens, then multiply by the saved ₹92.7024 per dollar rate. I scale the mean to 1,000 questions and disclose missing usage.” | [evaluate.py](../part-b-brew-buddy/evaluate.py), [results](../README.md#official-evaluation-results--december-14-2026) |
| Why use the same model? | Control a major variable. | “Changing model and prompt together would make the comparison hard to interpret. I use the same GPT-OSS 20B settings and questions so the context strategy is the main change.” | [llm_client.py](../part-b-brew-buddy/llm_client.py) |

Two useful pieces of logic to explain:

```text
estimated_usd = (input_tokens × input_rate + output_tokens × output_rate) / 1,000,000
estimated_inr_per_1,000 = mean(estimated_usd per measured question) × 92.7024 × 1,000
```

The recorded 14-pair cost was ₹27.20 versus ₹12.23 per 1,000 questions. That is a **55.04%** reduction for those pairs, not a complete cost figure for all 15 Strict attempts or a bill from the provider.

## Part C · Support operations

| Question | Simple explanation | Interview-ready answer | Project reference |
|---|---|---|---|
| What is SQLite? | A database stored in a local file. | “It lets me use SQL, transactions, and indexes in a small assignment without running a separate database server.” | [database.py](../part-c-order-tracking/database.py) |
| What is a primary key? | The unique identity of a row. | “An order ID uniquely identifies an order. The customer table uses the phone as its key, stored as text so leading zeros survive.” | [schema.sql](../part-c-order-tracking/schema.sql) |
| What is a foreign key? | A relationship that refers to an existing row. | “Orders and support tickets reference their customer. SQLite foreign-key enforcement helps prevent orphan records.” | [schema.sql](../part-c-order-tracking/schema.sql) |
| What is an index? | An ordered structure that helps skip unrelated rows. | “SQLite can seek the key in a B-tree. A scan-only copy has to inspect many rows because it lacks that lookup structure.” | [benchmark_search.py](../part-c-order-tracking/benchmark_search.py) |
| What is a composite index? | An index organized by multiple columns. | “The history index starts with phone, then creation date and order ID. That groups one customer’s orders and provides deterministic newest-first ordering.” | [schema.sql](../part-c-order-tracking/schema.sql) |
| How does order search work? | Find a customer through one of three identifiers. | “I bind the input as a SQL parameter. A phone finds the customer directly. An order ID or AWB finds the order, and its customer phone locates their history.” | [order_service.py](../backend/services/order_service.py) |
| Why return the complete history? | The matched order may not be the latest. | “DB10231 is the matched order when I search its ID. DB10233 is the same customer’s latest order. The full history lets a staff member distinguish them.” | [Order API](../backend/routers/orders.py) |
| How do suggested replies work? | Fill a status template with verified facts. | “The ticket loads the customer and their latest order. A rule selects a draft for packed, shipped, delivered, or returned, and staff can edit it. Missing timestamps are never guessed.” | [reply_service.py](../backend/services/reply_service.py) |
| Why avoid an LLM for drafts? | The key facts and cases are structured. | “The templates are deterministic and fast. They can’t invent a refund or courier action unless someone changes the rules. A staff member still reviews the draft.” | [reply_service.py](../backend/services/reply_service.py) |
| How are delayed shipments detected? | Compare a known shipment time with one reference clock. | “The status must be shipped, the order undelivered, and the timestamp older than seven days. Exactly seven days does not qualify. Missing dates appear separately.” | [alert_service.py](../backend/services/alert_service.py) |
| Why use shipped_at? | A shipment can begin days after purchase. | “Creation time measures order age. The rule asks how long the shipment has been in transit, so I need the shipment event.” | [alert_service.py](../backend/services/alert_service.py) |
| How do you identify customers with multiple tickets? | Group open tickets by phone, then count. | “At least two open tickets create a flag. Closed tickets don’t count. Flags are recalculated on the next read when a ticket’s status changes.” | [alert_service.py](../backend/services/alert_service.py) |
| Would 100,000 orders be fast? | It depends on which query and how much data it returns. | “Exact lookups stayed fast in the local benchmark, about 0.135 ms for an indexed order ID versus 14.807 ms scan-only. That excludes HTTP and auth. Broad text filters and aggregate alerts need their own workload measurements.” | [Part C report](../part-c-order-tracking/PART_C_COMPLETION_REPORT.md) |

```sql
SELECT customer_phone, COUNT(*) AS open_count
FROM support_tickets
WHERE status = 'open'
GROUP BY customer_phone
HAVING COUNT(*) > 1;
```

The query above illustrates the threshold. The application also calculates closed counts and latest open dates in its grouped query.

## Full stack and security

| Question | Simple explanation | Interview-ready answer | Project reference |
|---|---|---|---|
| Why React? | Component-based frontend. | “I chose React because I knew it and wanted more control over the UI. I could reuse cards, drawers, and navigation across the two portals.” Use this first-person answer after confirming your AI note. | [App.jsx](../frontend/src/App.jsx), [AI notes](../AI_NOTES.md) |
| Why FastAPI? | A Python framework for HTTP endpoints and schemas. | “It validates request data, keeps Python retrieval and SQLite on the server, and gives the React frontend a clear API.” | [main.py](../backend/main.py) |
| What is a REST API? | HTTP routes that read or change resources. | “A GET fetches order information. A protected PATCH changes ticket status. The API controls permissions and returns structured JSON.” | [orders router](../backend/routers/orders.py), [tickets router](../backend/routers/tickets.py) |
| What is JWT? | A signed token carrying claims and expiration. | “The server signs admin session claims and verifies them for protected requests. The signature detects changes. It doesn’t encrypt the token contents.” | [security.py](../backend/auth/security.py) |
| Why use HttpOnly cookies? | JavaScript cannot read the session token from the cookie. | “The browser can send the token on an admin request, but JavaScript cannot read it directly. State-changing routes also verify the request origin and CSRF header.” | [auth router](../backend/routers/auth.py) |
| What is password hashing? | A one-way transformation used to verify a password. | “The administrator stores an Argon2 hash. Sign-in checks a supplied password against that hash without storing the plaintext password.” | [security.py](../backend/auth/security.py) |
| What is CORS? | Browser permission for requests across origins. | “The Vite frontend and FastAPI backend run on different ports. CORS allows configured frontend origins. The API still needs its own admin authorization.” | [main.py](../backend/main.py) |
| What is CSRF? | A browser can be tricked into sending an authenticated action from another site. | “Ticket writes require the session-bound token in a custom header and a trusted origin. An administrator cookie alone doesn’t authorize the write.” | [dependencies.py](../backend/auth/dependencies.py) |
| What is a protected route? | A page or endpoint restricted to a valid session. | “React redirects unauthenticated users, but the server is the actual boundary. A direct unauthorized API request returns 401.” | [App.jsx](../frontend/src/App.jsx), [dependencies.py](../backend/auth/dependencies.py) |
| Why no customer login? | The public chat uses public coffee facts. | “The customer portal can answer questions without knowing the visitor’s identity. It cannot open the staff order database.” | [customer router](../backend/routers/customer.py) |
| How is customer information protected? | Access checks and limited disclosure. | “Only admin APIs return order and ticket details. SQL inputs are bound as parameters. Local order data is synthetic and operational databases are ignored. Production would require HTTPS, log controls and shared rate limits.” | [security review](FINAL_TEST_REPORT.md#security-review) |

## AI-assisted development

| Question | Simple explanation | Interview-ready answer | Evidence |
|---|---|---|---|
| How did you use Codex? | You provided requirements and reviewed generated work. | “I used Codex to build in stages, starting with the baseline and then retrieval, evaluation, and support features. The exported thread shows the requirements, corrections, and verification.” | [Session excerpts](../ai-logs/README.md) |
| How did you verify generated code? | Compare with the brief and test observable behavior. | “I check JSON and CSV data, exercise units and offline APIs, then verify browser flows with mocked provider calls. The Task 16 rerun passed 167 automated tests.” | [Final test report](FINAL_TEST_REPORT.md) |
| What mistakes did AI make? | Use a concrete before-and-after example. | “In [verified example], I observed [specific behavior]. The fix was [change]. I verified [test or result].” Do not use an audit finding as a personal discovery without confirmation. | [AI_NOTES.md](../AI_NOTES.md) |
| What did you decide independently? | A decision you can explain and defend. | “I chose React because I was familiar with it and wanted a customizable interface, while FastAPI remained the backend.” Confirm this proposed narration before reuse. | [React decision excerpt](../ai-logs/03-react-and-admin-auth.txt) |
| What would you improve with one more week? | Prioritize missing evidence and one realistic technical improvement. | “I would complete the human review and extend the evaluation with harder queries. Then I would measure the support API under representative concurrent use before selecting any new index or cache.” | [README](../README.md), [readiness](SUBMISSION_READINESS.md) |

## Live coding practice

Make these changes in a throwaway copy and keep the official evaluation and application database intact.

| Exercise | Files to inspect | How to test |
|---|---|---|
| Add a KB fact | [KB JSON](../part-b-brew-buddy/kb/knowledge_base.json), [validator](../part-b-brew-buddy/validate_kb.py) | Explain that the official corpus is fixed at 20. In practice use a copied corpus, update its count and ID assertions deliberately, and run validation plus one local simulator query. |
| Change retrieval top K | [retriever](../part-b-brew-buddy/retriever.py), [improved](../part-b-brew-buddy/improved.py), [retriever tests](../part-b-brew-buddy/test_retriever.py) | Try an explicit `top_k=2` in a local test, check ordering and count, and run the retriever suite without a provider call. |
| Add a reply template | [reply service](../backend/services/reply_service.py), [reply tests](../backend/tests/test_reply_service.py) | Add a rule-based variation and a unit case for known and missing order values. Check it never promises unsupported actions. |
| Add an order status filter | [order schemas](../backend/order_schemas.py), [router](../backend/routers/orders.py), [table](../frontend/src/components/orders/OrderRecords.jsx) | Trace a status from the component into the parameterized query. Verify matching results, reset pagination, and reject invalid statuses in the order suite. |
| Change the shipment threshold | [alert service](../backend/services/alert_service.py), [alert tests](../backend/tests/test_alerts.py) | Set the practice threshold and test exactly the boundary and one second past it. Update the UI explanation from the API response. |
| Query multiple open tickets | [schema](../part-c-order-tracking/schema.sql), [alert service](../backend/services/alert_service.py) | Run the grouped SQL above on a copied DB. Close and reopen one synthetic ticket and verify the count changes. |
| Explain a protected endpoint | [orders router](../backend/routers/orders.py), [order service](../backend/services/order_service.py), [admin dependency](../backend/auth/dependencies.py) | Trace an order ID from request to customer history. Test valid, no match, and unauthorized cases. |
| Debug invalid environment config | [config](../backend/auth/config.py), [environment example](../.env.example), [auth tests](../backend/tests/test_auth.py) | Use one temporary test environment. Check for the documented 503 when required settings are absent. Use the offline Groq configuration check and keep all values out of the output. |
