# W04 readable IaC plan-event delivery — 12 December 2026

Status: integration completed by [#261](https://github.com/gustavomhss/HuGR-Lean/pull/261)
in the **0.10.0** source. The original layout is published in **0.10.1**,
with separate archive qualification and verified registry readback. Installed original-byte recovery, focused
Linux CI and documentation CI passed. The common
[December closeout](CLOSEOUT-2026-12.md) records the merge and evidence identities.
The published 0.9.0 archive does not contain this addition.

Reduction acceptance remains **open** for that published layout. Its 18 summaries reduce
211,690 input bytes to 93,294 displayed bytes including recovery footers
(55.93%); none reaches 70%. These are byte measurements, not a token result.
The [working-tree table correction](#working-tree-table-correction) below reaches
71.79% on the same sources in local CLI tests; installed qualification and
publication of that correction remain separate pending steps.
See the [acceptance correction](CLOSEOUT-2026-12.md#reduction-acceptance-correction).

## Approved finite scope

The owner approved completing the remaining campaign lanes with readable
summaries, original diagnostic details and ordinary full/partial raw access.
The [IaC view](../../IAC-PLAN-EVENTS.md) handles only completed plan-event output
for the two exact commands below:

```sh
terraform plan -input=false -refresh=false -lock=false -json -out=change.plan
tofu plan -input=false -refresh=false -lock=false -json -out=change.plan
```

The pinned event versions are Terraform 1.11.4 / `terraform.ui` and OpenTofu
1.9.1 / `tofu.ui`, each with UI 1.2. The selector never rewrites another command
into these forms. Environment, cwd, argument order, native `change.plan` file
effects, status and signals remain the producer's. State, saved-plan and apply
routes, generic `plan -json`, altered flags and `-detailed-exitcode` remain
outside this addition. No new producer execution, cloud call, model trial,
tokenizer, codec dependency or true-streaming implementation belongs here.

The [native capture boundary](../../NATIVE-PROCESS-CONTRACT.md) remains the
existing explicitly selected Linux Bash `-c` route with `/dev/null` stdin,
distinct output sockets, complete successful stdout and empty stderr. Direct
producer/native-shell invocation, ordinary pipes/files, merged descriptors,
stdin pipes and unsupported startup environments retain their native behavior.
The common 1 MiB document and 2-second idle/reduction limits stay unchanged.
They bound presentation rather than imposing a new plan-execution timeout.

## Preserved records and truthful accounting

Each admitted `planned_change` keeps the original quoted timestamp, resource
address, action, optional reason and implied provider, together with its
one-based source line. The working-tree correction uses tab-separated columns
with one header. Only a provider lexeme identical across every change row may
move to a named whole-table declaration; mixed values or escaped spellings keep
a provider column on every row. It does not regroup events or share timestamps,
actions or reasons. Address/module/type/name/key and native message must
agree before duplicated representation is omitted. Absent reason stays
explicitly absent. The four classified actions are create, delete, update and
replace; unknown actions or added change fields refuse the whole source.

All other NDJSON records remain literal original lines including their LF and
source order: version, native count summary, outputs, `noop`, sensitivity flags,
diagnostics, unknown event types and tail events. A replacement is one original
resource event contributing to both native add/remove counts. All observed
actions must reconcile with the original plan counts and native summary message;
import must be zero. No unclassified action is dropped from totals, no missing
output event is invented, and no plan event becomes an apply-success claim.

Admission requires a single initial matching version, one plan count summary,
at least two recognized changes before it, complete duplicate-key-free
LF-delimited JSON, at most 4,096 records, and the byte bound. Unknown planned
changes, malformed or partial text, unsupported versions, inconsistent counts,
nonzero/stderr process outcomes and missed deadlines remain native.

The original stdout is saved and read back through the existing default raw
store before a replacement is exposed. Its footer includes bytes, SHA-256 and
`hugr-lean recall <id>`. Full, line-range and literal-search recall use the
existing [raw lifecycle](../../../src/raw/MANUAL.md), without rerunning the plan.
Runtime admission requires a smaller complete view including its receipt.
That check does not establish the campaign's reduction floor; a separate
frozen-cohort test includes every original case and its footer. The earlier
blanket floor waiver was incorrect. Failed storage or pending-store cancellation
retains the original process result through the existing independent relay.

## Source lineage and current disposition

The [fixture provenance](../../../fixtures/iac-events/SOURCES.md) and
[manifest](../../../fixtures/iac-events/manifest.json) retain the exact bytes,
original receipts, producer argv/version/binary hashes, run/artifact identities
and ZIP hashes for all selected observations. Only historical `events` and
`diagnostic` operations were copied; saved-plan/state captures remain historical
oracle artifacts.

| Dataset | Historical run | Artifact | Sources | New summaries | Native |
| --- | --- | --- | ---: | ---: | ---: |
| initial | [48217228615](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48217228615) | 16243473369 | 6 | 4 | 2 |
| second | [48218570952](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48218570952) | 16244846549 | 6 | 4 | 2 |
| third | [48222147950](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48222147950) | 16245686728 | 6 | 4 | 2 |
| lifecycle | [48223436705](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48223436705) | 16245254856 | 6 | 2 | 4 |
| independent | [48225032490](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48225032490) | 16248275109 | 8 | 4 | 4 |
| Total | | | 32 | 18 | 14 |

All 223,198 stdout bytes and empty stderr streams retain their original hashes.
Each observation has one original producer invocation. The 14 native controls
are six no-change/output-only captures and eight failed diagnostic requests.
The latter omit `-out=change.plan` and have original exit 1; both their command
and outcome remain native. Replay executable names/arguments are declared in
the manifest and do not imply a new infrastructure run.

The historical producers used disposable Linux amd64 local state, local modules
and built-in `terraform_data`, with no external provider/backend/credentials.
Only historical baseline setup applied local data; changed plans were never
applied. This establishes a controlled source corpus, not cloud/customer
coverage. The earlier failed lifecycle-oracle run remains documented in its
historical record and is not silently substituted into the 32 selected sources.

## Implementation, reuse and independent checks

The pure [`iac-event-summary.ts`](../../../src/profiles/iac-event-summary.ts)
and [`CLI selector`](../../../src/cli/iac-event-summary.ts) provide readable
projection, two literal command bindings and deferred verified publication.
Shared selection wires the existing runner/relay; process and raw-store
implementations are unchanged. The original implementation commit is
`967d689e8ca6e29da4341c12f0bf1b7ad1ca51ea`.

Identity/address/message checks were adapted from this MIT repository's
`src/profiles/iac-plan-events.ts` at
`d98b191790772d858ed0b6a5b6249aa7496663ce`. The pinned
[event candidate](https://github.com/gustavomhss/HuGR-Lean/blob/d98b191790772d858ed0b6a5b6249aa7496663ce/docs/plans/operation-dominance/W04-IAC-EVENT-CANDIDATE.md),
[lifecycle qualification](https://github.com/gustavomhss/HuGR-Lean/blob/d98b191790772d858ed0b6a5b6249aa7496663ce/docs/plans/operation-dominance/W04-IAC-E2-HOLDOUT.md)
and [independent holdout](https://github.com/gustavomhss/HuGR-Lean/blob/d98b191790772d858ed0b6a5b6249aa7496663ce/docs/plans/operation-dominance/W04-IAC-E3-HOLDOUT.md)
remain research provenance. Their E1/E2/E3 encodings, inverse routines, tokenizer
and historical scores are not the new readable view. The existing production
JSON parser supplies bounded source spans and duplicate-key rejection.

An independently generated fixture oracle binds all 424 planned changes to
their original line, semantic identity and quoted lexemes. The focused tests
use platform JSON parsing and an independent literal recognizer to verify that
oracle and all unchanged event lines. They cover replacement counts,
diagnostic/unknown/output tails, escapes, absence versus null, malformed input,
strict command spelling, engine binding and verified-storage failures.

At the implementation commit, typecheck, 10 focused tests, structure and six
architecture/ledger tests passed locally. The required temporary mutation
removed `rendered.push(event.raw + "\n")`; the literal-diagnostic preservation
test failed at its independent original-event assertion. The source was then
restored and the same test passed. These are local source checks, not final CI.

## Working-tree table correction

The same 18 summary sources and 14 native controls remain fixed. No fixture,
manifest, command, grammar or transport boundary changed. The candidate removes
repeated field labels and wide separators; it shares only an identical original
provider lexeme with explicit scope. Every timestamp, address, action and reason
stays on its source row, and every other event remains its complete original
line. It introduces no value dictionary or opaque notation.

Local tests exercise the real CLI reduction and its full SHA-256/recall footer,
mocking only verified storage with a fixed 32-character record id. They are not
an installed-storage or publication receipt. All original cases remain in the
denominator; the combined input is 211,690 UTF-8 bytes and displayed output is
59,718 bytes: **71.7899% reduction**. Every individual case exceeds 70%:

| Retained source | Input bytes | Displayed bytes with footer | Reduction |
| --- | ---: | ---: | ---: |
| initial-terraform-repeated-events | 10,245 | 2,689 | 73.75% |
| initial-terraform-varied-events | 7,385 | 2,122 | 71.27% |
| initial-tofu-repeated-events | 10,107 | 2,671 | 73.57% |
| initial-tofu-varied-events | 7,282 | 2,104 | 71.11% |
| second-terraform-indexed-events | 9,598 | 2,614 | 72.77% |
| second-terraform-nested-events | 15,527 | 4,236 | 72.72% |
| second-tofu-indexed-events | 9,475 | 2,596 | 72.60% |
| second-tofu-nested-events | 15,374 | 4,218 | 72.56% |
| third-terraform-dependency-events | 9,394 | 2,784 | 70.36% |
| third-terraform-fleet-events | 12,364 | 3,388 | 72.60% |
| third-tofu-dependency-events | 9,276 | 2,761 | 70.24% |
| third-tofu-fleet-events | 12,231 | 3,370 | 72.45% |
| lifecycle-terraform-lifecycle-events | 11,182 | 3,199 | 71.39% |
| lifecycle-tofu-lifecycle-events | 11,039 | 3,176 | 71.23% |
| independent-terraform-mixed-index-events | 13,031 | 3,771 | 71.06% |
| independent-terraform-module-keys-events | 17,740 | 5,147 | 70.99% |
| independent-tofu-mixed-index-events | 12,873 | 3,748 | 70.88% |
| independent-tofu-module-keys-events | 17,567 | 5,124 | 70.83% |
| **Total** | **211,690** | **59,718** | **71.79%** |

Twelve focused tests and typecheck passed locally. The independent source oracle
continues to bind all 424 changes and all literal records to their source order.
New tests cover a common escaped provider, equal decoded providers with different
lexemes, mixed providers, pipe characters inside cells, and missing/empty/literal
`"absent"` reasons. A preservation mutant replaced the exact-single-provider
condition with any-provider acceptance; the mixed-lexeme source comparison failed.
The original source bytes were restored and the same test passed. The existing
literal-event mutation site is retained for combined qualification.

The cohort gate measures UTF-8 bytes including recovery footers. It does not
establish token savings or a universal minimum for unrelated plan output.

## Published original layout: integration and publication

The combined installed proof used one ordinary pack/install, retained its
inventory, and labeled archived replay explicitly. Both engines and all 32
source dispositions passed with full raw recall by bytes/SHA-256, independent
event-field association, literal diagnostic/tail preservation, unchanged argv
and single invocation. Native failure/stderr, malformed/unknown sources,
unsupported transport, unavailable storage and pending-recovery cancellation
controls passed with configured-shell activation and direct native execution.

[Linux CI 49031304707, attempt 1](https://github.com/gustavomhss/HuGR-Lean/actions/runs/49031304707/attempts/1)
passed the combined delivery: 243 + 1 checks, zero skips, four mutation controls,
44 retained captures, 111 invocations and 28 original recalls. Documentation CI
[49031360159](https://github.com/gustavomhss/HuGR-Lean/actions/runs/49031360159) passed.
Merge `23329b9890beb21ecde10a4a35831fb016bfa965` records tree
`b342287116203644ac8082e36d9df9e182bf7f02`.

The [closeout receipt](CLOSEOUT-2026-12.md#finite-work-ledger) pins artifact
16641321089 and the normal installed-proof tarball. That tarball is not the
closed release archive. The [published archive and byte readback](../../DISTRIBUTION.md#published-0101--artifact-identity)
complete versioned qualification and publication. Historical scores remain
separate from installed recovery and publication evidence.
