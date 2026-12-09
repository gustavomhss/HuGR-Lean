# W03-A — independent runner report holdout

Status: CONTRACT_FROZEN; offline only. Prior [development study](W03-TEST-REPORTS.md).
Freeze Jest/Vitest S2 from `93e68760adb68a410aecdeb9d6e4c4654c7b0860`
and Playwright's initial exact JSON v2 candidate from
`e4606525af6050140a20d67eed86a183f53230e4`. Keep codecs, index and heading
exactly unchanged. No per-case best-arm selection. Retain previous misses.
The existing native transport and product sources remain unmodified.

## New cases

Same Linux Node 22.17.1 and runner versions (Jest 30.2.0, Vitest 3.2.4,
Playwright 1.56.1). Reuse the exact dependency resolution lock from CI
artifact 16239342786, install via npm ci in private scratch without lifecycle
scripts. No browser downloads, third-party repo execution or provider calls.

Each runner executes five separate workloads, designed after the codec freeze:

| Scenario | Files | Tests | Skips | Expected behavior |
| --- | ---: | ---: | ---: | --- |
| compact | 1 | 3 | 0 | small successful preservation control |
| nested | 6 | 180 | 18 | three nested groups of ten per file; varied names, Unicode, assertions |
| parameterized | 4 | 96 | 12 | three groups of eight per file; varied fixture objects and expected values |
| retry | 3 | 36 | 3 | one deliberately flaky test per file succeeds on retry; retain reported attempt evidence |
| failure | 1 | 4 | 0 | one permanent failure, original stdout and stderr unchanged |

Use actual runner invocations with explicit JSON reporting in these test projects;
this does not authorize Lean to alter user reporter configuration. The compact
case is included in global totals but excluded from the eligible cohort by
predeclared scope. The three eligible scenarios per runner include all refusals.
Expected test/skip/failure totals and Playwright retry outcomes must reconcile
with raw reporter fields; Jest invocation counts and retry reasons are checked
where exposed. Vitest JSON may not expose the same retry fields: preserve all
available evidence and report what is actually present, not an invented claim.

Capture stdout/stderr/exit once, through EOF. Retain generated source and config
hashes, exact argv, version, raw capture hashes, actual test facts, token counts,
compressed and recovery hashes. Verify complete inverse byte equality and
visible original count fields. Nonzero remains exact, stderr never changed.
Actual runner output is the source of truth, not generated counts alone.
All 15 observations stay in the report, including errors.

## Acceptance

40% floor, 70–90% target for each frozen eligible runner cohort. Also report
per-scenario values, global and combined stdout+stderr totals. Small controls
do not make a successful feature claim. A candidate below floor remains HOLD;
no tune-and-retest on this cohort as an unseen holdout. Even a numerical pass
does not establish native capture authority, model utility or published coverage.
Jest's nonempty stderr remains a separate route blocker. Research schema codec
needs resource-bound review before product use. No merge/release authorized.


## Production seam review (not a candidate change)

The S2 research decoder currently checks individual expanded strings and final
source size, but its arrays and object fragments can accumulate intermediate
expanded strings before the enclosing size check. The parser's node limit and
input byte limit are not a complete cumulative expansion budget. Keep it
unregistered. Before promotion, introduce a shared per-document work/expansion
budget checked before allocation and concatenation, bounded schema definition
count/width and decoded output, and test repeated nested constant/reference
expansion, malformed definitions, noncanonical lexemes, truncation and
cancellation. Compare all previously accepted views byte-for-byte and preserve
the original encoder/decoder receipts. Do not tune the frozen holdout candidate.
The pure report codec must have no process I/O or host-specific configuration.
