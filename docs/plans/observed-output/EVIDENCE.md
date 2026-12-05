# Execution and qualification

Status: W0 complete; W1/W3 candidates implemented, W2 held. Utility promotion is blocked by the real model provider's free-usage limit. The user authorized execution on 2026-12-05, requested agent parallelism and committed Git checkpoints. This subsequent instruction authorizes execution of the reviewed plan; it does not authorize merging or publication.

- Reviewed planning commit: `4be5942f1283781c70131cb5cc98d11be97e695c`.
- Reviewed PLAN.md SHA-256: `143b9003ed8af792c71e3d8de675a9a771f4ad39446a70039577e625ceb4fc42`.
- Reconciled delivery base: `29b7d343b2a5c68e615390ca90186220becadd2c` (2026-12-05).
- Integration branch: `codex/lean-observed-output`.
- Preserve [the reviewed plan](PLAN.md) and its [review record](REVIEW.md); execution findings are recorded here and in the owned qualification notes.
- The subsequent [Dr. House agent implementation review](HOUSE-REVIEW.md) records the final adversarial findings, corrections and re-review separately from planning approval. The exact published SHA and CI receipt remain in PR #192.

## Ownership and isolation

| Work | Owner | Branch | Assigned files |
| --- | --- | --- | --- |
| W0/W1 Kafka | `execute_kafka` | `agent/lean-kafka-w0` | `qualification/kafka.md`, `fixtures/observed-output/kafka/**`, `scripts/observed-output/kafka*` |
| W0/W2 events | `execute_events` | `agent/lean-events-w0` | `qualification/events.md`, `fixtures/observed-output/events/**`, `scripts/observed-output/events*` |
| W0/W3 related results | `execute_multihop` | `agent/lean-multihop-w0` | `qualification/multihop.md`, `fixtures/observed-output/multihop/**`, `scripts/observed-output/multihop*` |
| W0 integration and W4 | root | `codex/lean-observed-output` | This manifest, common proof/CI entry points, shared registry/core/host seams and integration documentation |

Qualification notes are under this document's directory. Other assigned paths are relative to the repository root. Each agent uses its own worktree. After real captures and the native-host preflight, production ownership is frozen as follows:

- `execute_kafka`: `src/profiles/auto-kafka-search.ts`, `tests/auto-kafka-search.test.ts`, optional `tests/helpers/kafka-search-oracle.ts`, plus its W0 paths.
- `execute_multihop`: `src/profiles/auto-kafka-copy.ts`, `tests/auto-kafka-copy.test.ts`, optional `tests/helpers/kafka-copy-oracle.ts`, plus its W0 paths.
- `execute_events`: independent preservation and evaluation review; `scripts/observed-output/utility.mjs`, `UTILITY-PROTOCOL.md`, `utility-grading.json`; no event reducer.
- Root: registry entries before generic JSON, the explicitly requested fixed renderer notation, existing installed-host proof extension, common benchmarks/evaluation scripts, CI and integration documents. No new public type, adapter or collector is required. Share a helper only after two actual consumers justify it.

The root publishes committed checkpoints and manages PRs/CI; agents do not race remote branch updates.

## Qualification decisions

| Objective | Native investigation | W0 decision | Qualified boundary |
| --- | --- | --- | --- |
| Kafka distributed result | `kafka-mcp` 0.2.8, `0988c0c220d909d40643632ef875c4a568a0f089`, real Kafka 4.1.2 | **GO for candidate** | Native `search_messages` result, several identified **partitions within one topic/endpoint**; four frozen captures, 9,356 bytes total. No multi-cluster message claim. |
| CDP/network snapshots | Chrome DevTools MCP 1.15.0, `73a2583e5c78860e73e3ec23f30a75463643a307` | **HOLD** for bounded event objective | Real successive HTTP state snapshots omit transition history. No new reducer. |
| WebSocket events | Existing fork at `78148ee9603ece58103653fd4e39a3e95e748203` | **HOLD** | Preview normalization/truncation and lifecycle in a separate call. Before/after closure message windows are byte-identical; joining calls is outside scope. |
| SSE messages | Same two browser producers | **HOLD** | A live SSE request is visible, its received messages are not exposed in the eligible result. |
| Explicit related result batch | Same real `kafka-mcp`, native `copy_message` | **GO for candidate** | One batch result with producer indices, source/destination receipts, partial failures and earlier provenance; four frozen captures, 43,412 bytes total. |
| Finite Kafka CLI pilot | Optional only | **DEFERRED** | Distributed MCP input already qualified. No shell registration or terminal claim is added. |

