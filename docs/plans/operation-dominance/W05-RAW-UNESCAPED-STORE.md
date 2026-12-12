# W05 — unescaped-record full-list feasibility

## Decision before measurement

The [first unescaped-record CPU result](W05-RAW-UNESCAPED-RESULT.md) passes its frozen continuation screen: all six pairs improve, with median candidate/original ratios 0.102231 and 0.090690. Its independently reconciled source is `a9bde71c7e11b0b807e32d64cc2cd48c7f204a31`. That result justifies checking whether the actual filesystem path preserves useful margin.

This next experiment measures complete `RawStore.list()` calls on disposable directories. It includes the real directory/lock lifecycle, record reads, validation, sorting and expiry-cleanup path. It is a **storage feasibility screen**, not the installed reducer p95 qualification, native command overhead or a production change. No prior CPU experiment is rerun. No model, producer or native command is invoked.

Base commit: `a9bde71c7e11b0b807e32d64cc2cd48c7f204a31`. Keep every existing tracked file exact. Only the new research loader, its focused tests, study, workflow and these result/protocol documents are added. Production RawStore source remains SHA-256 `fd91d1de941a69be23d563d4928a0a7b1e19c7375a3a6a87a1a2ee0573b8c7b4`.

## Disposable implementation and compatibility scope

Build the unchanged package, then read the exact compiled `dist/raw/index.js`, SHA-256 `dc9a7ee348ac96c7d7e8b748a5b622f5f507568840e55df082c5599659299b5b`. The research loader constructs a separate in-memory module using only declared substitutions:

1. New record serialization uses the already frozen unescaped encoder, including exact raw/2 fallback for lone surrogates.
2. The private record reader gains an optional metadata-only argument, defaulting to complete text.
3. Only the scan's reader call supplies that metadata-only argument.
4. The existing decoding/schema block delegates to the frozen metadata or complete-text codec, retaining descriptor `stat.size` accounting and the original returned fields.

Pin each replaced span, occurrence count, generated-source hash and unchanged-source identity. All filesystem operations, permission/identity checks, lock ownership/recovery, read/close cleanup, bounded batching/draining, publication, verification-before-eviction, TTL, quota, sorting and cache logic stay literal copies of the compiled control. The ordinary compiled file is never edited. Preserve both original and generated module bytes in the evidence.

This produces two experimental classes for real disposable-store operations. Both read existing raw/2 records; only the candidate reads/writes raw/3. Get and verified readback decode complete text, while scans can avoid materializing raw/3 text. Candidate record filenames remain the existing `<id>.json` names **inside this prototype**, despite the different frame grammar. Old raw/2-only readers cannot read raw/3: forward compatibility, rollout and the final filename/version policy are not qualified. No user directory, installed package or existing record is migrated.

Twenty focused real-filesystem controls precede measurement, all required to pass on Linux without skips. Cover mixed legacy/new records, exact Unicode/BOM/lone-surrogate retrieval, corrupt records before cleanup or eviction, verified-readback mismatch before unexpired eviction, combined read/close errors, expired cleanup, physical-byte capacity and fresh-instance behavior. These focused controls do not replace the complete fault/crash/native acceptance suite required before production integration.

## Immutable inputs

Use the complete original CPU result archive:

| Item | Identity |
| --- | --- |
| Run / attempt | `48923137439` / 1, successful |
| Artifact | `16593633190` |
| Original ZIP bytes | 11,696,507 |
| Original ZIP SHA-256 | `dbf56787a2534f6ab06ea8ffb01dd94649b3a4c20a344003e5be25c6871214d2` |
| Entries / expanded bytes | 544 / 36,711,960 |
| Actual CPU report SHA-256 | `b906548d04bde30a64ccd0c0fce1ee0fcd0a1a1b3b55d107262c666b535266ce` |

The archive contains the original sized-reader ZIP. Verify that nested ZIP against SHA-256 `560e5271a8761903f93773c394596107388c0267477a7d36d24160d354527e8b`, 10,227,346 bytes, 2,692 entries and 94,635,207 expanded bytes. Retain its historical numerical failure. Verify the original baseline worker report hash `607a312c409bf694de87ed2a32f8f393df032246198ddca49211393d6ac904e3` and every input record, recall and encoded-file binding.

