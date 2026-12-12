# W05 — fixed-batch four-versus-eight result

**Disposition: HOLD_FULL_LIST_FEASIBILITY. Reject adoption of batch eight on this evidence. Correctness passed; both primary performance conditions failed.**

The first [Linux CI run 48927757297](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48927757297), job `150482302257`, attempt 1, evaluated source `d1fa3631f2bb25ccadfa0a6bfad160cafb09d3be`, tree `130f59dab1892c3ff362162e06b133d8cb791f58`. The [protocol](W05-RAW-UNESCAPED-BATCH-EIGHT.md), loader, 17 controls, executor and workflow were frozen before measurement. The run concludes **failure** because the fixed numerical screen fails after all 30 observations complete correctly. No timing was repeated, discarded or replaced.

## Contemporary comparison

Both arms use the same raw/3-capable module and physically identical files for each scenario. The only module difference is the fixed validation batch constant, four versus eight. This does not repeat the earlier raw/2-versus-raw/3 comparison or use its times as a control.

| Population | Batch-four median | Batch-eight median | Change in median time | Batch-eight paired wins |
| --- | ---: | ---: | ---: | ---: |
| Empty existing directory | 1.505333 ms | 2.159274 ms | 43.441617% higher | 1/3 |
| 88 raw/3 records | 7.578971 ms | 6.726788 ms | 11.244046% lower | 1/3 |
| 176 raw/3 records | 11.873607 ms | 11.117329 ms | **6.369404% lower** | **2/3** |
| 176 mixed records | 19.459651 ms | 18.487539 ms | 4.995526% lower | 2/3 |
| 176 raw/2 records | 26.298473 ms | 25.936889 ms | 1.374924% lower | 1/3 |

For the primary 176-record scenario, batch eight takes **10.460060, 11.117329 and 17.191214 ms**. All three exceed 10 ms. The third comparison is slower than its paired batch-four observation, **11.669580 ms**. A 6.369404% reduction of the finite cohort median does not meet the fixed screen or establish a stable improvement. The new88 and legacy medians likewise do not erase their individual losses: both win only one of three pairs.

| Fixed condition | Observation | Decision |
| --- | --- | --- |
| All three `new176` candidate durations strictly below 10 ms | 0/3 below 10 ms | **FAIL** |
| All three `new176` pairs favor candidate | 2/3 | **FAIL** |
| Mixed candidate median no greater than baseline | 18.487539 ≤ 19.459651 ms | PASS |
| Legacy candidate median at most 1.15× baseline | Ratio 0.986251 | PASS |

Empty and new88 remain descriptive controls. There are three observations per arm/scenario, not a p95 qualification or a general performance guarantee. The screen is conjunctive; its two failed primary conditions keep the result on HOLD.

## All fifteen pairs

The actual order remains repeat outermost, followed by the five scenarios in table order. Eight pairs run baseline first and seven run candidate first. Rounded values below preserve every observation; the report retains original floating-point values.

| Repeat | Scenario | First arm | Batch four ms | Batch eight ms |
| ---: | --- | --- | ---: | ---: |
| 0 | empty | Baseline | 4.099506 | 2.159274 |
| 0 | new88 | Candidate | 7.640480 | 10.417694 |
| 0 | new176 | Baseline | 13.917753 | 10.460060 |
| 0 | mixed176 | Candidate | 19.459651 | 18.487539 |
| 0 | legacy176 | Baseline | 26.298473 | 25.936889 |
| 1 | empty | Candidate | 1.505333 | 2.244948 |
| 1 | new88 | Baseline | 6.353849 | 6.726788 |
| 1 | new176 | Candidate | 11.873607 | 11.117329 |
| 1 | mixed176 | Baseline | 19.002574 | 19.398562 |
| 1 | legacy176 | Candidate | 26.318806 | 26.447533 |
| 2 | empty | Baseline | 1.465786 | 1.716057 |
| 2 | new88 | Candidate | 7.578971 | 6.623249 |
| 2 | new176 | Baseline | 11.669580 | 17.191214 |
| 2 | mixed176 | Candidate | 24.487879 | 17.304501 |
| 2 | legacy176 | Baseline | 25.166363 | 25.304382 |

Preparation and independent checks warm the filesystem. Every observation still receives a separate mode-0700 directory, mode-0600 records and a new class instance, with no populated instance cache carried over. There is no cold-cache or fresh-process claim, forced GC or discarded warm-up.

## Integrity, resource bounds and method

**17/17 focused tests pass on Linux/Node 22.17.1**, with no failures, skips, cancellations or todos. Real handle barriers demonstrate four and eight overlapping record reads, with no fifth or ninth entry while the barrier is closed. Error controls cover input positions on both sides of the former four-reader boundary, reversed completion order, original rejection identity, combined read/close errors, a falsy rejection value, complete close/drain behavior before lock removal, and no partial cache publication. Mixed-format recovery, Unicode, physical quotas, verified eviction, expiry and corruption before cleanup are exercised in both arms.

The same eight-reader witness rejects the isolated in-memory batch-nine mutant through its intended assertion (`actual: 9`, `expected: 8`). Source and compiled files are not mutated. This establishes that the bound check detects that deliberate violation; it is not a latency observation.

All **30 list correctness checks**, **15 paired physical-identity checks** and **72 actual get/readbacks** pass, with zero study errors. The gets use new instances at original positions 0, floor(n/2) and n−1 for each nonempty observation. Every record additionally receives independent complete byte and decoder checks. Three inventories per observation retain **11,088 file receipts** and 3,696 returned-list entries. The full **531 consumed input files** are rehashed unchanged at completion, including the historical recalls. Original IDs, texts and validity timestamps remain intact.

