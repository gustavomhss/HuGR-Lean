# W05 GraphQL — bounded RawStore scan candidate

## Problem and candidate

The [actual installed-cost study](W05-GRAPHQL-COST-RESULT.md) measured admitted reducer p95 of 14.413518 ms with an empty store and 82.191802 ms with a growing store. The actual reducer constructs a new RawStore per call, so its scan revalidates historical records without a previous instance's validated-record map.

This candidate changes only the scheduling inside `src/raw/index.ts` scan and adds a fixed concurrency constant of four. First enumerate and close the bounded directory; then validate canonical record IDs in batches of at most four. Use the existing cache predicate and record reader unchanged. Await every launched validation and its cleanup before selecting the first rejection in input order. Stage successful metadata locally and publish the validation map only after a complete successful scan. Preserve the final chronological/ID sort.

All record/lock formats, public APIs/options, default directory, byte cap, TTL, file/owner/mode/link/inode checks, readback, cleanup, publication and eviction rules remain unchanged. No persisted index or additional cache authority is introduced. The [raw manual](../../../src/raw/MANUAL.md#bounded-concurrent-scans) describes two material qualifications: enumeration/count failure may now precede a corrupt-record error, and four concurrent record validations can increase temporary buffer/decoded-object memory. This is not a hard four-times-cap RSS bound.

Scan scheduling does not remove empty-store fixed work. Performance improvement and the strict latency target are measurement questions, not assumed consequences of concurrency.

## Frozen boundary and implementation validation

Start from `ff7cb68c7c93f34333799517f0421d96b6913ece`. The only production-code change is `src/raw/index.ts`; its bytes outside scan and the new constant must match the baseline. Add `tests/raw-scan.test.ts`, update the raw module's README/manual/maintenance/blast-radius documentation, and add only this scan experiment's scripts, workflow and protocol/result. Keep all previous tests, experiments, artifacts, GraphQL admission/proof/codec, overlay and installer unchanged.

The seven focused tests cover overlap bounded by four, deterministic ordering, failure draining before lock cleanup, exact rejection identity, later failure preserving the old validation map, enumeration-limit failure before reads, and later real corruption preserving expired records during put/list/purge. The local author ran all seven with Node 24.24.0 stripping; an in-memory premature-cache-publication mutation was rejected by four preservation cases. These are local checks, not CI or performance evidence.

In Linux CI run typecheck/build, the complete unchanged raw/fault/TTL/cleanup and plugin suites plus the new tests, and existing structure/architecture/documentation regressions. Also execute an isolated early-reject mutation against the drain witness and require that named test to fail; leave the actual candidate source unchanged. Existing real-process crash, contention, recovery and ambiguous-owner cases remain part of the raw suite. Windows/macOS qualification is not claimed by this Linux execution.

## Two actual installed code lanes

Build the frozen baseline in a detached worktree and build the current candidate with the same pinned Node/dependencies. Their complete built `dist` inventories must differ only at `raw/index.js`; declarations and every other compiled output must agree.

For both lanes, genuinely pack/install the frozen base through the unchanged composition helper. Require the baseline package SHA-256 `073cd0605750f59b292acee740a439901e5090e9be5c1c746b7c61e8721d6717` and complete nine-file GraphQL overlay proof to equal the prior completed composition. Then replace only the candidate installation's `dist/raw/index.js` with the newly compiled candidate module. Require the final complete installed-tree difference to be exactly that path. Bind both source hashes, compiled hashes and final inventories before and after execution.

The baseline installed RawStore SHA-256 is `50e60283fd67e87409c3ceec1a840f6e883bfd9f2b9d5148d9498d8b36841d4f`. The candidate hash must differ and match its actual build. The candidate is a disposable runtime overlay of the real changed source, not a claim that a new release tarball was qualified. The common-base package digest is recorded truthfully alongside the explicit additional RawStore overlay.

## Immutable inputs and paired schedule

Reuse the original development, holdout and V3 artifacts and the exact composition reports accepted by `loadCostArchive`. All 38 cases, 24 eligible cases, 22 admissions, 14 original native controls and both laboratory fallbacks remain fixed. Prior runs and controls retain their historical identities.

Run 608 measured calls per code lane: 38 cases × eight rounds × fresh/growing storage, for 1,216 actual calls total. Each lane has 352 admitted calls with actual installed CLI recall and 256 exact native refusals. Each growing store independently reaches 176 records. These remain repeated measurements of 38 original observations.

Use separate persistent workers with independent fixture homes and stores. For each scenario, round and position, require both workers to announce readiness for the same original case. Case index remains `(position + round * 7) % 38`. Run the first lane according to `(round * 38 + position + scenarioOrdinal) % 2`, with zero meaning baseline first. Finish its reducer, independent record audit, actual CLI recall and fresh-store cleanup before releasing the other lane.

Every case runs baseline-first four times and candidate-first four times per scenario. Each lane is first in exactly 88 of the 176 admitted pairs. Only one measured reducer invocation is active at a time. Both workers reach a completion barrier after all 304 samples before either performs final inventories or trailing pure diagnostics. Run the diagnostics sequentially, outside every primary timer.

The coordinated worker is a literal fork of the existing cost worker with only a coordination block and four outside-timer call sites. Verify the historical worker hash and exact normalized source equality. The measured `await realReport.reduce(source)` and its timing remain unchanged. No signals, log backpressure, filesystem-method replacements or benchmark-specific RawStore reuse coordinate the experiment.

## Evidence and gates

Run the unchanged `verifyCostEvidence` separately for each lane, with truthful common-base and composition proofs plus the explicit RawStore overlay. It independently audits all outputs, actual fresh footers, recall bytes, raw records, fixed case order, record-set hashes/occupancy, and whole-output tokens. Require all admitted bodies to equal the original pinned body. Both code lanes must preserve every original record.

An outer comparison verifies all 608 matched pairs: source/body/admission/identity, pre-call record count and serialized bytes, and scheduling order. Report absolute p50/p95/max per lane, admitted paired elapsed-time differences and occupancy/source-size slices. All percentiles use nearest rank; no warm-up or slow observation is removed. The timing interval still covers only the actual installed reducer, including its own validation/storage, and excludes imports/decode, IPC coordination, producer/capture, independent record audits/recall and tokenization.

The primary candidate latency target remains strict p95 <10 ms over all 176 admitted calls in each scenario. Comparative improvement is separate from meeting that target. Retain all 96 scenario/round/cohort decisions per lane with the original integer 70% rule. Neither changed storage scheduling nor fresh footer variation is a new codec improvement. The candidate's final engineering gate must fail on either latency miss or any token-floor miss, after correctness evidence has been saved.

External verification can warm filesystem caches; residency/hit rate is not measured. Pair ordering is counterbalanced, but observations share processes, the runner, source cases and growing fixture history. Do not claim independent schemas, cold startup/disk, universal performance or a decomposition of scan/fsync/JSON/event-loop costs.

## Disposition policy

A valid comparison may demonstrate a bounded implementation improvement while the absolute target or existing holdout floors still fail. Preserve those negative results. Any runtime correctness failure is a separate blocker. Do not promote this changed RawStore based only on the earlier unchanged-store foreground/lifecycle result.

Keep the original producer/process boundaries and utility limitations explicit. No provider requests, new activation, release or merge are part of this experiment. The new source and measured evidence return to lead review with PR #245 still draft.

Executed outcome: [bounded scan comparison result](W05-GRAPHQL-SCAN-RESULT.md), evaluated at `eef3836746546ab39b11131165b39367d4b8ff1c`. Correctness PASS; growing-store p95 improved against the control from the same run, but both absolute latency gates and both holdout floors remain HOLD.
