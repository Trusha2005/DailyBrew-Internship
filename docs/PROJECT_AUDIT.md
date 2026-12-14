# Application audit

December 14, 2026 · Asia/Kolkata

| Area | Initial finding | Task 15 disposition |
|---|---|---|
| Part B content, starter Baseline, Strict retrieval, safety and evaluation runner | Implemented | Completed and verified through PDF comparison, source review, saved results and offline tests. |
| Official live evaluation | Partially implemented as evidence for submission | 15 Baseline successes and 14 Strict successes. Strict Q04 recorded HTTP 429 with unknown usage. There are zero human approvals. |
| Public chat and admin tools | Implemented | Verified in the offline suites and browser checks. Model behavior in Task 15 is exercised through a mocked provider. The existing live runs remain the evaluation evidence. |
| Part C fixtures and SQLite | Implemented | Completed and verified through CSV validation, validation against the original seed, integrity and foreign-key checks. |
| Order Management, Support Studio and Alerts & Flags | Implemented | Verified through isolated API and browser checks and the cross-module ticket flag transition. |
| Bounded ticket status changes | Missing a request body limit | Corrected. The protected PATCH route accepts the existing JSON contract and rejects bodies over 4 KiB before the status service. |
| Setup documentation | Partially implemented | Added a guarded SQLite initialization command and explicit blank local administrator fields to the environment template. A timed clean installation remains unverified. |
| AI usage and submission artifacts | Partially implemented | Existing evidence and the author's React decision are documented. Session exports, the author's verification of mistake examples, Git history and the walkthrough are pending. |
| Git workspace and shareable repository | Missing locally | `git status` reports that the workspace is not a repository. The tracked-file list and history cannot be audited here. |
| Hybrid, charts, richer admin tools, SQLite | Optional enhancements | Existing implementations preserved. Hybrid measurements remain separate from the official comparison. |
| Production deployment | Implemented locally, not verified in production | The audit covers source and local execution. Deployment configuration and network boundary controls remain unverified. |

The [compliance matrix](ASSIGNMENT_COMPLIANCE.md) maps evidence to the PDF. The [test report](FINAL_TEST_REPORT.md) records commands, results, corrections and environment limits.

Task 16 rechecked the seven-page assignment and preserved the official question and result files. The repeat run passed 68 backend, 34 chatbot/evaluation, 24 SQLite/dataset, and 41 frontend tests. The KB, evaluation, seed and SQLite validators and `pip check` passed. The production build passed with the existing bundle-size warning and lint remains unconfigured. The current [screenshots](screenshots/) were captured from the actual application using isolated local processes and a temporary administrator. The seven [session excerpts](../ai-logs/README.md) now resolve the missing local export from the earlier audit. No application source or operational data changed in Task 16. The [final checklist](FINAL_SUBMISSION_CHECKLIST.md) lists remaining author approvals, links and recording work.