Each pair has identical physical populations: new88 has 4,094,236 bytes per arm; new176 8,188,472; mixed176 8,616,020; legacy176 9,074,840. Mixed input uses raw/2 at even original indices and raw/3 at odd indices. Both modules use the same codec and legacy fallback; data layout is not a hidden second intervention.

The timer encloses exactly `await store.list()`, including root/lock lifecycle, enumeration, full reads/validation/close, ordering and expiry-cleanup traversal. The records are unexpired. Copying, inventories, independent decoding, get/readbacks, module construction, process startup and evidence writes stay outside the timer. The complete reducer/native path also performs other work and remains a different acceptance boundary.

The candidate changes exactly one source span, `SCAN_CONCURRENCY = 4` to `SCAN_CONCURRENCY = 8`. Both archived modules have 32,523 bytes, and reversing the substitution recovers the baseline byte for byte. All other generated module bytes, including the full validation and lifecycle logic, remain equal. The operational resource limit nevertheless changes: eight permits more descriptors, buffers and work started before failure than four. The focused controls do not establish a hard resident-memory ceiling, complete crash qualification or production acceptance of that higher limit.

Typecheck, structure, build and **14 architecture/documentation controls** pass in this CI. A prior local preflight on Node v24.24.0 separately completed ten untimed lists, 24 gets and five paired-byte checks using the already successful 17-test TAP; it contributes no timing sample. The earlier study and all production source bytes remain unchanged. No model, provider or native producer was called.

The [independent reconciliation receipt](W05-RAW-UNESCAPED-BATCH-EIGHT-RECONCILIATION.json) checks the complete archive, source copies, module transformation, all inputs, inventories, actual get bytes, paired identities and recalculated conditions without executing the experiment again.

## Evidence identity

Artifact **16596885957**, `dominance-w05-raw-unescaped-batch-eight-d1fa3631f2bb25ccadfa0a6bfad160cafb09d3be-48927757297-1`, contains **93 files**, **13,123,950 ZIP bytes** and **24,543,302 expanded bytes**. It includes the nine source copies, both complete generated modules, the successful focused TAP, all 72 get outputs, complete observations/inventories, logs, admission/input/extraction receipts, exit code and unchanged CPU input ZIP. The nested historical sized-reader ZIP retains its original failed result. Temporary per-observation stores are represented by their saved inventories and original input bytes rather than redundant directory copies.

| Evidence | SHA-256 |
| --- | --- |
| Complete result ZIP | `066cdd4ec1c882181b128ed7afd3cc392db1ec602576294c39a73e02914c7bf5` |
| Actual study report | `ee2671badc18a2f45a1e427204dce85c018f51e3df0b4bfc9c4b3bc190e90e44` |
| Loader | `4b3872eca20152fbc516134370bdb2005be4c57995ce611cff9e364e44df9134` |
| Study | `6d6d020a4349a2a3f7fdde99f5863f9c348be116abf935762edb3de3213d91a1` |
| Focused test source | `ba365e31c817df08d491f8860f5653cfb9edb4157cbc53d4e5bd72e80260a38e` |
| Successful CI focused TAP | `373187da12e866a00edfa515aec5b1e406f439224899474b601eb30e51bbec92` |
| Batch-four module | `b724420a1fad2097edb8b2b9da5c9a5d1a42c5ee5e0173e6bc7f3b16279d2d5d` |
| Batch-eight module | `41445bda96ccdab4b72ad0a4b6b1c78bb8dbbe952588d500217d3fdb4697521e` |

Environment: Ubuntu 24.04, Node v22.17.1, Linux x64 kernel `7.0.0-1018-aws`, reported Intel Xeon 6975P-C, four logical CPUs and 16,464,277,504 memory bytes. `UV_THREADPOOL_SIZE` is unset and `process.execArgv` is empty. The experiment does not change thread-pool configuration or isolate pool saturation, syscall costs or lock cost individually.

## Decision

**Close this batch-eight hypothesis as unsuccessful under its fixed screen. Keep batch four as the research reference.** Do not adopt the higher concurrency, replace the previous result with a selected pair, or launch an installed/native qualification as if the screen passed. No batch-size sweep or timing retry follows from this result.

The [earlier raw/3 full-list result](W05-RAW-UNESCAPED-STORE-RESULT.md) remains a separate, useful measured improvement over raw/2 and still fails its own strict 10-ms screen. This new experiment does not invalidate that format result; it fails to justify the additional resource increase from four to eight. Do not sum the two percentage reductions or compare their medians across runs as another controlled experiment.

The next diagnostic direction is one phase trace per existing scenario using the fixed batch-four module, under its own declared source and protocol. Trace root/lock lifecycle, enumeration, each batch, per-record stat/open/read/validation/close and the final cache/sort/expiry traversal. Retain events in memory and write them after the call; avoid adding filesystem operations to the observed path. Such instrumentation has overhead and answers an attribution question, not a new latency acceptance test. Awaited filesystem intervals include scheduling and JavaScript continuation delays; synchronous validation intervals are not exclusive CPU time. Nested or overlapping intervals must not be added as though they were a serial total.

Fresh-instance complete validation still performs work proportional to records and bytes. More concurrency changes scheduling without removing that work. The current data neither isolates a specific bottleneck nor proves that sub-10-ms list time is impossible. Use the proposed trace to choose a justified next change; a storage-format, caching-authority or migration redesign would need its own explicit contracts. No such trace, redesign or new measurement is executed as part of this result.

The complete reducer/native p95 target, raw/3 rollout compatibility and crash qualification remain open. PR #245 stays draft/HOLD; the completed Muse utility trial is unchanged and has not been repeated.