Use the original 176-record sequence and the already archived candidate encodings. All IDs, source texts and timestamps stay exact. The first 88 records form the declared smaller population. No suffix construction or new encoding measurement is part of this experiment. Require at least 30 minutes of remaining validity at admission, exceeding the 20-minute job limit, and recheck unexpired state around each observation. Refuse expired inputs or an insufficient expiry margin; do not extend timestamps.

## Five fixed scenarios

The baseline always uses the original raw/2 records. The candidate uses the following paired populations, with the same logical records in the same original order:

| Scenario | Existing records | Candidate encoding |
| --- | ---: | --- |
| `empty` | 0 | Empty dedicated store |
| `new88` | 88 | All raw/3 |
| `new176` | 176 | All raw/3 |
| `mixed176` | 176 | Raw/2 at even zero-based original positions; raw/3 at odd positions, 88 each |
| `legacy176` | 176 | All original raw/2 |

The measured populations are unexpired, so successful list calls retain all records. Their cleanup path executes but does not delete records. Separate correctness controls cover actual expiry cleanup. The baseline/candidate physical sizes differ where the encoding differs; compare logical metadata identically and each arm's serialized byte sizes against its own full inventory.

Every observation receives a separately copied mode-0700 directory, mode-0600 records and a **new RawStore instance**. A reused object's validated-record cache must not enter the timed comparison. The filesystem is warmed by preparation and independent prechecks; make no cold-cache or fresh-process claim.

## Fixed schedule, readback and clock

Use repeat 0 through 2 as the outer loop and scenarios `empty`, `new88`, `new176`, `mixed176`, `legacy176` as the inner loop. Baseline runs first exactly when `(repeat + scenarioIndex) % 2 === 0`. This gives **15 pairs / 30 timed list calls**, with eight baseline-first and seven candidate-first pairs overall. Preserve every observation, including failures, in schedule order. No discarded warm-ups, forced GC, repeated timing or favorable-result rerun.

The timer surrounds only `await store.list()`. It includes root resolution/validation, lock acquisition/release, the bounded scan and its complete asynchronous file reads/validation/close, sorting and expiry-cleanup traversal. It excludes process/import/module construction, copied-store creation, inventories, comparisons, artifact writes and separate get calls. The complete installed reducer also performs projection/publication/readback work and remains a different metric.

Before and after every observation, independently check every filename, regular-file type, single link, owner, permissions, physical byte length and full file hash; decode every current record and compare its complete text, ID and timestamps with the pinned input. Check returned ordering and physical-byte metadata, and absence of leaked lock/recovery names. Preserve these receipts. Temporary copied stores may be deleted only after their final evidence is saved; the artifact retains original/encoded input bytes and inventory receipts, not redundant copies of every temporary directory.

For each nonempty observation, perform **three actual `get` calls**, each with a new instance, at original positions 0, `floor(n/2)` and `n-1`. Preserve the complete returned bytes and compare them with the source. This gives **72 observed get/readbacks** across 24 nonempty timed observations; the six empty observations have none. The subset includes both formats in the mixed population. Every other file still receives the complete independent byte/decoder checks; do not describe 72 gets as get execution for all records.

Local `correctness` mode may run one untimed pair per scenario, with ten list checks and 24 get checks, before source freeze. It records zero timed observations separately. CI `list` mode runs only the 30 declared timed lists after input and unit-control admission, without additional warm-up lists. Record successful external unit TAP in `RAW_UNESCAPED_STORE_TEST_TAP`; the study verifies it rather than running the unit suite again.

## Prospective continuation screen

A complete, correct study may continue toward the separately required installed/native qualification only if:

- All three `new176` candidate list durations are **strictly below 10 ms**, and all three beat their paired baseline.
- The `mixed176` candidate median does not exceed its paired-cohort baseline median.
- The `legacy176` candidate median does not exceed 1.15 times its baseline median.

Empty and 88-record observations are descriptive controls, not substituted denominators. Report all individual durations, cohort medians, order and paired differences. If any condition fails, record `HOLD` and end this study without another timing or runtime adoption. Passing the screen cannot be labeled p95: there are only three observations per arm/scenario. Even a full list below 10 ms does not budget the remaining reducer/native work or establish the final strict p95 target.

Execution is one Linux CI run on Node 22.17.1 with all sources/protocol committed, exact input archive pins, a fresh output directory and first-attempt/first-run admission. Preserve the complete source snapshot, generated modules, controls, all observations and available evidence even on failure. Previous CPU and installed latency results retain their own identities and are never substituted into this run's comparison.
