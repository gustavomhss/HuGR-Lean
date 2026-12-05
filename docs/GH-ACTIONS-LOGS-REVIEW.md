# GitHub Actions logs: follow-up review evidence

## Complete observed scripts: e5d2a47

Candidate `e5d2a470b34d2fadf909ecf526a189e51992ffbc`, tree
`6a20989b5da06cc59a039a0cc09676bb6636f07d`, fixes the jq sibling-context gap
observed in the later `206ddd0` snapshot. The native header reports two commands,
`make check VERBOSE=yes` and `git diff --exit-code`. The earlier scope lost its
header at the second echo and then selected repeated internal `make check-TESTS`
commands. Retaining only the first `Run` line would falsely equate different
second commands, so the new identity includes the entire original echo sequence.

The pure scope module validates the complete header before assigning execution
rows, retains that script through internal command output, and closes it at a
new group/Run, step, observed job block or process completion. Repeated anchors
remain ambiguous even when a later header is invalid. Expanded comparisons show
the Run and every original echo on both sides before publishing a result.
The strict Automake `FAIL <test> (exit status: <positive integer>)` form is a
single test-result row rather than a Go package or an extended diagnostic.

The initial controlled RED run had **6 failing feature tests and 8 passing
invariants**. The finished product has **22 new tests**; its author ran 76 focused
tests without failure or skip. The integrated root ran **127 focused tests: 125
pass, zero fail, two local terminal-dependent skips**, plus typecheck, build and
structure. Native terminal qualification belongs to
[the exact-head hosted run](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47563951003),
not those local skips. That hosted run completed with **2,256 passed, zero failed
and zero skipped**, 44 controlled process checks, 18 real-gh cases and all eight
mutants killed/restored. Its [retained snapshot](evidence/gh-actions-logs/e5d2a47/README.md)
includes exact source, package, artifact and recovery identities.

Independent adversarial review found and retested these intermediate defects:

| Finding | Corrected behavior |
| --- | --- |
| Both malformed headers could recover the old anchor fallback | Invalid native headers cannot recover a scope from their echoes or later output. |
| A 1,024-byte budget could show `Exact common Run script` without the failed script | The complete own script is emitted before any comparative script title. |
| Legacy uncolored/plain scopes could include results after process completion | The completion boundary closes every active scope. |
| The new oracle ignored a repeated raw Run when its second header was invalid or different | It independently counts raw anchor occurrences before accepting a script. |
| The oracle missed process completion, CSI-prefixed Run barriers and grouped runner restarts | Those boundaries are reconstructed directly from physical native frames. |
| The generic render oracle did not check printed occurrence numbers | It derives observed blocks from label changes, timestamp rollback and runner restarts, then checks the heading and every row. |

The new script oracle imports no production parser, spans or scopes. All six
expected jobs must display their complete original script and in-scope result;
every sibling PASS must have the script-comparison title. One valid manual
six-job control passed and twelve independently constructed invalid variants
were rejected after correction. Its 18 committed tests also reject omitted
echoes, missing jobs, invented titles, byte/line changes and a false additional
comparison even when the required six jobs are otherwise present.

Root's eight automated mutation probes rejected shifted spans, omitted raw
readback equality, the wrong recovery namespace, wrong displayed line numbers,
truncated diagnostics, missing continuation, ignored second-command identity
and ignored occurrence attribution. Every mutated file was restored byte for
byte before publication. Additional author probes exercised header validation,
unknown-group barriers, missing command echoes and corrupted displayed results.
The hosted mutation receipt records its own exact source hashes and outcomes.

The separate [fresh SciPy capture](evidence/gh-actions-logs/cb22bc1/README.md)
qualifies an actual native `Test` label at `cb22bc1`; API metadata never replaces
`UNKNOWN STEP`. Complete-script comparison, named-step correspondence, ordinary
pipe behavior and model-visible native harness consumption retain separate
evidence gates. The sections below describe earlier review snapshots.

## Earlier diagnostic and scale review

This review follows the pushed PR #193 candidate
`3afec0ada0e6bd585c1c9a40526a8fc620f9f1ce`. It records four product corrections,
local regression evidence and stronger acceptance gates. **The product correction
snapshot passed hosted qualification at `d7844c5`**, with 2,181 tests and no failures
or skips; the later oracle correction is identified separately below. The earlier [acceptance report](GH-ACTIONS-LOGS-ACCEPTANCE.md)
and its receipts retain their own commit identities; they do not qualify these changes.

