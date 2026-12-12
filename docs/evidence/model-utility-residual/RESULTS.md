# Six presentation utility residuals — completed 12 December 2026

## Decision and coverage

**The finite residual study is complete.** Both independent label-blind reviewers
accepted all 36 final answers: **18/18 original and 18/18 Lean**. The lead read
the blinded answers and confirmed the unanimous judgments before joining arm
labels. No material decision regression was observed in this sample. No runtime
change or second model cohort is required to close this study.

The previous reconciliation linked model evaluations to 49/55 transforming
presentation contracts; these six studies close its exact remaining set.
**55/55 now have linked model-evaluation evidence in the inventory frozen at
`fc5f8ef87497d207f5458a29c9f3e93afc1b9744`.** The two identity controls are excluded.
This records evaluation reach, not a claim that every historical case passed or
saved tokens. The [baseline census](reuse/consolidated-mapping.json), historical
negatives and [coverage closeout](coverage-closeout.json) remain auditable.

The later test-report and IaC views from #261 are outside this inventory. The
[source bridge](CURRENT-MAIN-BRIDGE.json) and [independent continuation review](reviews/latest-main-bridge-review.json)
link the six tested renderers and raw contract through main
`9783beef56602a31e0baa075327457d492039c28`. They do not claim whole-package identity
or a new native-host activation session.

## Observed answers and complete token consumption

Tokens sum input plus output across all three repetitions and every continued
generation. Reasoning is already inside output. Recalls are actual installed-CLI
operations; every following request is counted. Economics are retained
independently of correctness.

| Presentation | Original correct | Lean correct | Original tokens | Lean tokens | Lean total consumption | Recalls original / Lean |
| --- | ---: | ---: | ---: | ---: | --- | ---: |
| Bun pipes install | 3/3 | 3/3 | 2,470 | 2,392 | 3.16% less | 0 / 0 |
| Bun pipes build | 3/3 | 3/3 | 3,118 | 3,188 | 2.25% more | 0 / 0 |
| Kubernetes Deployment | 3/3 | 3/3 | 39,670 | 17,601 | 55.63% less | 0 / 0 |
| Kubernetes ReplicaSet | 3/3 | 3/3 | 36,875 | 15,885 | 56.92% less | 0 / 0 |
| Kubernetes Node | 3/3 | 3/3 | 23,465 | 20,323 | 13.39% less | 0 / 0 |
| Failed flat TAP | 3/3 | 3/3 | 44,809 | 66,587 | 48.60% more | 3 / 8 |
| **Total** | **18/18** | **18/18** | **150,407** | **125,976** | **16.24% less** | **3 / 8** |

Deployment and ReplicaSet used fewer tokens with correct operational decisions
in all three pairs, without original retrieval. Node saved total tokens while
its observed task time increased.

The Bun reports were already tiny. Install had the same **855 input tokens** in
both arms; its small total difference came from output. Build used 70 more total
tokens across three repetitions. Neither supports a large savings claim.

Failure diagnostics dominate the five-test TAP capture. The first request saved
only **1.19% of input tokens**. The model then requested more original inspection
with Lean: eight recalls and nine generations, versus three recalls and six
generations with the original. Complete token consumption was **48.60% higher**,
with correct answers in both arms. This is a measured negative economic result;
original access remains normal use and is not a semantic failure.

Aggregate input was **121,701 → 94,844** (22.07% less); output was
**28,706 → 31,132** (8.45% more). Complete input+output was
**150,407 → 125,976** (16.24% less). Provider-reported cached input is included in
these counts; these are not estimates of paid-token savings.

The sum of task times was **168.87 s original versus 185.00 s Lean**
(**9.55% longer**). The small serial sample has provider/cache/order variation and
does not establish a universal latency effect. Provider and recall latency are
components of task time, never added to it twice. Collection took 353.89 s.
The free provider reported zero cost for all 45 requests; this is not a price
claim for another model or service tier.

## Collection and independent checks

[CI 49034517783, attempt 1](https://github.com/gustavomhss/HuGR-Lean/actions/runs/49034517783)
completed successfully on executor
`f4be2b6cd13423f1c3b7149bf8e5241947e4df29`, tree
`20ff916719507dc24c015337b820fe523d9e52b5`.

- 36 scheduled tasks, 36 complete final answers and 18 complete pairs.
- 45 requests and 11 recalls; no correctness feedback or answer retry.
- No truncated, empty, unexecuted or provider-blocked task; no unknown usage.
- Muse `meta/muse-ember-1.1:free`, Meta only, no fallback, default reasoning and
  an 8,192 output-token cap; the first final answer stopped each task.
- 45 unique generation identities; all request/response hashes verified.
- Four original records recovered byte for byte before inference.
- The normalized six-case template matches the pre-inference freeze:
  `be925d675ea993f9207c99f6dfb4ebb01dd4dfde213e687c306860368455c9cd`.
- Independent [raw accounting and package review](reviews/accounting-review.json)
  found no discrepancies.
- [Review A](reviews/review-a.json), [review B](reviews/review-b.json) and
  [lead adjudication](reviews/lead-adjudication.json) agree on all 36 IDs.
  Labels were hidden; wording could naturally suggest a summary. This is label
  blinding rather than a claim of perfect double blinding.
- The [finalizer review](reviews/finalizer-review.json) checked the join and
  arithmetic. [results.json](results.json) retains individual judgments,
  per-pair counts and all input hashes used in the final calculation.

The package was built from product source `fc5f8ef8…`, with its 0.9.0 manifest and
later Kubernetes code already present. It is **not** the published npm 0.9.0
archive. Its retained tarball has **462,939 bytes and 441 files**, SHA-256
`b46238c5f2fee220ec49a130334ff3b30c00463768a6b64bbbe33bb89bfcccb8`.
All 310 distribution files match the provenance inventory.

## Retained evidence and offline reproduction

The complete [original CI ZIP](ci-49034517783-1.zip) contains the installed
package, frozen inputs, plan, requests, responses, usage and real recall receipts.
GitHub artifact ID: `16642174202`. SHA-256:
`ef1ee65b70a3bdeee6713a54f0f96ec5099a127712e5c7932034a4b0a552c789`.
The [CI receipt](ci-receipt.json) preserves run, job and artifact identities.
The [protocol](PROTOCOL.md), [preflight](PREFLIGHT.json) and
[review instructions](REVIEW-INSTRUCTIONS.md) describe the frozen procedure.

Repeat offline accounting with `scripts/model-utility-residual/reconcile.py`
against the extracted `prepared` and `execution` directories, using a fresh
output directory. New review IDs are randomized. To reproduce the original
judgment join, use the retained [summary](reconciled/summary.json),
[blinded packet](reconciled/blind-review.json) and [key](reconciled/blind-key.json)
with the original review/adjudication files and
`scripts/model-utility-residual/finalize.py`. Neither script contacts a model.

Initial launch `49034059491` failed workflow validation before any job or model
request. The corrected intermediate reference produced no run. The single
actual collection above is the entire cohort. No answers were repaired or
replaced, and no fresh cohort was opened to improve economics.

## Limits and closure

One retained presentation and three paired repetitions per case establish these
observations only. They do not establish a population success rate, full command
family support, universal 70% savings, general latency improvement or benefit
for every use of the package. Renderer replay and earlier technical/native
qualifications remain separate evidence. The TAP failure capture is historical;
it is not a report of an unresolved defect in current main.

This closes the six residuals from [research PR #262](https://github.com/gustavomhss/HuGR-Lean/pull/262).
Negative and incomplete historical studies remain intact. New work requires a
concrete new objective rather than another automatic validation round.
