# Nemotron campaign stopped for requested model change

Independent reconciliation of retained run1 + run2 primary requests, responses, receipts, tool returns and answers. This report preserves the stopped Nvidia/Nemotron cohort; it must not be combined with Meta/Muse tasks into A/B pairs or three-repetition case results. Inputs and oracles were not changed.

## Coverage and accounting

| Scope | Request attempts | Known distinct generations | Known total tokens | Unknown-use attempts | Attempted task slots | Terminal tasks |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Run 1 | 23 | 22 | 8,833 | 1 | 21 | 20 |
| Stopped run 2 | 218 | 216 | 267,822 | 2 | 134 | 132 |
| Combined Nemotron | **241** | **238** | **276,655** | **3** | **155** | **152** |

Known combined use is **254,681 input + 21,974 output = 276,655 tokens**. Reasoning is reported as zero in the known receipts; **17,536 cached input tokens** are reported as a subset of input and are not added again. None of the three unknown attempts is charged as zero in this report. No duplicate generation IDs or task identities were found.

The unknown attempts are: `auto-cli-ps/r1-native` HTTP 502; `auto-json-mcp-ndjson/r1-native` HTTP 502; and `profile-cargo-test/r2-native/call-1`, which retains a started request/receipt but no response or task record at cancellation.

Run 2's `execution.json` remains `status:running` and has no finalized aggregate counters. This is recorded as a nonfinal-overview limitation. Primary receipts independently close earlier tasks and pairs, so the absence of final overview counters does not invalidate all earlier observations. The last partial task cannot count as a quality failure.

Of 152 terminal tasks, 112 are correct and 40 remain incorrect at the declared call limit. There are **75 valid pairs**. **Zero cases have three valid pairs**: 45 cases have one, 15 have two, and two have none. Thus no economic or combined-quality PASS meets the original three-pair gate. The remaining 217 original task slots had no attempted provider request.

## Confirmed quality regressions

- `structured-events`: native is correct; all three Lean answers omit the repeated occurrence represented by the standalone `=` line. Native 546 tokens versus Lean 1,497.
- `native-curl-json-lexemes`: native is correct; all three Lean answers return owner.literal (`@1 is data, not a reference`) instead of the explicitly requested item.literal (`@1`). The large integer, negative zero and exponent lexical tokens are all correct; this is a field/reference confusion. Native 2,198 tokens versus Lean 2,724.

These two cases meet the predeclared one-complete-pair FAIL de qualidade rule. Remaining case statuses are BLOQUEADO/PARCIAL under the three-pair evidence requirement; their individual positive and negative pairs remain visible. These are results for this model/harness/presentation, not model-independent statements about every use of the route.

## Correct answers with lower initial input but higher task total

| Task (r1) | First input native → Lean | Complete total native → Lean | Total change | Native / Lean calls | Lean actual CLI recalls |
| --- | ---: | ---: | ---: | ---: | ---: |
| summarize-shell-recall | 5,508 → 1,175 | 5,551 → 7,572 | +36.408% | 1 / 2 | 1 |
| summarize-read-recall | 5,689 → 2,213 | 5,745 → 7,229 | +25.831% | 1 / 2 | 1 |
| summarize-webfetch-recall | 6,117 → 2,024 | 6,168 → 9,888 | +60.311% | 1 / 2 | 1 |

Both arms answer correctly in all three rows. The Lean arm retrieves omitted original evidence with the installed CLI and then answers. All tool return bytes/hashes and later request inclusion were checked. Input after retrieval increases, so these are **initial-input-down / total-up**, not cumulative-input-down / total-up. No valid paired example of the latter occurred in this retained subset. The events and curl failures are two additional initial-input-down / total-up examples, with quality failures disclosed.

## Reproduction and limits

Use `reconcile-provider.py` with the original 62-case corpus, both execution directories, and `--runner run.py continue.py`. The final suite has sixteen offline tests, including the Meta/Muse no-seed guard, mixed-model/configuration rejection and cancellation behavior. The generalized reconciler reproduces the previous reconciler's Nemotron counts, case statuses and counterexamples exactly. Model/provider are now explicit in its summary and per-call ledger.

This remains fixed-observation semantic replay. Native process activation, producer execution and full host-session economy are separate evidence questions.