Detailed pins, checksums, original operations and limitations are in [Kafka](qualification/kafka.md), [related results](qualification/multihop.md) and [events](qualification/events.md). Kafka's frozen corpus SHA-256 is `ff7d078a7fa190dad0532690414a48e841ae40440094fd73098d753dfe479c1f`; the related-result oracle SHA-256 is `81c7483848da5e24ebe4ab7059b0f895c2c6e7c1dfe591a708c34ebf6611b25c`. Neither may be tuned after seeing reducer/model results.

### Native host and origin decision

The real, unchanged OpenCode 1.18.17 host recorded one completed tool result per preflight case, with unchanged host-observed parameters. An observing before/after hook and the actual next-model HTTP request contained identical text: **5,684 bytes** for `kafka_search_messages`, **31,118 bytes** for `kafka_copy_message`. Fresh copy destination offsets explain the difference from the frozen 31,098-byte case. See [native evidence](../../../fixtures/observed-output/native-host/preflight.json) and its exact text files. Its historical `nativeToolCalls: 1` field is a host-completion count, not an attested native execution count; the historical report is retained unchanged. Installed transport reports use `nativeToolCalls: null` until full syscall evidence is available.

This preflight uses a deterministic model controller to request the native tool. It proves the writable host boundary and next-request bytes, not real-model diagnostic utility or candidate reduction. W4 must repeat with the installed candidate tarball and `mode: "lossless", automatic: true, raw: false`; observers are the only other output plugins.

Independent House review approved the existing boundary: **recognizes the host tool-name/schema contract tested with kafka-mcp 0.2.8; does not attest the runtime binary or physical cluster identity.** Require an exact method name within the documented host namespace convention and the entire known schema, parameter/result consistency and existing complete-success packet guards. Emit no inferred producer, cluster, coverage or causal facts. A format-local decline retains existing generic fallback.

## Common evaluation commitments

The plan's criteria remain unchanged: four model cases per admitted family, at most three conditions and two fresh sessions per condition/case, at most two follow-up calls and five minutes per session. Wholly rejected conservative outputs must remain exact; format-local declines retain existing fallback behavior. Promotion requires correct critical answers, non-regressed diagnostic results and at least 20% fewer total model-visible tokens independently for each family, including the no-gain control and follow-ups.

The [evaluation pins](evaluation-pins.json) freeze producer/host references, corpus matrices, model identifier, token accounting and paired resource method before reducer work. The native/current Lean lossless baseline is identical on these captures. Kafka additionally compares the existing `group_by` workflow: its 510-byte difference result reports status counts, example addresses and finite scope. Independent review found that it omits `event_id` and the request has no event-ID predicate, so it cannot establish the event-specific membership required by the full question. This corrects the earlier qualification overclaim without altering frozen captures or questions; see [the exact utility protocol](UTILITY-PROTOCOL.md). It is a task-level comparison with different available evidence, not equivalent lossless compression. Code Mode differentiation for related receipts is unverified, so competitive promotion is unavailable on current evidence.

The utility replay will use minimal complete real-provider requests, with the exact request manifest and script commit frozen before trials; no shared overhead is subtracted. Primary cost is actual provider-reported prompt plus completion usage across every request, including cached input and reasoning as applicable. `js-tiktoken` 1.0.21 / `cl100k_base` is a separately labeled diagnostic proxy, not Big Pickle's tokenizer. The service exposes a mutable `big-pickle` alias, not immutable weights. A controlled replay result cannot establish savings for an entire default OpenCode session.

**Current blocker:** OpenCode's real `opencode/big-pickle` connectivity preflight returned `FreeUsageLimitError`. No frozen-corpus utility session has run. Do not evade the service limit with another identity or runner. Candidate code, native proofs and deterministic verification may proceed, but the utility gate remains unpassed; no promoted feature or competitive gain is claimed. Resume the frozen matrix only when legitimate model access is available.

