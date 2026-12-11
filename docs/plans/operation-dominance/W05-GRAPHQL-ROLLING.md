# W05 GraphQL — rolling scan experiment

> Experiment completed at `0da699a448bb08c6b4030ee9b938e5435b5b6f10`; see the [rolling-scan result](W05-GRAPHQL-ROLLING-RESULT.md). Correctness passed, but rolling scheduling showed no consistent benefit and the template diagnostic increased tokens. Both candidates were rejected, and the current runtime/tests/module docs were restored exactly to the verified-publication control. The requirements below describe the preserved evaluated experiment, not current-HEAD qualification; replay refers to its recorded run/commit.

## Problem and frozen control

The [verified-publication result](W05-GRAPHQL-VERIFIED-RESULT.md) retained correctness and fresh bounded native evidence, but growing-store p95 was 39.475089 ms against its same-run control's 39.154817 ms. Removing the second lock lifecycle did not establish a growing-store tail-latency improvement. The scan still waits at a barrier after every group of four records.

Freeze current source `2a0d1b6648cd1f349827177f2febccacbfe6e104` as the next control. Its RawStore source SHA-256 is `fd91d1de941a69be23d563d4928a0a7b1e19c7375a3a6a87a1a2ee0573b8c7b4`, compiled RawStore SHA-256 is `dc9a7ee348ac96c7d7e8b748a5b622f5f507568840e55df082c5599659299b5b`, and verified recovery overlay SHA-256 is `48b32b3381ac448864287574170f084d4e4b2ba68f949d604724396714fd581c`. Both arms must be remeasured on the same runner; the historical numbers are not the next run's control.

## Narrow production change

Replace fixed groups with a rolling pool capped at **four** record validations. A slot is occupied through the existing reader's close/cleanup and takes the next enumerated ID when it finishes. Claim indices synchronously in enumeration order. An explicit stop flag prevents any further assignment after a rejection is observed, including `undefined` or `null` rejection reasons. Drain all launched workers, then propagate the rejected result with the lowest input index and its exact original value or Error/AggregateError object.

Keep all source outside `scan` byte-identical, including the concurrency constant, `putVerified`, reader, publication, eviction, TTL, permissions, lock and crash recovery. Keep the complete enumeration/count prefix, literal per-ID validation action, cache predicate, final cache assignment and chronological/ID sort. Cache metadata is staged by index and published only after complete success. Cached-file `lstat` errors and an uncached reader's missing-file outcome remain distinct.

Later read-only work can finish while an earlier read is held; this is the deliberate scheduling change. No expired-record cleanup, eviction or publication occurs after a failed scan. Indexed settled-result wrappers add metadata overhead proportional to the bounded record count; completed outcomes do not retain decoded text. At most four active validations and their temporary buffers overlap. This is not a hard resident-memory cap.

No shared-instance benchmark cache, persisted index, record format, options, public declarations, native activation, admission, body representation or producer invocation change is included. The unchanged reader continues full UTF-8 and JSON/schema validation. A separate sized-read optimization is outside this experiment: Node's [pinned readFile implementation](https://github.com/nodejs/node/blob/v22.17.1/lib/internal/fs/promises.js) performs another fstat, but removing it without growth/short-read/error qualification can miss appended corruption.

## Required implementation evidence

The author locally passed all **11 scan tests** on Node v24.24.0 with native TypeScript stripping and source resolution. These are local results; CI must supply semantic typecheck, three builds, the complete raw/plugin suites and the architecture/documentation checks. The expected raw/plugin count is 134, including the four additional scan cases; inspect actual counts and skips.

The focused witnesses must show a fifth real read completing while the first remains pending, peak overlap four, no partial cache publication, input-order cache insertion, rejection after refill with a delayed lower-index error, falsy rejection reasons, full draining before lock cleanup and preserved existing records. Late-corruption preservation includes `putVerified` as well as `put`, `list` and `purge`. Fixed-batch-specific assertions may change only where replaced by these explicit rolling-contract witnesses.

Run three negative controls in isolated copies, preserving the actual source hash:

1. Existing skipped verified-readback mutation: the exact corruption witness must fail with `Missing expected rejection`.
2. Disable the rolling stop flag: the anchored refilled-failure witness must detect a new read after the observed rejection, with expected six starts and an actual count greater than six.
3. Premature worker rejection: replace outer `Promise.allSettled` with `Promise.all` and rethrow the per-record failure from its worker. The anchored pending-reader witness must detect operation settlement while readers remain held, with actual `true` versus expected `false`.

Each scan mutant must produce exactly one intended failed test, `ERR_ASSERTION`, exit 1, no signal or loader/type error. Replacing `allSettled` alone does not test draining when every worker catches its own validation failure. Both proposed scan mutants were rejected locally, and the source/test snapshots received independent review.

## Reused experiment files and actual installations

Reuse the existing `w05-graphql-verified-*` installer, driver, native studies and workflow file for the current verified-publication installation. The workflow name and report schema identify the rolling phase. Earlier evaluated commits and artifacts retain their original experiment source. This avoids another copy of the native suites; it does not transfer their result to changed production code.

