# W05 GraphQL — prospective bounded sized-read experiment

## Execution pointer

Executed once at `1ebbb5aadb623570d3aee897a7d0600db1affe84` in [Linux run 48875948288](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48875948288). [The result](W05-GRAPHQL-SIZED-RESULT.md) rejects adoption and restores the verified control after correctness passed but performance did not improve. The protocol below remains the prospective record. The preserved workflow is now manual-only and expects the evaluated candidate; restored HEAD intentionally fails its source proof. It is not a current-HEAD qualification job.

## Status and hypothesis

**Prospective protocol; no sized-read performance result is claimed here.** Resume from restored HEAD `31d7468897e174ea72bddfae28971d4ec3485c8e`. The measured control is the byte-identical verified-publication RawStore at `2a0d1b6648cd1f349827177f2febccacbfe6e104`; the common package base remains `ff7cb68c7c93f34333799517f0421d96b6913ece`. The rejected rolling schedule and description-template diagnostic remain documented in [their result](W05-GRAPHQL-ROLLING-RESULT.md) and are not repeated.

The current reader checks the path, opens the descriptor, obtains its stat, and calls `FileHandle.readFile()`. The [pinned Node v22.17.1 implementation](https://github.com/nodejs/node/blob/v22.17.1/lib/internal/fs/promises.js) obtains another descriptor stat internally. This candidate uses the already-validated descriptor size to allocate a bounded buffer and reads through actual EOF.

This is a small reader hypothesis. A correct ordinary read normally needs one data read and one EOF read, so removing the internal stat does **not** automatically remove an asynchronous operation. It does not avoid historical-record enumeration, full record reads, UTF-8 decoding, JSON/schema validation, or the creation of a fresh default RawStore on every reducer call. No sub-10-ms result or universal speedup is presumed.

## Source and semantic boundary

Only a non-exported `readSized` helper and the single `read` call expression change. The source preflight removes that helper, restores `await handle.readFile()`, and requires exact equality with the frozen control. It separately checks the unchanged scan/cache section. Public declarations remain identical.

The helper retains the pinned Node reader's size ceiling before allocating `stat.size + 1` bytes, accumulates partial reads at explicit positions, and requires a zero-byte read before returning. A short positive read is not EOF. A byte beyond the validated size or EOF before that size rejects. Empty data still reaches the existing JSON validator; invalid UTF-8 still reaches its fatal decoder. The helper does not catch or replace read errors. Existing `withCleanup` retains close errors and aggregates simultaneous operation/cleanup failures.

Rejecting a changed length is an explicit strengthening of the cooperative immutable-record boundary. It is not a claim of byte-for-byte equivalence with Node's internal `readFile` race behavior. A shortened or extended file that remains valid JSON must still reject. Failed verified readback must preserve every planned unexpired eviction victim, while the newly published record may remain under the existing contract.

Path/descriptor ownership, permissions, type, link count and inode checks remain; so do the size admission bound, full decoding/schema checks, `putVerified`, publication ordering, lock/crash recovery, expiry, eviction, bounded batch-four scan, cache predicate, failure ordering and cleanup drain. No shared-instance cache, persisted index, format, new option, producer invocation, GraphQL admission or presentation change is included.

## Focused evidence before measurement

- Run all RawStore and plugin tests, semantic typecheck, structure/architecture/documentation checks and the existing architecture/documentation tests.
- Exercise repeated short reads that split multibyte UTF-8 and JSON escapes; require one descriptor stat, one close and actual EOF.
- Reject appended bytes after an otherwise valid exact-size prefix and reject a valid shorter record after descriptor stat.
- Preserve the pre-allocation size ceiling, empty/invalid-UTF-8 failure, read-plus-close error identities, and unexpired evidence when verified publication fails.
- Retain the existing isolated skipped-verification mutation.
- In isolated copies, reject three reader mutations: return at the sized prefix without EOF, accept EOF before the validated size, and treat a short positive read as EOF. Require one intended failed test per mutation, no loader/type failure, and unchanged actual source/test hashes.

Existing fault-injection tests move raw-record interception from `readFile` to `read`. Semantic-invalid injected buffers preserve the descriptor-sized boundary so that their original UTF-8/JSON/schema witnesses still reach the intended validator. Owner-file readers remain unchanged.

## Same-run paired installed qualification

Use one prospective Linux GitHub Actions run on Ubuntu 24.04 with Node **22.17.1**. Keep the existing `w05-graphql-verified-*` driver/installation paths to avoid duplicating the large qualification harness. This protocol changes experiment descriptions and the reader source preflight; the worker, scheduler, timer, native controls and numeric gates remain frozen. Historical experiments replay from their recorded commits.

Build the current candidate, control and immutable package base. Both lanes install the same original tarball and GraphQL base overlay, then the identical verified-publication overlays. Only the candidate's compiled `dist/raw/index.js` differs. Require complete build and installed inventories, identical declarations/recovery overlay, and final inventory checks after execution. The result remains a disposable installed composition, not a newly qualified release tarball.

Keep all **38 original cases**, **24 originally eligible**, **22 admitted**, and every native refusal. Keep the original query, manifests, source bytes, body representation, fresh recovery footers, token oracle and fixture artifacts pinned by the existing loader.

Each arm executes eight rounds in each of the fresh-store and growing-store scenarios: **608 matched pairs / 1,216 reducer calls**. At most one timed reducer call is active. Original case rotation and first-arm ordering remain, with each admitted case first in each arm four times per scenario and **88/88** admitted first-arm balance. Both growing stores reach **176 records** with the same ordered source contents and serialized occupancy. IDs/timestamps are independently generated.

Require **704 distinct actual installed CLI recoveries**, all full byte-exact; **512 exact native refusals** without newly created refusal records; complete record-set histories and occupancy checks; worker shutdown/status/IPC receipts; and unchanged package/source hashes. The existing pure diagnostics run only after the corresponding primary observations and do not replace those observations.

All **176 admitted durations per arm/scenario** contribute to nearest-rank quantiles. Report p50, p95, maximum, all paired differences, ratios, wins and first-order splits. No outlier removal, case exclusion, cache priming, retry selection or historical timing substitution is allowed. Inspect the whole paired evidence before deciding whether the additional reader behavior offers useful performance. Production promotion never follows automatically from a favorable p50 or a correct implementation.

## Native controls and unchanged gates

Re-run the original **67 foreground** and **8 lifecycle** controls, retaining their **102 + 12** real local HTTPS requests. Require installed proof equality with the paired experiment and unchanged final inventories. These controls bound the existing HTTPS GET foreground PTY route, truncation, supported signals, idle visibility and ambiguous-storage-lock fallback; they do not qualify original POST transport or every native boundary.

The independent final gate recomputes from raw observations:

1. **p95 <10 ms in each scenario**, using every admitted candidate call.
2. **70% token reduction for each of 96 original cohort decisions**, using `after * 10 <= before * 3` and complete visible output including each fresh recovery footer.
3. The same exact 70% rule for all six native eligible cohorts.

A missed numerical gate remains red after correctness/native success. Artifacts upload with `always()`. Model utility, production qualification and release integration remain false, even if these bounded engineering gates pass. There are zero provider/model calls.

## Frozen holdout constraint

The reader does not change tokens. The restored-control receipts in the rolling experiment preserve a laboratory refusal caused by nested custom-scalar defaults. That case alone consumes approximately one quarter of the native cohort tokens. The original denominator and refusal remain fixed.

| Quantity | Compact | Pretty |
| --- | ---: | ---: |
| Native tokens, all four original cases | 33,154 | 53,548 |
| Unchanged laboratory output | 8,269 | 13,327 |
| Integer total output budget at 70% | 9,946 | 16,064 |
| Budget left for all three admitted complete outputs | 1,677 | 2,737 |
| Current three admitted outputs in the retained control | 5,996–6,006 | 5,995–6,004 |
| Required reduction against those admitted native inputs | 93.2610% | 93.1951% |

The two holdout cohorts are therefore expected to remain below 70% under this reader-only change. This expectation does not bypass their actual measurement or the red final gate. The arithmetic ceiling obtained by assigning zero tokens to all admitted outputs is approximately 75.06% compact / 75.11% pretty; it is an upper bound, not an achievable representation or an impossibility proof. A future format investigation must preserve all required facts and independently prove model utility.

## Separate storage attribution diagnostic

After all primary paired and native measurements, copy their retained baseline records into separate diagnostic stores. At 0, 88 and 176 records, invoke compiled RawStore `putVerified` through a fresh instance and collect inclusive method durations for the root/owner/scan/read/cleanup stages. This is an instrumented direct-storage diagnostic, not an installed reducer latency result. Concurrent read durations overlap and must not be summed as elapsed scan time.

The diagnostic records its own source hash, record provenance and correctness checks across four repeats per arm and occupancy: **24 direct-storage calls**. It cannot change primary samples, inputs, stores, package trees, p95 calculation or any acceptance threshold. The final gate requires its evidence integrity and all 24 exact recoveries/preserved historical records, but no diagnostic duration contributes to numerical qualification. The wrappers add overhead; their durations must not be subtracted from primary timings or presented as a causal speedup estimate. The diagnostic helps determine whether further reader work can address the growing-store cost.

## Execution and disposition

The workflow responds only to relevant candidate/protocol code changes on `dominance/w05-graphql-introspection`, plus explicit manual dispatch. Result-document-only updates do not start another experiment. Record the evaluated commit, first run and artifact digests in `W05-GRAPHQL-SIZED-RESULT.md` after execution; do not replace failed numerical results with a later rerun.

Keep [PR #245](https://github.com/gustavomhss/HuGR-Lean/pull/245) draft for lead review under `AGENTS.md`. No merge or release.