The product fixes were tested locally at
`45b5c227144bb9d3b97ac404cbd4d7df9b28ccf0`, integrated as
`402cf33a033bea8180730469d0e452d0191a73fb`. The scale tests were integrated as
`58299179d0be53d88a0c983fc323cfbc3cee47e1`. SHA-256 values for the two changed
production files were recomputed and matched across the review and integration worktrees. The observed
local runtime was Node **24.22.3**; this is separate from the pinned hosted runtime.

The first compiled follow-up was published as
`d7844c5a610cbee981953a0d89e87298a819f7bc`, tree
`72a12fb33b345cdbcc1834c0d22159f158964afc`, with
[CI 47553209225](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47553209225).
The root integration passed **42 focused tests, no failures/skips**, typecheck,
build and structure. Its six mutation probes separately killed a source-span
shift, missing raw equality, legacy recovery namespace, wrong printed line,
four-row diagnostic cut and missing continuation. Every source file was restored
byte for byte and the corresponding tests returned green. The
[local receipts and bounded test output](evidence/gh-actions-logs/adversarial-review/manifest.json)
identify source hashes and preserve the RED/GREEN evidence.

## Four product corrections

| Finding | Reproduction and consequence | Correction |
| --- | --- | --- |
| Short failure bodies were cut before their cause | The non-Go branch selected only the marker and three following rows. A native Node TAP failure consequently showed `not ok`, `---`, `duration_ms` and `type`, omitting its cause, source location, expected/actual and stack without a specific continuation locator. Go panic also lost its unindented cause/stack, including when no `--- FAIL:` preceded it. | A [pure diagnostic helper](../src/profiles/gh-actions-failure.ts) retains Error chains, TAP YAML diagnostics and Go panic bodies. Selection stops at step or command/group boundaries. A byte-budget cut publishes the excerpt and the exact remaining source range together. The ending has reserved space, and a fitting body is no longer cut at an arbitrary 128 rows. |
| Ordinary `make test` did not establish its command anchor | The `make` regex branch consumed a space before the outer separator required another one. `make  test` compared sibling package results; `make test` lost the same comparison. | The common separator now handles `make`, `make test` and `make  test`. |
| Failed-only capture denied siblings that were present | Two failed jobs could both appear and be compared while the heading still said sibling logs were not captured. | The heading says successful sibling jobs or steps **may** be absent. It does not deny captured failed siblings. |
| Repeated scans exceeded the route's processing budget | A large failed block plus many observed sibling blocks repeatedly scanned the failed job's step runs or command anchors inside the sibling loop. Only two reported job labels were needed. | Step-run and anchor indexes are built once per block; command-scope lookup uses binary search; comparison stops when its useful display budget is consumed. Failure counts are computed once. |

The TAP defect is visible in the inspected baseline artifact
`lean-large.installed-first-screen.txt`: each of the three excerpts ends after
`type: 'test'` at **L20978**, **L43107** and **L64176**, respectively. The complete
installed view occupies **2,660 bytes**. This establishes the truncation behavior;
an emitted test diagnostic does not establish a failed job conclusion.

A separate controlled failure was produced by the real Node TAP reporter and
wrapped in the admitted GitHub log framing. Its **12,763-byte** source produced a
**1,048-byte** pre-fix view without the cause. The corrected view is **2,458 bytes**
and includes the complete cause, location, expected/actual and stack. This local
observation is a diagnostic-preservation check, not a real `gh` or PTY execution.

## Local RED/GREEN and preservation

Eight new functional regressions failed against the baseline before source edits.
The final focused run passed **37 tests, 0 failures, 0 skips**: 26 existing pure
tests, nine new diagnostic/comparison tests and two scale tests. Typecheck and the
structure gate also passed. The [new diagnostic tests](../tests/gh-actions-failure-context.test.ts)
validate the displayed excerpts' UTF-16 spans against their original physical
source lines, including CRLF and Unicode.

Representative exact test names are:

- `short Error cause chains retain the complete diagnostic within the same command`
- `short Go panic retains cause and stack without a test marker`
- `short Go panic retains cause and stack after a test marker`
- `short TAP YAML diagnostics retain cause, expected/actual and source location`
- `a complete diagnostic that fits the byte budget is not cut at an arbitrary row count`
- `a bounded TAP excerpt identifies exactly the remaining diagnostic source range`
- `failure diagnostics never borrow output after a changed step or command`
- `make with normal single spacing admits the same proven comparison as double spacing`
- `failed-only capture can contain multiple failed siblings without denying their presence`

