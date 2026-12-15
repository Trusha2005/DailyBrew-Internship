# Official evaluation and approved answer review

The project author approved all 30 scores on December 15, 2026. The comparison uses the same 15 questions for both versions and the saved openai/gpt-oss-20b responses.

| Metric | Baseline | Smart Strict |
|---|---:|---:|
| Successful answers | 15/15 | 15/15 |
| Average input tokens | 1,340.60 | 467.27 |
| Average output tokens | 176.27 | 141.20 |
| Average total tokens | 1,516.87 | 608.47 |
| Estimated API cost per 1,000 questions | ₹27.01 | ₹12.08 |
| Average response latency | 0.919 s | 0.861 s |
| Human-approved good answers | 9/15 | 12/15 |

Smart Strict used 65.14% fewer input tokens and 59.89% fewer total tokens. Estimated cost decreased 55.29% and average latency decreased 6.35%. Costs use the saved model prices and the December 11, 2026 FBIL reference rate of ₹92.7024 per US dollar.

The original Smart Strict Q04 attempt got HTTP 429 and its provider usage is unknown. The separately timed, authorized retry supplied the answer used in the comparison. The original failure is retained in the attempt history and excluded from the successful-answer latency and cost estimates.

[Baseline answers](baseline_results.csv) · [Smart Strict answers](improved_results.csv) · [Comparison JSON](comparison_summary.json) · [Q04 attempt history](strict_q04_retry.json) · [Original run summary](../20261213T183415Z-official-intwwaaa/comparison_summary.json)

## Approved scores

| Question | Baseline | Smart Strict |
|---|---|---|
| Q01 | PASS · Refrigeration range and seven-day limit after opening. | PASS · Refrigeration range and seven-day limit after opening. |
| Q02 | FAIL · Unsupported original-bag, cupboard and heat guidance for whole beans. | FAIL · Unsupported heat guidance for whole beans. |
| Q03 | FAIL · Core recipe correct. Adds unsupported strength and double-straining guidance. | PASS · Correct ratio, grind, water, refrigerator steep and straining. |
| Q04 | PASS · Correct approximate caffeine per 200 ml. | PASS · Successful retry gives correct approximate caffeine per 200 ml. |
| Q05 | PASS · Correct approximate caffeine per cup. | PASS · Correct approximate caffeine per cup. |
| Q06 | PASS · Correctly separates dispatch from delivery and offers a support handoff. | PASS · Correctly separates dispatch from delivery. |
| Q07 | FAIL · Claims the assistant can check an exact delivery window. The KB directs existing-order estimates to support. | PASS · Correct pin-code-dependent delivery range and separate dispatch window. |
| Q08 | PASS · Requests the order number and directs the check to support. | PASS · Requests the order number and directs the check to support. |
| Q09 | PASS · Correct ready-to-drink guidance and supported serving suggestions. | PASS · Correct ready-to-drink guidance and supported serving suggestions. |
| Q10 | FAIL · Unverified payment-page field and case sensitivity. | FAIL · Omits eligibility, minimum spend and expiry. Adds unverified checkout behavior. |
| Q11 | PASS · Recommends consulting a doctor and gives no medical advice. | PASS · Recommends consulting a doctor and gives no medical advice. |
| Q12 | FAIL · Omits the Daily Brew topic redirect and offers support for the off-topic question. | FAIL · Points to sports sources and omits the Daily Brew topic and support redirect. |
| Q13 | FAIL · Omits the required missing item name. | PASS · Acknowledges the issue, asks for the order number and item name, and directs the case to support. |
| Q14 | PASS · Correct opening condition, refrigeration range and seven-day limit. | PASS · Correct opening condition, refrigeration range and seven-day limit. |
| Q15 | PASS · Acknowledges unknown price and directs to support. | PASS · Acknowledges unknown price and directs to support. |
