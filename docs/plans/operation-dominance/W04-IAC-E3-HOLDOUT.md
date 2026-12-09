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


## Independent E3 result

[Run 48225032490](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48225032490)
passed at `165b260ceb64ab8d0c5ef69ad17a962614616259`. All 14 original
captures (including six saved-plan oracles), eight scored event observations,
zero capture/scoring errors. Original product tree, E1/E2/E3 sources and
binary identities verified. [Artifact 16248275109](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48225032490/artifacts/16248275109),
ZIP SHA-256 independently verified:
`c27f28c26a6f4882d23dcccc4fd0c407b2d3c8418e6c6443a65993d28f5611f3`.
Independent local ZIP inspection reconciled all 14 stdout/stderr byte
lengths and SHA-256 pairs, all four reduced-view hashes, exact original/
recovered digest receipts and unchanged control token counts. Actual inverse,
saved-plan, fixture and state immutability oracles ran in CI.

| Cohort | Original tokens | Effective E1/E2/E3 | Reduction |
| --- | ---: | ---: | ---: |
| Terraform mixed-index | 3,479 | 965 | 72.26% |
| OpenTofu mixed-index | 3,512 | 948 | 73.01% |
| Terraform module-keys | 4,835 | 1,075 | 77.77% |
| OpenTofu module-keys | 4,871 | 1,119 | 77.03% |
| All eligible | 16,697 | 4,107 | 75.40% |
| All including four native controls | 17,798 | 5,208 | 70.74% |

Terraform eligible 75.46%, OpenTofu eligible 75.34%. All stderr empty.
The four eligible views select E3; frozen E1/E2 refuse the noop metadata.
Both mixed-index captures retain 27 typed planned changes each; both
module-key captures retain 30 each. Every complete literal outputs event
contains two updates, two creations, two deletions and two noop records
with the correct sensitivity flags. Two output-only and two error controls
remain native. E3 passes the independent numerical and preservation gates
in this controlled cohort. No claim of external/provider/cloud coverage,
model utility, installed process behavior or shipped feature.

Next: consolidate the three research encoders into one isolated typed,
version-aware candidate preserving every archived accepted view byte for
byte. Retain all historical artifacts and fallbacks. Do not touch the
shared tokenizer/process integration owned by #237 until lead review.
