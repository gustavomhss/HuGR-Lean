# W05 GraphQL — verified publication candidate

Execution completed at `48b45e7be59794eec0b4a650a4ff69732e36543a`; see the [verified-publication result](W05-GRAPHQL-VERIFIED-RESULT.md). Regression, paired correctness and fresh native controls pass. Empty-store p95 improves against the same-run control, but growing-store p95 and both holdout floors still fail. The prospective requirements below remain unchanged.

## Problem and frozen control

The [bounded-scan comparison](W05-GRAPHQL-SCAN-RESULT.md) reduced growing-store p95 but still missed the strict 10 ms gate. The installed reducer performs one historical-record scan in `put`, then reacquires the root/owner/lock lifecycle in `get` to verify its new record. There is no second historical-record scan to remove.

Use current batch-four source `723eb0e73fb862d0890f335f26d8837402b095aa` as the control, with installed RawStore SHA-256 `b4da12f8623ea32cb71fec1bb2fdd655bf110cf1d449bd21b79c525581b4538c`. Its historical timings are context only; the control and candidate must be measured anew on the same runner.

## New operation and preservation boundary

Add `RawStore.putVerified(text): Promise<string>`. It shares the original publication body with unchanged `put`. Within one existing lock lifecycle, it scans, cleans expired records, accounts capacity, plans eviction, writes/syncs/closes/publishes the new record and unlinks its temporary. It then uses the unchanged disk reader, applies the same expiry predicate as `get`, and compares exact JavaScript strings. Only successful verification allows planned unexpired eviction. The ID becomes observable only after outer lock cleanup succeeds.

