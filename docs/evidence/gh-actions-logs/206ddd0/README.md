# Mixed jq and installed evidence snapshot

Candidate `206ddd0f9c865fcb4449de849483b06f7267ac08`, tree
`badd77fa97aa4bd4cea9be289eae0b7128d461de`, is recorded by
[CI 47558491946](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47558491946).
The workflow completed successfully: **2,215 tests passed, zero failures/skips**,
full-suite duration 399,396.020176 ms, typecheck, build, structure, installed
package smoke, 44 process checks, seven public captures, nine compact/17 real-gh
cases, actual native OpenCode/model consumption and six restored preservation
mutants. The [CI result](ci-result.json) binds the counters to the completed job.
A later documentation commit does not silently change this snapshot's candidate.
The [draft PR](https://github.com/gustavomhss/HuGR-Lean/pull/193) links the latest
exact-head workflow independently.

The [manifest](manifest.json) records retained files and digests. The downloaded
[complete artifact](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47558491946/artifacts/15949008051)
is **80,756 bytes**, SHA-256
`425a9ddf2d17e5dd6c7ea942688b6f95835854192c43464c189c6eb62757d2e8`.
It contains 40 files / 346,419 uncompressed bytes. The earlier public/native
artifact is separately identified in the manifest; its retained files are
byte-identical to the complete artifact. No complete raw log, recovery record,
run ZIP or syscall trace is included.

## Product and proof changes

The view recognizes exact Automake `FAIL: <test>` and `PASS: <test>` results,
separates their subjects from Go package subjects and preserves each result as
one original source row. A known subject missing from a sibling cannot be
replaced by an unrelated last row. Named-step titles require a unique native
step on both sides; uncertain repeated steps retain only a qualified anchor.

Before the product change, the new controlled cases yielded eight expected
failures and one passing invariant. Integrated local verification passed 75
focused tests, typecheck, build and structure. Four Automake preservation mutants,
three named-proof mutants and an archive-extraction mutant were rejected, with
byte-exact source restoration. These local observations are separate from the
hosted full-suite/mutation results.

The new named-step oracle independently requires the exact native failure and
sibling bodies, their printed physical locations and the expected comparison
title. It rejects deletion of the entire required comparison even if unrelated
excerpts still pass. Every installed compact call now runs the independent
rendered-source oracle against its actual same-invocation broker stream, in
addition to invoking the printed receipt and comparing the full recovered buffer.

## Public stdout and exact round trip

The native CLI is 2.79.0; Node is 22.17.1. Tokens use
`@dqbd/tiktoken@1.0.22`, `o200k_base`. View latency is the median of three
constructions; save/readback is a separate observation. The cumulative RSS peak
of 419,860 KiB includes the tokenizer and multiple captures, not isolated feature
memory. Complete recovered buffers and printed source evidence were verified.

| Sample | Original bytes / tokens | Pure-view bytes / tokens | View median ms | Save/readback ms | Original = recovered SHA-256 |
| --- | ---: | ---: | ---: | ---: | --- |
| lean-large | 6,143,797 / 2,326,189 | 6,579 / 2,687 | 283.21 | 105.43 | `79f882f535b1de4534e85b9c94a8d475fd3c82b7da80261c89a99c080093e545` |
| lean-large-attempt1 | 6,143,797 / 2,326,189 | 6,579 / 2,687 | 261.76 | 87.94 | `79f882f535b1de4534e85b9c94a8d475fd3c82b7da80261c89a99c080093e545` |
| cli-pass | 464,232 / 186,994 | 4,523 / 1,669 | 18.66 | 12.38 | `ca23653c3f335a4c44c4ef7ab528771c3d418dbc72f9f8f32a0e8698c15e1063` |
| cli-mixed | 434,849 / 175,322 | 8,836 / 3,159 | 17.65 | 10.15 | `f977f0b7c154544179b8a9d702e59d6ede470995e1d5d8adfcabcd3b02e4fe6e` |
| cli-failed-only | 79,377 / 31,072 | 5,990 / 2,038 | 3.16 | 5.86 | `23010aa45f1f2fedcf35b710e83691cf5b077a37f22a2264016f3dc23568a3d6` |
| jq-holdout | 4,302,668 / 1,687,237 | 5,563 / 1,994 | 163.40 | 64.71 | `1cf4e4deb7959804b626dd0c3d592f3f3f1c3c7c2b175b9afd74f6b2155452ae` |
| jq-mixed | 5,079,086 / 2,034,193 | 9,540 / 3,659 | 202.29 | 71.02 | `fabeff3083b980433c39cfd3e75f8ba580972d4e53fdd40d0fb9939338e872b9` |

All six previously recorded original/view SHA-256 pairs are identical to the
`3a4e15f` qualification. The earlier CLI mixed-run readability observations thus
refer to the same pure-view inputs; they are not relabeled as fresh timed trials.
The historical 7,198,130-byte Lean capture with digest `b8d5e477…` is still
unavailable. Current public recovery and the separate 7,209,048-byte controlled
process case do not recover that historical file.

## Installed terminal evidence

All nine compact calls exited zero, executed the native argv once and recovered
the complete same-invocation merged PTY stream. Across the nine calls, the
independent rendered oracle checked **405 printed row occurrences in 54 excerpts**.
Those totals include repeated calls; they are not 405 distinct source lines.
Owner-only raw modes remain 0700/0600. Four further real pipe/redirection cases
and four unsupported forms preserve their native output and status, including
the run-plus-job warning exactly once before log rows.

| Case | Shell | Original PTY bytes | Complete view bytes | Original = recalled SHA-256 |
| --- | --- | ---: | ---: | --- |
| cli-mixed | bash | 435,067 | 8,159 | `0919e2427d1dcdf6b40e02f8263043fbfccccc61a2df5819f600adfb236403c9` |
| lean-large | zsh | 6,143,998 | 6,859 | `2f6538207e31e612bc171ef04198184b7630d1346c83ca4be9f7dc8661f7591c` |
| cli-failed-only | bash | 79,595 | 6,132 | `c28a57131ca4ee470f6fad2d003a61c7a1f9041062b39a876a881a962738039c` |
| cli-pass | zsh | 464,450 | 4,802 | `1efcdd898b03f5859bbedce4496ca3abed1f315b90061165ae43a18215738500` |
| jq-holdout | bash | 4,302,971 | 5,843 | `2783920a07786804f5763600df8b21f9c360c18dbee603a6bb13cb6fcffe606b` |
| jq-mixed | zsh | 5,079,389 | 9,824 | `b6b59bd18dc4b26387e755a906adb41119d05612d2639ad06b0384c74a1f3d7c` |
| attempt-ordering | bash | 435,067 | 8,159 | `0919e2427d1dcdf6b40e02f8263043fbfccccc61a2df5819f600adfb236403c9` |
| job-equals | zsh | 79,561 | 6,185 | `5a717dc2ead6886c7bfe2073cf0523509e7564b297d4d183b3904c8ef5c86be5` |
| job-separate | bash | 79,578 | 6,132 | `df7725eaa222821dbcc0aab4c40f48991c827c1ad183b44ebf69df2f0f5ac77c` |

For `jq-mixed`, the same-invocation stream is the complete 5,079,086-byte ordinary
stdout capture plus 303 native progress bytes. The installed 9,824-byte view
contains 66 independently verified source rows in 12 excerpts. Separate native
and active calls took 5,182.80 ms and 6,152.63 ms, including network and strace;
these are not an isolated overhead estimate. The complete original stream and
recall both hash to
`b6b59bd18dc4b26387e755a906adb41119d05612d2639ad06b0384c74a1f3d7c`.

## What the public holdout proves, and what remains pending

The new run is [jqlang/jq 46908238911](https://github.com/jqlang/jq/actions/runs/46908238911),
attempt 1, head `824d180c66e7ed77d90a57979529fc59ca42ef66`. Separate pinned API
metadata lists 25 jobs: 21 success, three failure and one skipped. The captured
text observes 24 job blocks and contains native `FAIL: tests/shtest` evidence for
Windows arm64, i386 and amd64. Independent job logs also contain
`PASS: tests/shtest` for Linux amd64 and both macOS architectures. API conclusions
are provenance only and are never inserted into the product's conclusions.

**This run does not qualify public named-step comparison.** Both pure and
installed captures emit only `UNKNOWN STEP`; their explicit qualification status
is `pending-native-label`. The complete observed ZIP contains 24 top-level job
logs and 24 `system.txt` entries, with no numbered per-step entries. ZIP SHA-256:
`6b99f05ca70152a3d3fc041c29edaf02ac0eac6c814a3e76ac92e69282d1fe46`.

The [pinned gh log mapper](https://github.com/cli/cli/blob/6b19a854710ff2c81070f109f35434cd20e40115/pkg/cmd/run/view/logs.go)
requires per-step filenames to attach a step; otherwise it supplies a job-wide
segment. The [renderer](https://github.com/cli/cli/blob/6b19a854710ff2c81070f109f35434cd20e40115/pkg/cmd/run/view/view.go)
prints `UNKNOWN STEP` for that segment. Combining this source contract with the
complete inventory explains the fallback in this capture. It does not explain
why older archived captures differed, nor recreate unavailable historical bytes.

The read-only inventory helper reports filename shapes and central-directory
declarations. It does not extract payloads, validate their CRCs or match API
objects. All seven inventories are complete within their stated limits; each
observed archive has zero numbered per-step entries. The helper's own
`unknown_step_cause` stays `not_determined`, because source interpretation is a
separate review step. Full ZIPs remain private.

## First-view observation

The [native 16-KiB prefix](jq-mixed.native-first-screen.txt),
[pure compact view](jq-mixed.lean-first-screen.txt) and
[installed view](jq-mixed.installed-first-screen.txt) are retained unchanged.
Two fresh isolated agents received the same question, one read each, with no
recall or extra evidence. The [receipt](../../../../fixtures/gh-actions/readability-jq-followup.json)
records the prompt, exact input hashes, answers, clock endpoints and grading.

| Arm | Elapsed to answer | Windows job/test/source locations | Linux/macOS result for the test | Complete comparison |
| --- | ---: | --- | --- | --- |
| Native prefix | 9,876.390 ms | Unavailable | Unavailable | No |
| Installed view | 24,083.893 ms | Correct for all three Windows blocks | Unavailable; reader abstained | No |

The installed reader found `tests/shtest` at L2597/L2626 (Windows arm64),
L6844/L6873 (Windows i386), and L27734/L27763 (Windows amd64). It preserved the
unknown step and conclusions and did not interpret repeated result lines as
separate test executions. Neither input displayed the sibling PASS rows, so
there is no time-to-complete-correct-answer measurement. This is one non-human
observation per arm, not evidence of statistical or human speedup.

## Native harness boundary

The [route investigation](../harness-terminal-route.json) records primary pinned
OpenCode source and an actual additional native `exec_command(tty=true)` probe.
OpenCode 1.18.17's model shell has no PTY argument and uses pipe outputs; its
separate terminal API is not the model shell tool. The local native terminal
probe returned `/dev/console`, foreground-query ENOTTY, PGID 1 / TPGID -1 and no
executable system Ruby. Neither route qualifies compact model-visible output.
Normal admission remains unchanged, without a harness/provider adapter.
Actual OpenCode native command consumption is measured by the separate hosted
receipt for each SHA. Compact harness support remains pending.

## Completed process, package and harness receipts

The [44 process checks](process-proof.json) include separate stdout/stderr and
pipefail status, native errors, Ctrl-C/SIGTERM, SIGINT/SIGTERM before readback,
three Node-only SIGKILL stages, startup faults, store failures/capacity/expiry,
invalid bytes, oversize and stalls. Original bytes reach the surviving terminal
once when replacement cannot complete. Ctrl-C comparison uses echo off and
NOFLSH. The existing [curl collector regression](curl-regression.txt) passes.

The 7,209,048-byte controlled source recovers exactly with SHA-256
`500f32523c4c89ad887ea1dcc547cd90263b18f58692def47282a72bad7cef89`;
its view is 12,460 bytes and the activated call took 945.04 ms. It is independent
controlled data, not the unrecovered historical public capture.

The [OpenCode receipt](opencode-native-receipt.json) reports
`passed_native_boundary`, exact argv and one same-PID shim/global-run/native-gh
execution each. Native output, tool output and exported tool state are equal:
19,565 bytes, SHA-256
`64afdce89d70c4f90bb7052ba0d33c5ad2ed9cfa95405ea5abe8c2c9d3f7aaff`.
A distinct subsequent model response returns `dispatch`, `UNKNOWN STEP` and
runner version `2.338.2`. Matched ordinary pipe and redirection remain byte-exact.
No provider wire payload is captured; compact output in this harness is pending.

The [installed package](package-provenance.json) is `hugr-lean-0.7.0.tgz`,
288,992 bytes, SHA-256
`acc41d6b3b0be4a89c996a0a47cb8bd3ded2023beb20bd06b10a0504fb25861c`.
[All six hosted mutants](mutation-preservation.json) fail as expected, restore
exact source hashes and pass again. The [gh-bench comparator](gh-bench-measurements.json)
remains 452 bytes / 147 tokens with its previously recorded hash.
