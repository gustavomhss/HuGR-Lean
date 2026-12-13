# Operation Dominance — bounded December closeout

## Owner direction and completion boundary

On 12 December 2026 the owner asked what remained to finish the whole campaign.
The lead distinguished completed product deliveries, two unintegrated research
families, a completed SQL study on HOLD, and the larger W00–W09 expansion plan.
The owner then directed continuation and faster completion after the proposed
bounded closeout: readable test reports, a finite IaC operation, formal SQL
disposition, integrated qualification and publication.

Integration started from `fc5f8ef87497d207f5458a29c9f3e93afc1b9744`, including
the concurrent #260 setup/uninstall documentation hygiene. GraphQL #254 is
published in the frozen v0.9.0 archive. Deployment #257, ReplicaSet #258 and
Node #259 were integrated after that cut and are included in the separately
qualified and published 0.10.1 archive.

This file is the finite delivery ledger. The [original roadmap](https://github.com/gustavomhss/HuGR-Lean/blob/b7449dba8f26777b57cdf47983413cfa7627a1e4/docs/plans/OPERATION-DOMINANCE.md)
and [foundation evidence](https://github.com/gustavomhss/HuGR-Lean/blob/32bbcc5776e3f3764d12ee0beeea7a09b2cb5d7c/docs/plans/operation-dominance/W00-FOUNDATION.md)
remain historical sources; this closeout does not claim every candidate in
those broad waves has been implemented.

## Finite work ledger

| Item | Current state | Completion evidence |
| --- | --- | --- |
| Readable structured test reports | Integrated by #261 from #241 retained captures | Finite runner/command/source matrix, original diagnostic/retry/skip preservation, installed capture and exact raw recovery passed |
| Readable completed IaC plan events | Integrated by #261 from #242 retained captures | Finite Terraform/OpenTofu event grammar, address/action/reason/order evidence, installed capture and exact raw recovery passed |
| SQL research #243 | Archived unmerged on 12 December 2026 | Unchanged head `fa77d868ca8c44add9fc87fe32abb28e778ecea1`, historical HOLD decision and receipts preserved; no SQL runtime route promoted |
| Integrated delivery | Completed in merge `23329b9890beb21ecde10a4a35831fb016bfa965` | Focused Linux CI and documentation CI passed; installed replay, native refusal, recovery and mutation controls passed; merged tree `b342287116203644ac8082e36d9df9e182bf7f02` |
| Publication | Completed — v0.10.1 | Canonical release gates, one closed archive, exact npm byte readback and GitHub Release receipt below |
| Reduction acceptance for the two readable report families | **Open — below the reasserted 70% floor** | Tests: 46.06%; IaC: 55.93% in UTF-8 bytes, including recovery footer; no token reduction acceptance established |

[PR #261](https://github.com/gustavomhss/HuGR-Lean/pull/261) completed integration.
[Linux CI 49031304707, attempt 1](https://github.com/gustavomhss/HuGR-Lean/actions/runs/49031304707/attempts/1)
passed 243 + 1 checks with zero skips and four mutation controls. The combined
installed replay reconciled all 44 retained captures, 111 invocations and 28
original recalls. [Documentation CI 49031360159](https://github.com/gustavomhss/HuGR-Lean/actions/runs/49031360159)
also passed.

The retained [evidence artifact 16641321089](https://github.com/gustavomhss/HuGR-Lean/actions/runs/49031304707/artifacts/16641321089)
has SHA-256 `c9bbda079835f4cb027732341c08d212aa47b30453229e607937e5f992e9cc91`.
The ordinary installed-proof tarball has SHA-256
`96cacc4c1424e8e20e5d66d5632ca0edd7820ec38ea7506b754b4a22a5e30428`.
This is the normal pack/install proof archive, **not the closed release archive**.
Integration and publication have separate artifact identities. The completed
0.10.1 release and byte-readback receipt is recorded below.

The profile workers use separate worktrees and own separate source/CLI/test and
fixture paths. The lead owns selector composition, package proof, this ledger,
documentation, integration and release. The independent reviewer owns no production source
files and checks contracts, code and retained evidence; it supplies the separate
source oracle, which the lead reviews before the installed proof. This permits parallel
implementation without overlapping process-boundary changes.

## Product acceptance

Use the current [PLAN](../../../PLAN.md): remove routine noise, preserve original
diagnostic details and keep full or partial raw access normal. The earlier
version of this ledger incorrectly removed the percentage floor from completion
criteria. The owner reasserted the 70% floor after the published reductions were
reported. Reduction acceptance therefore remains open as recorded below.
An exception for an individual diagnostic-heavy or small output is not a general
waiver for a cohort. A perfect model answer score or a new provider trial is not
required merely to correct this status. Existing historical measurements retain
their original protocol, metric and candidate identity.

### Reduction acceptance correction

Recounting the unchanged original inputs and final stdout files in the
[0.10.1 installed-report artifact](https://github.com/gustavomhss/HuGR-Lean/actions/runs/49035463340/artifacts/16643282909)
gives the following results. The case set is every `expected: "summary"` entry
in the retained test-report and IaC manifests. Each displayed byte count includes
the recovery footer; reductions are `1 - sum(displayed bytes) / sum(input bytes)`.

| Published presentation | Summary cases | Original UTF-8 bytes | Displayed UTF-8 bytes | Weighted byte reduction | Cases reaching 70% |
| --- | ---: | ---: | ---: | ---: | ---: |
| Test reports | 5 | 358,346 | 193,287 | 46.06% | 0 / 5 |
| IaC plan events | 18 | 211,690 | 93,294 | 55.93% | 0 / 18 |

These figures fail a 70% byte target. They are not token measurements and do not
prove the historical weighted-token gates. The current result cannot be called
performance acceptance on either basis. Native controls remain in the manifests
but are not added to these summarized-case totals, and no cases were dropped
from either summarized cohort to improve the percentages.

The functional, preservation, recovery and publication receipts below remain
valid. They do not close the outstanding reduction work. Improving the readable
presentation must preserve diagnostic evidence and ordinary raw access; changing
the denominator, silently excluding weak cases or declaring another general
floor waiver does not resolve this item.

### 0.10.2 reduction correction candidate

The [correction measurements](../../benchmark/READABLE-REPORTS-REDUCTION.md)
retain the same five test sources and eighteen IaC sources. Local rendering and
independent source review give 70.44% and 71.79% in bytes respectively, including
the complete recovery footer. Both diagnostic-heavy test cases remain in the
denominator and are reported individually; the additional newly summarized
Vitest-small case is reported separately.

The installed package proof now enforces the floor and a strict majority of
cases reaching it, using fixed source IDs, lengths and hashes. Preservation,
native refusal and exact original recall remain separate requirements. The
source correction still requires installed CI and its own versioned archive
qualification/publication; local renderings do not close that boundary.

The existing configured Linux Bash complete-document capture remains the
transport authority. Keep executable/argv, environment, cwd, invocation count,
stdin/stdout/stderr, descriptors, exit status, signals and cancellation intact.
Do not broaden the existing successful-exit and empty-stderr admission. Pipes,
files, unsupported commands, uncertain/incomplete source and storage failures
keep the original. The pure profiles perform no process, filesystem or network
I/O. CLI publication requires verified default raw storage and a complete view
including its recovery receipt that is smaller than the source.

For tests, a final passing status is insufficient to discard retry/flaky,
skip/todo, reason, failure or diagnostic evidence. Preserve the source evidence
and its test/file association or retain the original report. For IaC, preserve
address/action/replacement/reason relationships, original timestamps and order,
native counts and metadata tails. Unknown events remain literal and associated
or the summary is refused. Completed event captures do not establish a live
streaming contract, generic Terraform support, or state/saved-plan support.

Reuse the archived captures and their exact bytes, hashes, producer identities
and native outcomes. Independent source oracles, focused refusal/preservation
tests and a small set of meaningful killed/restored mutations protect the new
behavior. One ordinary installed package proof reconciles every invocation,
stream and promised recall, including failure, storage and cancellation cases.
The completed Linux run and retained artifact above record that integration proof.

## Research disposition and future expansion

The [SQL decision](https://github.com/gustavomhss/HuGR-Lean/blob/fa77d868ca8c44add9fc87fe32abb28e778ecea1/docs/plans/operation-dominance/W05-SQLITE-DECISION.md)
closed the tested research candidates on HOLD. [PR #243](https://github.com/gustavomhss/HuGR-Lean/pull/243)
is archived, preserving every negative/incomplete result and the exact recovery
work. Another round of minor encodings or the same model matrices is not part
of this closeout. A future SQL operation needs a separate useful product case.

Historical research PRs [#238](https://github.com/gustavomhss/HuGR-Lean/pull/238),
[#239](https://github.com/gustavomhss/HuGR-Lean/pull/239),
[#241](https://github.com/gustavomhss/HuGR-Lean/pull/241) and
[#242](https://github.com/gustavomhss/HuGR-Lean/pull/242) are also archived unmerged,
preserving their heads and evidence. Their closure does not merge the historical
encoders or overwrite their results; the readable delivery is #261.

Remaining Git/search/filesystem and ecosystem candidates, IaC state/saved plans,
additional infrastructure/data operations, W06 observability, W08 browser and
streaming, broad W07 host compatibility and W09 competitor measurement remain
future expansion. They are not silently counted as delivered or added as new
gates for the two completed finite operations. No claims transfer from other
campaigns' research results into this release.

The delivery PR records candidate, CI, artifact and merge identities;
the release ledger records the final archive and publication readback. A merged
source is complete integration evidence, while the release receipt establishes
what users can actually install from the published version.

## Published 0.10.1

The [canonical release run 49035463340](https://github.com/gustavomhss/HuGR-Lean/actions/runs/49035463340)
qualified and published source `9783beef56602a31e0baa075327457d492039c28`. The closed
`hugr-lean-0.10.1.tgz` contains 421 files and 436,454 bytes, SHA-256
`93aec43106665125cec1ed14ae2070276c44957ebbb06a278033da056c5d2f5a`. The supplied-archive proof
reconciled 44 retained captures, 111 invocations and 28 exact recalls on these
bytes. The initial registry readback returned E404 and GitHub Release creation
was skipped in that run. The [readback-only recovery 49037465929](https://github.com/gustavomhss/HuGR-Lean/actions/runs/49037465929)
verified identical npm bytes and created [GitHub Release](https://github.com/gustavomhss/HuGR-Lean/releases/tag/v0.10.1)
without republishing, rebuilding or moving the tag.
[Complete archive identity](../../DISTRIBUTION.md#published-0101--artifact-identity).

[PR #263](https://github.com/gustavomhss/HuGR-Lean/pull/263) corrected only the
developer preservation probe's file target and prepared 0.10.1. The production
report code from #261 is unchanged. Its [documentation CI 49035215432](https://github.com/gustavomhss/HuGR-Lean/actions/runs/49035215432)
passed before integration. The failed, unpublished 0.10.0 tag and archive remain
in the [historical record](../../DISTRIBUTION.md#unpublished-0100--blocked-before-publication);
no tag was moved and no failed gate was counted as successful.

Integration and publication are complete; reduction acceptance for the two
readable report families remains open. The future expansion listed above remains
separate, and archived research is preserved rather than counted as delivered.
