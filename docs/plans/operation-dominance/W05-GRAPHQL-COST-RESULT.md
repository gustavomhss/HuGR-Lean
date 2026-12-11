# W05 GraphQL — actual installed reducer cost result

**Measurement correctness PASS. Both latency scenarios FAIL the strict p95 <10 ms target. The same two holdout cohorts still miss 70%. Overall promotion remains HOLD.**

Evaluated candidate: [`914242cfe13a8dcb98c2e333d26a60a655c06764`](https://github.com/gustavomhss/HuGR-Lean/commit/914242cfe13a8dcb98c2e333d26a60a655c06764).
Completed [Linux CI 48831162703](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48831162703), first run of the [prospective installed-cost protocol](W05-GRAPHQL-COST.md).
The first compiling study/protocol commit was `d581a5a77887cef2e967e9f29848bb7add8fbc03`.

## Main result

The actual installed pinned reducer was measured with its existing proof, digest/footer assembly, real default RawStore put/get, exact readback and final size check. Each primary distribution contains all 176 admitted calls from eight complete rounds. No warm-up observations, slow calls or outliers were removed.

| Storage scenario | Admitted calls | p50 | p95 | Maximum | Strict p95 <10 ms |
| --- | ---: | ---: | ---: | ---: | --- |
| Empty raw directory before each call | 176 | 9.279267 ms | 14.413518 ms | 163.370146 ms | FAIL |
| Growing store; original reducer creates a new store object per call | 176 | 52.214911 ms | 82.191802 ms | 93.005359 ms | FAIL |

All reported percentiles use the predeclared nearest-rank convention, including p50.

The empty-store maximum occurred at round 0, position 21 (`holdout/finance-pretty`), not at the first invocation. Its cause was not isolated. The empty-store result is not solely an outlier problem: the separately declared later-round slice still has p95 **12.816413 ms** across 154 admitted calls. In the full samples, 62/176 empty-store admitted calls and all 176/176 growing-store admitted calls took at least 10 ms. These descriptive slices do not replace the primary all-round gates.

The growing store ended with **176 records and 9,074,840 serialized bytes (8.6544 MiB)**, below its unchanged 64 MiB default capacity. Every previous record remained byte-identical after each reducer call and its separate CLI recall.

## Why the earlier persistence number could not be transferred

The [older latency script](../../../scripts/dominance/w05-graphql-latency-study.mjs) measured an earlier direct renderer and reused one `RawStore` instance across its growing-store measurements. The [store](../../../src/raw/index.ts) retains a validated-record cache on each object. Its scan can reuse that object's entries when file identity and timestamps remain unchanged.

The [current composition](../../../scripts/dominance/w05-graphql-composition-overlay.mjs) instead constructs `new RawStore()` inside each admitted reduction. Its growing-store put begins with an empty per-instance cache and validates the older records again. This experiment preserved that behavior by calling the installed reducer without instrumentation or substitutions.

The observed admitted-call cost increased with occupancy:

| Existing records before the call | Admitted observations | p50 | p95 |
| --- | ---: | ---: | ---: |
| 0 | 1 | 27.920432 ms | 27.920432 ms |
| 1–43 | 43 | 19.342537 ms | 32.990248 ms |
| 44–87 | 44 | 42.399408 ms | 57.374139 ms |
| 88–131 | 44 | 59.425575 ms | 75.982134 ms |
| 132–175 | 44 | 74.296835 ms | 86.381058 ms |

The general reporting bin ends at 176 because three final refusals occur after all 176 records exist. Admitted calls themselves have at most 175 preceding records. The occupancy-zero group has only one observation and is not a stable baseline.

The association is consistent with the inspected repeated-validation path. It is not a causal decomposition of every millisecond: occupancy also advances with execution order, source mix and runtime state. Do not subtract separately measured quantiles to invent a storage-only duration.

## Correctness and evidence preservation

| Evidence | Result |
| --- | --- |
| Original distinct observations | 38: 24 eligible, 22 admitted, 14 original native controls |
| Actual timed reducer calls | 608: 38 cases × eight rounds × two scenarios |
| Admitted calls and actual installed CLI recalls | 352/352 exact byte recovery |
| Refusals | 256/256 exact native outputs; zero added records |
| Refusal composition | 224 original native-control repetitions + 32 laboratory repetitions |
| Existing records | Full byte-hash and serialized-size preservation checked before/after every call |
| Current compact bodies | All 352 equal the previously qualified body for their original case |
| Independent evidence checks | 616 grouped checks, all passed; these include repeated sample audits |
| Separate trailing pure diagnostics | 76 calls, after the timed trials; body/refusal identities all agree |
| Source freeze, syntax, typecheck and build | PASS |
| Structure, architecture and documentation | PASS; 613 code files and five production modules |
| Existing repository regression tests | 14 passed, zero failed |
| New provider/producer requests | 0 / 0 |

Each admitted view contains a newly generated plain 32-character recall ID. The study executed the actual installed recall CLI, compared its returned bytes with the original, and saved a copy of both the recovered bytes and the newly published raw record. The independent verifier reread those artifacts, reconstructed the complete record-set digests and occupancy sequence, checked the fixed case order and retokenized all 608 actual visible views.

This stronger existing-record audit does not retroactively change the older composition suite's filename-only checks. The prior 67 foreground/eight lifecycle controls and earlier semantic/codec/policy suites retain their original execution identities. They were not rerun or added to these counts.

## Token floors remain unchanged in substance

Every scenario and round retained all original cases, original native costs and both laboratory fallbacks. The full actual views, including each new ID's footer, were tokenized. No body, admission rule or representation changed. The small ranges below reflect footer token variation, not a new compression improvement.

| Original eligible cohort | Native tokens per round | Output range across 16 measurements | Reduction range | Passes / measurements |
| --- | ---: | ---: | ---: | ---: |
| Development compact | 31,854 | 7,704–7,716 | 75.7770–75.8147% | 16/16 |
| Development pretty | 51,480 | 7,698–7,713 | 85.0175–85.0466% | 16/16 |
| Holdout compact | 33,154 | 14,267–14,279 | 56.9313–56.9675% | 0/16 |
| Holdout pretty | 53,548 | 19,322–19,332 | 63.8978–63.9165% | 0/16 |
| V3 compact | 26,646 | 7,296–7,306 | 72.5813–72.6188% | 16/16 |
| V3 pretty | 42,568 | 7,287–7,304 | 82.8416–82.8815% | 16/16 |

Thus 64 of 96 scenario/round/cohort decisions pass and all 32 holdout decisions fail. Repeated measurements are not new schemas or an unseen holdout. The existing complete-inline representation budget remains unresolved; this phase gives no evidence for promoting an unmeasured phrase dictionary or widening custom-scalar admission.

## Installation, timing scope and environment

The unchanged helper produced the same actual package SHA-256 as the completed composition: `073cd0605750f59b292acee740a439901e5090e9be5c1c746b7c61e8721d6717`. Its complete nine-path overlay proof also matched. The orchestrator bound the installed selector, pinned projection and RawStore module hashes before and after each worker. No tracked runtime source or existing experiment changed.

The interval surrounds only `await report.reduce(source)` in an initialized worker process. It excludes source-file reads/UTF-8 decoding, imports, route selection, Node/package startup, producer/capture work, terminal broker/output delivery, independent record audits, independent CLI recall and tokenization. RawStore's own scan/read validation is inside the interval. This is **installed reducer cost**, not cold-start latency, native process overhead or complete post-capture latency.

The outside-timer record audits and recovery calls can warm filesystem caches. The two workers ran sequentially, fresh-store then growing-store, on one hosted Linux runner. This is a finite fixture measurement, not a cross-machine performance distribution or a cold-disk test.

Environment: Ubuntu 24.04 runner, Linux x64 kernel `7.0.0-1020-azure`, AMD EPYC 7763 reported CPU model, four logical CPUs, 16,760,320,000 bytes of memory, Node `v22.17.1`. Tokenizer: `@dqbd/tiktoken@1.0.22`, `o200k_base`.

The separate post-trial pure-projection diagnostics had 22 admitted cases per worker, with p95 5.941383 ms and 7.052153 ms respectively. These one-pass diagnostics support body/refusal consistency and provide context only. They are not fresh-store or persistence timings, and cannot be subtracted from the primary p95s.

## Verification and artifact

An independent reviewer inspected the actual scripts, prospective protocol and workflow before CI. Review closed the qualification-digest typo, occupancy-176 edge, imported-module identity binding and precise timing wording. The reviewer subsequently checked the downloaded measurement artifact, recomputed quantiles and cohort decisions and confirmed both latency failures and all 32 holdout misses.

Root verified the ZIP digest and safe extraction, all 608 output/source/body comparisons, all 352 actual recall copies and raw records, all 256 native refusals, fresh ID uniqueness, record-set digests/serialized occupancy, package/overlay agreement, report/source hashes, all 96 cohort sums and both nearest-rank p95 decisions. Root's local audit reused the CI's recorded token counts while independently verifying the exact strings and arithmetic; actual retokenization took place in pinned CI.

Artifact **16547358979**, `dominance-w05-graphql-cost-914242cfe13a8dcb98c2e333d26a60a655c06764`:

| Artifact component | SHA-256 |
| --- | --- |
| ZIP | `0f4db1682499ded5acda5e24bf7cc9029c343edf8c08ddbcad34e7fe028a7f88` |
| Complete report | `398a3d129eefc70b5f75730a15ba0dec501f72d59275e73cae2ef4daeee95e64` |
| Final qualification | `2437d7a2edfbd40d77d496ada3f12e8ffd2f7d5ef548122d022ae89c5d644867` |
| Fresh-store worker | `263b49abade2e0b6f319c6254dd5c06f517ace8c1c700ad7b6bf9ad090c738a8` |
| Growing-store worker | `5c111a21941a79a2b27c276725193f067fada053030a11538a672f7337e597d5` |

## Disposition and next engineering question

The measurement step passed with `INSTALLED_REDUCER_COST_EVIDENCE_PASS`. The final independent engineering step failed with `HOLD_INSTALLED_REDUCER_P95_10_MS` and `HOLD_CURRENT_70_PERCENT_FLOOR`. Artifact upload succeeded. This is an expected engineering failure following a valid measurement, not a failed or incomplete experiment.

The next performance question is the default store's per-invocation validation work as occupancy grows. A proposal must preserve old-record integrity, locking, permissions, capacity/TTL behavior and exact current-record readback. Hoisting a store into a benchmark-only singleton would grant reuse that separate native processes do not have; it is not an evidenced production fix. A shared-store optimization would require its own proposal and qualification; previous persistence claims retain their original scope.

The latency target, two holdout floors, current-display model utility and production integration remain open. The bounded earlier foreground/lifecycle result remains valid for its tested scope. Keep PR #245 draft; no production activation, merge or release.
