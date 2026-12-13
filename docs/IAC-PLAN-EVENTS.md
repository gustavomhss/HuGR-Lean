# Readable Terraform and OpenTofu plan events

Status: integrated by [#261](https://github.com/gustavomhss/HuGR-Lean/pull/261)
in the **0.10.0** source. The original layout is published in **0.10.1**
with separate archive qualification and verified registry readback.
Focused Linux CI, installed original-byte recovery and documentation CI passed.
The [December closeout](plans/operation-dominance/CLOSEOUT-2026-12.md) records the
confirmed integration and publication receipts. The published 0.9.0
archive does not contain this addition.

Reduction acceptance remains **open** for the published layout: its 18 summaries
save 55.93% in UTF-8 bytes including recovery footers, and none reaches 70%.
The working-tree table correction below saves **71.79%** on the same 18 sources
in local CLI tests, with every individual case above 70% and all 14 native
controls unchanged. Its installed qualification and publication are separate
pending steps. These are byte measurements, not token savings. See the
[acceptance correction](plans/operation-dominance/CLOSEOUT-2026-12.md#reduction-acceptance-correction).

This view summarizes known resource-change events from a complete plan output.
Each resource keeps its original timestamp, address, action, optional reason
and provider declaration. All remaining event lines stay literal, including
diagnostics, outputs and their sensitivity metadata. The full original NDJSON
is available through ordinary raw recall.

## Exact command and producer scope

The selector admits only these literal commands, with this argument order:

```sh
terraform plan -input=false -refresh=false -lock=false -json -out=change.plan
tofu plan -input=false -refresh=false -lock=false -json -out=change.plan
```

The complete document must start with the matching archived producer identity:
Terraform 1.11.4 with `terraform.ui`, or OpenTofu 1.9.1 with `tofu.ui`, each
reporting UI version 1.2. Those are pinned source identities, not a latest-version
claim or executable attestation. A different event version leaves the source
native. Version, binary and original archive hashes are recorded in
[fixture SOURCES](../fixtures/iac-events/SOURCES.md).

The native command is never rewritten. Its flags are not defaults that Lean
adds to another invocation, and this view does not change the native
`change.plan` file effect. Configuration, environment, working directory,
executable selection, status and signals retain their existing behavior.
State JSON, saved-plan JSON, apply output, generic `plan -json`, alternative
flags and `-detailed-exitcode` are outside this selector.

## Completed capture boundary

The route uses the existing explicitly selected Linux Bash shell capture: one
non-login `-c` command, `/dev/null` stdin, distinct stdout/stderr sockets,
complete stdout, exit 0 and empty process stderr. Existing `hugr-lean on`,
explicit `hugr-lean-shell` selection and the shell advertised by `launch`
share this boundary. There is no Terraform/Tofu-specific hook or activation.
See the [native process contract](NATIVE-PROCESS-CONTRACT.md).

The 1 MiB input bound, 2-second idle deadline and 2-second reduction deadline
are presentation limits. They do not terminate a plan after two seconds.
Output that does not fit completed capture falls back to its original native
stream. This is a completed-document view, not live event streaming.

Direct producer invocation, a native Bash path, ordinary pipes and files,
merged descriptors, stdin pipes, terminals and startup-sensitive environments
remain native. A machine consumer requiring JSON stdout uses the native shell
or disables the captured display. Capture invokes the producer only once.

## Event order, resource identity and counts

The working-tree summary starts with the total number of original records.
Recognized `planned_change` rows form a table with tab-separated columns. Each
cell retains its original quoted JSON lexeme, without decoding it into terminal
text. When every provider lexeme is identical, one explicit declaration applies
to all change rows. For example, this excerpt retains the first two changes:

```text
IaC plan: 26 records in source order; other events are original JSON.
All planned_change rows: provider="terraform"; absent = no reason.
line	timestamp	address	action	reason

<original version JSON>
2	"2026-12-09T02:58:25.561007Z"	"terraform_data.unit_034"	"create"	absent
3	"2026-12-09T02:58:25.561052Z"	"terraform_data.unit_030"	"delete"	"delete_because_no_resource_config"
```

If provider values or their escaped spellings differ, the declaration is absent
and **every** row has a sixth `provider` column with its original lexeme. Equal
decoded strings do not authorize sharing. The header is written once; resources
are neither regrouped nor reordered. Literal non-change events stay between the
same source rows. Tabs separate cells; any escapes and pipe characters inside
JSON strings remain part of their original values.

The `line` column is one-based and preserves association with the original
NDJSON. Missing reason is explicitly `absent`; it is distinct from `""`,
`"absent"` and null. Resource address, module, type, name, key and native message
must agree before their redundant representation can be shortened. A reason
of unsupported shape, extra planned-change fields or an unknown action refuses
the whole document.

Only `create`, `delete`, `update` and `replace` are classified. A replacement
is one original resource-change event; it contributes one to the native add
count and one to the remove count. The original plan summary's add/change/remove
counts and message must reconcile with all recognized changes, and its import
count must be zero. Unknown actions never disappear from this accounting.

Every other event retains its complete original line and LF, in source order:
version, native count summary, output metadata, `noop`, sensitivity flags,
diagnostics, unknown event types and tails. Embedded warnings/errors remain
literal even inside an otherwise successful completed source. The original
summary and event contents are declarations by the producer; a plan is not
an apply result.

The document must contain exactly one initial version event, exactly one
`operation: "plan"` count summary, and at least two recognized planned changes
before that summary. Inputs must be valid, duplicate-key-free LF-delimited
JSON, with at most 4,096 records and within the byte bound. Missing final LF,
CRLF, invalid UTF-8, partial JSON, inconsistent identity/counts and unsupported
structures leave the whole source native.

## Default raw recovery

The complete original stdout is saved and verified by disk readback before any
replacement appears. Its footer contains the original byte count and SHA-256:

```text
# original <bytes> bytes SHA-256 <sha256>
[full output: hugr-lean recall <id>]
```

`hugr-lean recall <id>` returns the original NDJSON without running the plan
again. Existing line-range and literal-search recall remain available through
`--lines A-B` and `--find TEXT`; see the [raw manual](../src/raw/MANUAL.md).
The record follows the existing local retention and capacity limits.

The complete summary plus footer must be smaller than the source. Failure to
save or verify the original, nonzero exit, process stderr, cancellation,
incomplete capture, or a missed deadline leaves the native result intact.
The runtime size check does not impose a percentage threshold on arbitrary
outputs. A separate frozen-cohort test measures the owner's 70% floor with every
recovery footer included. This view uses no event codec, tokenizer or external
model call.

## Retained evidence and limits of the claim

The [source manifest](../fixtures/iac-events/manifest.json) preserves 32
historical observations from five controlled local-state cohorts: 24 successful
event captures and eight failed requests. The new pure profile accepts 18
summaries and leaves 14 native controls. The controls are six no-change/output-only
sources and eight diagnostic requests; the latter omit `-out=change.plan` and
also have original exit 1.

All 223,198 original stdout bytes and empty stderr files are retained with
matching hashes and receipts. An independent oracle binds all 424 planned
changes to their original fields and line order. No producer was executed to
create this delivery's fixture set. The historical environments used built-in
`terraform_data`, disposable local state and local modules; this evidence does
not establish cloud/provider coverage or apply behavior.

The table correction changes only presentation: repeated column labels become
one header, separators become tabs, and an identical provider lexeme has one
explicit whole-table declaration. Timestamp, address, action and reason remain
on each row; all other original JSON records stay intact. The same 211,690
summary-input bytes produce 59,718 displayed bytes including footers, down from
93,294 in the published layout. All 18 individual results are listed in the
[working-tree correction record](plans/operation-dominance/W04-IAC-DELIVERY.md#working-tree-table-correction).

The [W04 delivery record](plans/operation-dominance/W04-IAC-DELIVERY.md) separates
these source checks from the completed installed replay and passing CI. Its
ordinary proof tarball is not the closed release archive. The [distribution
ledger](DISTRIBUTION.md#published-0101--artifact-identity) records final publication. The pinned
[historical event candidate](https://github.com/gustavomhss/HuGR-Lean/blob/d98b191790772d858ed0b6a5b6249aa7496663ce/docs/plans/operation-dominance/W04-IAC-EVENT-CANDIDATE.md)
describes different encoded representations. Its token scores and recovery
codecs are not promoted as results for this readable view.
