# AI development notes

The three findings below come from AI-assisted audits. The exported conversation does not establish that the author personally discovered any of these three. Each remains pending as a first-person submission example. Confirm what you personally noticed and how you verified it, or substitute an episode you can describe accurately.

## Candidate 1 · Pending author verification

### Original AI suggestion

The evaluation runner treated any entered binary score as a reviewed result when refreshing the CLI summary.

### Problem identified

A draft score could count toward a final quality total while its status was still pending.

### How the audit identified the problem

The Part B audit compared the CLI aggregation with the protected analytics service. The older offline refresh test exposed the inconsistency by expecting a final count after entering scores without approval.

### Correction

The summary now counts only binary scores with explicit human approval.

### Verification

The offline refresh test fills 15 scores, leaves one pending, and verifies that the final count is unavailable. After approving the last row, it verifies the expected count from the test fixture.

### What this demonstrates

A numeric draft score and an explicit human approval have different meanings. Verify both states against a test fixture.

## Candidate 2 · Pending author verification

### Original AI suggestion

The Playground's sequential comparison relied on React unmounting the page after a protected request returned HTTP 401.

### Problem identified

The comparison loop could start the next request before React processed the sign-in redirect.

### How the audit identified the problem

The Task 9.7 review traced the rejected request through Axios, the authentication context, and the sequential loop.

### Correction

Stop the loop directly when the server rejects the session.

### Verification

The frontend test simulates HTTP 401 on the first mode and verifies that the second request never starts.

### What this demonstrates

An explicit stop condition is easier to verify than relying on the timing of a React route change.

## Candidate 3 · Pending author verification

### Original AI suggestion

The first Performance Lab layout relied on the existing workspace scroll container without positioning it for the chart content.

### Problem identified

Desktop Chrome showed both a document scrollbar and an inner workspace scrollbar.

### How the audit identified the problem

The chart screenshot showed two scrollbars. Browser measurements found a document height of 2,239 pixels in a 1,080-pixel viewport.

### Correction

Position the scroll container for the Performance Lab so chart elements stay within the workspace.

### Verification

The browser rerun measured a 1,080-pixel document height at the same viewport and verified the layout at all six requested widths.

### What this demonstrates

A browser measurement can expose nested scrolling that a screenshot or build alone can miss.

## Candidate independent decision · Confirm before submission

### AI recommendation

The earlier application plan used Streamlit for the interface.

### What I decided

The author explicitly chose React and canceled the Streamlit implementation plan in Task 9.1.

### Why I chose it

The author said they were familiar with React and wanted greater control over a customized, professional interface. React and Vite became the frontend, with FastAPI retaining the backend responsibilities. See Task 9.1 in the [original phase transcript](ai-logs/03-react-and-admin-auth.txt).

## Other documented interventions

- The author requested that the public chat keep its technical metrics out of the UI. The assistant's inspection found no existing panel in that workspace, then verified the resulting chat rendered without metrics. This supports a user-directed product decision. The record does not establish that an AI-built panel had to be removed.
- The author reported HTTP 503 during administrator sign-in. The investigation confirmed missing required local settings and later a placeholder email. This verifies the troubleshooting sequence and the application's fail-closed behavior. It does not establish an AI implementation mistake.
- The author reported that a Knowledge Library preview was not visible. The assistant supplied direct screenshot and interactive links. The transcript does not contain a later confirmation that the preview rendered for the author.

## Session logs

Task 16 exported seven redacted excerpts from the original [Codex project thread](ai-logs/README.md). Review the phase files before sharing them.
