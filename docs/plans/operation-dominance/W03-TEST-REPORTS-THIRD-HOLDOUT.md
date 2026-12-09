# W03 — third independent controlled reporter cohort

Status: CONTRACT_FROZEN before capture. No tuning of T3/T4/T5 against this
cohort is allowed while it is called independent. This is independent in the
sense of previously unmeasured inputs designed after codec freeze, not an
external reviewer or customer workload. Keep the historical development results.

Arms: T3 at 25d8a5fb0f5f7c8324123bc757780d0ac692d17d; T4 at
06e813b5bcb16adfd2693f06a064e5d8d7973ef7 (definition factoring only, exact
T3 fallback if not smaller); T5 at c2d929af02808c27f7e80a408d179bbda4ec01b1.
The report heading and original tokenizer are unchanged. All arms are
evaluated over the same single observation per command, without rerunning
producers to recover. No per-observation selection between arms.

Use exact previous runner lock, Node 22.17.1 Linux, Jest 30.2.0, Vitest 3.2.4,
Playwright 1.56.1. Only controlled test code, no browser installation, external
project execution or provider calls. Tests exercise a shared in-memory
inventory reconciliation function, including deterministic numeric totals,
deduplication, validation, Unicode and order preservation. The test workload
is deliberately constructed, not a production usage distribution.

| Scenario | Files | Tests per file | Total | Skips | Flaky | Permanent failures |
|---|---:|---:|---:|---:|---:|---:|
| small | 1 | 5 | 5 | 0 | 0 | 0 |
| mixed | 5 | 20 | 100 | 10 | 0 | 0 |
| retry-dense | 4 | 16 | 64 | 4 | 8 | 0 |
| failure | 1 | 5 | 5 | 0 | 0 | 1 |

Each file has two nested business-oriented suites, varied nonsequential
test names and literal test inputs. Retry-dense includes two actual first-
attempt failures per file, one skipped test, and genuine retry success.
Verify identities, suite hierarchy, total/skip/failure counts and retry
evidence where actually present (Jest invocations, Vitest failure messages,
Playwright attempt order). No assumption that every reporter exposes the
same fields. Measure small and nonzero controls separately; include them in
global totals. The eligible cohorts are mixed and retry-dense (all refusals
included). The retry-dense cohort must be reported separately.

Capture exact stdout/stderr/status, through EOF, once. Verify source and
view SHA-256, exact inverse and heading facts, local token counts including
all visible notation, and byte reduction. Retain the captured views and
original report; record timings and exact runner resolution. Preserve failure
and unsupported output; no stderr transformation. A successful CI is not
the numerical gate: 40% floor and 70–90% target per eligible family and retry
cohort. Select arms by separately measured quality, simplicity and cost,
not by a mixed per-fixture winner. No runtime integration, model utility
claim, release or merge authorization. The existing production process
contract and outstanding resource-bound reviews remain binding.


## Third controlled cohort — completed

[Run 48213436840](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48213436840)
passed at `cc15cd65dddce92e35d68240273332b06010d893`. All 12 captures and
36 arm observations, zero errors; frozen representations and lock verified.
[Artifact 16240893953](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48213436840/artifacts/16240893953)
ZIP SHA-256 independently verified:
`f18425e589e721c53ade29891ef8427c78cb5fb83d00a4dead08e72501f85926`.
Independent ZIP inspection reconciled all 12 stdout/stderr hashes and every
reduced-view SHA-256 with the corresponding receipts. The CI performed the
decoder execution; the ZIP inspection checks evidence identity, not a second
decoder execution. Each retry-dense report records 64 tests, four skips and
eight flaky successes. Jest exposed eight two-invocation results; Vitest
eight prior failure-message arrays; Playwright 72 attempts, eight flaky pairs.

| Cohort | T3 | T4 | T5 |
| --- | ---: | ---: | ---: |
| Jest eligible | 72.66% | 73.32% | 74.28% |
| Vitest eligible | 63.87% | 64.44% | 63.54% |
| Playwright eligible | 69.41% | 70.74% | 71.13% |
| All eligible (96,583 original tokens) | 69.25% | 70.30% | 70.61% |
| Jest retry-dense | 72.06% | 73.36% | 73.54% |
| Vitest retry-dense | 65.65% | 66.79% | 65.09% |
| Playwright retry-dense | 62.63% | 65.08% | 64.78% |
| All retry-dense | 65.22% | 67.21% | 66.80% |
| All eligible, combined streams | 65.76% | 66.76% | 67.05% |
| All retry-dense, combined streams | 59.37% | 61.18% | 60.81% |

All eligible family cohorts pass 40%; Vitest misses 70% in each arm.
T4 and T5 pass the aggregate stdout target, not the combined-stream target.
Jest retry-dense has 5,037 stderr tokens unchanged; T4 saves 51.03% of
combined retry streams. Do not claim that a nonempty stderr transport is
native-admitted. All permanent failures unchanged.

Exploratory six eligible encode timings from this single CI run (milliseconds):

| Case | T3 | T4 total | T5 |
| --- | ---: | ---: | ---: |
| Jest mixed | 134.1 | 138.7 | 143.7 |
| Jest retry-dense | 147.0 | 177.5 | 169.6 |
| Vitest mixed | 105.7 | 106.5 | 146.5 |
| Vitest retry-dense | 86.3 | 112.6 | 120.9 |
| Playwright mixed | 205.7 | 208.8 | 280.0 |
| Playwright retry-dense | 344.6 | 476.9 | 513.2 |

These are single-run measurements including tokenizer work, not p95 or
installed overhead estimates. T5 provides only 0.31 percentage points more
eligible reduction than T4 and loses on retry-dense aggregate. Defer T5
promotion; T3 plus the frozen optional T4 improvement is the candidate
policy for resource-budget/utility review. No mixed winner-per-fixture
benchmark. Keep historical arms unchanged. The new cohort now remains a
regression corpus; do not use it as a new independent test after tuning.

Next packet: harden the T3/T4 inverse against cumulative allocations and
bound planning work without changing valid serialized views. Replay all
available archived candidate views, independent exact source hashes and
limit controls; measure bounded overhead. Actual tokenizer integration
depends on the ongoing #237 decision; do not add a runtime dependency or
invent a new tokenizer path. Native transport and external model utility
remain pending, and no promotion/merge/release is authorized.