Three additional local preservation mutants were observed individually:

| Mutant | Required failing evidence | Restoration |
| --- | --- | --- |
| Return at most four diagnostic rows again | Error, Go panic and TAP cause/body tests fail. | Test exit 1 under mutation; original bytes restored; focused tests exit 0. |
| Remove the continuation text | `a bounded TAP excerpt identifies exactly the remaining diagnostic source range` fails. | Same RED, byte-exact restoration and GREEN sequence. |
| Shift each excerpt's source-span start by one UTF-16 unit | Source-range assertions fail, including the short Error test. | Same RED, byte-exact restoration and GREEN sequence. |

The source hashes before mutation, after restoration and in the integrated fix match:

| File | SHA-256 |
| --- | --- |
| `src/profiles/gh-actions-failure.ts` | `b7fbabacecffeb1053a566af4b947784822a7ce61b661ac5a952255322801faf` |
| `src/profiles/gh-actions-view.ts` | `62a26d55787e41256d417d2b5ef879de729e45f9fdef5e4a3624fb8744a11932` |

### Independent scale check

The [scale regressions](../tests/gh-actions-view-scale.test.ts) instrument row/scope
traversals in isolated subprocesses. Their **64 visits per input row** bound tests
these repeated-scan regressions; it is not a universal latency guarantee.

| Exact test | Input | Baseline RED | Corrected GREEN |
| --- | ---: | --- | --- |
| `gh view bounds repeated step-runs scans across 20k sibling blocks` | 40,000 rows; 3,020,001 bytes | Exceeded 2,560,000 visits in `uniqueStep`. | Passed traversal bound. |
| `gh view bounds repeated anchor-counts scans across 20k sibling blocks` | 60,001 rows; 4,280,072 bytes | Exceeded 3,840,064 visits in the repeated anchor filter. | Passed traversal bound. |

An independent review agent (House) also ran the same controlled **80,000 + 80,000
row**, **12,800,001-byte**, two-label scenario before and after the fix. The baseline
did not finish under external `timeout 12s` and exited **124**. Loading the corrected
profile directly from commit `45b5c22` finished with exit **0**, reporting **974 ms**
for `createGhActionsView` and a **12,265-byte** view. These are single local
observations. They exclude native fetch, raw-store publication, broker transfer
and terminal output, and do not establish an end-to-end or cross-host deadline.

The large probe can be reproduced from the checkout without retaining its raw
output. Run the same command in the pre-fix and corrected worktrees:

```sh
timeout 12s node --import tsx --input-type=module <<'JS'
import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';
import { createGhActionsView } from './src/profiles/gh-actions.js';
const row = (job, body) => `${job}\tBuild\t2026-12-05T12:00:00.000Z ${body}\n`;
const source = row('failed-job', '##[error] initial failure') +
  row('failed-job', 'original detail retained').repeat(79999) +
  row('sibling-job', 'Current runner version: repeated producer payload').repeat(80000);
assert.equal(Buffer.byteLength(source), 12800001);
const start = performance.now(), view = createGhActionsView(source);
assert.ok(view);
console.log({ elapsedMs: performance.now() - start, viewBytes: Buffer.byteLength(view.text) });
JS
```

## Stronger consumer proof gates

The integration includes `837170cf97ebc9802c2c07a87e79f8c6a8763699`:

- The [render oracle](../scripts/gh-actions-render-proof.mjs) reconstructs displayed
  source rows independently from the capture, without consuming profile parser
  rows, spans or excerpt metadata. It checks body, timestamp, job, step, inclusive
  range and escaping. `rendered source lines are independently verified against
  the captured bytes` rejects modified text, timestamps, attribution, line numbers,
  duplicated rows and omitted rows. Public capture measurements now invoke this
  oracle in addition to span and raw-byte checks.
- The [native harness proof](../scripts/gh-actions-opencode-smoke.py) requires the
  installed `gh` shim, installed CLI and native `gh` execution in the observed
  order and process, with exact argv. The workflow requires a
  `passed_native_boundary` receipt and this activation evidence. An unavailable
  provider produces a failing gate, rather than green acceptance with pending
  model consumption. The fault test is named `native harness proof rejects
  missing activation and unavailable model consumption`.

