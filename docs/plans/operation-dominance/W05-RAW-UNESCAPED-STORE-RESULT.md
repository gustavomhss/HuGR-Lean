# W05 — unescaped-record full-list result

**Disposition: HOLD_FULL_LIST_FEASIBILITY. Correctness passed; the fixed latency screen failed. No runtime adoption or installed/native qualification follows from this run.**

The first [Linux CI run 48925378620](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48925378620), job `150474493329`, attempt 1, evaluated source `2a31ae0e833d7ae6621840a97ed53eb2eb33fc78`, tree `00633a700cc5957bea5850bb7e936c386532da56`. The [prospective protocol](W05-RAW-UNESCAPED-STORE.md), loader, controls, executor and workflow were committed before measurement. The job deliberately concludes **failure** because the numerical screen fails, after all 30 list observations and 72 actual get/readbacks complete correctly. No measurement was repeated, discarded or replaced.

## Observed storage result

The candidate materially reduces the full-list time for new-format records, but does not bring the 176-record population below the fixed threshold. Medians below use three observations per arm within this run; they are not p95 estimates or complete reducer measurements.

| Population | Baseline raw/2 median | Candidate median | Change in median time | Candidate paired wins |
| --- | ---: | ---: | ---: | ---: |
| Empty existing directory | 1.592611 ms | 1.807147 ms | 13.470709% higher | 2/3 |
| 88 new-format records | 13.798586 ms | 6.729976 ms | 51.227061% lower | 3/3 |
| 176 new-format records | 24.656703 ms | 12.767955 ms | **48.217103% lower** | **3/3** |
| 176 mixed records, 88 of each format | 25.137652 ms | 20.180383 ms | 19.720493% lower | 3/3 |
| 176 original raw/2 records | 24.488348 ms | 24.516969 ms | 0.116876% higher | 2/3 |

The 176-new-record ratio is 0.517829, approximately 1.93 times faster by median. Its actual candidate observations are **12.767955, 10.964535 and 16.642487 ms**. All three exceed 10 ms, so none qualifies under the primary screen. The 88-record case is descriptive and cannot replace that population or qualify the remaining reducer work.

| Prospective condition | Observed result | Decision |
| --- | --- | --- |
| Every `new176` candidate observation strictly below 10 ms | 0/3 below 10 ms | **FAIL** |
| All three `new176` pairs favor candidate | 3/3 | PASS |
| Mixed-population candidate median no greater than baseline | 20.180383 ≤ 25.137652 ms | PASS |
| Legacy-population candidate median at most 1.15× baseline | Ratio 1.001169 | PASS |

The composite screen therefore fails. Small changes in the empty and legacy medians do not establish universal regressions or equivalence; the table retains them without changing denominators or deleting observations.

## Every paired observation

The fixed order was repeat outermost, then empty, new88, new176, mixed176 and legacy176. There are eight baseline-first and seven candidate-first pairs. Every actual value remains below, rounded to six decimals; the original report retains the unrounded measurements.

| Repeat | Scenario | First arm | Baseline ms | Candidate ms |
| ---: | --- | --- | ---: | ---: |
| 0 | empty | Baseline | 4.987188 | 2.088134 |
| 0 | new88 | Candidate | 16.530566 | 8.437622 |
| 0 | new176 | Baseline | 24.071808 | 12.767955 |
| 0 | mixed176 | Candidate | 25.137652 | 20.209846 |
| 0 | legacy176 | Baseline | 24.488348 | 23.868923 |
| 1 | empty | Candidate | 1.509764 | 1.807147 |
| 1 | new88 | Baseline | 13.798586 | 6.067611 |
| 1 | new176 | Candidate | 24.656703 | 10.964535 |
| 1 | mixed176 | Baseline | 24.354300 | 20.180383 |
| 1 | legacy176 | Candidate | 24.043855 | 24.516969 |
| 2 | empty | Baseline | 1.592611 | 1.529751 |
| 2 | new88 | Candidate | 13.416073 | 6.729976 |
| 2 | new176 | Baseline | 25.744449 | 16.642487 |
| 2 | mixed176 | Candidate | 34.820134 | 17.297216 |
| 2 | legacy176 | Baseline | 32.921199 | 32.420079 |

