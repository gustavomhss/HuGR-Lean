# W04-B — Terraform and OpenTofu structured reports

Status: CONTRACT_FROZEN before capture. Research-only, stacked on #239;
no production code, registry, activation or dependency changes. Extends the
W04-B roadmap with separate observations for terraform/tofu show JSON state,
show JSON saved plan, and plan JSON event streams. These are different
operations and formats, not six shipped features.

## Producers and capture environment

Use Linux amd64 Terraform 1.11.4 and OpenTofu 1.9.1 (explicit older pinned
versions, not claims of latest versions). Download official release ZIPs
and verify published SHA-256 checksums before execution. Terraform's
release checksum is pinned to
`1ce994251c00281d6845f0f268637ba50c0005657eb3cf096b92f753b42ef4dc`.
OpenTofu's version-specific official SHA256SUMS asset is verified at capture
time; record the actual checksum and binary digest. Release checksums are
integrity evidence, not independent signature verification.
Use isolated temporary HOME, empty CLI config, local state, no remote backend,
no credentials, no user configuration, no network-dependent provider,
no provisioners, no external modules. The only provider is the built-in
`terraform_data` resource. Set checkpoint/telemetry-off variables.
Local apply is setup only: it creates built-in data records in the
disposable runner, never manages external infrastructure.

Freeze three deliberately controlled scenario shapes per engine:

| Scenario | Baseline resources | Updated | Replaced | Deleted | Created | Unchanged |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| small | 1 | 0 | 0 | 0 | 0 | 1 |
| repeated | 32 | 12 | 4 | 4 | 4 | 12 |
| varied | 24 | 8 | 3 | 3 | 3 | 10 |

Create baseline local state using `terraform_data`. Repeated uses a
homogeneous inventory record with distinct names, IDs and counts; varied
adds different kinds, labels, nested objects, optional fields and Unicode.
Generate literal JSON HCL without provider credentials or secrets. In the
modified config, updates change inputs; replacements change triggers_replace;
deletions remove records; creations add new addresses. Keep all expected
addresses and change actions in the receipt.

For each of the six engine/scenario pairs, capture exactly once:

1. `show -json` — baseline state.
2. `plan -input=false -refresh=false -lock=false -json -out=change.plan` —
   actual plan event stream for the modified config.
3. `show -json change.plan` — saved plan JSON.

18 observations, 12 eligible (repeated/varied), six small controls.
Record stdout/stderr/status, argv, bytes/digests, original manifests and
binary identities. State and saved plan must independently match the
expected exact resource address sets and actions. Verify final event-stream
summary against the same plan (replacement contributes to add and remove).
Never suppress a diagnostic, error, nonzero, partial or unrecognized stream.
Retain every native fallback in the denominator.

## Candidate representations

J1: reuse the exact JSON v2 codec at published delivery baseline
`624da70d48e601b9e602790db987ecf7e57284d3` unchanged.
T3: reuse the frozen direct table codec from W03 at
`25d8a5fb0f5f7c8324123bc757780d0ac692d17d` (blob
`ab6265841c40879de62fcf59ccaf51adf8b3edc5`). Fetch this exact research
source for the CI run only; no second production codec or dependency.
Both retain the complete original lexical JSON. The event stream may
be framed as a compact JSON array only when every native LF-delimited
record is independently valid exact JSON; removing the array framing
must reconstruct original bytes, verified by SHA-256. This is an offline
representation, not a mutation to producer stdout or its invocation.

Include readable state/plan address and action summaries or event type
counts, original SHA-256, reconstruction notation and all codec body costs
in actual o200k_base tokens using @dqbd/tiktoken@1.0.22. Complete original
fields, unknowns, sensitivity flags, IDs, order, and numeric lexemes remain
recoverable. No guessed change type, no omitted address and no claims about
secrets. Use exact original if not smaller in tokens and bytes, invalid,
unsupported or over budget. Stderr remains unchanged. Independent
source/summary oracle plus codec inverse must pass before acceptance.

Report both arms independently, per engine/operation/scenario and weighted
eligible/global including controls, combined stdout/stderr and failures.
40% floor, 70–90% target. Controlled local data is not a cloud/customer
holdout, installed native coverage or task-utility proof. No release,
merge, model calls or cloud use. Select successful families for subsequent
independent holdout, resource bounds and native transport qualification.


## First actual CLI result

[Run 48217228615](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48217228615)
passed at `a34ad9a987c8427c78140515294fd497243f081a`: 18/18 native captures,
36/36 evaluations, zero capture or reconstruction errors. The source tree,
dependency manifests and pinned T3 source gates passed.
[Artifact 16243473369](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48217228615/artifacts/16243473369),
ZIP SHA-256 independently checked:
`3c83aba2d3dbed6276d02170aa106dc6f5a094607b1f0b92c8eb9c5398c42423`.
Separate ZIP inspection verified all 18 original stdout/stderr hashes,
empty stderr, exact invocation count and exit status, and 24 archived reduced
view hashes against their CI receipts. Decoder execution was in CI.

