# Independent accounting after blind-review seal

Root authorized unblinding after seal `db1b693a615cbc67e3f885b89ad5e725afda20b46915ac2411921bf0b1c7c825`. The audit does not replace the two semantic reviews. They recorded 51 PASS and 3 completion FAIL outcomes; the three truncated responses retained the essential decision facts according to those reviews.

## Complete task costs

All attempted generations, recoveries and the three truncated finals remain included. Positive change means Lean used more tokens.

| Case | Native, 3 repetitions | Lean, 3 repetitions | Change | Median paired change |
| --- | ---: | ---: | ---: | ---: |
| read-retention | 30,835 | 30,504 | -1.07% | -1.08% |
| read-curl-admission | 5,091 | 5,088 | -0.06% | +0.12% |
| shell-resume | 44,639 | 40,837 | -8.52% | -8.67% |
| json-qualification | 16,723 | 11,540 | -30.99% | -30.48% |
| json-artifact | 24,667 | 15,391 | -37.60% | -37.75% |
| read-cli-completeness | 14,964 | 22,802 | +52.38% | +52.39% |
| read-turbo-warning-index | 20,431 | 40,063 | +96.09% | +96.37% |
| json-browser-dialog | 16,531 | 12,101 | -26.80% | -26.96% |
| json-next-compatibility | 16,272 | 16,696 | +2.61% | +2.65% |

Original five: 121,955 → 103,360 tokens (−15.25%). Supplemental four: 68,198 → 91,662 (+34.41%). All nine: 190,153 → 195,022 (+2.56%). The shell numerical saving does not pass completion/quality acceptance because its three Lean finals ended with `length`. The identical short-read control has no attributable compression gain.

## Raw ledger

273,618 input + 111,557 output = 385,175 new tokens. Reasoning tokens (91,699) are already included in output; cached input (191,640) is already included in input. Provider-reported monetary cost is zero. There were 72 unique generations, 54 tasks and 24 actual recalls, with no answer retries, HTTP retries, duplicate IDs, unknown usage or overlap with 163 historical IDs.

| Retained run | Generations | Known tokens |
| --- | ---: | ---: |
| 48881161840 | 7 | 14,230 |
| 48885173954 | 75 | 232,140 |
| 48893293253 | 39 | 126,986 |
| 48902250965 | 42 | 247,023 |
| 48913354610 | 72 | 385,175 |

All five retained runs total 1,005,554 tokens. The earlier 1,947-token interrupted generation is already included once in the first run; it is not added again.

## What the recovery traces show

- Retention: each Lean repetition requested literal `ttlMs`, lines 90–180 and 380–460 in one generation, then answered. That is three tool calls but only one continuation. It avoids the earlier near-whole-file paging, yet aggregate input still exceeds native: 23,109 versus 22,470. Lower output produces only 1.07% net saving.
- CLI completeness: each Lean repetition retrieved lines 33–170 (9,430 bytes), then answered. Repeated context plus nearly complete recovery raises total cost 52.38%.
- Turbo warning index: each Lean repetition retrieved 125–230, then 25–124, then answered. Those separate continuations raise total cost 96.09%.
- Shell: both arms recalled the same complete 7,074-byte original once in every repetition. This known redundant-recovery limitation remains in the comparison. The three Lean finals ended with `length` and were not retried or silently accepted.

Every request set `max_tokens: 4096`; the provider nevertheless reported 4,202 / 4,201 / 4,201 completion tokens for those three truncated finals. The audit counts the raw reported values and makes no claim that 4,096 was a strict metered-token ceiling. No causal explanation for the provider discrepancy is established here.

These results do not establish that cheaper means correct. The accounting audit is PASS, while broad economic acceptance remains negative. The 70% observation target requires the separate report using the fixed tokenizer.
