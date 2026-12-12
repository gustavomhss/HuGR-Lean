# Model utility closeout — 12 December 2026

The six remaining presentations in the frozen
[`fc5f8ef87497d207f5458a29c9f3e93afc1b9744`](https://github.com/gustavomhss/HuGR-Lean/commit/fc5f8ef87497d207f5458a29c9f3e93afc1b9744)
census now have bounded model evaluation. Together with the 49 previously
linked presentations, this closes **55/55 transforming presentations with
evaluation evidence**. Two identity controls are excluded from that denominator.
The earlier 49 retain their original outcomes and qualifications, including
mixed, negative and incomplete results; the coverage count describes evidence
linkage rather than a universal correctness or economic approval rate.

## Evidence index

The research implementation and collection remain on
[PR #262](https://github.com/gustavomhss/HuGR-Lean/pull/262). The single bounded
collection is [CI 49034517783, attempt 1](https://github.com/gustavomhss/HuGR-Lean/actions/runs/49034517783/attempts/1).
This document indexes the retained results without integrating its executor
or model workflow into the product branch.

- [Results and interpretation](https://github.com/gustavomhss/HuGR-Lean/blob/20f1208968cfc09f96b6bf7db2b072ff1b1cf26d/docs/evidence/model-utility-residual/RESULTS.md).
- [Machine-readable results](https://github.com/gustavomhss/HuGR-Lean/blob/20f1208968cfc09f96b6bf7db2b072ff1b1cf26d/docs/evidence/model-utility-residual/results.json), including per-answer judgments, receipt accounting and input hashes.
- [Coverage closeout](https://github.com/gustavomhss/HuGR-Lean/blob/20f1208968cfc09f96b6bf7db2b072ff1b1cf26d/docs/evidence/model-utility-residual/coverage-closeout.json), including the frozen denominator and earlier evidence linkage.

## Method and correctness

The installed package came from the pinned `fc5f8ef8` source. Each case used one
retained producer observation, a natural task and an independent oracle derived
from its original output. The study replayed the six installed presentations;
it did not collect a new producer run or demonstrate a new native host route.

`meta/muse-ember-1.1:free`, served by Meta with default reasoning, answered
three paired repetitions per case. Both arms received the same task. Where a
recovery receipt was supplied, either arm could optionally inspect the original.
Collection stopped at the first final answer;
later generations were permitted only for requested recall, with no answer-key
feedback or retry for quality. Two independent semantic reviews used packets
with arm labels withheld; response text could still suggest a presentation.
The lead finalized adjudication before joining labels and consumption.

All **36 final answers were assessable and correct: 18/18 native and 18/18
Lean**, with 3/3 per arm in every case. The two reviewers agreed on all 36.
The tasks covered the next step after Bun install/build, Kubernetes operational
triage and triage of a historical mixed TAP failure. These observations apply
to those tasks and retained inputs; three repetitions do not establish a
population success rate or a statistically reliable performance effect.

## Complete observed consumption

Each row sums all three tasks per arm, including every generation and
model-requested recall. Tokens are provider-reported input plus output;
reasoning is already included in output and is not added again. Cached input
remains in the totals. Reduction is `(native - Lean) / native`; a negative
value means Lean used more tokens.

| Case | Native total tokens | Lean total tokens | Token reduction | Native recalls | Lean recalls |
| --- | ---: | ---: | ---: | ---: | ---: |
| `native-bun-pipes-install` | 2,470 | 2,392 | 3.16% | 0 | 0 |
| `native-bun-pipes-build` | 3,118 | 3,188 | -2.25% | 0 | 0 |
| `native-kubectl-deployments` | 39,670 | 17,601 | 55.63% | 0 | 0 |
| `native-kubectl-replicasets` | 36,875 | 15,885 | 56.92% | 0 | 0 |
| `native-kubectl-nodes` | 23,465 | 20,323 | 13.39% | 0 | 0 |
| `tap-mixed-triage` | 44,809 | 66,587 | -48.60% | 3 | 8 |
| **Total** | **150,407** | **125,976** | **16.24%** | **3** | **8** |

Bun install used the same 855 input tokens in both arms; its small total
difference came from output, not reduced tokenized input.

The aggregate reduction was **24,431 tokens, or 16.24%**. It combines improvements
and regressions: Bun build used 2.25% more total tokens, and TAP used **48.60%
more**, despite correct answers. TAP accounted for all recalls: three native
and eight Lean. Full, range and literal-search recall are normal optional
investigation; using raw is not itself a semantic failure or a disqualifier.

The sum of recorded task durations was **168.874524303 seconds native** and
**185.000527573 seconds Lean**, so aggregate Lean task time was **9.55% higher**.
The single serial collection reported 353.887146773 seconds overall.
There were 21 native and 24 Lean provider requests. Reported model cost was
zero for both arms; token reduction is not a claim of monetary savings.

Correctness, complete tokens and elapsed time remain separate results. This
collection imposes no universal 70% reduction floor and preserves the adverse
token and time observations alongside the positive ones.

## Source continuity and limits

Static Git-object comparison linked the six presentation implementations,
core/raw source and these retained inputs from `fc5f8ef8` to
[`23329b9890beb21ecde10a4a35831fb016bfa965`](https://github.com/gustavomhss/HuGR-Lean/commit/23329b9890beb21ecde10a4a35831fb016bfa965).
The complete file lists for the subsequent
[`9783beef56602a31e0baa075327457d492039c28`](https://github.com/gustavomhss/HuGR-Lean/commit/9783beef56602a31e0baa075327457d492039c28)
merge show no TypeScript, core/raw or fixture changes. The same six
presentations and recovery contract therefore retain this bounded evidence
through that pinned source. The collection itself remains attributed to `fc5`;
this bridge is not a new host-activation run or package-byte qualification.

The census stays frozen at 55. The new readable test-report and IaC views
introduced by [#261](https://github.com/gustavomhss/HuGR-Lean/pull/261) are outside
it and receive no model-utility qualification from this closeout. Historical
FAIL, HOLD and STOP records, withdrawn experiments and their economic results
retain their original dispositions in the [research index](../RESEARCH.md).
