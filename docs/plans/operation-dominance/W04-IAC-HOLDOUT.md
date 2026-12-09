# W04-B — independent indexed and nested IaC holdout

Status: CONTRACT_FROZEN before new captures. Previous [development results](W04-IAC-REPORTS.md).
Select J1 (published exact JSON v2, baseline 624da70d48e601b9e602790db987ecf7e57284d3)
for state and saved-plan documents, E1 (b8cd177c7a1f543d282f62579e307f2fe1078535)
for completed event streams. Codec bytes and grammar stay unchanged; no best-per-case
arm selection, no adjustment on these inputs. Expand the state/plan index only to
traverse native child_modules in their original order; count the complete index and
original recovery instructions exactly as before.

## Controlled local corpus

Use the same exact official Terraform 1.11.4 and OpenTofu 1.9.1 archive and binary
SHA-256 pins verified in artifact 16243473369. Linux amd64, Node 22.17.1,
o200k_base @dqbd/tiktoken@1.0.22. Use only builtin terraform_data, temporary HOME,
empty CLI config, local state and local child modules. No downloaded providers,
external infrastructure, user credentials or network-dependent resources.
Baseline apply initializes synthetic local state only; never apply the changed plan.

| Scenario | Before / after | Updates | Replacements | Deletes | Creates | Unchanged |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| indexed | 26 / 26 | 8 | 5 | 4 | 4 | 9 |
| nested | 30 / 30 | 9 | 6 | 6 | 6 | 9 |

Indexed: 12 count-addressed resources (reduce to 10), 14 for_each resources
(expand to 16 after removing two original keys and adding four). Include distinct
literal keys with spaces and Unicode. Nested: local module fleet, nested zone
module instances north/south/edge, each with ten keyed resources. Change real
inputs, replace triggers, remove/create keys, and retain unchanged instances.
New record data uses heterogeneous inventory shapes and exact Unicode/number
values, distinct from the initial development generator.

Per engine/scenario: one baseline show -json, one completed plan -json saved to
a local file, one show -json of that saved plan. 12 eligible reports.
Per engine, one additional actual invalid-reference plan -json in the indexed
workload after successful captures: expect nonzero exit and diagnostic; retain
both streams exactly. Total 14 observations including controls. Capture each
producer once, through EOF, verify stdout/stderr bytes/hash, expected exact
address/action/value sets and hierarchy, event counts and plan summary. Keep
actual nonzero/error/diagnostic outcomes rather than omitting them. State must
remain unchanged through both planning attempts.

Independent Python capture oracle and separate JS index/action oracle. Decode
all reduced representations back to exact original bytes; retain original
native order, unknowns, sensitivity flags, timestamps and keys. Frozen E1 may
fall back on indexed or nested grammar it does not recognize; include those
bytes. Report per engine/operation/scenario and eligible/global weighted totals,
including stderr and all controls. 40% floor, 70–90% target; a green CI alone
does not pass numeric gates. No runtime, model-utility or customer coverage
claim; no registration, merge or release. This cohort is a new controlled
workload, not an external independent reviewer.


## Completed frozen holdout

[Run 48218570952](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48218570952)
passed at `90660a154a403fe446cbcff66c5572351e3c1a9b`: 14/14 planned
observations, no capture or scoring errors. Both archive/binary identities
and frozen source gates passed. [Artifact 16244846549](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48218570952/artifacts/16244846549),
ZIP SHA-256 independently checked
`2b43c9d00ea2b8f67e4e55c00ff0c334b1d3f0262df683682d3758c7a3a32221`.
Independent ZIP inspection reconciled the byte lengths and SHA-256 of all
14 stdout/stderr pairs and the 12 reduced view hashes and recovery receipts.
Actual inverse and exact resource/action checks ran in CI. Both invalid
reference plans remained native, 495 tokens in total; no state mutation
occurred after baseline setup.

| Operation | Indexed | Nested | Eligible total | Terraform | OpenTofu |
| --- | ---: | ---: | ---: | ---: | ---: |
| J1 state | 30.42% | 52.53% | 42.46% | 42.53% | 42.39% |
| J1 saved plan | 63.89% | 63.82% | 63.85% | 63.85% | 63.84% |
| E1 completed events | 73.57% | 79.19% | 77.03% | 76.83% | 77.22% |

E1 passes the target in both scenarios for both engines and exactly
reconstructs indexed keys and nested resource addresses. All four E1
outputs contain every 21/27 planned_change row as typed data. J1 saved
plan reaches the minimum but misses the target; indexed state (30.50% /
30.35%) fails even the minimum. Eligible aggregate 149,385 -> 58,421
(60.89%); global with both diagnostic controls 149,880 -> 58,916 (60.69%).
All captured stderr empty. No aggregate can waive the indexed-state miss.

Disposition: preserve E1 as the independent completed-stream candidate.
Keep state and saved-plan optimization open; no J1 indexed-state promotion.
The new holdout is now a development corpus for any tuning. Next experiment:
factor the repeated ordered object schema/constant fields in the exact J1
view, especially definitions and resource rows, without changing J1 itself
or losing unique identity fields. No runtime or installed-route claim.
