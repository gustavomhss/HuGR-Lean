# Readable JSON test reports

The original view was integrated by [#261](https://github.com/gustavomhss/HuGR-Lean/pull/261)
and published in **0.10.1**. This page describes the correction published in
**0.10.2**: silent passes are counted by suite, validated routine metadata stays
in the original, and known Playwright skips retain their original values in a
compact wrapper. The [publication receipt](DISTRIBUTION.md#published-0102--artifact-identity)
binds its installed qualification, closed archive and registry readback.

The 0.10.1 baseline remains 46.06% on the five original summarized captures.
Version 0.10.2 reaches **70.44%**, including recovery footers, with **3/5**
individually reaching 70%. The two retry-dense cases remain at 53.04% and 51.90%
in the test cohort's input and displayed-byte totals; the additional Vitest-small summary is outside the frozen
cohort. See the [complete byte comparison](benchmark/READABLE-REPORTS-REDUCTION.md).
These results establish no token-saving or broader runner/version claim.

This view shortens routine reported passes while keeping diagnostic test
records visible in their original JSON. Full and partial access to the original
report remain normal investigation paths. The qualification is a finite set of
controlled historical reporter captures, with provenance in
[fixture SOURCES](../fixtures/test-reports/SOURCES.md).

## Integrated Jest addition (not published)

The integrated #276 addition admits the exact retained Jest 30.2.0 command
`jest --runInBand --json --silent --config jest.config.cjs`. The Linux shell
capture boundary remains unchanged except that the producer inherits its
original stderr descriptor, rather than requiring stderr to be empty. Stderr
is never filtered, buffered by Lean or merged into stdout. The candidate only
summarizes complete valid stdout after successful exit and verified raw storage.
Unknown, incomplete and failed reports remain native. All original diagnostic,
retry, skip, todo and unknown assertion records stay literal in their suite.
Only validated single-invocation silent passes are counted. Recovery contains
complete original stdout; stderr was delivered directly and is not in that
receipt. The archived manifest and published 0.10.2 cohort remain unchanged.
The Jest cohort is evaluated separately, including stderr in its denominator;
byte reduction does not establish task-token savings.

## Literal commands and evidenced versions

Only these exact spellings and argument orders select the report:

```sh
vitest run --reporter=json --config vitest.config.mjs
playwright test --reporter=json --config playwright.config.cjs
```

| Reporter | Archived version | Published 0.10.2 disposition |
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

Each suite has its original absolute JSON pointer and source identity. Record
pointers inside that section are relative to the suite. Silent passes are
represented by one count for the suite's `assertionResults` or `specs` array;
their individual names, IDs, locations and timings remain in the complete raw.
The counts reconcile with every source record, including all retained exceptions.

For Vitest, grouping requires the known assertion shape,
`status: "passed"`, empty `failureMessages`, empty `meta`, a valid duration and
consistent title/ancestor/full-name identity. A Vitest report does not necessarily
expose every attempt, so a grouped reported pass makes no first-attempt claim.

For Playwright, abbreviation requires the known spec/test/result shapes, one
test and one passed result, retry ordinal zero, expected passed status, and
empty errors, stdout, stderr, tags, annotations and attachments. Records with
retries or reported output cannot enter this pass count merely because their
final status passed.

Failures, prior failure messages, flaky/retry histories, output, attachments,
Vitest skips/todo records and unknown record fields keep their complete original
JSON objects. Playwright retains the whole spec for these cases, including all
test/result records. A failed-then-passed history remains visible in its original
order and cannot become an unconditional clean pass.

A known Playwright skip is separate from the pass count. Compaction requires
closed spec/test/result shapes, one skipped test and skipped result, expected
skipped status, retry zero, and empty tags/errors/stdout/stderr/attachments.
Only whitespace around the spec, test and result wrappers changes. Every key,
value, ordering relationship and scalar lexeme remains; annotation arrays,
including reasons, locations and unknown annotation details, retain their
complete original spans. Unknown fields, extra attempts or output keep the
whole skipped spec literal.

### Routine metadata and unknown fields

Metadata blocks name their source object and retain every displayed quoted key
and exact JSON value span. Unknown fields and unknown nested data remain literal.
Vitest's nine test/suite counters are shown under their reconciled outcome labels;
suite totals remain reporter-owned rather than inferred from the file count.
Canonical report start time, valid suite start/end times and an empty suite
message may be omitted. A snapshot is omitted only with the complete known
schema, every count zero, both flags false and both lists empty. Other snapshots
remain complete.

The known routine Playwright configuration values below stay in full raw.
An unsupported type or an extra nested field preserves that value instead of
discarding it. `metadata`, project identities, test patterns, nonempty ignore
lists, unknown fields and all unknown nested data remain visible.

| Scope | Known routine values |
| --- | --- |
| Config | Nonempty `configFile`/`rootDir`; canonical nonnegative integer `globalTimeout`, `maxFailures`, `workers`; boolean `forbidOnly`, `fullyParallel`, `quiet` |
| Config | Null `globalSetup`, `globalTeardown`, `grepInvert`, `shard`, `webServer`; empty-object `grep`; exact `[["json"]]` reporter; closed `reportSlowTests` containing only nonnegative integer `max`/`threshold` |
| Config | Recognized `preserveOutput` (`always`, `never`, `failures-only`), `updateSnapshots` (`all`, `changed`, `missing`, `none`) and `updateSourceMethod` (`overwrite`, `patch`, `3way`) values |
| Project | Nonempty `outputDir`/`testDir`; canonical nonnegative integer `timeout`, `repeatEach`, `retries`; empty `testIgnore` list |

Project objects keep their `/config/projects/N` association. A non-object project
list remains one original value. A known field name in the wrong scope is unknown
and stays visible. These presentation rules do not broaden report admission.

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
must be smaller than the original. This runtime size check is separate from the
campaign's fixed-cohort reduction and preservation qualification.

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
| Vitest: small, mixed, retry-dense, failure | 3 | 1 |
| Playwright: small, mixed, retry-dense, failure | 3 | 1 |
| Jest: small, mixed, retry-dense, failure | 0 | 4 |
| Total | 6 | 6 |

Counting silent passes also makes the original Vitest small case smaller; it is
reported separately from the fixed five-case comparison. The two retry-dense sources
retain eight Vitest passed records with prior failure messages and eight
Playwright flaky specs with failed/passed attempts, plus their skipped records.
The independent fixture oracle protects 44 special records: 30 complete original
objects and 14 known Playwright skips with every lexeme and original annotation
array preserved. The same 44 records remain across all six current summaries.

The original 0.10.1 source dispositions were confirmed by its installed replay.
The [W03 delivery record](plans/operation-dominance/W03-TEST-REPORTS-DELIVERY.md)
separates those historical receipts from the new source correction and its
qualification. The [distribution ledger](DISTRIBUTION.md#published-0101--artifact-identity)
records the published baseline. Historical encoded representations and
their token scores are described in the pinned
[third holdout](https://github.com/gustavomhss/HuGR-Lean/blob/cc15cd65dddce92e35d68240273332b06010d893/docs/plans/operation-dominance/W03-TEST-REPORTS-THIRD-HOLDOUT.md);
they are not this readable presentation or evidence of a published feature.
