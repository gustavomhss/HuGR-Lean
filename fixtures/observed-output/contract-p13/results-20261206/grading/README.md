# P13 independent semantic review and adjudication

The public packet in `../grading-packet/reviewer/packet.json` contains all 32 raw
answers, four original case receipts/questions/oracles, 14 delivered contexts,
and the unchanged common rubric. Its SHA-256 is
`c724c2ec6ae924a74e9c1072b37e3a3e0ab121ab05893b3eb26700ed8fd2107e`.
The `private/` mapping was withheld from both fresh semantic agents until their
own judgments were sealed. It is published here after both seals so that all
reported comparisons can be inspected.

## Original independent reviews

| Reviewer | Critical criteria correct | Whole answers correct | Full public-contract compliance | Seal SHA-256 |
|---|---:|---:|---:|---|
| House | 188 / 200 | 10 / 32 | 6 / 32 | `b070ab33345a6562e27af19fcd2d3f77130077919885162ff971c7f10237cbed` |
| Lamport | 192 / 200 | 11 / 32 | 7 / 32 | `7e8b22b9658c7336ca8a1a5b9e94fc62b93baea2de0897bbb87b0f378fa27727` |

The exact original `judgments.json`, `seal.json` and explanatory `review.md` are
under [house](house/) and [lamport](lamport/). These are AI reviewer labels. The
fresh semantic House agent is distinct from the method/raw-accounting House agent;
the fresh semantic Lamport agent is distinct from the method/integration reviewer.
Each semantic agent received no session history, costs, administrative labels or
other review. The public notation/system can reveal treatment, so blinding is
limited to those administrative details.

## Reconciliation

Both seals validated before the helper read the mapping and compared judgments.
[initial-reconciliation.json](initial-reconciliation.json) records agreement on
194/200 critical correctness judgments and 31/32 whole-answer judgments. Its seven
conflicting booleans were resolved explicitly in
[resolutions.json](resolutions.json), without changing either original review.

Five C03 delivery-scope judgments were credited in the context of the supplied
call and completed result; the stricter original reading remains visible. R29's
whole-answer judgment follows that contextual resolution. R09's split shared
revision/state group is not credited as the explicitly requested grouping. The
adjudicator was the coordinator after both seals, not another blinded grader.
Its record was written before the independent final evidence review; the latter
is preserved separately as part of final integration verification.

[reconciliation.json](reconciliation.json) retains the two reviewers' unsupported
assertions, honest unknowns, limitations and contract-compliance diagnostics
separately. Only the seven explicit semantic booleans were adjudicated. Common
critical/whole correctness does not automatically incorporate extra field-path
requirements, but an invented factual path remains an unsupported assertion.

## Decision and sensitivity

The reconciled results are 192/200 common critical criteria correct and 11/32
wholly correct answers. Because every native observation qualified and every
answer was structurally valid, qualified task credits also total 11 in this
campaign. These concepts remain separate in the ledger.

The frozen reconciliation helper deliberately retains `campaignDecision: null`
and `costsRecomputed: false`. The final use gate is applied separately in
[../decision.json](../decision.json) using complete accounting, not by rewriting
the helper output. Both Lean conditions remain HOLD.

[sensitivity.json](sensitivity.json) applies the same gate separately to each
untouched independent review; both still yield HOLD for both conditions. It also
credits R09's disputed grouping while holding other adjudications fixed: that
would remove the current Lean critical failure, but its whole-answer result
would remain worse than the comparable Native baseline. This documents the
specific sensitivity of the conclusion without claiming agreement on every
interpretation.

The helpers retain their original `protocol: 11` schemas. P13 identity, admission,
execution commit and terminal report are bound separately in
[../grading-context.json](../grading-context.json), the raw report and the final
decision. No historical grade or verdict was substituted into this campaign.
