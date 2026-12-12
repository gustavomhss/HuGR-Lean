# W05 — fixed-batch four-versus-eight feasibility

## Prospective decision and scope

The [completed full-list experiment](W05-RAW-UNESCAPED-STORE-RESULT.md) remains **HOLD_FULL_LIST_FEASIBILITY**. Its raw/3 candidate improved all three 176-record comparisons, but all three observations exceeded 10 ms. That run is complete and is not repeated. Its measured values are historical context, never a control arm for this experiment.

This separate hypothesis changes **only the fixed record-validation batch size, from four to eight**, with the same raw/3 codec, filesystem operations and exact record bytes in both arms. At 176 records this changes 44 batches into 22. It may reduce waiting between batches; it neither removes required validation nor proves eight effective simultaneous filesystem operations. Do not combine it with a thread-pool setting, rolling scheduling, another encoding, a persisted cache or a search across several batch sizes.

Base commit: `9592d38526abfe1287e80beef784abbc3da3440f`. Add exactly five research files: this protocol, the loader, its focused tests, the study and one workflow. Keep every preexisting tracked file byte-identical. No production source, user directory, installed package, model-facing output or previously recorded result changes.

This is a finite storage feasibility screen. It measures complete `RawStore.list()` calls, not the complete reducer/native p95. No model, provider, producer or native-command trial is part of it.

## Exact contemporary control and candidate

Reuse the frozen research loader `scripts/dominance/w05-raw-unescaped-store.mjs`, SHA-256 `46225d352e9d566d5f5ff4eb0f205b9315e408bc63ae99d7bafdb1b9dea048c3`. Its raw/3 module, SHA-256 `b724420a1fad2097edb8b2b9da5c9a5d1a42c5ee5e0173e6bc7f3b16279d2d5d`, becomes this experiment's **baseline with batch four**. The original raw/2-only class is not the baseline here.

Generate the candidate from those exact module bytes with one unique substitution of `SCAN_CONCURRENCY = 4` to `SCAN_CONCURRENCY = 8`. Reverse that substitution and require byte-for-byte equality with the baseline module. Archive both module sources, their hashes, the single changed span and the original loader's codec/compiled-source proof. Do not rewrite the installed compiled file or modify the earlier loader.

Production RawStore remains SHA-256 `fd91d1de941a69be23d563d4928a0a7b1e19c7375a3a6a87a1a2ee0573b8c7b4`; its compiled module remains `dc9a7ee348ac96c7d7e8b748a5b622f5f507568840e55df082c5599659299b5b`. The codec remains `d081ac10472d900ea233a50f7b4200c46878841a2eca489d1f56a72e7de9c0c7`. The candidate inherits full-byte validation, metadata-only raw/3 scans, complete-text get/readback, physical descriptor-size accounting, lock/identity checks, all-settled batch draining, sorting and caller cleanup/publication order from this pinned source.

