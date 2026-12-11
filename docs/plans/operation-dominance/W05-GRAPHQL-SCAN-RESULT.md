# W05 GraphQL — bounded RawStore scan comparison result

## Decision

**Implementation regression and paired installed evidence PASS. The growing-store candidate has 24.944874% lower observed p95 than the serial control from the same run. Empty-store latency is not consistently improved. Both absolute p95 <10 ms gates and both holdout 70% floors still fail. Production qualification remains HOLD.**

Evaluated commit: `eef3836746546ab39b11131165b39367d4b8ff1c`. First compiling RawStore commit: `e06d70652f5f2ffd95b99d896bdb98b61a2fcd1c`. Frozen control: `ff7cb68c7c93f34333799517f0421d96b6913ece`.

[Prospective protocol](W05-GRAPHQL-SCAN.md). [Completed Linux CI run 48838865868](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48838865868), job `150172995461`. Artifact `16552692096`, named `dominance-w05-graphql-scan-eef3836746546ab39b11131165b39367d4b8ff1c`.

One prospective CI run was executed. Measurement and all required correctness steps succeeded; the final independent engineering step failed on the preserved latency and token targets. The artifact uploaded successfully. This experiment is complete; the failed engineering target is not an incomplete measurement.

## Actual implementation and regression evidence

The only production-code change is `src/raw/index.ts`: a fixed concurrency constant of four and scan scheduling. Directory enumeration remains bounded and finishes before any record read. Validation runs in batches of at most four through the unchanged reader and cache predicate. `Promise.allSettled` drains every launched read/cleanup before throwing the first rejection in input order. Successful metadata is staged; the validation map is published only after a complete scan. Final chronological/ID ordering is unchanged.

An independent source review verified exact baseline equality outside the scan method and new constant. All public options, record/lock formats, permissions, ownership/link/inode checks, TTL, capacity, publication, eviction, cleanup and exact readback remain unchanged. The raw README, manual, maintenance and blast-radius documents describe the scheduling change and its limitations.

- **114/114 RawStore and plugin tests PASS**, including all seven new bounded-scan tests and the unchanged raw fault, cleanup, TTL, contention and real-process coverage. Zero failures or skips.
- **14/14 repository architecture/documentation regression tests PASS**, with zero failures or skips.
- Typecheck, both builds, source freeze, structure, architecture and documentation checks PASS.
- The isolated early-reject mutation was rejected by exactly the named drain test. CI recorded `ERR_ASSERTION`, actual `true`, expected `false` at the pending-operation assertion. Exit status 1 and exactly one test failure are the required negative witness; this is not an extra positive test. The actual candidate source hash remained unchanged.
- The earlier local premature-cache-publication mutation was rejected by four cases. It is local historical evidence, not an additional CI count.

