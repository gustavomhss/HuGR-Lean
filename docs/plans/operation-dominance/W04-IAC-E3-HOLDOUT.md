# W04 — independent E3 event qualification

Status: CONTRACT_FROZEN before new capture. The previous E3 correction was
informed by its first failed holdout. This packet evaluates unchanged E1
(b8cd177c7a1f543d282f62579e307f2fe1078535), E2 (c700b18d8f48f38ea9d08677586afceb9c88c573)
and E3 (487f5c5873d7d3d3e82d186fa9f2ff1d69bfa9dd). Fixed first-profitable
E1/E2/E3 policy; exact inverse and byte/token savings required. Do not
change the codecs after seeing this cohort. No per-case historical winner.

Same Terraform 1.11.4 and OpenTofu 1.9.1 verified release and binary pins;
Linux, disposable local state, local modules, built-in terraform_data only,
no downloaded providers/remote backend/external infrastructure/credentials.
Only baseline setup applied. Changed plans never applied.

| Scenario | Before/after | Update | Replace | Delete | Create | No-op |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| mixed-index | 38/38 | 11 | 6 | 5 | 5 | 16 |
| module-keys | 42/42 | 12 | 6 | 6 | 6 | 18 |
| output-only | 1/1 | 0 | 0 | 0 | 0 | 1 |

Mixed-index combines 18 count-addressed instances (16 after) and 20 keyed
instances (22 after). Module-keys uses three for_each local modules, each
with 14 keyed records, module keys with spaces and Unicode. Distinct
heterogeneous public fixture data and new addresses from all earlier
cohorts. In each scenario, actual root output changes: two updates (one
sensitive), two creations, two deletions and two unchanged outputs (one
sensitive). Include object/array/scalar output values, no secret data.
Output-only is a predeclared preservation control, not eligible.
One actual invalid-reference plan in the mixed-index workspace per engine.
Capture each successful plan -json -out=change.plan and saved-plan
show -json once; saved documents are oracle-only. Total: 14 native
captures, eight scored event observations (four eligible, four controls).
No reruns to recover. Independent fixture truth, saved-plan resource
actions/input/trigger values/output actions/sensitivity, native ordered
event metadata and exact original bytes. Keep native spelling noop versus
saved-plan no-op. Preserve the literal full outputs record. State hashes
must not change during planning.

Measure frozen arms, full view costs using pinned o200k_base tokenizer,
and policy separately by engine/scenario and eligible/global totals.
Pass preservation only if every capture and oracle is reconciled, exact
inverse, no invalid replacement, both output-only and error controls
unchanged. Floor 40%, target 70–90% per eligible scenario and engine.
This is a newly designed controlled corpus, not real cloud usage or an
external reviewer. No runtime, model utility, release or merge claim.
