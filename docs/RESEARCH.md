# Research and pending capabilities

Status at delivery baseline [e89aa080](https://github.com/gustavomhss/HuGR-Lean/commit/e89aa0802033b036be73824b89c139dc35fe47c0), 2026-12-07. **Merged research is not enabled product functionality.** This index is a status overlay over preserved historical reports. It neither changes admission policy nor opens a new model campaign.

## GitHub Actions matrix logs

[PR #193](https://github.com/gustavomhss/HuGR-Lean/pull/193) and its integration successor [#217](https://github.com/gustavomhss/HuGR-Lean/pull/217) remain pending at this snapshot, independent of the merged Kubernetes extension. Proposed use after global activation:

```sh
gh run view RUN_ID --log
gh run view RUN_ID --log-failed
```

The candidate compares job/step evidence, shares repeated text, and offers full original recovery. See the [branch contract](https://github.com/gustavomhss/HuGR-Lean/blob/3a52f67aec44a631487a3a0b8b814c6e0f953fbb/docs/GH-ACTIONS-LOGS-BRIEF.md) for supported flags, exact boundaries and `UNKNOWN STEP` handling; [research benchmark](https://github.com/gustavomhss/HuGR-Lean/blob/3a52f67aec44a631487a3a0b8b814c6e0f953fbb/docs/benchmark/gh-actions-matrix-logs.md) for same-input replay. The four original offline measurements were 65.4%, 57.6%, 56.1% and 41.8% local token reduction, not the current candidate's complete model-workflow results.

The historical head 3a52f67 has a failed strict aggregate [47907258706/1](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47907258706/attempts/1), despite 2,524/2,524 deterministic tests and 19/19 detected/restored mutations; native delivery passed but the current model answer was rejected and named source unavailable. The separately proposed [review workflow](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47912386501/attempts/1) authenticated archived successes and rejected eight altered-evidence controls; it does not change the current strict gate. [Review proposal](https://github.com/gustavomhss/HuGR-Lean/blob/e207412a71e215e5bffe23019f1d3e85fc9ac42b/docs/evidence/gh-actions-logs/review-admission/README.md). No merge, release or product activation claim. A policy change requires explicit approval and its own qualification.

The prior integration candidate `24561f42` passed the [deterministic integration gate](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47923373227), including both test partitions, build, installation, native process proofs and 19/19 mutations. Its [public-source run](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47923900262) recovered all eight observed logs byte-exactly but failed the named-source prerequisite; `UNKNOWN STEP` remains literal. The integrated executable differs from the previously reconciled package. Historical harness receipts cannot substitute for new qualification under the approved equivalence rule. The next candidate incorporates the feature ledger and architecture guard from #219 without promoting the route. See [integration evidence](evidence/gh-actions-logs/integration-20261207/README.md).

## Kafka and multi-hop

The reversible Kafka search and copy-batch representations preserve occurrence addresses, payloads, headers and provenance under a bounded grammar. Identical payloads in different partitions/offsets remain different records. Multi-hop copy receipts preserve source/destination, errors, preview/applied state and earlier provenance. The independent [search oracle](../tests/helpers/kafka-search-oracle.ts) and [copy oracle](../tests/helpers/kafka-copy-oracle.ts) verify reconstruction, not model comprehension.

Actual captured examples and schema boundaries: [Kafka qualification](plans/observed-output/qualification/kafka.md), [multi-hop qualification](plans/observed-output/qualification/multihop.md), [native fixture sources](../fixtures/observed-output/kafka/SOURCES.md), [multi-hop fixture sources](../fixtures/observed-output/multihop/SOURCES.md), [execution ledger](plans/observed-output/EVIDENCE.md).

Both experimental reducers are intentionally absent from the [default registry](../src/core/automatic-registry.ts); only explicit research injection exercises them. Existing generic automatic behavior remains independent. [PR #202](https://github.com/gustavomhss/HuGR-Lean/pull/202) integrated this boundary without activation. The final Kubernetes CI also verified the actual HOLD controls preserve the original product packets.

| Research gate | Result |
| --- | --- |
| P10 (#202) | 29.108% complete-token reduction; critical correctness failed: HOLD |
| P11/P12 (#202, #203, #204) | STOP/incomplete; unobserved usage and outcomes not assigned zero |
| P13 [#205](https://github.com/gustavomhss/HuGR-Lean/pull/205) | 23.741603% / 22.633830% complete tokens (current/explicit contracts); both HOLD |
| Named fields [#206](https://github.com/gustavomhss/HuGR-Lean/pull/206) | 38.05% / 36.76% local input reductions; complete actual-output unobserved, HOLD |
| JSON packing [#207](https://github.com/gustavomhss/HuGR-Lean/pull/207) | 42.395958% / 39.215336% complete savings; both fail semantics, explicit also below 40%; HOLD |
| Readable packing [#208](https://github.com/gustavomhss/HuGR-Lean/pull/208) | First native SSE timeout, no Pack answer or complete usage: HOLD_INCOMPLETE |
| Nominal contract [#209](https://github.com/gustavomhss/HuGR-Lean/pull/209) | 14 complete responses then timeout; semantic failures and unknown complete totals: HOLD_INCOMPLETE |

Original protocols, failures, frozen sources, reviewer decisions and accounting remain authoritative. A lossless inverse, synthetic loopback test or local input estimate is not acceptance of a real model workflow. The prospective complete-token floor is 40%, target 70–90%, conditional on semantic integrity.

## Complete-request and Git context compression

These experiments target the complete serialized request rather than only one tool result. They are not the shipped shell collector or the public core API; no global fetch replacement or new production gateway is claimed.

| Study | Retained evidence and status |
| --- | --- |
| [#210](https://github.com/gustavomhss/HuGR-Lean/pull/210) | Seven owned-loopback requests: 49.2769% wire-byte and 44.6130% local complete rendered input-token reduction; 69.3347% tool-result text tokens, 7/7 exact restoration. No external inference or actual output accounting. HOLD. |
| [#212](https://github.com/gustavomhss/HuGR-Lean/pull/212) | Guarded provider-fetch boundary; exact native OpenCode receipts, 25 focused tests and independent audit. Marker itself adds bytes, no compression claim. HOLD. |
| [#211](https://github.com/gustavomhss/HuGR-Lean/pull/211) | Layered Git anchor composition: 393,503 → 136,365 local input tokens (65.3459%), 9/9 exact restorations; prior STOP/model evidence separate. New anchor syntax not sent to model. HOLD_INCOMPLETE. |
| [#213](https://github.com/gustavomhss/HuGR-Lean/pull/213) | Guarded composition with eight real Git executions, nine actual local requests, 1,056,678 → 378,143 wire bytes (64.214%), nine exact independent reconstructions; no external inference. Research only. |
| [#214](https://github.com/gustavomhss/HuGR-Lean/pull/214), [#216](https://github.com/gustavomhss/HuGR-Lean/pull/216) | Completed offline matched freeze and runner/audit preparation; integrated and superseded by #218. |
| [#218](https://github.com/gustavomhss/HuGR-Lean/pull/218) | **Research PASS**: 18/18 actual receipts, 357,662 → 100,524 input+output tokens (71.8941% saved), 288/288 facts, nine textually identical paired answers. No production activation. |

[Guarded Git integration design](plans/observed-output/GIT-GUARDED-INTEGRATION.md) links the actual scope, receipt/lease checks and proof. The complete original versus receiver files and hashes are in [#213's exact-head CI](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47905397615) and its retained artifact [16097554576](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47905397615/artifacts/16097554576). The earlier 65.35% local input and 64.214% wire-byte figures remain historical measurements. The subsequent actual [terminal study](plans/observed-output/GIT-GUARDED-MATCHED-RESULTS.md) passed the 40% floor and 70–90% target for its frozen synthetic fixed-history Git replay on Nemotron 3 Ultra. Lead review was owner-authorized, not independent agents. All original ZIPs and executed source snapshots are [retained](../fixtures/observed-output/git-guarded-matched/20261207/). This closes that bounded campaign, not production activation, an autonomous agent loop or a universal quality claim. The earlier Kafka and event HOLD/STOP decisions remain unchanged.

## CDP, WebSocket and SSE events

Browser accessibility snapshots and bounded CDP AX nodes already have separate automatic views (see [coverage](COVERAGE.md#automatic-native-views)). Continuous network/event streaming, WebSocket/SSE lifecycle and CDP event compaction are not enabled: the observed completed-result boundary did not supply the needed faithful event/lifecycle data. See [observed-output research](plans/observed-output/EVIDENCE.md) and [PR #192](https://github.com/gustavomhss/HuGR-Lean/pull/192). Do not confuse a snapshot view with an event reducer.

## Historical Kubernetes alternatives

Describe-text research, v1 JSON prototypes and earlier K3 campaigns remain recorded in the [pod contract](KUBECTL-PODS-BRIEF.md) and [historical gate](benchmark/kubectl-pods-native-gate-2026-12-06.md). Describe remains native; v1 decoding does not enable v1 reduction. Only the v2 bounded native route was integrated in [PR #195](https://github.com/gustavomhss/HuGR-Lean/pull/195). Its measured evidence and qualifications are in the [extension results](benchmark/EXTENSION-RESULTS.md#kubernetes-pod-json).

## Promotion checklist

A research feature can be listed as integrated product coverage only when its actual registry/route, exact candidate proof, scope, preservation and applicable utility gates are verified and delivery integration authorized. Published status additionally requires the actual versioned artifact and release evidence. Keep negative and incomplete experiments intact; record new decisions in a dated overlay, not by rewriting past results.
