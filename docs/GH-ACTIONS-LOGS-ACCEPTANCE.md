# GitHub Actions matrix-log acceptance

This document preserves the qualification campaign begun in [draft PR #193](https://github.com/gustavomhss/HuGR-Lean/pull/193) and integrated through successor [#217](https://github.com/gustavomhss/HuGR-Lean/pull/217) after v0.7.0. The current supported surface is defined in [GH-ACTIONS-LOGS-SUPPORTED-SCOPE.md](GH-ACTIONS-LOGS-SUPPORTED-SCOPE.md): foreground Bash/Zsh terminal compaction with exact local recovery, plus the separately qualified [merged #233 generic Linux Bash captured-shell route](plans/GH-GENERIC-CAPTURE-CANDIDATE.md). Ordinary non-TTY Codex/OpenCode and other unqualified hosts stay native. These routes shipped in [v0.8.0](DISTRIBUTION.md#published-080--artifact-identity). The receipts below retain their original candidate identities; this record authorizes no new version, tag or publication.

The work started from handoff `7a8ece164d370befee6d12c0e4ed74e6fd440185` on `codex/lean-ci-matrix-logs`; the first compiling candidate was `54c9ea5ea2176ddf0c493c83b9cc4d5c8509fee8`. Historical candidate and failure statements below remain scoped to their named commits and runs.

The implementation puts original failure evidence and corresponding job locations
early in a bounded terminal view. An omitted byte is authorized only after the
complete original is saved, read back and compared byte for byte. The independent
collector from [#191](https://github.com/gustavomhss/HuGR-Lean/pull/191) still owns
the original and the terminal writer if the Node process dies.

The [native-harness follow-up](benchmark/gh-actions-native-harness.md) adds a
separate interactive-PTY qualification gate and stronger session-leading
passthrough checks. Its exact-head CI receipts determine coverage. The
production collector and foreground admission were unchanged in that follow-up; a replacement
session-owner experiment was rejected after a descendant-SIGHUP regression.

The [adversarial review of bb8](benchmark/gh-actions-matrix-review.md) subsequently
found three reproducible defects: Run-script source literals counted as failures,
indented child TAP assertions omitted from the first view, and successful native
signal handlers converted into interrupted exits. The corrections preserve header
source classification, nested assertion context and the native/processing phase
distinction. Foreground admission and session ownership remain unchanged. Older
package and harness receipts below do not qualify the revised production files.
New exact-head CI, package hashes and coverage require the revised candidate's
own execution and artifact verification; the PR records those results separately.

The measurements below are retained snapshots bound to their named commits.
The named PR comments and exact-head artifacts report their latest results. Later native
captures may emit `UNKNOWN STEP` where an earlier capture emitted a named step;
those later captures do not requalify named-step correspondence.

## Retained e5d2a47 script and named-step snapshot

Candidate `e5d2a470b34d2fadf909ecf526a189e51992ffbc` closes the measured jq
sibling-context gap. It validates the full native Run header, compares every
echoed command, and retains that script through internal make output. Expanded
script comparisons display both complete scripts before a comparative result. Malformed or
repeated headers, different later commands and execution boundaries abstain.
`UNKNOWN STEP` remains literal. The
[new snapshot](evidence/gh-actions-logs/e5d2a47/README.md) binds the public captures,
installed calls, hashes and qualification gates to
[CI 47563951003](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47563951003).
The completed run passed **2,256 tests with zero failures or skips**, all 44
controlled process checks and eight restored mutation probes. The complete
artifact's SHA-256 was verified before retaining its bounded evidence.

On jq run `46908238911`, all three Windows failures and all three matching
Linux/macOS PASS results now appear in **8,175 bytes / 3,098 tokens** in the pure
view and **8,455 bytes** in the installed view. The independent script oracle
requires all six jobs, original command echoes, exact result subjects and correct
physical line attribution. It rejects missing comparisons even if other displayed
rows are valid. The generic render oracle now also checks observed block numbers.

The [new first-view observation](benchmark/gh-actions-matrix-readability.md#complete-observed-run-script-six-job-comparison)
identified the six-job comparison and all original locations in **29,670.990 ms**,
with one read and no recall. The native first 16 KiB did not contain those results.
The reader retained unknown step/job conclusions and identified the unavailable
specific test results in the other Linux blocks. The result qualifies the pinned
six-job task; it is not complete test-result coverage for every observed block or
a measured human/statistical speedup.

**Public named-step correspondence was qualified on SciPy in this snapshot.** Run
`47558883126`, attempt 1, emits native `Test` rows for the failing torch matrix job
and the JAX sibling. The installed **6,638-byte** view contains the exact failure
at **L4565** and JAX aggregate result at **L7613**. Both the pure and installed
named-step gates pass, without substituting API metadata. The first fresh capture
was made 524,104 ms after the run finished; the integrated candidate recaptured
the same 1,479,903 bytes at 1,332,381 ms. Its archive has 26 step entries. This
demonstrates retained native labels on this run, without inferring a general
service retention deadline. The JAX aggregate is not a claim that the torch
parameterized failure passed under JAX.

Installed coverage in this snapshot comprises **18 real-gh cases**: ten compact calls,
four pipe/redirection controls and four unsupported/native forms. All ten printed
receipts recall the independently observed same-invocation PTY bytes exactly;
all **406 displayed source-row occurrences in 69 excerpts** pass the independent
render oracle. Compact model-visible harness output has a separate
[qualification gate](benchmark/gh-actions-native-harness.md). Other material limits
are macOS/Windows host execution, live interactive-picker selection and the
unavailable historical 7,198,130-byte capture. The current public large capture
and separate 7,209,048-byte controlled test retain their own hashes.

Native OpenCode command/model consumption is still qualified separately from
compact terminal output. The later source review of OpenCode 2.4.5 still finds a
pipe transport for its model tool. Codex exposes a native PTY option in the
inspected source, but that capability alone does not qualify an executed route.
The [route receipt](evidence/gh-actions-logs/harness-terminal-route.json) records
the exact pins, local terminal probe and remaining admission question; foreground
checks and the independent collector were not relaxed.

## Previous Automake and native-coverage snapshot

Candidate `206ddd0f9c865fcb4449de849483b06f7267ac08` adds conservative Automake
`FAIL: <test>` / `PASS: <test>` recognition, keeps test and Go package subjects
separate, and declines an unrelated last row when a known subject is missing.
Its [hosted snapshot](evidence/gh-actions-logs/206ddd0/README.md) records a second
mixed public matrix, nine installed compact calls and 17 real-gh cases. Every
installed printed row now passes the independent rendered-source oracle against
that invocation's broker stream, in addition to complete byte-exact recall.

The new jq run `46908238911`, attempt 1, captures **5,079,086 bytes**, recovered
exactly with SHA-256 `fabeff3083b980433c39cfd3e75f8ba580972d4e53fdd40d0fb9939338e872b9`.
Its pure view is **9,540 bytes / 3,659 tokens**; the installed view is **9,824 bytes**.
The separate same-invocation terminal stream is **5,079,389 bytes**, including
303 native progress bytes, and has its own identical original/recall digest.

**At that snapshot, public named-step qualification remained pending.** Its actual
capture emits only `UNKNOWN STEP`. Its complete archive inventory contains 24
job logs and 24 `system.txt` entries, without per-step log entries. The pinned
CLI source falls back to a job-wide segment when those entries are absent.
Metadata declaring `Test` does not repair or rename that native output. The new
semantic gate qualifies only actual native named steps with displayed original
failure and sibling results; controlled deletion, title and attribution faults
are rejected. The inventory diagnoses the current archive shape, not why older
captures differed or how to recover their unavailable bytes.

The [new first-view observation](benchmark/gh-actions-matrix-readability.md#mixed-jq-follow-up)
identified all three Windows blocks, `tests/shtest` and exact original locations
from the installed view in **24,083.893 ms**, without recall. The native first
16 KiB did not expose those failures. Neither input exposed Linux/macOS results
for the test, so neither produced a complete matrix comparison. This is a
measured coverage limit, not a success inferred from compression. The six prior
public original/view hash pairs are unchanged; their earlier readability inputs
remain the same bytes.

The [native-harness route investigation](evidence/gh-actions-logs/harness-terminal-route.json)
keeps compact harness support pending. OpenCode 1.18.17's native model tool uses
pipes and offers no PTY argument. The additional native `exec_command(tty=true)`
probe in this workspace exposes `/dev/console` without a foreground group and
without the required system Ruby. The normal admission checks remain in force.
Actual OpenCode command/model consumption is qualified separately by each CI
receipt; no harness/provider adapter was introduced.

## Earlier diagnostic and scale qualification

Review after published candidate `3afec0ada0e6bd585c1c9a40526a8fc620f9f1ce`
found truncated Error/panic/TAP diagnostics, repeated-block work that could exceed
the broker response window, a single-space `make test` anchor mismatch, and an
overstated `--log-failed` absence message. The follow-up fixes passed
[CI 47553209225](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47553209225)
at `d7844c5a610cbee981953a0d89e87298a819f7bc`: **2,181 tests, zero failures/skips**,
typecheck, build, structure, installed-package smoke, 44 process checks, 16 real-gh
cases, actual OpenCode native-tool/model consumption and six restored mutants.
The [retained corrected-product snapshot](evidence/gh-actions-logs/d7844c5/README.md)
contains the new hashes, sizes, phase timings, native recovery and package receipts.

The real large capture now exposes the complete three TAP diagnostics, including
cause, expected/actual, source location and stack, in **6,579 bytes / 2,687 tokens**.
The mixed pure view is **8,836 bytes / 3,159 tokens**; failed-only is **5,990 bytes /
2,038 tokens**. A [fresh follow-up readability observation](benchmark/gh-actions-matrix-readability.md)
judged both changed pure views and an **8,159-byte installed terminal view**. The
full views answered the Windows and sibling questions with exact locations in
42,470 ms (pure) and 30,670 ms (installed), each without another evidence read.
Failed-only identified Windows in 29,078 ms and reported the missing siblings.
These single observations are not a speedup claim.

Independent cross-review also closed a false pass in the rendered-source oracle:
every promised excerpt body is now required. That correction was published as
`5deb92a60818e26a50c2f3a31b3a93baf4933ccb`, separately from the snapshot above.
The [review record](GH-ACTIONS-LOGS-REVIEW.md) explains all corrections and RED/GREEN
proof. The draft PR links the latest exact-head CI and artifact; each retained
receipt qualifies its own SHA. The earlier named-step holdout does not qualify
the changed profile through its former source-identity argument. Public captures
in that snapshot preserved `UNKNOWN STEP`; its named-step regression coverage was
controlled. The retained e5d2a47 SciPy qualification is recorded above.

## Earlier completed qualification

The measurements and tables in the remainder of this original implementation
record use the earlier snapshot explicitly identified below. The follow-up
snapshots and readability section above are also historical measurements bound
to their named commits, not qualification of the revised production files.

**The earlier terminal path and native harness boundary passed hosted qualification.**
The recorded snapshot is candidate `ec035466e5047a3d54887b37f78d001b7b186159`,
[CI run 47546978489](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47546978489).
Its [retained receipts](evidence/gh-actions-logs/ec035466/README.md) bind the installed
package, real `gh` invocation, same-invocation PTY recovery, public measurements,
process faults and actual OpenCode model consumption to that SHA. The draft PR
links the latest exact-head rerun; a receipt always qualifies its own candidate.
Compact output inside OpenCode, other operating systems and recovery of the
unavailable historical 7.2 MB capture remain outside the proved scope.

## What changes after activation

After one `hugr-lean on`, a newly activated Bash or Zsh shell keeps the same command:

```sh
gh run view 47482515888 --log -R cli/cli
gh run view 47482515888 --log-failed --repo=cli/cli
gh run view --job=145556516920 --log -R cli/cli
gh run view --repo=cli/cli --attempt=1 --log 47482515888
```

The native process receives the original argument values and ordering, once.
The terminal route requires all three ordinary descriptors to refer to the same
foreground terminal, a qualified process-group relationship, and the independent
system Ruby broker. Ordinary pipes, redirections and unsupported invocations keep
their native descriptors. A failed workflow whose logs were fetched successfully
can be compacted; a failed or interrupted `gh` fetch retains its original result.

The bounded view contains source line numbers, timestamps, observed job labels
and occurrences, step labels, original failure excerpts, exact shared payloads,
and corresponding evidence where it can be established. `UNKNOWN STEP` remains
`UNKNOWN STEP`. An exact common command anchor may support a comparison, but does
not invent a step name. Repeated anchors and ambiguous boundaries cannot lend
another command's result to the current command. Job conclusions remain unknown
unless the captured text establishes them; a package `FAIL` is an emitted result.

The receipt printed at the end is executable:

```text
[full output: hugr-lean recall gh-actions:<32-hex-character-id>]
[original: <bytes> bytes; SHA-256 <digest>; local retention up to 72 hours]
```

`hugr-lean recall gh-actions:<id>` returns the complete original, with original ordering,
line endings and control bytes. `hugr-lean recall gh-actions:<id> --lines 3034-3076` can inspect
the source range displayed by the full mixed-run example. Reordered display text
escapes terminal controls; recall is the exact original stream. A native terminal
progress prefix is retained in recovery and does not shift physical line numbers.

Run-plus-job syntax deliberately stays native: `gh 2.79.0` ignores the run ID when
`--job` is supplied, and warns on a prompt-enabled terminal. No-ID selection, normal summaries, JSON, help and
unqualified grammar also stay native. The implementation does not claim every
GitHub CLI version or every terminal-output shape.

## Acceptance ledger

The governing contract is [A1–A6 in the brief](GH-ACTIONS-LOGS-BRIEF.md). The counts
and results in this ledger, including the 44 process checks, belong to the
`ec035466` snapshot identified above. The current PR reports new execution of the
changed collector and profile separately.

| ID | Implemented evidence | Qualification and limits |
| --- | --- | --- |
| A1 — Invocation | Strict admission, exact original argv, explicit run and job-only forms, `--attempt`, `-a`, `--repo`, `-R`, equals and separate values; unsupported native routes | Eight real compact invocations, four pipe/redirection comparisons and four unsupported native forms pass, with one native execution per call. Run + job remains native. The final CI separately requires the prompt-enabled warning, as explained below. Live interactive selection is not automated. |
| A2 — Evidence | Mixed and successful public matrices, an earlier named-step holdout, repeated labels/anchors, retry boundaries, full short failure body, UTF-16 spans, UTF-8/BOM, tabs, CRLF/LF, Unicode and controls | Public source ranges and raw round trips pass at the recorded snapshot. The earlier named-step receipt used identical pure-profile source through `3afec0ad`; it does not qualify the changed follow-up profile. The latest holdout emits `UNKNOWN STEP`. Unknown boundaries decline; no inferred job IDs or conclusions. Retry ambiguity is tested with controlled fixtures. |
| A3 — Readability and scale | First views under 16 KiB; public captures, pinned tokenizer, view/save timings; five fresh-agent first-view observations; native and gh-bench baselines | Pilot supports evidence availability, not a statistical or human speedup. Historical 7.2 MB hash was not reproduced; current public capture and separate 7.209 MB controlled test are identified below. |
| A4 — Exact recovery | Save plus readback before replacement, printed receipt, byte equality and SHA-256, owner-only modes, finite TTL/capacity, mismatch/save/full/expiry/encoding/boundary/stall/oversize checks | All eight installed real-`gh` recalls match the independently observed merged PTY stream from that invocation, including native progress bytes. Public and controlled round trips also pass. Raw logs and raw-store entries are excluded from artifacts. |
| A5 — Process boundary | Bash/Zsh PTYs; stdout/stderr pipes and files; pipefail; native nonzero status; Ctrl-C/SIGTERM; SIGINT/SIGTERM during readback; three Node SIGKILL stages; startup fault and one-execution checks | 44 controlled process checks, existing curl collector smoke and the full shared regression suite pass. Keyboard Ctrl-C byte comparison uses echo off and `NOFLSH`; its scope is stated below. |
| A6 — Native tool and package | Exact-SHA pack/install, native OpenCode 1.18.17 Bash invocation, distinct subsequent model response, pipe/redirection controls, mutation and byte-exact restoration | Actual native tool consumption passed without an adapter. Compact OpenCode support stays pending because its ordinary non-PTY tool cannot safely be distinguished from user pipes. The recorded snapshot and final PR-head CI are identified separately. |

## Qualified execution environment

| Surface | Observed version and scope |
| --- | --- |
| Host | Ubuntu 26.04.1 LTS, x86_64; runner image `ubuntu-26.04` / `20261129.15.1`; Linux `7.0.0-1020-azure`, glibc 2.43 |
| Native shells | Bash 5.3.9 and Zsh 5.9; foreground PTY compact route and ordinary native pipes/redirections |
| GitHub CLI | 2.79.0 only; official Linux amd64 archive pinned by SHA-256 |
| Runtime and broker | Node 22.17.1; system Ruby 3.3.8; strace 6.19 used for independent observation |
| Harness | OpenCode 1.18.17, `opencode/big-pickle`; actual native Bash tool and later model consumption, with native output |

The OS labels inside matrix logs describe remote GitHub jobs, not operating systems
on which Lean itself was qualified. No macOS or Windows host qualification is claimed.

## Public corpus and exact recovery hashes

Captures use GitHub CLI **2.79.0**, Node **22.17.1** on hosted Linux and
`@dqbd/tiktoken@1.0.22` with **o200k_base**. The table separates the complete ordinary
stdout capture from the bounded pure view. Installed views additionally carry the
receipt and can describe a qualified terminal progress prefix.

| Capture | Original bytes | Original tokens | Pure-view bytes | Pure-view tokens |
| --- | ---: | ---: | ---: | ---: |
| [cli/cli mixed run 47482515888](https://github.com/cli/cli/actions/runs/47482515888), `--log` | 434,849 | 175,322 | 8,239 | 2,946 |
| Same run, `--log-failed` | 79,377 | 31,072 | 6,193 | 2,132 |
| [cli/cli successful run 47521766050](https://github.com/cli/cli/actions/runs/47521766050) | 464,232 | 186,994 | 3,367 | 1,200 |
| [Lean run 47533390872](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47533390872), current capture | 6,143,797 | 2,326,189 | 2,380 | 837 |
| [jqlang/jq holdout 47538711099](https://github.com/jqlang/jq/actions/runs/47538711099), current capture | 4,302,668 | 1,687,237 | 5,324 | 1,790 |

Each row above was reconstructed by the existing RawStore and compared as a
buffer, not only as a decoded string or a matching digest. Every selected excerpt
was checked against the same capture's physical line range and UTF-16 span.
Original and recovered SHA-256 values were equal:

| Capture | Original = recovered SHA-256 |
| --- | --- |
| cli mixed | `f977f0b7c154544179b8a9d702e59d6ede470995e1d5d8adfcabcd3b02e4fe6e` |
| cli failed-only | `23010aa45f1f2fedcf35b710e83691cf5b077a37f22a2264016f3dc23568a3d6` |
| cli successful | `ca23653c3f335a4c44c4ef7ab528771c3d418dbc72f9f8f32a0e8698c15e1063` |
| Lean current | `79f882f535b1de4534e85b9c94a8d475fd3c82b7da80261c89a99c080093e545` |
| jq current holdout | `1cf4e4deb7959804b626dd0c3d592f3f3f1c3c7c2b175b9afd74f6b2155452ae` |

The mixed capture has six observed blocks; the current jq holdout has 24 and emits
`UNKNOWN STEP`. The three CLI sample hashes reproduce the handoff references.
The public metadata, run attempt, source commit, timings, counts and per-excerpt
validation totals belong to `public-measurements.json` in each exact-SHA CI artifact.

The [earlier named-step holdout receipt](evidence/gh-actions-logs/named-step-holdout.json)
from candidate `35c99f90c0c16c9df9a6a02e5f99d4699c4f79b5` records the same jq run
with actual `Build` and `Test` labels: **4,352,730 bytes / 1,697,119 tokens**, a
**5,133-byte / 1,736-token** view, and original = recovered SHA-256
`26f2e985bbc831f8b222b983d51c6dddde627265c536cff6a3e326879414a1d7`.
Its 12 selected source ranges and complete raw round trip passed. The parser,
preamble and view source files are byte-identical between that candidate and the
recorded `ec035466` snapshot. This is public pure-profile evidence for named-step
correspondence, not a claim that the latest installed holdout contained named steps.
The later bytes and labels differ; the cause was not established, and neither
capture is silently substituted for the other.

At candidate `ec035466e5047a3d54887b37f78d001b7b186159`, the median of three pure-view
constructions and the single save/readback measurement were:

| Capture | Native fetch, ms | Pure view median, ms | Save + verified readback, ms |
| --- | ---: | ---: | ---: |
| cli mixed | 1,716.23 | 17.21 | 9.82 |
| cli failed-only | 1,027.82 | 2.90 | 6.12 |
| cli successful | 1,796.75 | 17.62 | 15.78 |
| Lean current | 1,782.33 | 283.02 | 106.48 |
| jq current holdout | 3,296.64 | 158.88 | 61.05 |

These are observed phases on one runner, not an isolated end-to-end overhead
estimate. The benchmark's cumulative maximum RSS reached 407,776 KiB and includes
the tokenizer, successive captures and retained allocations; it is not the feature's
isolated memory cost. Installed terminal timings are recorded separately. The
7.209 MB controlled installed invocation completed in 965.11 ms with a 12,468-byte
view in that run.

### Installed native terminal measurements

The [native receipt](evidence/gh-actions-logs/ec035466/native-terminal-measurements.json)
records one original `gh` execution per call, exact argument values and order,
confirmed master-PTY EOF, owner-only recall entries, and a byte comparison against
the independently reconstructed stream from that **same invocation**. All eight
compact calls exited 0 and produced a view below 16 KiB, including the usable receipt.

| Case | Shell | Captured PTY bytes | Complete view bytes | Separate native call, ms | Activated call, ms |
| --- | --- | ---: | ---: | ---: | ---: |
| `cli-mixed` | bash | 435,067 | 8,518 | 1,479.70 | 2,001.68 |
| `lean-large` | zsh | 6,144,015 | 2,660 | 6,129.28 | 7,278.63 |
| `cli-failed-only` | bash | 79,612 | 6,471 | 1,324.22 | 1,902.01 |
| `cli-pass` | zsh | 464,450 | 3,646 | 1,602.06 | 2,186.57 |
| `jq-holdout` | bash | 4,302,988 | 5,604 | 4,564.05 | 5,475.11 |
| `attempt-ordering` | zsh | 435,067 | 8,518 | 1,534.07 | 2,179.99 |
| `job-equals` | bash | 79,595 | 6,404 | 1,084.36 | 1,863.35 |
| `job-separate` | zsh | 79,578 | 6,471 | 1,164.96 | 1,803.99 |

Both elapsed columns include network retrieval and strace observation. They are one
observation per call, not an isolated estimate of Lean overhead. The captured PTY
includes progress-control bytes absent from ordinary stdout. Separate invocations
can produce different animation bytes; their hashes are not required to match.

| Same-invocation capture | Original PTY = recalled SHA-256 |
| --- | --- |
| `cli-mixed` | `0919e2427d1dcdf6b40e02f8263043fbfccccc61a2df5819f600adfb236403c9` |
| `lean-large` | `6c56e6b52fde3d216d5654eba57fa7ff348bff41fc1f353714475bb94623bbbf` |
| `cli-failed-only` | `511786a4d3e6f2f70ee3a26c578dc34aea1a934e305312e0f0fb826df175528c` |
| `cli-pass` | `1efcdd898b03f5859bbedce4496ca3abed1f315b90061165ae43a18215738500` |
| `jq-holdout` | `db1840bcb3f063c7b5f1ecbfad2bffbd578c828095e073475bd02b2ab24a397d` |
| `attempt-ordering` | `0919e2427d1dcdf6b40e02f8263043fbfccccc61a2df5819f600adfb236403c9` |
| `job-equals` | `55e2299efbb3c4d77881a4ff8b00800fc35e0bcd756479c0bad0205f8a46cde0` |
| `job-separate` | `df7725eaa222821dbcc0aab4c40f48991c827c1ad183b44ebf69df2f0f5ac77c` |

Four additional real cases prove Bash/Zsh pipe and file redirection byte equality.
Four native passthrough cases cover run + job, help, summary and
JSON, comparing each terminal output to that invocation's actual producer writes.
No-ID admission remains native; live picker selection was not automated.
The recorded snapshot inherited `GH_PROMPT_DISABLED=1`, so its run + job case
does not prove emission of the warning itself. The final proof removes that setting
only for this explicit-ID case and requires the native warning exactly once,
before the first log row, in both the baseline and activated invocation. The final
PR-head CI receipt records that observation separately.

### The historical 7.2 MB discrepancy

The [handoff benchmark](benchmark/gh-actions-matrix-logs.md) records **7,198,130 bytes**,
SHA-256 `b8d5e477b2cd42b5135556f1a6d52e2646f0aed47348cc0c052ac8bbd4b56803`.
Fresh captures of that same run with the pinned CLI return **6,143,797 bytes**,
SHA-256 `79f882f535b1de4534e85b9c94a8d475fd3c82b7da80261c89a99c080093e545`.
Explicit `--attempt 1` produces that same current hash. The historical bytes were
not available in the two task workspaces. Their recovery has **not** been proved,
and the older benchmark has not been silently replaced.

A separate controlled valid log contains **7,209,048 bytes**, SHA-256
`500f32523c4c89ad887ea1dcc547cd90263b18f58692def47282a72bad7cef89`.
It exercises the installed terminal path, bounded view and complete byte recovery
above the historical size. It is original test material, not a public capture.
The current 6.14 MB public log independently exercises real native log content.

## What the first view reveals

The full mixed view identifies `build (windows-latest)` and the test
`TestPrepareFeatureFlagWorkerEnv`. It retains the 43-line body at **L3034–L3076**,
including the subtest, assertions in `feature_flags_test.go:507`, `:508`, `:509`,
and the expected `runneradmin` versus actual `RUNNER~1` paths. It points to:

| Observed job | Common command anchor | Result for `github.com/cli/cli/v2/internal/ghcmd` |
| --- | ---: | --- |
| `build (ubuntu-latest)` | L565 | L606: `ok`, 2.454s |
| `build (macos-latest)` | L2108 | L2149: `ok`, 2.951s |
| `build (windows-latest)` | L2993 | L3076: `FAIL`, 0.883s |

All three preserve `UNKNOWN STEP`. The shared observed command is
`##[group]Run go test -count=1 -race -tags=integration ./...`.
Failed-only logs use different source offsets and explicitly lack sibling logs.

The [fresh-agent readability pilot](benchmark/gh-actions-matrix-readability.md)
uses the same prompt and one read per independent agent. Here, “first view” means
the bounded initial text of up to 16 KiB, not a physical terminal viewport:

| First view | Time until answer readiness | Requested evidence available without another evidence call |
| --- | ---: | --- |
| Native `--log`, first 16 KiB | 9,561 ms | No; only an earlier job's setup was visible |
| Native `--log-failed`, first 16 KiB | 4,857 ms | Job label only; failure body and siblings absent |
| Lean full view | 7,561 ms | Windows job/test/assertions and Linux/macOS results, all with source locations |
| Lean failed-only view | 6,882 ms | Windows failure and honest report that siblings were not captured |
| `gh-bench failures` v0.1.14 | 6,943 ms | Test names and timestamp; job, assertion file/lines and siblings absent |

Incomplete-response times are not time-to-correct-answer measurements. This is
one agent per arm, with no repetition or human participants. It demonstrates that
the full Lean view exposed the required evidence in that observation. It does not
establish statistical significance, a repeatable latency advantage or human speedup.
The pure views used in this pilot do not themselves contain a usable receipt ID;
installed receipt publication and recall are tested separately.
All five exact pilot input files were byte-compared with the `ec035466` artifact
and remain identical. The [snapshot manifest](evidence/gh-actions-logs/ec035466/manifest.json)
records these comparisons and their SHA-256 values; no second judgment is implied.

## Collection, failures and storage

The pure parser/view performs no I/O. The CLI owns the per-invocation RawStore
publication and readback. Input admission is capped at **16 MiB**, view construction
reserves **12 KiB**, and the complete displayed view including receipt is capped at
**16 KiB**. This route uses a **2-second** idle release and a **12-second** complete
broker exchange budget. The existing curl limits remain scoped to curl.

The original uses the existing RawStore in the dedicated
`~/.cache/hugr-lean/gh-actions` directory, with **64 MiB aggregate serialized
capacity**, **72-hour default TTL**, owner-only **0700 directory / 0600 file** modes
on the tested POSIX host, and no eviction of unexpired entries to make room. The
`gh-actions:` receipt prefix directs recall to this directory automatically. The
existing summary store's eviction and shorter reader TTL operate in its separate
default directory and cannot remove these records. A
missing, expired, mismatched or unsavable receipt cannot authorize a replacement.
An interrupted candidate may leave an unreferenced valid record until ordinary
expiry cleanup. A stalled asynchronous reducer is abandoned only after the broker
has finished returning the original to the terminal.

The process suite injects faults only in a private installed-package copy and
restores each modified file byte for byte. It kills only Node during capture,
after transfer before readback verification, and after an incomplete replacement
frame. It checks original bytes reaching a still-live terminal exactly once,
native invocation count, terminal survival and process status. It also covers
warnings/mixed diagnostics, nonzero exit, invalid encoding, BOM/CRLF, ANSI,
unknown boundary, oversize, stalls, startup failure, storage capacity/save/mismatch,
expiry, Ctrl-C, SIGTERM and pending-readback SIGINT/SIGTERM. The byte-equal keyboard
Ctrl-C check disables terminal key echo and enables `NOFLSH` to compare producer
bytes, recording those flags in its receipt. It proves producer output and signal
status in that configuration; default terminal key echo and queue flushing are
outside that exact-byte observation.

The real `gh` terminal produces a merged stdout/stderr PTY stream, including an
animated progress prefix absent from an ordinary stdout capture. Equality between
two independent terminal invocations is not an oracle because animation timing
can differ. The dedicated trace proof reconstructs the broker's master-PTY reads
from the **same invocation**, then byte-compares recall against that stream.
Native passthrough is checked against that invocation's actual `gh` family writes.
Raw traces, complete public logs and RawStore entries remain private temporary
data and are excluded from uploaded artifacts.

Three preservation mutants deliberately damage source spans, disable raw
readback equality and put gh records back in the evicting summary namespace.
Their designated tests must fail, then restored source hashes
and tests must match and pass. A separate parser test rejects reordered spinner
frames. The full regression suite also covers the shared terminal integration.

## Native harness reach

The actual **OpenCode 1.18.17** native Bash tool was launched normally after one
activation, using `opencode/big-pickle`. There was no Lean host plugin, provider
adapter or shell override. Its literal command was:

```sh
gh run view --job 145738785274 --repo cli/cli --log
```

At the recorded candidate `ec035466e5047a3d54887b37f78d001b7b186159`, the independent stdout
baseline, native tool output and exported completed tool state had the same
**19,565 bytes**, SHA-256
`64afdce89d70c4f90bb7052ba0d33c5ad2ed9cfa95405ea5abe8c2c9d3f7aaff`.
Native `execve` observation established one execution and unchanged argv. A
distinct subsequent model response reproduced `dispatch`, `UNKNOWN STEP` and runner
version `2.338.2`, with actual recorded token usage. Matched ordinary pipe and
redirection controls were byte-equal. The receipt binds tool/session/message IDs
and package CLI hash to the candidate SHA; no provider network payload was recorded.

**Compact harness support is pending.** This ordinary OpenCode tool uses non-PTY
descriptors. Those descriptors cannot safely distinguish a harness invocation from
a user's pipe, so the product keeps that route native. This observation proves
native command safety and model-visible consumption, not compact output inside
OpenCode. No other harness, provider, macOS or Windows execution is claimed here.

## Reproduce and inspect evidence

The [baseline replay receipt](evidence/gh-actions-logs/baseline-replay.json) checks
the exact handoff in a separate detached worktree. The existing native invariants
passed 25 checks; requesting the new compact outcome failed with the unchanged
43,428-byte controlled output. This replay was performed **after implementation**
and is explicitly retrospective. It is not a contemporaneous pre-implementation
test record or a native `gh` compatibility proof. Its host lacked system Ruby.
The brief's requested ordering of the integrated red/green baseline before
implementation was not met; this later replay does not retroactively meet it.

The branch workflow [gh-actions-logs.yml](../.github/workflows/gh-actions-logs.yml)
checks out `github.sha` explicitly, verifies the checkout, packs the compiled
candidate, installs it in a separate consumer and records commit/tree/tarball
SHA-256/SHA-512 identity before exercising the installed CLI. It pins official
GitHub CLI, OpenCode, gh-bench and tokenizer versions. Each artifact is named
`gh-actions-acceptance-<candidate-sha>` and contains bounded views and receipts.

For an authenticated Linux host with Bash, Zsh, `/usr/bin/ruby`, `strace`, Node 22+
and the pinned `gh` on PATH:

```sh
npm ci
npm run typecheck
npm run build
export CAPTURE_DIR="$(mktemp -d)" EVIDENCE_DIR="$(mktemp -d)"
export CANDIDATE_SHA="$(git rev-parse HEAD)"
export TOKENIZER_ROOT="$(mktemp -d)"
npm install --prefix "$TOKENIZER_ROOT" --ignore-scripts --no-audit --no-fund --save-exact @dqbd/tiktoken@1.0.22
node scripts/gh-actions-public-captures.mjs
python3 scripts/gh-actions-terminal-smoke.py "$(command -v node)" /installed/hugr-lean/dist/cli/index.js
python3 scripts/gh-actions-native-smoke.py "$(command -v node)" /installed/hugr-lean/dist/cli/index.js
python3 scripts/gh-actions-opencode-smoke.py "$(command -v node)" /installed/hugr-lean/dist/cli/index.js \
  --opencode-bin /path/to/opencode-1.18.17 --model opencode/big-pickle
node scripts/gh-actions-mutation-probe.mjs
```

See [fixture/source provenance](../fixtures/gh-actions/SOURCES.md), the unchanged
[research benchmark](benchmark/gh-actions-matrix-logs.md), the
[CLI contract](../src/cli/MANUAL.md#github-actions-matrix-logs-unreleased-candidate)
and the per-SHA CI links in PR #217. The recorded scratch host lacked system
Ruby and ptrace permission; local passthrough and pure tests do not substitute for
the hosted native terminal evidence.