Build immutable common package base `ff7cb68c7c93f34333799517f0421d96b6913ece`, frozen control `2a0d1b6648cd1f349827177f2febccacbfe6e104` and current candidate with identical pinned dependencies. Common build to control differs exactly at `raw/index.js` and `raw/index.d.ts`; control to candidate must differ **only at `raw/index.js`**.

Both lanes actually pack/install the common tarball SHA-256 `073cd0605750f59b292acee740a439901e5090e9be5c1c746b7c61e8721d6717`, then apply the exact historical nine-file GraphQL overlay. Record this as the historical **base stage**. Both lanes next receive the same frozen verified-publication RawStore, declaration and recovery overlay. Only the candidate receives its newly compiled RawStore.

Complete final installed inventories must differ **only at `dist/raw/index.js`**. The declaration and verified recovery overlay must be identical across arms. Record each of the three shared base-to-control overlays; reconstruct and verify the complete original base inventory by restoring all three. Keep the historical proof limited to its actual stage. Recheck full final inventories after each study and require foreground/lifecycle installation proofs to equal the paired proof. This is a disposable installed experiment, not qualification of a newly packed release.

Preflight binds the original raw source, exact outside-scan/validator/enumeration/final-cache boundaries, unchanged worker controller and complete paired schedule/statistics block. The existing selector, projection, timer and worker hashes remain frozen. The historical scan workflow remains manual-only with its original job steps intact.

## Measurement and acceptance

Preserve all 38 original cases, 24 eligible and 22 admitted. Reuse eight rounds, both empty/growing scenarios and both arms: **608 matched pairs / 1,216 reducer calls**, **704 actual recalls** and **512 native refusals**. Each case runs first in each arm four times per scenario; admitted first order is 88/88. Release only one measured reducer call at a time and keep the separate diagnostics behind the existing barrier.

Count every full visible output, including its fresh footer. Preserve original source/body hashes, admissions, cohort membership and denominators. Verify every recall, refused output and record-set/occupancy history. Keep all observations and nearest-rank quantiles. Report paired differences and first-order balance. Do not infer storage-stage causality from aggregate durations or use a historical runner as control.

The candidate must still achieve **p95 <10 ms across all 176 admitted calls in each scenario** and pass each of the **96 original eligible cohort decisions**, using `after * 10 <= before * 3`. Rerun all **67 foreground and eight lifecycle controls**, with their **102 + 12 local HTTPS requests**, and independently recompute all six native cohort floors. Preserve their bounded native scope and original assertions.

The final gate writes qualification before rejecting unmet primary numerical requirements. One prospective CI run is planned, with no concurrency sweep or repeated run chosen for a favorable timing. Rolling scheduling retains the full historical-record work; no magnitude of improvement or target crossing is assumed.

## Separate holdout description-template diagnostic

The unchanged compact laboratory refusal still leaves only 1,677 tokens for all three admitted complete views. The previous actual admitted total was 5,996–6,008 tokens. A new scratch prototype factors description wording using visible names and a self-contained inline template legend. It exactly reconstructed the three unique bodies but saved only about 1.9% of body bytes. These byte results do not establish token savings, so the representation is not adopted.

Use the same CI's pinned `@dqbd/tiktoken` 1.0.22 / `o200k_base` to measure the prototype separately after the primary paired study. The diagnostic checks all **128 eligible holdout observations**: **96 transformed admitted outputs** and **32 unchanged laboratory refusals**, covering **32 hypothetical cohort decisions**. Validate original source/native-token receipts, actual current full-output hashes/tokens, exact reconstructed bodies and unchanged actual footers. Keep the original eight cases, four-member cohorts and denominators.

The diagnostic writes six bodies, all 96 hypothetical complete outputs and its report in a new sibling directory. It verifies input hashes are unchanged and does not invoke a reducer, producer or model. Numerical failure is retained in `hypotheticalFailedCohorts`; it does not replace any primary gate. Integrity failure rejects the diagnostic step. Its disposition is always `DIAGNOSTIC_ONLY_NO_PROMOTION`, with model utility and production qualification false even if a hypothetical numerical gate were to pass.

Both the template rule and decoder are generic and operate only on each visible body. The inline legend and definitions count toward the measured full output. No external description dictionary, omitted standard block, opaque custom-scalar admission or hidden encoded payload is introduced into the actual candidate. The original laboratory refusals and semantic guarantee remain unchanged.

## Disposition and reporting

Keep comparative benefit, absolute latency, primary token floors, native controls and the separate prototype results explicit. The strict primary gates and production HOLD are unchanged. Audit the artifact with its actual evaluated commit and source/inventory proofs, preserving any numerical miss. Report independent audit limits for absent package/native-output bytes and any offline tokenizer limitations.

The runtime remains one process-boundary implementation. The native witnesses cover the exercised HTTPS GET foreground PTY route; original archived POST transport, broader stream/process cases, current-display model utility and production integration remain separate. Follow the repository instruction to return the first compiled and CI-verified result for lead review; keep PR #245 draft, with no merge, release or provider calls.