No local timing, warm-up discard, forced garbage collection or favorable-result rerun occurred. The inputs and filesystem were warmed by preparation and complete prechecks. Each observation used a separate copied directory and a new RawStore instance; no previously populated instance cache entered the comparison.

## What the clock includes

Each observation times exactly the awaited `RawStore.list()` operation. That includes the real root/lock lifecycle, bounded scan, complete file reads, validation, closes, ordering and expiry-cleanup traversal. The measured records are unexpired, so that traversal does not delete them. Separate controls exercise actual expiration and cleanup.

Directory copying, full inventories, independent decoding, get/readback calls, imports, module construction, process startup and evidence writes are outside the clock. Every existing directory is prepared with mode 0700 and every record with mode 0600. These are warm-filesystem observations of new instances, not cold-cache or new-process measurements.

The original raw/2 population is logically identical to each candidate population: same IDs, creation/expiry timestamps and recovered texts. Each arm's `bytes` metadata is checked against its own physical encoding. The primary baseline contains 9,074,840 bytes and the new-format candidate 8,188,472 bytes. Mixed input contains 8,616,020 candidate bytes, with raw/2 at even original indices and raw/3 at odd indices. The 88-record populations contain 4,537,420 and 4,094,236 bytes. All inputs retain their original validity deadlines.

## Correctness and source identity

- **20/20 focused real-filesystem tests pass on Linux/Node 22.17.1**, with zero failures, skips, cancellations or todos. The archived TAP is bound to the committed test source. It covers legacy/new mixing, exact Unicode and lone-surrogate fallback, fresh-instance full reads, corruption before cleanup/eviction, verified-readback mismatch before eviction, read/close error aggregation, TTL, physical quota and retained filesystem checks.
- **All 30 list observations pass their correctness checks**, with no study errors. Returned ordering, logical metadata and per-arm physical bytes match the complete expected lists.
- **72 actual gets recover exact complete bytes**, each using a new instance: positions 0, floor(n/2) and n−1 for each of the 24 nonempty observations. The remaining records are independently decoded and compared byte for byte; 72 gets are not described as get execution for every file.
- Three complete inventories per observation yield **11,088 file checks** across before-list, after-list and after-get snapshots. The study verifies full bytes, names, file identity, owner, mode, single-link state, metadata and absence of leaked lock/recovery names. Final receipts are written before temporary stores are removed.
- All **531 consumed input files** are rehashed at completion, including the original CPU report, nested sized-reader ZIP, worker report, 176 original records, 176 frozen encodings and 176 historical recall files. Input preservation and production-source preservation both pass.
- The loader archives the exact original compiled module and generated candidate. Reversing four unique substitutions reproduces the original compiled bytes. Filesystem operations, descriptor `stat.size` accounting, locks, bounded batching/draining, cleanup, publication and verification-before-eviction retain their original source.
- Typecheck, structure, build and **14 architecture/documentation controls** pass in this CI. Existing structural warnings remain warnings; there is no production source change.

The local preflight separately completed ten untimed list checks and 24 gets on Node v24.24.0. Its purpose was executor correctness before publication; it is not a baseline, timing sample or substitute for the Node 22 CI. No model or native producer was called in either stage.

The [independent reconciliation receipt](W05-RAW-UNESCAPED-STORE-RECONCILIATION.json) records read-only verification of the archive, committed source, generated modules, input bindings, snapshots, actual get bytes, all 30 measurements and the failed composite gate. It does not rerun the experiment.

## Complete evidence