A verification failure preserves prior unexpired eviction victims, while the published new record may remain. Expired new records use the existing identity-checked removal and then reject. Earlier expired cleanup is not rolled back. A later eviction or lock-cleanup failure can reject after old records have already been removed. Preserve actual failures and nested aggregates; no false rollback guarantee is introduced. See [raw manual](../../../src/raw/MANUAL.md#verified-publication).

All source before `put` and from `get` onward stays byte-identical. The factored `publish(..., false)` action must normalize exactly to the former `put` body after indentation changes and removal of the new verification-only block. No record/schema/default/TTL/capacity/permission/ownership/lock-recovery change, shared instance, persistent index or cached-input verification is introduced. The new method changes the public declaration and the held-lock interval, not the native process contract.

The disposable installed GraphQL recovery overlay changes only its leading comments and the `put`/`get` readback block to `putVerified`, keeping the ID check. The selector, immutable semantic admission, body codec, query, argv/capture/native fallback and original 38/24/22 case identities stay unchanged. `new RawStore()` remains inside each reduction. A cache hoisted only into the persistent benchmark worker would not qualify reuse across actual native invocations.

## Implementation evidence required before measurement

Run the complete raw/plugin suites, typecheck/build and the repository architecture/documentation checks. The sixteen focused new cases exercise exact strings, one owner through real readback, blocking contenders, actual text/JSON/missing-record corruption before eviction, writer and reader TTL boundaries, read/close/cleanup failures, expired removal failure and a real process killed while verification is pending. The surrogate witness changes the JavaScript string while retaining identical UTF-8 replacement bytes.

An isolated mutation disabling only `if (verified)` must fail the named real-text-corruption witness with `ERR_ASSERTION` and `Missing expected rejection`. Require one failed test, exit 1, no signal or loader error, and an unchanged actual candidate source hash. The author locally ran all sixteen tests using Node 24.24.0 stripping and rejected this mutant; those are local checks, not CI evidence. An independent reviewer approved the exact implementation/test snapshots and mechanically confirmed the old-source boundary.

Keep the completed scan workflow's job steps intact but make its trigger manual-only in the same commit that adds the new automatic workflow. Its old raw-only compiled difference cannot qualify a new API/declaration/recovery overlay. The replacement keeps the `comparison` job, full regressions and strict gates. Preflight verifies that the old workflow changed only by removal of its push trigger. Historical evaluated commits, reports and runs remain intact; manual execution of the old experiment is not current-head qualification.

## Actual packages and final installed files

Build three trees with the same pinned Node and dependencies: immutable common package base `ff7cb68c7c93f34333799517f0421d96b6913ece`, current control `723eb0e73fb862d0890f335f26d8837402b095aa`, and candidate. The common base and control complete `dist` inventories differ only at `raw/index.js`. Control versus candidate differs exactly at `raw/index.js` and `raw/index.d.ts`.

Both installations originate from the immutable common tarball, whose SHA-256 remains `073cd0605750f59b292acee740a439901e5090e9be5c1c746b7c61e8721d6717`. Apply the exact original nine-file GraphQL composition overlay, recorded explicitly as a **base-stage proof**. Apply the control's compiled batch-four RawStore to both lanes. The candidate then receives its compiled RawStore JS/declaration and the reviewed verified-publication recovery overlay.

The complete final installed difference must be exactly `dist/raw/index.js`, `dist/raw/index.d.ts` and `dist/cli/w05-graphql-composition-overlay.mjs`. Record all source, declaration, compiled, final overlay and full inventory hashes before/after execution. All other historical GraphQL overlay paths retain their hashes. The historical recovery-overlay hash is not presented as the final candidate identity. This covers a disposable runtime installation; qualification of a newly packed release remains open.

The unchanged per-arm cost verifier receives the genuine historical base-stage proof, explicitly labeled as such, and continues checking the unchanged selector/projection and every source/body/output/recall. The outer comparison additionally binds all final overlay differences and inventories. These two layers must agree; base-stage verification alone does not qualify the new recovery call.

## Paired measurement and independent gates

Reuse the unchanged coordinated scan worker, historical cost worker and cost-evidence verifier. Preserve the [declared paired schedule](W05-GRAPHQL-SCAN.md#immutable-inputs-and-paired-schedule): 38 cases, eight rounds, two scenarios and two arms; 608 matched pairs / 1,216 reducer calls, 704 admitted recoveries and 512 native refusals. Each case goes first in each arm four times per scenario; admitted first position is 88/88. One measured reduction is released at a time. Both primary workers finish before either final inventory/pure-diagnostic pass, which run sequentially.

All sources, body hashes, admissions, native denominators, actual recovery footers, record counts and serialized occupancies remain fixed or verified per call as before. Both growing stores independently reach 176 records. Report every observation and nearest-rank p50/p95/max, actual paired differences and occupancy slices. Do not discard slow samples or infer a storage-stage decomposition from aggregate timings.

The candidate must still achieve **p95 <10 ms across all 176 admitted calls in each scenario**, and each of the **96 original eligible cohort decisions** must satisfy `after * 10 <= before * 3`. Comparative improvement does not replace the absolute gate. The final step separately recomputes these decisions and saves qualification before failing an unmet target.

## Fresh native foreground and lifecycle evidence

Because the installed recovery call changes, rerun all 67 foreground and eight lifecycle controls. Literal forks of the original composition studies change only leading comments, one control-description comment, the installation-helper import and one final installed-inventory audit. Preflight verifies the historical source hashes and exact normalized equality of every original control. The new helper supplies the same final candidate proof as the paired study; foreground, lifecycle and paired proofs must match exactly.

The frozen witnesses use 102 foreground and 12 lifecycle requests to a local HTTPS fixture, with actual native curl/PTY execution, exact argv/environment/descriptor receipts, original bodies, installed recall, native refusal/failure and supported signal/idle controls. The batch-four baseline stays off during the 38 native-output comparisons. The frozen foreground study then activates it only for five nonmatching-route parity controls; both lanes retain the unchanged generic selector and semantic admission. The candidate is activated through the existing native route. All requests are local fixture requests, never provider calls. Recheck complete installed inventories at the end of each native study.

The final gate requires all controls and source/installation proofs to pass and independently recomputes all six foreground cohort floors. Keep the original POST/offline capture separate from this HTTPS GET/foreground replay. Storage-process SIGKILL coverage in the new unit test does not qualify arbitrary producer SIGKILL, consumer closure, late descendants or broader process/stream contracts.

## Holdout feasibility under the unchanged contract

The preceding candidate evidence has compact native cohort cost 33,154 tokens, including an unchanged 8,269-token laboratory refusal. The 70% rule leaves only 1,677 tokens for all three admitted complete views, compared with their actual 5,997–6,013 tokens. The pretty cohort leaves 2,737 tokens after its 13,327-token refusal, compared with 5,991–6,005 admitted tokens. Thus the admitted views need another 72.04–72.11% compact or 54.31–54.42% pretty reduction while all facts remain visible. These are arithmetic constraints on this frozen corpus, not universal lower bounds.

A scratch phrase-table probe round-tripped the three current compact bodies but saved only approximately 16–17% of body bytes after inline table overhead. No tokenizer or model-utility trial was run for that prototype; byte savings do not establish token savings. It is not adopted. Removing the entire standard block would violate the contract and the prior measured deletion diagnostic still exceeded the compact admitted budget.

The laboratory defaults contain custom `Decimal` leaves. Exact opaque literal preservation is distinguishable from the current canonical typed-default/rebuilt-schema guarantee: introspection does not supply the server's custom coercers (see the pinned [GraphQL.js client-schema reconstruction](https://github.com/graphql/graphql-js/blob/v16.11.0/src/utilities/buildClientSchema.ts)). A separate opaque research format would need separate qualification and cannot clear the current gate by relabeling it. This iteration does not change the frozen guard, laboratory refusals or semantic requirements.

## Disposition

No latency improvement is assumed. Even a successful fixed-cost improvement leaves the historical-record scan and may miss the absolute budget. Any correctness failure is a separate blocker. Preserve all numerical failures and the current display/model-utility limitations. One Linux runner and repeated schemas do not establish universal, cold-cache or complete native-process performance.

Return the implemented API, fresh installed/process evidence and measured outcome for lead review. Keep PR #245 draft; no merge, release, new native activation or provider calls are part of this experiment.
