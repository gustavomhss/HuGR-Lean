# W04-B — E2 independent output lifecycle qualification

Status: CONTRACT_FROZEN before any new native captures. E1 at
b8cd177c7a1f543d282f62579e307f2fe1078535 and E2 at
c700b18d8f48f38ea9d08677586afceb9c88c573 remain unchanged. Fixed E1-first,
E2-fallback policy: use only when exact inverse passes and full view improves
both actual local tokens and bytes. Retain original otherwise.

Use the same pinned Terraform 1.11.4 and OpenTofu 1.9.1 official release ZIP
and binary hashes from the earlier campaigns. Linux, isolated temporary
HOME/CLI config/local state, built-in terraform_data only. No remote provider,
backend, credentials, external resource or provisioner. Only baseline apply
is setup; changed plan is never applied.

New workloads, each per engine:

| Scenario | Before / after resources | Update | Replace | Delete | Create | No-op |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| lifecycle | 28 / 28 | 12 | 4 | 4 | 4 | 8 |
| output-only | 1 / 1 | 0 | 0 | 0 | 0 | 1 |

Lifecycle mixes literal root resource names and keyed local resources,
new fixture payloads and UTF-8 keys. Outputs have distinct actual create,
update, delete, and unchanged cases with synthetic sensitivity markers.
Output-only has the same output lifecycle but no resource changes and
is a preservation control, not eligible. One actual invalid-reference
plan diagnostic per engine is another native control. In each successful
scenario capture exactly one completed plan -json -out=change.plan and
one show -json change.plan as independent saved-plan oracle. Four plan
documents are verification artifacts only, not event compression samples.
Six event observations total, two eligible and four controls. Verify exact
resource actions, count summary and actual native output metadata against
saved plan output_changes and independently generated fixture truth.
Unchanged outputs may be omitted from the native outputs event; never
infer a record that was not emitted. Verify actual state hash unchanged
after planning. Preserve all captures, errors and nonzero exits.

Report E1/E2 separately and fixed effective policy, per-engine and global
token/byte accounting including all controls, full literal output event and
headings. No model/provider calls. Acceptance: all captures accounted for,
exact byte recovery, no invalid replacement, 40% minimum and 70–90% target
for the eligible lifecycle cohort, zero savings for native controls.
No new production route, customer/real-cloud or model-utility claim.
This is a newly designed controlled workload, not an external reviewer.


## First capture attempt and oracle correction

Run [48223140056](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48223140056)
at `62ab60ae0a28c0be0581d86edaf6e235f94440b3` failed the capture oracle.
Artifact 16247055631 (ZIP SHA-256
`2758c7f0de31b432d3465043ad6c640b69c1c55e7b3913c898258821b52d294c`)
retains all eight captured events/saved-plan documents and four explicit
oracle failures. Both engines emit `noop` in output-event metadata, while
saved-plan output_changes uses `["no-op"]`. Verified this independently
against the retained bytes for both scenarios and both engines. The
failure prevented the diagnostic controls and final state checks. No
successful qualification is claimed for that run.

Correct the capture and scoring oracles to compare those two format-specific
spellings while preserving the native lexeme. Rerun the frozen workload
exactly as specified, including state checks and diagnostics. Keep E1/E2
unchanged and report their results. In addition, E3 is a separately labeled
development correction: the E2 grammar with one added literal output action
`noop` and version marker E3. Keep E1-first, E2-second, E3-third fallback;
do not rewrite native events or saved-plan JSON. All recovery and profitability
gates remain. The E3 result on this workload is development evidence, since
the grammar was informed by the failed holdout. No production integration.


## Corrected oracle run and E3 disposition

[Run 48223436705](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48223436705)
passed at `fd341b9b5f9f722638bb462ab2f12865db8f6a4e`. E1 and E2 remained
frozen; E3 is the separately versioned development correction. All ten
native captures completed, including four saved-plan oracles. Six event
observations, zero capture or scoring errors. The local state hash was
unchanged after planning. All original outputs, including the literal
`noop` metadata, were verified against saved-plan actions and sensitivity
flags.

[Artifact 16245254856](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48223436705/artifacts/16245254856),
ZIP SHA-256 independently checked:
`c5124d3e3485c4534b301269f5bf46a12191d71a03bec4d0265e2ba0108c7d1b`.
Separate local ZIP inspection verified all ten stdout/stderr byte lengths
and SHA-256 pairs, the two reduced-view digests, and corresponding original/
recovered digest receipts. Actual recovery and oracles ran in CI.

| Engine / scope | Original tokens | E1 | E2 | E3 / fixed policy | Reduction |
| --- | ---: | ---: | ---: | ---: | ---: |
| Terraform lifecycle | 2,926 | 2,926 | 2,926 | 837 | 71.39% |
| OpenTofu lifecycle | 2,956 | 2,956 | 2,956 | 849 | 71.28% |
| Eligible total | 5,882 | 5,882 | 5,882 | 1,686 | 71.34% |
| Global incl. controls | 6,869 | 6,869 | 6,869 | 2,673 | 61.09% |

Both frozen E1 and E2 refuse the new lifecycle grammar: 0% on the eligible
cohort, FAIL. E3 recovers those cases exactly and reaches the target on the
now-known development corpus. Both output-only and both invalid-reference
diagnostic controls remain native. All stderr streams were empty. The four
saved-plan documents are oracle artifacts only, not event compression samples.

The failed original attempt remains preserved. E3 is not independently
qualified by this correction; require a distinct previously unseen
lifecycle/grammar holdout before promotion. No producer/runtime registration,
shared tokenizer change, dependency change, merge or release.