Artifact **16595096642**, `dominance-w05-raw-unescaped-store-2a31ae0e833d7ae6621840a97ed53eb2eb33fc78-48925378620-1`, has **93 files**, **13,110,014 compressed bytes** and **24,512,864 expanded bytes**. It retains all 72 returned get files, complete inventories and observations, both generated modules, the 20-test TAP, validation/study logs, exit status, admission/download/extraction receipts and nine source files including the workflow. The original CPU ZIP is included unchanged and contains the original sized-reader input ZIP. Temporary per-observation directories are represented by the complete inventories, not redundant archived copies.

| Evidence | SHA-256 |
| --- | --- |
| Complete result ZIP | `32f7ca476f45df57c59c7aa64dafbda62d6daf67fd5a6318c399fc1d63a1998f` |
| Actual study report | `9404e9430421ed466e4d60d85d6fa45e1ea35a8f56da9e5524588da693d2f2bc` |
| Loader | `46225d352e9d566d5f5ff4eb0f205b9315e408bc63ae99d7bafdb1b9dea048c3` |
| Study | `0c7b10181eafc505bd91a21b9acc6d85d6d1eb9c0266a8ac921c41842a9096a6` |
| Focused test source | `0ac008865ed9aaddf3a4c5beb394da524165aff8874dd844810aefb6f19249a0` |
| Successful focused TAP | `1d5822b7a418ce742426105e92700efcea364edf2b0a514994595e6fb74236a9` |
| Original compiled RawStore | `dc9a7ee348ac96c7d7e8b748a5b622f5f507568840e55df082c5599659299b5b` |
| Generated candidate module | `b724420a1fad2097edb8b2b9da5c9a5d1a42c5ee5e0173e6bc7f3b16279d2d5d` |

Environment: Ubuntu 24.04, Node v22.17.1, Linux x64 kernel `7.0.0-1018-aws`, reported Intel Xeon 6975P-C, four logical CPUs and 16,464,273,408 memory bytes. Start/end and source identity remain available in the linked run; results from other runners or experiments are not substituted into this comparison.

## Decision and remaining boundary

The [earlier CPU result](W05-RAW-UNESCAPED-RESULT.md) remains positive under its own fixed screen. This separate full-list result shows that a substantial gain survives filesystem integration, but the current prototype still misses the declared screen at 176 records. It does not isolate filesystem, scheduling, allocation or lock costs individually; subtracting timings from the separate CPU run would not establish such a decomposition.

**Retain the negative full-list result and end this experiment.** Do not promote raw/3, migrate user data or run the installed/native qualification as though the screen had passed. A later hypothesis requires a separate prospective protocol and source identity. The complete reducer/native strict p95 below 10 ms remains open, as do crash qualification and compatibility/rollout policy. Original raw/2-only readers still reject raw/3 frames; the experimental `.json` filenames do not supply forward compatibility.

The next narrowly scoped research hypothesis is fixed batches of eight instead of four, comparing raw/3 with batch four against the same raw/3 files with batch eight. Static inspection supports examining it: 176 records require 44 batches of four or 22 batches of eight. That changes scheduling, not the amount of required validation, and does not promise eight effective concurrent I/O operations or a sub-10-ms result. Do not mix it with thread-pool configuration, rolling scheduling, another encoding or a search over several batch sizes.

The [current resource contract](../../../src/raw/MANUAL.md#bounded-concurrent-scans) explicitly limits overlapping record validations to four. Eight would increase descriptors, simultaneous buffers and work launched before a failure, so it cannot be described as preserving that operational limit. Before a separately frozen measurement, controls must demonstrate the exact eight-reader/no-ninth bound, failures on both sides of the old four-reader boundary, original error identity, complete close/drain behavior and no cache publication after failed scans. This follow-up is a recorded research direction only; no batch-eight code, timing or production change is included here.

The completed Muse utility result is unchanged and no provider campaign was repeated. PR #245 remains draft/HOLD; no merge or release follows from this result.
