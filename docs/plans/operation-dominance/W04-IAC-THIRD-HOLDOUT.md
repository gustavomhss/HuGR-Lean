# W04-B — third controlled IaC cohort

Status: CONTRACT_FROZEN before any new captures. J2 and J4 were developed
on the first two cohorts. Freeze J1 at delivery baseline
624da70d48e601b9e602790db987ecf7e57284d3; J2 at a895b928b767980b1286a3eb9e2a3b1c120288ef;
J3 inverse/J4 emitter at 17f7780cf1b6744a145e48e333e4894ed8310579; E1 at
b8cd177c7a1f543d282f62579e307f2fe1078535. No codec changes for this cohort.
Use the same full resource index and original heading for all state/plan
arms. J4's compact index is not used in the primary comparison.

## New local workloads

Same pinned Terraform 1.11.4 and OpenTofu 1.9.1 release archive/binary hashes,
Linux, isolated temporary local state, builtin terraform_data only. No cloud,
external providers, remote modules, credentials, or provisioners. Only baseline
setup is applied. Changed plans are never applied. Use distinct source files,
literal data, instance counts, keys, and resource hierarchy from both previous
cohorts. Test real dependencies, known root outputs, sensitivity markers
(only synthetic public fixture values), Unicode and optional values.

| Scenario | Baseline / desired | Update | Replace | Delete | Create | No-op |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| dependency | 31 / 31 | 8 | 5 | 3 | 3 | 15 |
| fleet | 39 / 39 | 9 | 6 | 4 | 4 | 20 |

Dependency: one root anchor plus 30 keyed resources; records depend on the
anchor, with varied record categories, nested metadata and short/long arrays.
Known root outputs identify public fixture totals and a sensitivity-marked
synthetic manifest; the outputs change after configuration edits.

Fleet: three count-addressed local modules with 12 keyed resources each and
one local anchor each, retaining actual dependencies on their anchors.
Different input shapes and Unicode/space-bearing keys. Each module has 3
updates, 2 replacements; deletions/creations distributed 2/1/1 across modules.
No root outputs for this scenario.

Each engine/scenario yields one baseline state JSON, one completed saved-plan
event stream, and one saved-plan JSON. Twelve eligible captures. Add one
actual invalid-reference plan control per engine, for 14 total observations.
Capture each command once, through EOF. Verify exact original bytes, status,
stderr, addresses, action sequence per resource, input/trigger values,
known output values/sensitivity in the documents where present, and plan
summary. Account for output-related native events if emitted; never strip
them to make E1 eligible. Both negative controls remain native and state
must remain unchanged after planning.

## Comparison

State: J2 policy (J1 + optional exact J2 factoring, with existing profitability
fallback), and independent J4 full-index policy. Saved plan: J2 policy.
Completed events: E1. Diagnostic controls: native. 18 arm observations over
14 original captures. Record J1 baseline tokens for J2 cases and report J2/J4
separately for the four state outputs. No mixed historical best-per-case
score. Every refusal counts as zero saving. Use same pinned o200k_base
tokenizer and include all visible headings and definitions. Verify original
bytes by inverse, complete index and source/receipt SHA-256 independently
of producer. A green CI does not waive the 40% floor or 70–90% target.
Record timing as exploratory, not runtime SLA. This is a newly designed
controlled corpus, not an external review, customer workload, live
cloud benchmark or model-utility qualification. No product registration,
dependency, merge or release change.


## Completed third controlled cohort

[Run 48222147950](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48222147950)
passed at `5d753655d2eb5fab452ad4257a379d17bf5def4a`: all 14 native captures,
18 arm observations, zero errors. The frozen codec and pinned binary checks
passed. [Artifact 16245686728](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48222147950/artifacts/16245686728),
ZIP SHA-256 independently verified:
`e158c014fea3a0acac6646711b3e8263fa580eb1f8810079b2602b2f9a737f2a`.
Separate ZIP inspection reconciled all 14 original stdout/stderr pairs
(length and hash), the 14 reduced view hashes, and every recovery receipt.
Actual inverses and value/action/dependency/output oracles ran in CI.

