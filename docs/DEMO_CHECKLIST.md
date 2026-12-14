# Demo preparation checklist

## Application and evidence

- [ ] Open PowerShell at the project root. Run `& '.\venv\Scripts\python.exe' -B '.\part-c-order-tracking\validate_db.py' --allow-ticket-status-changes`.
- [ ] If using a live customer question, run the offline check `& '.\venv\Scripts\python.exe' -B '.\part-b-brew-buddy\test_groq.py' --check-config`. If live quota is unavailable, use saved Q03 in Performance Lab.
- [ ] Start FastAPI with `& '.\venv\Scripts\python.exe' -m uvicorn backend.main:app --host 127.0.0.1 --port 8000`.
- [ ] In a second PowerShell window run `Set-Location frontend` and `npm.cmd run dev`.
- [ ] Confirm the customer portal opens, then sign in to Admin Studio before recording. Keep the sign-in form out of the recording while entering credentials.
- [ ] Open Brew Buddy, Performance Lab, Knowledge Library → Retrieval Simulator, Order Management, Support Tickets, and Attention Center.
- [ ] Prepare “How do I make cold brew at home?” and the saved Part B comparison table. Check the human approval count you intend to quote.
- [ ] Search by `DB10231`, `DL883201`, or `9876500011`. They resolve to the original sample customer with two orders and latest order `DB10233`.
- [ ] Open `T501` for a packed-order draft. `T502` is the original returned-order and refund-review example.
- [ ] Set Attention Center to Demo time. `SYN-DB0000229` is just past seven days, and `DB10231` has no shipment timestamp. Customer `0000000006` has two open tickets in the seed database, `SYN-T0000108` and `SYN-T0000056`. Recheck operational status before relying on those examples.
- [ ] Choose one personally verified AI mistake from [AI_NOTES](../AI_NOTES.md). Fill in how you noticed it and how you checked the correction.

## Recording and review

- [ ] Hide the private environment file, terminal secrets, browser profile details, and unrelated windows. Use only synthetic assignment data on screen.
- [ ] Silence notifications. Confirm microphone selection, clarity, and recording area with a short test.
- [ ] Rehearse with the [4:45 script](DEMO_VIDEO_SCRIPT.md).
- [ ] Play the recording before uploading. Check that the results match the saved evidence, audio is clear, and duration is under five minutes.
- [ ] After uploading yourself, open the final link as a viewer who lacks your account session to verify access.
