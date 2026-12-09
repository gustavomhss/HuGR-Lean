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