| Operation / cohort | Native tokens | Effective tokens | Reduction |
| --- | ---: | ---: | ---: |
| J2 dependency state | 22,579 | 9,795 | 56.62% |
| J2 fleet state | 27,887 | 9,740 | 65.07% |
| J2 all state | 50,466 | 19,535 | 61.29% |
| J4 dependency state | 22,579 | 7,469 | 66.92% |
| J4 fleet state | 27,887 | 10,377 | 62.79% |
| J4 all state | 50,466 | 17,846 | 64.64% |
| J2 saved plan | 176,624 | 35,113 | 80.12% |
| E1 dependency events | 4,977 | 4,977 | 0.00% |
| E1 fleet events | 6,672 | 1,546 | 76.83% |
| E1 all events | 11,649 | 6,523 | 44.00% |
| Frozen J2/E1 eligible policy | 238,739 | 61,171 | 74.38% |
| Frozen J2/E1 global policy | 239,242 | 61,674 | 74.22% |

All original stderr streams were empty; both diagnostic controls (503 tokens)
remained native. J2 plan generalizes above target in both scenarios.
J4 improves aggregate full-index state in this cohort but loses on fleet;
both state representations miss 70%. Do not select an historical per-case
winner. E1 dependency-event refusal fails the floor and must not be obscured
by the pooled 74.38% policy result.

Independent inspection of the exact event records established the E1 refusal
reason: both dependency streams have version, 19 planned_change records,
change_summary, then one canonical native outputs event with two named output
actions and sensitive flags. E1 only admits change_summary as the final record.
Fleet streams end in change_summary and have 23 planned_change records each.
This is a conservative grammar gap, not an inverse failure. No source,
dependency or production route was changed.

## E2 output-tail correction — frozen development replay

Keep E1 unchanged. Introduce a separate E2 marker and identical row encoding
with a strictly delimited extension: exactly one canonical info-level outputs
event may follow the sole plan change_summary. The output record must have
the known native message/count relationship, module, timestamp, and a map
of named outputs containing exact boolean sensitivity and recognized action.
Retain the entire output event literally, without deriving its fields or
suppressing any event. An outputs event elsewhere, duplicate summary, unknown
trailing event, error/diagnostic, malformed output map or noncanonical JSON
must refuse E2. Use original E1 whenever admitted and profitable; only
otherwise try E2 with this one known tail. This is a predeclared per-format
fallback policy, not selection of a historical winner.

Replay all 14 successful event captures (six initial, four indexed/nested,
four third cohort) and four actual diagnostic controls from the three
archived runs. Verify raw hashes, exact prior E1 dispositions/tokens where
available, every planned_change address/action, summary and output
sensitivity/action where present, full reconstructed bytes and source
digest. Keep failed/small/unprofitable cases native. Count all notation and
literal tail content. Include negative controls for unknown/duplicate/
malformed tails and altered digest/truncation. No producer rerun or change
to saved plan/state studies. The third cohort is now development data for
E2, not a new independent E2 holdout. No production registration or merge.


## E2 output-tail replay result

[Run 48222487117](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48222487117)
passed at `c700b18d8f48f38ea9d08677586afceb9c88c573`: 18/18 observations,
ten explicit controls, zero errors. E1 source and previous E1 view hashes
were verified; previous accepted streams remain unchanged. [Artifact 16244689864](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48222487117/artifacts/16244689864),
CI-reported ZIP SHA-256
`7a195982c03e3a8ec93dddcae9a6c258a7188312f4c4f8360aac6330fd6d6fe7`.

| Cohort | Native | E1 | E1+E2 | Reduction |
| --- | ---: | ---: | ---: | ---: |
| Initial eligible | 9,093 | 2,696 | 2,696 | 70.35% |
| Indexed/nested eligible | 13,568 | 3,117 | 3,117 | 77.03% |
| Third eligible | 11,649 | 6,523 | 3,030 | 73.99% |
| Third dependency only | 4,977 | 4,977 | 1,484 | 70.18% |
| All eligible | 34,310 | 12,336 | 8,843 | 74.23% |
| All including small/diagnostic | 35,595 | 13,621 | 10,128 | 71.55% |

The two previously refused dependency streams now reduce with the complete
outputs event retained literally. All four diagnostic controls and two small
native reports remain unchanged. This is a development replay of E2, not
independent qualification of the extension. No producer rerun. The J2 and J4
state and J2 saved-plan results remain unchanged. Retain E1+E2 as a candidate
for subsequent independent/installed qualification; do not present the
extension as shipped or the replay as a new holdout.