The batch can retain several buffers/decoded objects at once; four validations do not establish a hard four-times-cap RSS limit. Enumeration/count errors can precede a corrupt-record error that the serial scan might previously have reported first. Awaiting cleanup settlement preserves failures but does not prove that an unsuccessful OS close released its handle. These qualifications remain documented in the [raw manual](../../../src/raw/MANUAL.md#bounded-concurrent-scans).

## Installed comparison integrity

Both lanes pack and install the frozen base, with the same package SHA-256 `073cd0605750f59b292acee740a439901e5090e9be5c1c746b7c61e8721d6717` and the unchanged complete nine-file GraphQL composition overlay. Only the candidate installation then receives its actually compiled RawStore module.

The complete 266-file build inventories differ only at `raw/index.js`; declarations and every other build output agree. The complete 402-file installed inventories differ only at `dist/raw/index.js`. All original GraphQL selector/proof/codec hashes are preserved. Installed inventories/module hashes are checked again after execution. The comparison covers a disposable runtime overlay of the actual new source. Qualification of a new release tarball remains open.

| Bound item | SHA-256 |
| --- | --- |
| Baseline RawStore source | `004fb156aba8fa6030d7f6a23eb071167c19dc66f0fbd8d54b40a6f85964f55c` |
| Candidate RawStore source | `30c273d0739a45634f122a592b521242f1f0eb5229d9907c8197c4acd85e68d3` |
| Baseline installed RawStore | `50e60283fd67e87409c3ceec1a840f6e883bfd9f2b9d5148d9498d8b36841d4f` |
| Candidate installed RawStore | `b4da12f8623ea32cb71fec1bb2fdd655bf110cf1d449bd21b79c525581b4538c` |

The paired worker was independently normalized back to the exact historical worker by removing only its declared IPC block and four outside-timer call sites. Its timed reduction and recovery/evidence loop are unchanged. Each original case runs first in each lane four times per scenario; admitted first position is balanced 88/88. Both primary workers finish before either final inventory/pure diagnostic pass, and those passes run sequentially.

## Absolute admitted reducer timings

Nearest-rank statistics include all 176 admitted calls per scenario and arm. No warm-up, maximum or other observation was removed. Times below are milliseconds.

| Scenario | Arm | Calls | p50 | p95 | Maximum | p95 <10 ms |
| --- | --- | ---: | ---: | ---: | ---: | --- |
| Raw directory absent before each call | baseline | 176 | 6.239173 | 18.674584 | 94.824836 | FAIL |
| Raw directory absent before each call | candidate | 176 | 5.933639 | 20.639007 | 60.551639 | FAIL |
| Growing default store, new object per call | baseline | 176 | 30.838470 | 47.806354 | 54.328621 | FAIL |
| Growing default store, new object per call | candidate | 176 | 24.515863 | 35.881119 | 40.124307 | FAIL |

For the growing store, the observed pooled p50 is 20.502337% lower and p95 is 24.944874% lower. The candidate is faster in **155/176 matched admitted pairs**. The median of the actual paired differences is **−5.359118 ms**, and the median candidate/baseline ratio is **0.803786**. These are paired raw durations; the median paired difference is not calculated by subtracting pooled quantiles. The candidate is faster in 76/88 baseline-first pairs and 79/88 candidate-first pairs.

For an empty store, the candidate is faster in only **87/176 pairs**; median paired difference is **+0.015199 ms**. Its observed pooled p95 is 10.519233% higher despite a slightly lower pooled median. This does not establish a consistent empty-store benefit. The candidate maximum occurs in round 7, position 21 (`v3/orchard-harvest`); it is retained, and its cause was not isolated. There are 38/176 candidate empty-store calls and 155/176 growing-store calls at or above 10 ms.

The historical installed-cost p95 of 82.191802 ms is **not** this experiment's control. The serial control from the same run measured 47.806354 ms on the current runner; comparing the old 82.19 ms directly with the new 35.88 ms would overstate the demonstrated improvement. The current reported CPU model also differs from the historical run.

### Growing-store occupancy

Both growing stores independently retain 176 records and exactly 9,074,840 serialized bytes (8.6544 MiB). Pre-call record counts and serialized occupancy match for all pairs. The admitted final bucket ends at 175 preceding records; the final native refusals retain all 176 records.

| Preceding records | Admitted pairs | Baseline p50 | Candidate p50 | Baseline p95 | Candidate p95 |
| --- | ---: | ---: | ---: | ---: | ---: |
| 0 | 1 | 15.258987 | 16.631051 | 15.258987 | 16.631051 |
| 1-43 | 43 | 11.674417 | 10.054566 | 19.270373 | 16.123181 |
| 44-87 | 44 | 24.984199 | 20.378024 | 34.469664 | 29.125646 |
| 88-131 | 44 | 35.113892 | 26.633415 | 41.670856 | 34.066163 |
| 132–175 | 44 | 43.025349 | 32.133966 | 49.385639 | 39.458078 |

The candidate still grows substantially with occupancy. This result does not demonstrate constant-time storage or qualify a full 64 MiB store. No decomposition into scan, synchronization, JSON, scheduling or other stage costs was measured.

## Complete correctness and denominators

All original **38 cases** remain: 24 eligible, 22 admitted, 14 original native controls and both laboratory fallbacks. There are eight repetitions in each of two scenarios for each of two code lanes.

- **608 matched pairs / 1,216 actual reducer calls**; these are repeated measurements of 38 original observations, not 1,216 independent schemas.
- **704/704 actual installed CLI recalls** recover the exact source bytes, with unique new record IDs. Each admitted body matches its original pinned compact body.
- **512/512 refusals** retain the exact full native output and create no record: 448 original-control repetitions and 64 laboratory repetitions.
- Every earlier record's hash, serialized size and record-set identity is checked before/after each call and independent CLI recall. All records are preserved and no lock residue remains.
- The unchanged independent verifier reports **616/616 grouped checks per arm**. The 152 trailing pure diagnostics are separate from the primary call counts and timings.
- All 608 matched pairs agree on source/body/admission/identity, record counts and serialized occupancy. Source, report, worker, schedule and installation proof hashes agree.
- Zero provider, producer or activation calls were introduced.

Root independently audited the downloaded artifact: every view, recall and record, both complete record-set histories, exact original bodies, source/module/report bindings, pair schedule, all cohort arithmetic and all reported nearest-rank statistics. This local audit used CI's token counts plus exact visible strings and arithmetic; it did not rerun the tokenizer. CI independently tokenized the complete actual outputs with pinned `o200k_base` in each arm.

An independent agent result review separately matched all 2,645 ZIP files to the extracted bytes, reconstructed all 1,216 views, 704 recalls/records, 512 native results and four record-set histories, and recomputed all 608 pair/schedule rows, both arms' cohort arithmetic and timing statistics. It confirmed the exact intended CI mutation failure and found no evidence blocker. Its verdict agrees: observed growing-store improvement, no consistent empty-store benefit, and both latency and holdout requirements still unmet.

## Token floors remain unchanged in substance

Candidate ranges below cover all 16 scenario/round measurements for each cohort. The small differences between calls and arms come from fresh plain-ID recovery footers; admission and body bytes are unchanged. Native controls and both laboratory fallbacks retain their full original costs.

| Original eligible cohort | Native tokens | Actual output token range | Reduction range | Passing measurements |
| --- | ---: | ---: | ---: | ---: |
| development compact | 31,854 | 7,700–7,715 | 75.780122–75.827212% | 16/16 |
| development pretty | 51,480 | 7,701–7,712 | 85.019425–85.040793% | 16/16 |
| holdout compact | 33,154 | 14,266–14,282 | 56.922242–56.970501% | 0/16 |
| holdout pretty | 53,548 | 19,318–19,332 | 63.897811–63.923956% | 0/16 |
| v3 compact | 26,646 | 7,292–7,306 | 72.581250–72.633791% | 16/16 |
| v3 pretty | 42,568 | 7,289–7,306 | 82.836873–82.876809% | 16/16 |

Both arms fail exactly the same two holdout cohorts in all repetitions: **32 failed / 96 cohort decisions per arm**. An overall aggregate above 70% does not substitute for the individual cohort gates. This storage change introduces no new compression result or expanded semantic admission.

## Scope and final disposition

The clock surrounds only the actual installed reducer call, including its unchanged semantic proof, footer, real default-store put/get and exact readback. Each admitted call still constructs a new store object. Imports/UTF-8 decoding, producer/capture, IPC, independent inventories/CLI recall and tokenization remain outside the interval. Pure diagnostic quantiles are never subtracted from reducer quantiles.

Only one measured reducer call is active at a time. The lanes share one Linux runner, original schemas, process history and filesystem caches; their record IDs/timestamps are independently generated. Counterbalancing does not make observations independent or establish cold-cache behavior. The result is not package startup, complete post-capture/native-process latency, model utility or a universal performance guarantee.

Environment: Ubuntu 24.04, Linux x64 kernel `7.0.0-1020-azure`, Node `v22.17.1`, reported AMD EPYC 9V45 96-Core Processor, four logical CPUs, 16,760,320,000 bytes reported memory. Windows/macOS were not qualified in this Linux execution.

The earlier unchanged-store foreground/lifecycle results remain historical evidence; they were not rerun or transferred to this changed store. POST/stdin, generic nonterminal transport, arbitrary consumer closure, SIGKILL, late descendants and separated-stream equivalence remain outside that earlier process scope. Current-display model utility, absolute latency, both holdout floors and production integration remain open.

The bounded scan is an observed growing-store improvement with regression coverage. It is insufficient for production promotion. Keep PR #245 draft for lead review; no merge or release was performed.

## Artifact pins

The downloaded ZIP contains 2,645 entries and 10,041,324 bytes. Its SHA-256 matches the Actions artifact digest.

| Artifact item | SHA-256 |
| --- | --- |
| ZIP | `0527b028557c86011b9da1767ddd5a2472b7abec53f0644ac1009ebf7c77ac53` |
| `report.json` | `1a1a4f1b05df91d9a2ac3d390f72c40b8a1138b27b5e1327c37f41ed92316cdc` |
| `qualification.json` | `66b941fe28ad446c5975246f376e7587ced7cdaec5c6f140f0fad1b1034cb6d9` |
| `installation-proof.json` | `2bba11768eda18a18ffbfa43747a3b0e9619595a7e39d22540770e7c3ee1ff33` |
| `pair-schedule.jsonl` | `b06b59dfdbc9361f47268eda95c727d43e2712393f56e776f74e60cb6432c324` |
| `mutation/report.json` | `55351dc808d93a2e11e14d9c63e3f1f614df0b34c042b4c59266999cbaa863d8` |

The protocol was committed before the measurement. A subsequent result/documentation-only commit records this outcome without changing the evaluated source, workflow or harness.
