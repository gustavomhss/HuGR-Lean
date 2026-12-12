# Retained Terraform and OpenTofu plan-event sources

These are 32 completed native observations retained from the repository's
December 2026 W04 research campaigns: 24 successful event captures and eight
failed requests. They are archived sources replayed for the readable event
delivery, not new producer executions. All original stdout and stderr bytes are
unchanged. Empty stderr files are retained intentionally.

The producer runs used disposable Linux amd64 workspaces, local state, local
modules and the built-in `terraform_data` resource. They used no downloaded
provider, remote backend, external infrastructure or credentials. A historical
baseline apply prepared local data; the changed plans were never applied.
This corpus does not establish cloud/provider coverage or apply behavior.

## Producer identity and literal command scope

| Producer | Version | SHA-256 of captured executable |
| --- | --- | --- |
| Terraform | 1.11.4 | `268000fca5c61021c6396893d9483007ba589ad9d0aaccbd7dfa8c78bf7dbe23` |
| OpenTofu | 1.9.1 | `4992ae70229879884b7e68f456494b5e5fc6938719e0c1f724af1a88223f67ea` |

The official Linux amd64 distribution ZIP hashes recorded by those campaigns
were `1ce994251c00281d6845f0f268637ba50c0005657eb3cf096b92f753b42ef4dc`
for Terraform and
`19eda43eaa45bef3e21d87c58f31a6df73e8534ea30e78619a463bdfdb889cd2`
for OpenTofu. These are integrity pins, not an independent signature claim.
They identify the archived producers, not the latest releases.

The successful captures and the new selector use these exact command spellings:

```sh
terraform plan -input=false -refresh=false -lock=false -json -out=change.plan
tofu plan -input=false -refresh=false -lock=false -json -out=change.plan
```

The eight failed diagnostic requests omit `-out=change.plan`; their original
argv, exit 1, stdout and empty stderr remain in the manifest and are native
controls. The selector does not admit those shorter commands. The replay argv
equals the historical producer argv for every case. A fixture executable used
by an installed proof is an explicitly labeled replay emitter, not the original
Terraform/OpenTofu binary or a live infrastructure run.

The selector never adds, removes or rewrites flags, changes environment or cwd,
or changes the native `change.plan` file effect. The existing completed-success
captured-shell boundary owns process eligibility and original fallback.
Alternative flags, saved-plan/state commands, generic `plan -json`, other
versions, streaming and `-detailed-exitcode` are outside this delivery.

## Original archives