Observed official release archive hashes:
- Terraform 1.11.4: `1ce994251c00281d6845f0f268637ba50c0005657eb3cf096b92f753b42ef4dc`.
- OpenTofu 1.9.1: `19eda43eaa45bef3e21d87c58f31a6df73e8534ea30e78619a463bdfdb889cd2`.

| Engine | Operation | Native tokens | J1 effective | J1 reduction | T3 effective | T3 reduction |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| Terraform | state | 23,543 | 7,289 | 69.04% | 11,612 | 50.68% |
| OpenTofu | state | 23,598 | 7,340 | 68.90% | 11,663 | 50.58% |
| Terraform | saved plan | 93,792 | 17,985 | 80.82% | 38,513 | 58.94% |
| OpenTofu | saved plan | 93,976 | 18,032 | 80.81% | 38,596 | 58.93% |
| Terraform | event stream | 4,521 | 4,521 | 0.00% | 2,679 | 40.74% |
| OpenTofu | event stream | 4,572 | 4,572 | 0.00% | 2,670 | 41.60% |
| All eligible | all | 244,002 | 59,739 | 75.52% | 105,733 | 56.67% |

J1 global (18 cases) 248,878 -> 62,371, 74.94%. T3 global 55.87%.
All native stderr was empty. State misses 70% on the varied shape
(64.89% / 64.86%), and T3 varied event streams miss even 40%
(34.63% / 35.80%). Do not hide these per-scenario misses behind pooling.
J1 saved-plan is a strong candidate, J1 state passes minimum, T3 event
stream is only a provisional aggregate minimum pass. No runtime promotion.

## E1 — exact native event row feasibility, frozen before replay

Use the six exact event outputs from artifact 16243473369. This is a
development replay, not a new independent holdout. Implement a separate
readable event-specific representation. Admit a planned_change row only
when the exact original canonical JSON line is reproduced from the native
timestamp, action, resource module/type/name/key/provider and optional
reason. Verify the existing native message and address relationships
literally; do not infer them from the tool's identity. Preserve absence
versus present reason and resource key types. Group exactly equal module,
provider, type and UI module values; retain the exact common timestamp
prefix and each row suffix. Emit ordered rows with explicit group index,
timestamp suffix, resource name/key, action and reason. Preserve other
complete event lines literally, including version and summary; never
compress a diagnostic/error stream. An unrecognized planned_change line
must remain literal or refuse the entire candidate. Any line whose
serialization or numeric lexeme cannot be exactly reproduced remains
literal, not normalized. No dropped event or sort. Full view includes a
concise grammar legend, original byte count and SHA-256.
An independent decoder must verify the original exact line sequence
and source digest. Count every token including definitions and literals.
Keep native on no saving; compare E1 independently with J1/T3 on the
same six reports. No streaming replacement, runtime admission or
product integration. The input is a completed offline capture only.


## E1 result — event-specific representation

[Run 48217669426](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48217669426)
passed at `b8cd177c7a1f543d282f62579e307f2fe1078535`: 6/6 original event
streams, zero errors, seven explicit controls. In addition to the initial
capture oracle, the replay verified every planned_change address/action
against the independently generated expected plan. The reduced view retained
the exact ordered records, timestamp lexemes, resource identities, reasons,
version and final summary. Small no-change reports remained native.
[Artifact 16244096814](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48217669426/artifacts/16244096814),
ZIP SHA-256 independently verified:
`f94a3f6bffff82deaf1ad773005fca391f89692e150eec6359672a56f1535db3`.
Separate ZIP inspection verified all six original source hashes and four
reduced view hashes against the receipts. The CI performed actual decoding.

| Engine | Eligible original | J1 | T3 | E1 | E1 reduction |
| --- | ---: | ---: | ---: | ---: | ---: |
| Terraform | 4,521 | 4,521 | 2,679 | 1,350 | 70.14% |
| OpenTofu | 4,572 | 4,572 | 2,670 | 1,346 | 70.56% |
| Combined eligible | 9,093 | 9,093 | 5,349 | 2,696 | 70.35% |
| Combined global, including small controls | 9,380 | 9,380 | 5,636 | 2,983 | 68.20% |

Per-case E1 reduction: Terraform repeated 72.26%, varied 67.21%;
OpenTofu repeated 72.30%, varied 68.16%. The per-engine eligible
aggregates reach the target, but the varied shape and global totals do
not reach 70%. All four eligible cases exceed the 40% minimum.
E1 is a completed-output offline experiment, not a live streaming
interceptor. The original streams were not rerun.

Disposition: J1 remains the candidate for saved plans and state;
E1 becomes the candidate for completed plan-event streams. These choices
are format-level, not best-per-fixture selection. E1 is tuned on the
original development corpus and still needs independent module/key/provider
holdout coverage, source/utility review, bounded runtime and installed
process qualification. No production source, dependency, activation or
coverage claim changed; no merge or release.
