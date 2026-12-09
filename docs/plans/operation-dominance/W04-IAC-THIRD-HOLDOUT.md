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