All sources below belong to
[gustavomhss/HuGR-Lean](https://github.com/gustavomhss/HuGR-Lean).
Each archive was downloaded and its full ZIP hash checked before extraction.
Only cases whose original `operation` is `events` or `diagnostic` were copied;
state and saved-plan captures remain historical oracle artifacts.

| Dataset | Original run | Artifact | Capture commit | Retained observations |
| --- | --- | --- | --- | ---: |
| initial | [48217228615](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48217228615) | 16243473369 | `a34ad9a987c8427c78140515294fd497243f081a` | 6 |
| second | [48218570952](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48218570952) | 16244846549 | `90660a154a403fe446cbcff66c5572351e3c1a9b` | 6 |
| third | [48222147950](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48222147950) | 16245686728 | `5d753655d2eb5fab452ad4257a379d17bf5def4a` | 6 |
| lifecycle | [48223436705](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48223436705) | 16245254856 | `fd341b9b5f9f722638bb462ab2f12865db8f6a4e` | 6 |
| independent | [48225032490](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48225032490) | 16248275109 | `165b260ceb64ab8d0c5ef69ad17a962614616259` | 8 |

| Dataset | ZIP SHA-256 |
| --- | --- |
| initial | `3c83aba2d3dbed6276d02170aa106dc6f5a094607b1f0b92c8eb9c5398c42423` |
| second | `2b43c9d00ea2b8f67e4e55c00ff0c334b1d3f0262df683682d3758c7a3a32221` |
| third | `e158c014fea3a0acac6646711b3e8263fa580eb1f8810079b2602b2f9a737f2a` |
| lifecycle | `c5124d3e3485c4534b301269f5bf46a12191d71a03bec4d0265e2ba0108c7d1b` |
| independent | `c27f28c26a6f4882d23dcccc4fd0c407b2d3c8418e6c6443a65993d28f5611f3` |

In each ZIP, `iac-captures/captures.json` records the native observations.
`manifest.json` preserves each complete original case receipt under
`origin.receipt`, plus producer argv, version JSON, binary SHA-256, capture
commit, run and artifact. Source filenames are prefixed with the dataset to
avoid collisions; file contents are unchanged. Every selected stdout/stderr
byte length and SHA-256 matches its original receipt. Every native observation
has an original invocation count of one.

Capture generators and the pinned corpus descriptions are on
`origin/dominance/w04-iac-reports` at
`d98b191790772d858ed0b6a5b6249aa7496663ce`:

| Dataset | Capture generator | Corpus description under `docs/plans/operation-dominance/` |
| --- | --- | --- |
| initial | `scripts/dominance/w04-iac-capture.py` | `W04-IAC-REPORTS.md` |
| second | `scripts/dominance/w04-holdout-iac-capture.py` | `W04-IAC-HOLDOUT.md` |
| third | `scripts/dominance/w04-third-iac-capture.py` | `W04-IAC-THIRD-HOLDOUT.md` |
| lifecycle | `scripts/dominance/w04-e2-holdout-capture.py` | `W04-IAC-E2-HOLDOUT.md` |
| independent | `scripts/dominance/w04-e3-holdout-capture.py` | `W04-IAC-E3-HOLDOUT.md` |

The lifecycle dataset is the corrected-oracle run. The earlier failed oracle
run 48223140056 remains documented in `W04-IAC-E2-HOLDOUT.md`; it is not silently
reclassified or included in these 32 retained observations.

## New readable presentation and independent oracle

The schema is `hugr-lean/iac-event-sources/1`. The manifest's top-level `expected`
for each case describes the new readable profile: 18 summaries and 14 native
controls. The native controls comprise six no-change/output-only observations
and eight failed diagnostic requests. Original receipt eligibility remains under
`origin.receipt`; no historical score was copied into the new output.

The 32 sources contain 223,198 stdout bytes and 424 `planned_change` records.
Known changes are presented individually in source order with their original
quoted timestamp, resource address, action, optional reason and implied provider.
The source line number binds those fields to the native event. An absent reason
has the explicit marker `absent`; an unrecognized reason shape refuses the source.
Resource/message redundancy is removed only after exact identity checks.
Replacements remain one change event and contribute to both native add/remove
counts; the summary counters and native summary message must reconcile.

Every non-compacted record remains its full original line, including its LF:
version, count summary, outputs, sensitivity metadata, `noop`, diagnostics,
unknown events and tails. Unknown or contradictory `planned_change` actions or
fields refuse the entire source. Sources must be bounded, LF-delimited,
duplicate-key-free and complete, with the pinned producer/UI version, a single
plan summary, and at least two recognized changes. The verified original raw
record and SHA-256 are the recovery path. The full view including its recall
footer must be smaller; there is no token dependency or percentage floor.

The fixture oracle was generated independently with Python's standard JSON
parser and a source string-literal recognizer. It records each original line
number, decoded association and exact quoted lexeme, plus every literal event
line. Focused TypeScript tests independently check these fields against
`JSON.parse` and a string-literal recognizer; they do not use the production
parser or source-span helpers. The installed proof can derive its own oracle
directly from `sources/` and verify default recall against the original hashes.

Synthetic tests additionally cover literal diagnostics, unknown tails, output
sensitivity, escaped lexemes, malformed records, ambiguous counts, engine
mismatches and failed persistence. They are labeled tests, not new captures.
The source record `rendered.push(event.raw + "\n")` is deliberately targeted by
a preservation mutation check so dropping literal events is observable.

## Reuse, license and modification record

The donor is this MIT-licensed repository at
`d98b191790772d858ed0b6a5b6249aa7496663ce`, principally
`src/profiles/iac-plan-events.ts`. The original repository license is MIT,
copyright 2026 gmhelmold. Identity checks for known planned changes and resource
addresses informed the new implementation. The existing production structured
JSON parser supplies bounded duplicate-key rejection and source spans.

The new `src/profiles/iac-event-summary.ts` changes the presentation to readable
source-lexeme rows and literal remaining records, reconciles counts, and refuses
ambiguous changes. `src/cli/iac-event-summary.ts` binds the two exact command
spellings to existing complete-success capture and verified raw storage.
The research E1/E2/E3 codecs, decoder, tokenizer and historical token scores are
not imported or promoted by this delivery. Producer executables and proprietary
implementation source are not redistributed. The retained output is generated
controlled fixture data, not Terraform/OpenTofu implementation code.