Resource checks use paired enabled/disabled runs of the same built runner, 30 warmed observations per shape and cold start separately, at 4 MiB and configured 16 MiB. Both repetitive and high-cardinality inputs retain existing parser limits; an admission-limit decline is reported as a decline, never a large-output compression success.

## Progress

- Planning and two-round adversarial review are complete at the recorded planning commit.
- Three independent W0 investigations are committed and integrated; events are held on native evidence.
- Kafka and related receipts passed the native OpenCode preflight. Both strict reversible reducers are implemented and registered before generic JSON on this candidate branch. Four-case byte totals are **9,356 → 4,294** (search) and **43,412 → 23,793** (copy), including their notation and unchanged no-gain controls. These are not token or utility results.
- Independent lexical/byte reconstruction and deliberate source-mutation probes passed in each family. House found an unbounded `JSON.parse` of embedded Kafka value strings; the existing bounded scanner now enforces depth 64 / 25,000 nodes without building that inner tree. The adversarial large-body case is retained as a regression and resource decline control.
- The resource runner requires repetitive positive controls to hit the exact intended reducer, with new reducers absent in disabled controls. It cannot pass merely because registration or admission is missing.
- The offline utility preparer freezes 34 distinct requests / 40 logical comparison cells. No real utility trials have run. Event, competition and model-access limitations remain unchanged.
- The installed native proof and paired resource measurements are prepared. Full syscall proof runs on Linux CI because this local kernel denies `PTRACE_TRACEME`; local transport-only checks explicitly do not claim a syscall count. The existing manual CI keeps its original gates and adds one Linux observed-output job. Final exact-head CI remains pending at this checkpoint.
- The full local suite initially recorded 2,098 passes, three failures and one skipped test. The new namespace exposed an old shell-fixture inventory assumption; its MCP captures now have their own frozen inventory/default-routing test, and the combined/family/adapter integration run passes all 81 tests. The two other failures reproduce independently on exact unchanged base `29b7d343b2a5c68e615390ca90186220becadd2c`: Bun session test-runner SIGKILL (cause unproven), and a Bash bad-interpreter stderr line-number mismatch. No existing CLI test/gate was relaxed. Final CI uses its pinned Node 22.17.1 environment.
- Independent review also strengthened syscall evidence: the decoder requires terminal trace records for the complete observed producer/thread lifetime, then compares the one native request/response with host hooks and model bytes. Its claim is one MCP call to that producer, not an enumeration of all broker traffic. Producer-internal reads/writes remain native behavior.
- Draft PR: [#192](https://github.com/gustavomhss/HuGR-Lean/pull/192). Stop for review before any merge or publication.

## Installed candidate and validation checkpoint

The installed candidate at `8d0f2c2b50352db3aa0fb166cf1854cbf5ebd8c6` passed all eight native OpenCode cases in local **transport-only** mode. Each case recorded one completed native tool result and two fixture-model HTTP requests. The exact after-hook text reached the next request. Four positive cases passed independent reconstruction; all four no-gain/disabled controls were exact. This local run does not attest native syscall counts or argv: its report intentionally records `syscallTrace: false` and `nativeToolCalls: null`.

| Installed case | Before bytes | After / next-model bytes |
| --- | ---: | ---: |
| Search difference | 5,685 | 1,913 |
| Search limited | 1,542 | 1,079 |
| Search no-gain | 154 | 154 |
| Search disabled | 5,685 | 5,685 |
| Copy versions | 31,214 | 15,916 |
| Copy partial failure | 5,449 | 3,348 |
| Copy no-gain | 1,409 | 1,409 |
| Copy disabled | 31,214 | 31,214 |

The [complete transport report](../../../fixtures/observed-output/native-host/installed-transport-only/report.json) is retained unchanged with SHA-256 `94f1a74ad715522d7991551c715fb11251bf2f96ab8ec578d9cab920493d8f49`. Its installed tarball SHA-256 is `07a594fc78c46c33de6db04dbe7b5421d4fd7683b778339dec19ceaf7557ee4a`. Selected actual bytes are committed alongside it: [search before](../../../fixtures/observed-output/native-host/installed-transport-only/search-difference.before.txt), [search after](../../../fixtures/observed-output/native-host/installed-transport-only/search-difference.after.txt), [copy before](../../../fixtures/observed-output/native-host/installed-transport-only/copy-versions.before.txt), [copy after](../../../fixtures/observed-output/native-host/installed-transport-only/copy-versions.after.txt). The saved after files also matched the independently saved next-model files exactly. Fresh producer timestamps, topic names and destination offsets can change these sizes from the frozen corpus; the report hashes identify this run's actual bytes.

All ten synthetic local resource cases passed. The [local validation record](LOCAL-VALIDATION.md) retains the full measurement report, its missing runtime SHA field, exact tree comparison, initial full-suite failures, focused repair and unchanged-base CLI reproduction. The offline utility preparer also completed 34 immutable requests / 40 logical cells without any provider call. None of these is a real-model utility pass.

House's focused re-review closed the complete-lifetime finding: missing producer or child-thread terminal records are rejected; complete normal and signal-terminated lifetimes are accepted and recorded. Actual full syscall proof remains a CI requirement.

The first [exact-head CI run](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47489664314) at `8d0f2c2` passed the frozen checksums and 38 focused family/adapter tests, then its new native job failed before producer invocation because the runner lacked `rg`. The workflow now installs `ripgrep` with `strace`; no test or proof gate was relaxed. The [failed job artifact](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47489664314/artifacts/15920495032) preserves the attempt. A subsequent run must validate the final published SHA; the final PR receipt records that exact run separately.

The [second CI run](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47490318918) reached the real traced producer and exposed an overly strict proof-envelope comparison: OpenCode's native `tools/call` includes `_meta: { progressToken: 2 }` beside the unchanged name/arguments. The [retained artifact](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47490318918/artifacts/15920630642) contains the full native trace and host report. The decoder now separately recognizes only the observed optional progress metadata tied to the request ID, records it, and still requires exact tool name/arguments, packet equality, one call and complete termination evidence. This correction affects proof instrumentation only.

### Native observer lifecycle correction

[CI run 151](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47491155284) at
`c5675e110058659e60fd69d8b75601cd6f8884d2` passed the full existing matrix:
Linux 2,146 passed / 2 skipped, macOS 2,148 passed / 1 skipped, and Windows
2,068 passed / 76 skipped; all had zero failures. The new native job remained
failed. Its first attempt passed five cases before rejecting an unfinished
teardown trace in `copy-partial`. One bounded same-SHA native-only retry passed
six cases, including `copy-partial`, then rejected an unfinished stdin read in
`copy-no-gain`. These are failed attempts, not an eight-case native pass.

Both artifacts are retained separately:

| Attempt | Artifact | ZIP SHA-256 |
| --- | --- | --- |
| 1 | [15920433222](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47491155284/artifacts/15920433222) | `c920b7fed578de42119c1352917dd76c74289675215642c6307967f960afb099` |
| 2 | [15920917616](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47491155284/artifacts/15920917616) | `37f9f0e20eccd761a48fe4028da056f4b32977c2be906e583f03e0f7bd1a809e` |

The trace records OpenCode sending the producer `SIGTERM` before its stdin
closed, followed by `exit_group(143)` and terminal records for all producer
threads. The host helper's final process-group cleanup occurred later. The
[pinned OpenCode finalizer](https://github.com/anomalyco/opencode/blob/02546dfc2e4515a4f90aaf9ceb3890df2ac2b479/packages/opencode/src/mcp/index.ts)
first signals descendants of the MCP transport PID, then closes the client.
Running strace as the producer's parent had inserted the producer into that
descendant list. The
[pinned producer](https://github.com/denizgursoy/kafka-mcp/blob/0988c0c220d909d40643632ef875c4a568a0f089/cmd/server/main.go)
supports normal stdin EOF and closes its Kafka clients on return.

The proof now uses strace's [documented](https://github.com/strace/strace/blob/v6.8/doc/strace.1.in)
`--daemonize=pgroup` mode: the original
producer remains OpenCode's direct child, while the observer runs in a separate
process group. The latter also protects the observer's final flush from the
existing host helper's group cleanup. Producer argv, tool arguments, syscall
selection and all eight cases stay unchanged. No syscall-status filter or
decoder exception is added; unresolved/unknown traces and missing terminal
records still fail. This corrects the process topology introduced by the
observer, and requires a fresh exact-head CI result before it is considered
validated. The final SHA/run/artifact receipt belongs in [PR #192](https://github.com/gustavomhss/HuGR-Lean/pull/192).
