# W03-A — exact lexical factoring of test reports

Status: CONTRACT_FROZEN / development only. Builds on the independent
[holdout](W03-TEST-REPORTS-HOLDOUT.md); this follow-up uses those reports for
development and never calls them unseen again.

The frozen comparison is the original per-family selection: Jest/Vitest S2
at 93e68760adb68a410aecdeb9d6e4c4654c7b0860 and Playwright exact JSON v2
at e4606525af6050140a20d67eed86a183f53230e4. Replay the same 12 initial and
15 later observations, from artifacts 16239342786 and 16240005127 respectively.
Both ZIP digests are retained in their existing reports. Verify raw hashes,
token counts, exit statuses, and all previous selected-arm bytes when available.
All controls and prior misses stay in the accounting.

## Frozen candidates

L1: add a bounded exact dictionary to the frozen compact representation.
Factor repeated canonical JSON string literals and simple arrays of canonical
strings. Preserve all occurrences and order. Only operate on JSON expression
lines, not headings or schema rules. A reference denotes an exact literal.

L2: L1 plus exact repeated text fragments within canonical strings. Candidate
fragments are LF-delimited stack/message lines, common path prefixes and
repeated leading/trailing word runs. Definitions retain the complete literal;
fragment concatenation must reconstruct the precise canonical JSON lexeme.
No inferred equivalence, approximate matching, rounding or loss of stack frames.
Keep literal text when a substitution does not pay for its notation. Use the
same deterministic selection policy for every family, without changing any
runner configuration or runtime dependency.

The new visible document carries a versioned header, complete definitions,
explicit reconstruction instructions, original compact headings/body, and
SHA-256 of the exact inner view. A separate inverse validates the complete
framing and expands references with a cumulative bound before concatenation;
then the existing inner decoder must recover the original capture byte for byte.
Reject malformed/unknown references, noncanonical fragments, truncation,
overflow, invalid UTF-8 and modified digests. Keep the original report when the
candidate does not reduce both bytes and actual local tokens. Failed runs stay
native and stderr stays unchanged. No product integration.

Report both L1/L2 independently against their original selected arms, per family,
scenario, dataset and global/eligible cohorts. Include all notation and dictionary
tokens in the output counts. Target 70–90%, floor 40%. This is a new development
study, not independent validation of the enhanced representation. If it improves
the results, freeze the chosen arm before a third distinct runner cohort and
resource-bound/model-utility/native route qualification.


## L1/L2 result and disposition

[Run 48209375267](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48209375267)
passed at `8bd36da7e3f37aff517ed24389a6f75da0ba5e97`: all 54 arm/observation
pairs, zero errors. The original selected arms were hash-bound; full inner
view expansion and original-byte recovery passed. ZIP artifact
[16238323753](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48209375267/artifacts/16238323753),
independently checked SHA-256
`852d0ad54b011178a7366253e577334f9ce4d24983b946502ae3d08efba5d6c3`.

| Dataset / family | Prior | L1 | L2 |
| --- | ---: | ---: | ---: |
| Initial Jest | 63.18% | 64.92% | 65.14% |
| Initial Vitest | 52.09% | 55.47% | 56.37% |
| Initial Playwright | 70.26% | 70.26% | 70.34% |
| Prior holdout Jest | 53.62% | 60.86% | 64.14% |
| Prior holdout Vitest | 43.70% | 54.47% | 58.28% |
| Prior holdout Playwright | 62.82% | 62.82% | 65.11% |
| Prior holdout retry Jest | 33.74% | 38.27% | 53.68% |
| Prior holdout retry Vitest | 26.89% | 34.09% | 46.39% |
| Prior holdout retry Playwright | 44.21% | 44.21% | 56.02% |

All retry stdout cases now exceed the minimum; Jest combined-stream retry
reduction is 42.38%. The previous holdout aggregate L2 is 63.65% eligible,
62.92% combined; initial aggregate 67.07% eligible. This is a development
replay, not generalization evidence. Product-owner direction: substantial
further improvement required. Do not accept the current values as final,
do not relax the 40% floor or 70–90% target. Direct structural/columnar
representation is the next experiment, avoiding a third dictionary layer.
No production registration.
