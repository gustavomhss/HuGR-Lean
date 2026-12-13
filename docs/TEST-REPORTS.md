# Readable JSON test reports

Status: integrated by [#261](https://github.com/gustavomhss/HuGR-Lean/pull/261)
in the **0.10.0** source. The unchanged view is now published in **0.10.1**
with separate archive qualification and verified registry readback.
Focused Linux CI, installed-package recovery and documentation CI passed.
The [December closeout](plans/operation-dominance/CLOSEOUT-2026-12.md) records the
confirmed integration and publication receipts. The published 0.9.0
archive does not contain this addition.

Reduction acceptance remains **open**: the five published summaries save 46.06%
in UTF-8 bytes including recovery footers, and none reaches 70%. Integration and
publication do not establish the reduction floor. See the
[acceptance correction](plans/operation-dominance/CLOSEOUT-2026-12.md#reduction-acceptance-correction).

This view shortens routine reported passes while keeping diagnostic test
records visible in their original JSON. Full and partial access to the original
report remain normal investigation paths. The qualification is a finite set of
controlled historical reporter captures, with provenance in
[fixture SOURCES](../fixtures/test-reports/SOURCES.md).

## Literal commands and evidenced versions

Only these exact spellings and argument orders select the report:

```sh
vitest run --reporter=json --config vitest.config.mjs
playwright test --reporter=json --config playwright.config.cjs
```

| Reporter | Archived version | Candidate disposition |
| --- | --- | --- |
| Vitest | 3.2.4 | Recognized successful JSON reports may be summarized. |
| Playwright | 1.56.1 | Recognized successful JSON reports may be summarized. |
| Jest | 30.2.0 | All four archived cases remain native; there is no Jest selector in this addition. |

These are the versions represented by the retained evidence, not claims about
current releases or all reporter versions. Selection binds the literal command
and complete report grammar; it does not run a version probe or establish the
identity of an arbitrary executable by its name. The original fixture producer
used each installed runner's absolute path. The replay manifest names that
runner and keeps its original arguments, and records the distinction explicitly.

The existing configured Linux Bash capture is the only new presentation route.
The caller must explicitly select Lean's generic shell, with one literal
non-login `-c` command, `/dev/null` stdin and distinct stdout/stderr sockets.
The process must finish with exit 0, complete stdout and empty stderr. Existing
`hugr-lean on`, explicit `hugr-lean-shell` selection and the shell advertised by
`launch` use that same boundary; no runner-specific activation is added. See the
[native process contract](NATIVE-PROCESS-CONTRACT.md).

The native executable, arguments, environment, working directory, output files,
status and signal behavior remain the producer's. Capture has a 1 MiB document
bound, a 2-second idle deadline and a 2-second reduction deadline. Those are
presentation limits, not a new two-second test-run timeout. A caller requiring
machine-readable JSON stdout uses the native shell or disables this capture.

## What the summary preserves

Report and suite fields outside the test arrays retain their original quoted
keys and exact JSON value spans. This includes reporter counts, snapshot/config
metadata and unknown fields. Each test remains associated with its source
pointer and suite hierarchy. Vitest's suite counts remain the reporter's values;
they are not replaced with the number of file result objects.

For Vitest, a short `reported pass` line requires the known assertion shape,
`status: "passed"`, empty `failureMessages`, empty `meta`, a valid duration and
consistent title/ancestor/full-name identity. The line contains the original
quoted full name and its source pointer. Exact duration and omitted empty
metadata remain in full raw. A Vitest report does not necessarily expose every
attempt, so the line makes no claim that the test passed on its first attempt.

For Playwright, abbreviation requires the known spec/test/result shapes, one
test and one passed result, retry ordinal zero, expected passed status, and
empty errors, stdout, stderr, tags, annotations and attachments. Its line retains
the original quoted title, spec ID, file, line, column and project identities,
with the source pointer. The full original remains available for timing and
other omitted success metadata.

Records that do not satisfy those narrow abbreviation rules stay complete
original JSON objects. That preserves skips, todo records, prior failure
messages, flaky attempts, retry order and ordinals, logs, annotations,
attachments and unknown record fields. Playwright retains the whole spec,
including all its test/result records. This presentation does not flatten a
failed-then-passed history into an unconditional clean pass.

Both reports reconcile their stated test outcomes with the observed records.
An inconsistent or unsupported envelope refuses the whole summary. Permanent
failure reports, nonzero process exits and any original process stderr remain
native. Embedded stdout/stderr fields inside a successful JSON report are
different from process stderr: populated embedded fields keep that test record
literal while other recognized passes may still be shortened.

## Original recovery and native outcomes

The complete original stdout is saved and read back through the ordinary raw
store before the smaller view appears. The footer identifies its byte count,
SHA-256 and default recall receipt:

```text
# original <bytes> bytes SHA-256 <sha256>
[full output: hugr-lean recall <id>]
```

Use `hugr-lean recall <id>` for the complete JSON, or the existing `--lines A-B`
and `--find TEXT` options for bounded investigation. Recall follows the existing
local retention and capacity contract in the [raw manual](../src/raw/MANUAL.md).
It does not rerun the tests. The complete displayed view, including this footer,
must be smaller than the original. This is the current runtime size check;
meeting the campaign's reduction floor is a separate, still-open requirement.

Unsupported command spellings, executable paths, `npx`/package-script forms,
different config paths, extra flags, shell expansion and compound commands
do not acquire this selector. Ordinary pipes, files, merged output descriptors,
stdin pipes, terminals and startup-sensitive environments keep their native
behavior. Invalid UTF-8, partial or oversized capture, duplicate decoded JSON
keys, unsafe text, cancellation, expired deadlines and unavailable verified raw
storage preserve original output. The producer is invoked once.

## Retained cases and qualification status

The [manifest](../fixtures/test-reports/manifest.json) retains all 12 historical
captures and 24 stdout/stderr files from the same archived run. Its expectations
describe this new readable view independently of the research eligibility flags.

| Retained cases | Expected summary | Expected native |
| --- | ---: | ---: |
| Vitest: small, mixed, retry-dense, failure | 2 | 2 |
| Playwright: small, mixed, retry-dense, failure | 3 | 1 |
| Jest: small, mixed, retry-dense, failure | 0 | 4 |
| Total | 5 | 7 |

Vitest small stays native because its summary grows. Playwright small is
eligible because its complete view is smaller. The two retry-dense sources
retain eight Vitest passed records with prior failure messages and eight
Playwright flaky specs with failed/passed attempts, plus their skipped records.
The independent fixture oracle protects 44 complete diagnostic/skip records
across the five summary cases.

These source dispositions were confirmed by the completed installed replay.
The [W03 delivery record](plans/operation-dominance/W03-TEST-REPORTS-DELIVERY.md)
links the passing CI and ordinary pack/install receipts. Its tarball is not the
closed release archive. The [distribution ledger](DISTRIBUTION.md#published-0101--artifact-identity) records the final publication. Historical encoded representations and
their token scores are described in the pinned
[third holdout](https://github.com/gustavomhss/HuGR-Lean/blob/cc15cd65dddce92e35d68240273332b06010d893/docs/plans/operation-dominance/W03-TEST-REPORTS-THIRD-HOLDOUT.md);
they are not this readable presentation or evidence of a published feature.