These gates are exercised by the exact-SHA workflow. The
[d7844c5 receipts](evidence/gh-actions-logs/d7844c5/README.md) prove the stronger
activation/provider gate and corrected product, before the subsequent missing-body
oracle correction below. The draft PR links the latest exact-head result. Compact output
inside ordinary non-PTY OpenCode remains pending; the proof concerns its native
boundary and subsequent model consumption.

The independent cross-review found one additional false pass in the initial
render oracle: removing all 39 rows of the first failure excerpt while retaining
its `L1–L39` heading was accepted if another excerpt still had a row. The verifier
now starts each check from the evidence heading and requires every promised
source row, rather than waiting for a rendered row to begin validation. Fixed
section grammar keeps shared payload text from being interpreted as a heading;
orphan rows remain invalid. A permanent test reproduced the false pass before
the fix. House's separate 39-row deletion reproducer now rejects it while the
unaltered 40-row, two-excerpt view remains valid. The
[RED](evidence/gh-actions-logs/adversarial-review/review-house-oracle-deletion-red.txt)
and [GREEN](evidence/gh-actions-logs/adversarial-review/review-house-oracle-deletion-green.txt)
outputs are retained. Candidate `d7844c5` predates this oracle correction.
The correction was published in `5deb92a60818e26a50c2f3a31b3a93baf4933ccb`,
with [CI 47553865555](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47553865555).
The [independent review receipt](evidence/gh-actions-logs/adversarial-review/review-house-oracle-receipt.json)
records the exact oracle hash. Its scope is rendered excerpt fidelity; occurrence
numbers, inventories, shared-payload claims and comparison selection have separate
profile tests. The harness receipt observes its exported tool output and subsequent
model response, not the provider's wire payload.

## Evidence identities and remaining limits

The following existing artifact hashes were recomputed locally during review;
they identify the inspected evidence, not qualification of the follow-up:

| Artifact | SHA-256 |
| --- | --- |
| Candidate `3afec0a`: `lean-large.installed-first-screen.txt` | `6cfef59d08b856dc98db5b3513778122eee7d1db3cf2e45367898b9dc4fe67a4` |
| Candidate `3afec0a`: `public-measurements.json` | `16389a64108b8d6062e03f4775f0707c917316dd9fe2b34c42504f99025d7439` |
| Local `tmp-lamport-mutation-report.json` | `a0d126870b66f4c50865beaaa2c7152853950cfa249a3728a16678fe246d2458` |
| Local `review-house-performance-green.log` | `3162fb57e79ab902f8392782443a2b9d65c370a166f5a139ae3948f876b1bbe0` |

The selected local reproduction receipts and short test outputs are retained in
[adversarial-review](evidence/gh-actions-logs/adversarial-review/manifest.json),
without complete raw captures. They are not hosted artifact receipts. The later
[follow-up readability observation](benchmark/gh-actions-matrix-readability.md)
judged both changed pure views and the actual installed full view in three new
sessions, using the same prompt and one read per agent. Native/comparator inputs
remain byte-identical to the earlier pilot; no human speedup is claimed. The
old named-step holdout cannot qualify changed profile source through its former
byte-identical-source argument.

The historical **7,198,130-byte** capture remains unavailable and unrecovered.
Its [recorded hash](benchmark/gh-actions-matrix-logs.md) is
`b8d5e477b2cd42b5135556f1a6d52e2646f0aed47348cc0c052ac8bbd4b56803`.
The inspected baseline receipt reports a current **6,143,797-byte** capture,
including explicit attempt 1, with original and recovered hash
`79f882f535b1de4534e85b9c94a8d475fd3c82b7da80261c89a99c080093e545` and
`pinnedHashMatches: false`. Those raw bytes were not re-fetched or re-hashed for
this review. The earlier 7,209,048-byte controlled recovery test and this new
12,800,001-byte reducer stress case remain separate forms of synthetic evidence;
neither resolves the historical capture gap.

The [corrected-product snapshot](evidence/gh-actions-logs/d7844c5/README.md) records
new installed process/recovery results and public measurements. Its large public
view now includes all three 23-line TAP diagnostics, rather than only their first
four rows. The final PR-head CI independently runs the missing-body oracle gate,
six mutation probes and the complete acceptance workflow.