Increasing concurrency changes an explicit operational resource limit. The [current contract](../../../src/raw/MANUAL.md#bounded-concurrent-scans) permits at most four overlapping record validations; the research candidate permits eight. More descriptors, simultaneous serialized buffers and work begun before a rejection can result. Neither the per-record cap nor aggregate admission establishes a hard resident-memory bound. Do not claim preservation of the old four-reader limit or production acceptance merely because the source difference is small.

Before any measured call, focused correctness controls must demonstrate:

- Actual maximum concurrency of four in the baseline and eight in the candidate, including barriers proving no fifth or ninth reader enters before a slot is released.
- Rejections on both sides of the former four-reader boundary, original error identity and first rejection in input order, with all launched reads and their close/cleanup promises settled before returning failure.
- No publication of a partially successful validation cache after failure.
- Full-byte corruption blocking later cleanup/eviction, and equivalent mixed-format, legacy, Unicode, physical-quota and expiry behavior.
- Exact source preservation and reversible one-span candidate generation.

The committed focused suite contains exactly **17 tests**, all required to pass before measurement, with zero failures, cancellations, skips or todos. The study checks that TAP and its source hash instead of re-running the suite. An isolated in-memory batch-nine mutation must fail the same eight-reader bound check, demonstrating that the control detects a real violation; no production or compiled file is mutated. These are targeted resource/behavior controls, not complete crash/native qualification.

The new study explicitly adapts the prior study source at this base, SHA-256 `0c7b10181eafc505bd91a21b9acc6d85d6d1eb9c0266a8ac921c41842a9096a6`. It records that origin and its changes: new loader/proof, encoding selection independent of arm, exact paired-byte assertions, new test admission and study identity. The old study is archived as the ninth source file for provenance and remains unchanged and unexecuted.

## Immutable input archive

Use the original CPU artifact as a source of already encoded records. Do not regenerate encodings, call models, recapture native output or substitute timings from that archive.

| Input | Identity |
| --- | --- |
| CPU run / attempt | `48923137439` / 1, successful |
| Artifact | `16593633190` |
| Original ZIP bytes / SHA-256 | 11,696,507 / `dbf56787a2534f6ab06ea8ffb01dd94649b3a4c20a344003e5be25c6871214d2` |
| Entries / expanded bytes | 544 / 36,711,960 |
| CPU report SHA-256 | `b906548d04bde30a64ccd0c0fce1ee0fcd0a1a1b3b55d107262c666b535266ce` |
| Nested sized-reader ZIP bytes / SHA-256 | 10,227,346 / `560e5271a8761903f93773c394596107388c0267477a7d36d24160d354527e8b` |
| Nested entries / expanded bytes | 2,692 / 94,635,207 |
| Original baseline worker report SHA-256 | `607a312c409bf694de87ed2a32f8f393df032246198ddca49211393d6ac904e3` |

Verify the complete original 176-record sequence, all archived raw/3 encodings, recovered texts, IDs and timestamps against their existing witnesses. Preserve the negative historical sized-reader result. The first 88 records form the smaller population. Require at least 30 minutes of remaining validity at admission, exceeding the 20-minute job limit, and recheck unexpired state around observations. Never refresh timestamps. Rehash all 531 consumed input files at the end, including both reports, nested ZIP, original records, encoded records and historical recalls.

## Physically identical paired populations

Both arms use the following exact bytes in original record order. Encoding selection depends only on scenario and original index, never on which arm is running.

| Scenario | Records in each arm | Encoding in both arms |
| --- | ---: | --- |
| `empty` | 0 | Existing empty dedicated directory |
| `new88` | 88 | All raw/3 |
| `new176` | 176 | All raw/3 |
| `mixed176` | 176 | Raw/2 at even zero-based original positions; raw/3 at odd positions, 88 each |
| `legacy176` | 176 | All raw/2 |

Compare paired full-file hashes, physical sizes, complete expected list values and logical records. Each observation receives another mode-0700 directory with mode-0600 files and a new class instance. The copied stores share neither paths nor in-memory validated-record caches. IDs and timestamps remain exact. The filesystem is warmed by copying and complete prechecks; do not call this cold-cache or fresh-process measurement.

## Schedule, clock and full readback

Use repeats 0, 1 and 2 as the outer loop, with scenarios in the table's order as the inner loop. Baseline runs first if `(repeat + scenarioIndex) % 2 === 0`. This fixes 15 pairs / **30 timed list calls**, eight baseline-first and seven candidate-first. Retain every observation, its order and any failure. No discarded warm-ups, forced GC, timing retries or favorable-result rerun.

The timer encloses exactly `await store.list()`: root validation, lock acquisition/release, enumeration, bounded complete record reads/validation/close, sorting and expiry-cleanup traversal. Records remain unexpired, so no record deletion occurs in the measured populations. Copying, inventories, independent decoding, comparisons, get/readbacks, imports, module construction, process startup and evidence writes remain outside the timer. The complete reducer also performs projection/publication/readback work and has a separate acceptance boundary.

Before each call and after the list and actual gets, independently verify every filename, regular-file type, owner, mode, single link, physical byte length, full bytes/hash, identity and unchanged file metadata. Decode each current record and compare its entire text, ID and timestamps. Check the returned order and exact per-file sizes, and require no leaked lock/recovery names. Directory timestamps may change normally through the lock lifecycle; directory identity and permissions must remain unchanged.

For every nonempty observation, perform actual gets at original positions 0, floor(n/2) and n−1, using a new instance for each. Preserve complete returned bytes, source comparison and hashes. This produces **72 actual get/readbacks**, three for each of the 24 nonempty observations; the six empty observations have none. The mixed subset includes both formats. Independent full-file checks still cover every other record; do not describe the 72 actual gets as get calls for every record.

Write final inventories/errors before deleting disposable stores and save the cleanup outcome afterward. Archive input ZIP, complete observations/snapshots, get bytes, source, generated modules, controls and logs; do not archive redundant copies of every temporary directory.

Local `correctness` mode may run one untimed pair per scenario: ten list checks and 24 actual gets, zero measurement-clock observations. Record its actual Node version and source state honestly. The CI `list` mode runs only the fixed 30 timed lists after input and external focused-test admission. No additional list warm-ups occur. Use `BATCH_EIGHT_TEST_TAP` to bind the preceding successful focused test execution.

## Fixed continuation screen and stop condition

A complete, correct study permits a later, separately qualified installed/native investigation only when all of the following pass:

- All three `new176` batch-eight candidate durations are **strictly below 10 ms**, and all three beat their contemporary batch-four pair.
- The `mixed176` candidate median is no greater than its batch-four baseline median.
- The `legacy176` candidate median is no greater than 1.15 times its batch-four baseline median.

Empty and new88 are descriptive controls and never replacement denominators. Report all times, paired differences, cohort medians and both resource limits. A failure records HOLD and ends this experiment without another measurement or adoption. A pass does not establish p95 from three observations, satisfy the complete reducer budget or accept the higher resource limit for production.

Execution is one Linux CI run on Node 22.17.1, first attempt and first recorded run for its new workflow. Admit only one five-file additive commit whose parent is the frozen base. Preserve available evidence even on failure. The previous full-list HOLD, successful CPU screen and completed Muse utility result retain their own identities. Raw/3 filenames remain experimental `.json` files; original raw/2-only readers cannot read them, and rollout/migration remains unqualified.
