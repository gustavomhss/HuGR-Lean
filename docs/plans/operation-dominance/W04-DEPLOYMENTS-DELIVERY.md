# W04 Deployment summary delivery — 12 December 2026

## Current scope and completion boundary

Base: `0a6865678e1b5d314089933b9a00f47ab4391d2f`, the current delivery source
after GraphQL #254 and the noise/failure/recovery corrections in #255.
This packet delivers one readable Deployment-inventory summary through the
existing generic Linux Bash capture. The terminal result is a reviewed package
integration with focused preservation checks and installed Linux evidence.
There is no new model trial, codec selection or latency-optimization campaign.

The current [product direction](../../../PLAN.md) applies: reduce routine noise,
preserve original diagnostic details and retain raw for normal investigation.
The original status object for every resource is visible verbatim. A 70–90%
reduction is a goal for sufficiently noisy cases, not a universal acceptance
gate. Prior HOLD results and measurements are not rewritten by this decision.

The [supported scope](../../KUBECTL-DEPLOYMENTS.md) defines the exact command,
source grammar, capture contract, bounds and original-output receipt.

## Campaign reconciliation

The [frozen roadmap](https://github.com/gustavomhss/HuGR-Lean/blob/b7449dba8f26777b57cdf47983413cfa7627a1e4/docs/plans/OPERATION-DOMINANCE.md)
and [W00 record](https://github.com/gustavomhss/HuGR-Lean/blob/32bbcc5776e3f3764d12ee0beeea7a09b2cb5d7c/docs/plans/operation-dominance/W00-FOUNDATION.md)
remain on #238/#239. Their v0.8.0 baseline and historical dispositions remain
valid evidence at their pins; neither draft is represented here as merged.

| Lane | Current disposition at packet start |
| --- | --- |
| W00 | Historical inventory retained; this file assigns only the current packet's paths and shared seams. |
| W01 Docker/Turbo | #237/#244/#246/#247 remain with their existing sessions. No tokenizer, worker, Docker or Turbo changes in this packet. |
| W02 | Prior path/search/patch experiments retained; no new percentage-tuning round. |
| W03 | #241 bounded encoder/inverse archival checks completed; native and utility work remains separate. #253 TAP research is separately owned. |
| W04 | #240 has an implemented, unregistered three-kind codec candidate. This packet adapts only Deployment identity/source validation into a readable summary with verified raw. ReplicaSet/Node and #242 IaC remain research. |
| W05 | GraphQL #254 merged at `81995cfe`; source tree equality and installed evidence closed that packet. SQLite #243 remains research and is not activated here. |
| Utility/product | #255 merged at `0a686567`, including failure-preserving TAP summaries, recall search and composition corrections. #248/#250/#251/#252 retain their separate historical evaluation scope. |
| W06/W08 | No new lane opened here. |
| W07/W09 | Only route-specific preservation/evidence required for this packet; no new broad compatibility or competitor campaign. |

## Implementation ownership

The profile worker owns `src/profiles/kubectl-deployments.ts` and its pure tests.
The package worker owns `scripts/kubectl-deployments-package.mjs`. The lead owns
CLI publication/admission, source fixtures, documentation, workflow and their
integration. An independent reviewer checks the final diff and evidence.
Each coding worker uses an isolated worktree.

Shared seams are limited to extracting the unchanged GH captured-shell
transport guard into `captured-shell.ts` and adding `captured-document.ts` to
select GH or Deployment reports in the existing runner and relay. Existing
GH guard conditions, reply budget and report are preserved. The asynchronous
document path owns completion, cancellation, bounded storage and fallback.
No changes to RawStore, global startup/shims, existing Pod admission, process
creation/forwarding, tokenizer or worker contracts are required.

## Donor and source provenance

All code/data donors are from this MIT repository:

- `src/profiles/kubectl-resources-json-v2.ts` and
  `src/cli/kubectl-resources-native.ts` at
  `8c7d1107a74841f9692df0dbf1a330f83f1445c6` (#240): bounded identity,
  namespace, source-number and finite command checks. Adapted to Deployment
  only. The encoded JSON body and custom inverse/recall namespace are not used.
- `src/cli/gh-actions.ts` at `0a686567`: existing Linux captured-shell
  transport guard extracted into a shared CLI helper.
- `src/cli/graphql.ts` at `0a686567`: deferred pure projection and verified
  default RawStore publication pattern, adapted to the Deployment summary.
- Existing `core/structured-json.ts` and `profiles/kubectl-pods-json-model.ts`:
  unchanged bounded parser, source spans, safe-text and member helpers.
- Nine exact real-cluster captures from commit `bb36bf0f37fa837025014a09f21a01978e568b03`,
  [run 48201784881](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48201784881),
  [artifact 16236247234](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48201784881/artifacts/16236247234).
  ZIP SHA-256: `013192a8946b1535dd59d42bdb9d8a56827c95740f63eb3080a38cacb65c07b9`.
  Source files remain byte-exact; receipts/dispositions are in the corpus manifest.

The old #240 codec's reductions and timings are historical results of that
representation, not results for this summary. Node/ReplicaSet promotion and
the original broader packet's model qualification remain separate.

## Finite verification

Require exact source-status preservation, absent/zero distinction, duplicate
and pagination refusals, command/namespace binding, verified raw publication,
and smaller complete output including its receipt. Mutation probes must catch
a weakened namespace or status-preservation rule and restore the source.

The normal npm tarball must install without overlays. Its actual CLI must show
the summary for the two archived Deployment cohorts and recover all original
bytes, preserve the seven source controls, and preserve failure/stderr,
incomplete/invalid/oversized data, shell and descriptor refusals, storage failure
and cancellation. Ordinary activation and the existing GH capture receive
explicit regression coverage. All runtime qualification runs on Linux.

No universal percentage, full-task model savings, large-cluster coverage,
release/tag/npm publication or untested native route follows from this packet.
