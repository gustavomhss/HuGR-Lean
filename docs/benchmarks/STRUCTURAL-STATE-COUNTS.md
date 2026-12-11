# Optional Docker state counts

Implementation candidate based on frozen native-hybrid commit
`61c9aff1a2d5b361f7930fe179283941f92dde14` (#246). This separate
qualification branch preserves the frozen heads of #237 and #246.

## Motivation and behavior

The corrected plain-prompt campaign at
[run 48813603436](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48813603436)
answered all eight questions correctly in both arms. Native needed no lookup;
compact needed six. Compact used 9,154 prompt + 44,393 completion = 53,547 total
tokens, compared with native 11,924 + 22,746 = 34,670. The compact arm therefore
used 23.23% fewer prompt tokens but 54.45% more total tokens.

This candidate exposes total and state counts directly when they fit:

```text
State counts: Up=35, Created=9, Exited (3)=2, Exited (2)=2, Exited (1)=2, Exited (0)=2, Exited (4)=1. Total=53.
```

The optional first line preserves first-occurrence state order, exact exit and
restart codes, health and paused qualifiers. Elapsed duration is omitted from
this aggregate. Original rows and recovery retain their existing contracts.

Admission selects the existing qualified representation first. It uses the
prefixed alternative only when the complete actual display, including its
real recovery footer/locator, still meets the integer 70% token-reduction
floor, byte limits and independent reader verification. Otherwise it retains
the original qualified display. There is no extra raw publication or search
for a cheaper locator. Strict storage binds the final bytes with the summary.

Independent readers recalculate the histogram from decoded rows and require
the canonical line. Legacy displays without the prefix remain readable.
Wrong totals/counts, duplicate or reordered categories, altered qualifiers and
misplaced/repeated summary lines are rejected. Native LF and CRLF recover
byte for byte.

## Local installed checkpoint

A fresh installed package produced these views from the six frozen snapshots:

| Snapshot | Tier | Summary | Native tokens | Complete view tokens | Reduction |
| --- | --- | --- | ---: | ---: | ---: |
| a14 | strict | No | 904 | 222 | 75.44% |
| new-2 | roster | No | 303 | 76 | 74.92% |
| holdout-2 | roster | Yes | 442 | 115 | 73.98% |
| holdout-3 | operations | Yes | 993 | 204 | 79.46% |
| holdout-4 | operations | Yes | 2,096 | 543 | 74.09% |
| holdout-5 | strict | Yes | 3,872 | 1,099 | 71.62% |
| **Six distinct snapshots** | | **4/6** | **8,610** | **2,259** | **73.76%** |

Recovery: 6/6 exact originals. Strict cases bound once; each partial case
published once and used the returned locator. Locators can change later token
counts; each execution measures its own complete view. This is replay through
installed functions, not an observed native process or a model measurement.

Typecheck, build and structure checks passed. The local focused suite passed
22 tests covering summary, bound/hybrid admission and architecture. Five new
tests cover real-tokenizer floor boundaries, malformed summaries, all partial
formats, both native EOL conventions and exact storage identity.

## Qualification protocol

The Linux workflow runs general regression, focused contracts, installed native
routes and actual recovery, cancellation, and same-invocation Docker output.
It requires at least one real observation to exercise the summary. Controlled
tokenizer absence/corruption checks finish before replay uses the same consumer.

The model comparison keeps the frozen eight V39 questions, original native
bytes, alternating paired order, corrected literal-first prompt and
`meta/muse-ember-1.1:free` route. Compact receives the complete views generated
by the installed candidate. Both arms have the same one-lookup option.
Exact-name selection is a research operation on the independently recovered
original; this change does not add a product CLI name selector.

The API body contains model, messages and the existing free Meta-only route.
No temperature, reasoning, response-format, tools or output limit is added.
All calls, returned usage and failures are retained: at most 32 calls, no
automatic model retry, and no inference on a rerun of the Actions attempt.
Correctness and full prompt-plus-completion usage remain separate from local
output-token reduction.

These inputs have informed development. This is a matched diagnostic on a
reused corpus, not an unseen holdout or a claim of general superiority.
Linux and live-model results are pending at this source checkpoint.
