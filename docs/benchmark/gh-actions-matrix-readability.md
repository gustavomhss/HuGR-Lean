# GitHub Actions matrix logs: first-view readability pilot

## Follow-up after the diagnostic corrections

Candidate `d7844c5a610cbee981953a0d89e87298a819f7bc`,
[CI 47553209225](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47553209225),
changed both Lean inputs. Three new agents received the **same prompt below**, each
in a fresh `fork_turns=none` session with one permitted evidence read and no recall
or external evidence. Two judged the changed pure views; the third judged the
actual first view produced by the installed Bash command, including its receipt.
The [follow-up receipt](../../fixtures/gh-actions/readability-followup.json) records
the exact inputs, independently recomputed hashes, scores and timing endpoints.

| New arm | Input bytes | Requested Windows job, test, assertion and source location | Linux/macOS package results and original locations | Additional evidence needed | Answer-ready elapsed |
| --- | ---: | --- | --- | --- | ---: |
| Lean `--log`, pure view | 8,836 | Correct: `build (windows-latest)`, test/subtest, `feature_flags_test.go:507–509`, L3034–L3076 | Correct: Linux L606, macOS L2149; all three common command anchors | No, for the emitted-output comparison | 42,470 ms |
| Lean `--log-failed`, pure view | 5,990 | Correct, using that capture's L279–L321 | Honest absence; no sibling result or common sibling anchor inferred | Another command for sibling output | 29,078 ms |
| Installed Lean `--log`, captured terminal view | 8,159 | Correct, with exact original locations and an observed recovery receipt | Correct: Linux L606, macOS L2149 and command anchors L565/L2108/L2993 | No, for the emitted-output comparison | 30,670 ms |

Each agent preserved `UNKNOWN STEP`, distinguished emitted package results from
unknown job conclusions, and identified information absent from its first view.
The installed-view agent read the receipt but did not execute recall. Actual
installed recall is established by the separate same-invocation PTY proof.

| Exact new input | SHA-256 | Start epoch ms | End epoch ms |
| --- | --- | ---: | ---: |
| [Pure full](../evidence/gh-actions-logs/d7844c5/cli-mixed.lean-first-screen.txt) | `e9a717328398b4dd346e930d2776b6f065f951535628aac7449b3424d5abd777` | 1796495539234 | 1796495581704 |
| [Pure failed-only](../evidence/gh-actions-logs/d7844c5/cli-failed-only.lean-first-screen.txt) | `3a5aaa4195d81e060b311e86336a04ee8acb5cdf847579241a54c0bbfff015a7` | 1796495552005 | 1796495581083 |
| [Installed full](../evidence/gh-actions-logs/d7844c5/cli-mixed.installed-first-screen.txt) | `a145123f19db4c7963b42ca640b712d03a82c367357302038c5ffbc440f84076` | 1796495549519 | 1796495580189 |

The native full/failed-only prefixes and gh-bench response were compared byte for
byte with this artifact and remain identical to the earlier pilot inputs. Their
earlier observations remain attached to those exact inputs; **they were not judged
again**. Both changed Lean arms were judged again, so their old 7,561/6,882 ms
observations are not reused as timings of the corrected views. One new installed
arm extends the observation to a captured real terminal first view.

This remains **one observation per arm**, with different agents and answer lengths.
The timings include reading and answer preparation and do not establish a human
or statistical speed advantage. The native/comparator partial responses below
still have no observed time to a complete correct answer. Complete judge session
transcripts are not retained; the receipt retains coordinator-recorded summaries,
criteria, exact input hashes and clock endpoints. The measured window is bounded
text under 16 KiB, not a physical viewport or an instrumented native harness study.

## Earlier five-arm observation

On the pinned mixed-result GitHub CLI run, the fresh agent reading the Lean `--log`
view answered the Windows failure and the corresponding Linux/macOS package results
with original locations in **7,561 ms**, without another read or recall. The agents
reading the two native first screens and `gh-bench failures` could not complete that
same task from their supplied material. Lean `--log-failed` exposed the Windows
failure in **6,882 ms** and correctly reported that sibling logs were absent.

This is a five-agent pilot with **one observation per arm**, not a human usability
study or evidence of a statistically established speedup. The machine-readable
[receipt](../../fixtures/gh-actions/readability.json) contains the common prompt,
source hashes, per-criterion results and raw timing endpoints.

## Question and method

Every fresh agent received the same task:

> What did the Windows build emit? Identify the observed job label, failing test and assertion/source-code location, and exact original log line(s) if available. What did corresponding Linux and macOS builds emit for the same package? Give exact evidence or directly usable original locations and the common observed command anchor. Distinguish emitted errors from proven job conclusions, preserve UNKNOWN STEP, and explicitly state information absent from this first view.

Five agents were started independently with `fork_turns=none`, one for each arm.
Each could read its supplied file once. No external consultation, recall or second
file read was used. Each agent recorded `Date.now()` before reading its input and
when its answer was ready; the coordinator collected those endpoints and answers.
This report independently
hashes the supplied material; it does not include full judge transcripts or model
identity metadata.

The [five exact input files](../evidence/gh-actions-logs/readability) are retained
with the hashes below. These are bounded public first views, not complete raw logs.

The two native inputs were the first **16,384 UTF-8 bytes** of their captures.
The Lean inputs were the complete bounded **pure views**, without a usable raw-recall
receipt ID. The `gh-bench` input was its entire 452-byte response. “First view” here
is a byte budget, not a physical terminal viewport. These observations do not
instrument a native harness and do not independently prove installed collection,
receipt publication or recall; those have separate process-boundary measurements.

## What each first view enabled

| Arm | Requested Windows job | Test + assertions | Exact original failure location | Linux/macOS package evidence + locations | Additional access needed | Response elapsed |
| --- | --- | --- | --- | --- | --- | ---: |
| Native `--log` | No; visible job was `integration-tests (windows-latest)` | Absent | Absent | Absent | Yes, for the Windows build and siblings | 9,561 ms |
| Native `--log-failed` | `build (windows-latest)` | Absent from prefix | Absent from prefix | Absent | Yes; later failure lines and another command for siblings | 4,857 ms |
| Lean `--log` | `build (windows-latest)` | Test/subtest and `feature_flags_test.go:507–509` | `L3034–L3076`; package `FAIL` at `L3076` | Linux `ok` at `L606`; macOS `ok` at `L2149` | No | **7,561 ms** |
| Lean `--log-failed` | `build (windows-latest)` | Test/subtest and `feature_flags_test.go:507–509` | `L279–L321`; exit error at `L621` | Explicitly absent from capture | Another command for sibling logs | 6,882 ms |
| `gh-bench failures` | Absent | Both test names; assertion file/lines absent | Timestamp only; no original log line | Absent | Yes | 6,943 ms |

The native and `gh-bench` timings are **times to an insufficient or partial response**.
They are not times to a correct complete answer, and must not be used as if those
arms completed the task faster or slower. The Lean failed-only timing establishes
the observed correct Windows answer and honest absence report, not completion of
the full matrix comparison. No participant made an additional call during the test.

The JSON receipt scores seven task criteria separately: the requested Windows job,
failing test/subtest, assertion source location, original failure location, Linux
result/location, macOS result/location, and all three common-command locations.
A missing sibling criterion in `--log-failed` describes source coverage; the agent
was correct to say it was missing.

## Evidence read from the Lean views

The failure was attributed to the observed label **`build (windows-latest)`**, with
native step label **`UNKNOWN STEP`**. The reported test was
`TestPrepareFeatureFlagWorkerEnv` and its subtest
`strips_raw_auth_tokens,_sets_presence_marker,_and_absolutizes_relative_paths`.
Assertions at `internal/ghcmd/feature_flags_test.go:507`, `:508` and `:509`
showed expected paths containing `runneradmin` versus actual paths containing
`RUNNER~1`, for `rel-config`, `rel-xdg-cfg` and `rel-cache` respectively.

In the full capture, the view located this body at **`L3034–L3076`** and the native
`FAIL` result for `github.com/cli/cli/v2/internal/ghcmd` at **`L3076`**. The
Linux result for that same package was `ok`, `2.454s`, at **`L606`**; the macOS result
was `ok`, `2.951s`, at **`L2149`**. The directly usable common command locations were:

| Observed job label | Original command-anchor line | Original package-result line |
| --- | ---: | ---: |
| `build (ubuntu-latest)` | `L565` | `L606` (`ok`, `2.454s`) |
| `build (macos-latest)` | `L2108` | `L2149` (`ok`, `2.951s`) |
| `build (windows-latest)` | `L2993` | `L3076` (`FAIL`, `0.883s`) |

All three anchors contained the exact observed command:

```text
##[group]Run go test -count=1 -race -tags=integration ./...
```

These are command anchors, not inferred step names. The Lean views preserved
`UNKNOWN STEP` and left job conclusions **unknown**. An emitted package `ok` or
`FAIL`, or an emitted process-exit error, is not by itself a verified conclusion
for the entire job. The `gh-bench` comparator exposed its own named step,
`Run unit and integration tests`; its supplied output did not expose the native
`UNKNOWN STEP` label, job/OS attribution or the assertion body.

The failed-only capture has its own line numbering: the failure body is
**`L279–L321`**, the command anchor **`L238`**, and the process-exit error **`L621`**.
Those offsets must not be applied to the full capture. Its first view explicitly
said that sibling logs were not captured. Another call is required to obtain them.

## Material identity and provenance

The source was [cli/cli run 47482515888](https://github.com/cli/cli/actions/runs/47482515888),
at head `f9d394efff6aa48ea198dfeae5369cdcac6b248e`, attempt 1, captured with
**GitHub CLI 2.79.0**. The full native capture hash was
`f977f0b7c154544179b8a9d702e59d6ede470995e1d5d8adfcabcd3b02e4fe6e`;
the failed-only native capture hash was
`23010aa45f1f2fedcf35b710e83691cf5b077a37f22a2264016f3dc23568a3d6`.
These are whole-capture hashes; the first-view hashes below identify exactly what
the agents read.

| First-view material | UTF-8 bytes | SHA-256 |
| --- | ---: | --- |
| Native --log | 16,384 | `9f7dbf9360b816386761fcfcc1692e62c7ee28226c17abd3283d8aeedb620b5b` |
| Native --log-failed | 16,384 | `599e5d3eaf869dafd97b03e96a4f382df71112f181782d8b87abf5b50eadc4c3` |
| Lean --log | 8,239 | `8d7a39046aad02c4424ec2dd95f14ed9932f0b1e1493b12b789f26e240b2905b` |
| Lean --log-failed | 6,193 | `de2f8792b831c78e81494b081c81d665a063336d9fb01ce3a92a65de4040cbf0` |
| gh-bench failures | 452 | `caf8a8e90cd33a2769b4696b617060f6d89eef6c282f238acae43c806f467410` |

Native prefixes came from candidate
[`2fdea48abdb663ba0404fbaaacd36742d5db784c`](https://github.com/gustavomhss/HuGR-Lean/commit/2fdea48abdb663ba0404fbaaacd36742d5db784c),
[CI run 47541908188](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47541908188).
Lean and `gh-bench` views came from candidate
[`7645e4c1fbef39bad5c8937f97dead834de6313e`](https://github.com/gustavomhss/HuGR-Lean/commit/7645e4c1fbef39bad5c8937f97dead834de6313e),
[CI run 47542692534](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47542692534).
Both native prefixes were separately checked to be byte-identical between those
candidate artifacts, so this comparison does not substitute different native
first screens. The Lean views are tied to the later candidate; this report does
not relabel the earlier views as current output.

The comparator was **gh-bench v0.1.14**, binary SHA-256
`921a32433f9de15c09d08e378c41bdc45da305cf4494808ca9022b246087da21`, invoked
as `gh-bench failures --runs 47482515888`. Existing capture receipts measured the
Lean full view at **2,946 tokens**, Lean failed-only at **2,132 tokens**, and
`gh-bench` at **147 tokens**, using `@dqbd/tiktoken@1.0.22`, `o200k_base`.
Token counts for the two 16-KiB native prefixes were not measured in this pilot;
whole-log token counts must not be substituted for them.

## Timing receipt

Each elapsed value is the arithmetic difference between the recorded wall-clock
endpoints. These measurements include the allowed read and preparation of the
answer, ending before final response delivery. They exclude the earlier native-log
download and construction of the supplied view. The timing-only tool call did not
provide additional evidence to the judge.

| Arm | Start (`Date.now()`, epoch ms) | End (epoch ms) | Elapsed ms |
| --- | ---: | ---: | ---: |
| Native --log | 1796488472586 | 1796488482147 | 9,561 |
| Native --log-failed | 1796488479466 | 1796488484323 | 4,857 |
| Lean --log | 1796488744955 | 1796488752516 | 7,561 |
| Lean --log-failed | 1796488937988 | 1796488944870 | 6,882 |
| gh-bench failures | 1796488806471 | 1796488813414 | 6,943 |

Only the Lean full-view arm produced a complete, evidence-backed answer to both
sides of the requested matrix comparison in this observation. That supports the
specific claim that this first view contained and exposed the needed evidence.
It does not establish a human speedup, a repeatable latency advantage, statistical
significance, or general performance over other runs. The named-step public
holdout, large-log scale checks, native harness observation and installed recall
verification remain separate evidence sets. For source capture reproduction see
[the matrix-log benchmark](gh-actions-matrix-logs.md); for the acceptance contract
see [A3 in the brief](../GH-ACTIONS-LOGS-BRIEF.md).

## Mixed jq follow-up

This observation uses candidate `206ddd0f9c865fcb4449de849483b06f7267ac08`,
[CI 47558491946](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47558491946),
and public `jqlang/jq` run `46908238911`, attempt 1, head
`824d180c66e7ed77d90a57979529fc59ca42ef66`. The native ordinary-stdout capture is
5,079,086 bytes, SHA-256
`fabeff3083b980433c39cfd3e75f8ba580972d4e53fdd40d0fb9939338e872b9`.
The installed view was independently checked against its same-invocation broker
stream, which ends with those exact ordinary-stdout bytes and has a 303-byte
native progress prefix. Its printed physical line numbers remain unchanged.

Two fresh isolated agents each read exactly one input, once, without recall,
web search, repository reads or additional evidence. They received the same task:

> Quais jobs Windows emitiram a falha de testes, qual teste falhou e em quais linhas do log original? O que os jobs Linux/macOS emitiram sobre esse mesmo teste? Diga o step somente se estiver disponível e diferencie uma linha de falha de uma conclusão do job. Se esta primeira visão não permite responder alguma parte, diga exatamente o que falta.

| Input | Bytes | Elapsed to answer | Windows job/test/original locations | Linux/macOS test result | Complete comparison |
| --- | ---: | ---: | --- | --- | --- |
| Native --log prefix, ordinary stdout | 16,384 | 9,876.390 ms | Unavailable; only macOS setup/checkout appears | Unavailable | No |
| Installed compact terminal view | 9,824 | 24,083.893 ms | Correct for all three Windows blocks | Unavailable; judge explicitly abstained | No |

The installed answer identified `tests/shtest` at `L2597`/`L2626` for
`windows (arm64)`, `L6844`/`L6873` for `windows (i386)`, and
`L27734`/`L27763` for `windows (amd64)`. It also reported the visible suite-failure
rows `L5397`, `L9644` and `L30534`, preserved `UNKNOWN STEP`, and did not equate a
test/process failure with a job conclusion. Both readers correctly declined to
infer successful sibling tests from an absence of recognized failure markers.
The underlying native job logs contain `PASS: tests/shtest`, but neither supplied
first view displays those sibling result rows. Named-step coverage is not proved
by this observation.

| Input | SHA-256 |
| --- | --- |
| Native prefix | `e7320f29d53523b71a0a809a3f3638f04591050815bfaf2b86b20ae56a9b76ba` |
| Installed compact view | `87821ee7a861e2ac59cb590e2e03749e6b0b79d308813d802424a46752e8291f` |

The [machine-readable receipt](../../fixtures/gh-actions/readability-jq-followup.json)
contains the prompt, exact inputs, clock endpoints, answers and grading. Timing
starts before the only file read and ends with a clock-only call after preparing
the answer, before final response delivery. This is one non-human observation per
arm. The native arm's shorter elapsed time is an incomplete answer, not a time to
correct identification; no speedup or statistical generalization is claimed.
The [retained snapshot](../evidence/gh-actions-logs/206ddd0/README.md) links the
actual reader inputs and their independently verified source evidence.

## Complete observed Run script: six-job comparison

The next observation uses candidate `e5d2a470b34d2fadf909ecf526a189e51992ffbc`,
[CI 47563951003](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47563951003),
on the same jq run and unchanged ordinary-stdout capture. The fix retains the
complete native script (`make check VERBOSE=yes`, then `git diff --exit-code`)
through the internal make output. All six required jobs, command echoes and
in-scope original results passed the independent oracle in both the pure view
and the installed terminal invocation.

Two new isolated agents each read exactly one input once, with the **same prompt
quoted above**, no recall, web, repository reads or additional evidence. The
six-job grading target was already pinned in
`jq-mixed-script-expectation.json` before either judgment. It covers the three
Windows jobs and the three Linux/macOS jobs reporting the same complete script.
It does not assert specific test outcomes for every Linux architecture among
all 24 observed blocks.

The native reader started at **2026-12-05 20:09:51 UTC** on a reused prefix from
the preceding jq capture, before e5d2a47 was committed. The subsequent e5d2a47
recapture confirmed the same 16,384 bytes and hash. The compact reader started at
**20:15:30 UTC** on the new installed view. The retained native input is therefore
a byte-verified copy of the earlier observation's input, not a claim that its
reader accessed a later artifact.

| Input | Bytes | Elapsed to answer | Windows/test/locations | Three matching Linux/macOS results | Complete six-job comparison |
| --- | ---: | ---: | --- | --- | --- |
| Native --log prefix, ordinary stdout | 16,384 | 23,539.411 ms | Unavailable in this prefix | Unavailable | No |
| Installed compact terminal view | 8,455 | 29,670.990 ms | Correct for all three Windows blocks | Correct PASS evidence and locations for all three | Yes |

The installed reader identified these exact original results without another call:

| Observed job | Result for `tests/shtest` | Original lines |
| --- | --- | --- |
| `windows (arm64)` | FAIL | L2597 and L2626; exit-status summary L5397 |
| `windows (i386)` | FAIL | L6844 and L6873; exit-status summary L9644 |
| `windows (amd64)` | FAIL | L27734 and L27763; exit-status summary L30534 |
| `macos (arm64)` | PASS | L1014 |
| `linux (amd64)` | PASS | L17310 |
| `macos (amd64)` | PASS | L33900 |

It retained `UNKNOWN STEP`, distinguished block occurrence numbers from job IDs,
and declined to infer job conclusions. It also correctly reported that the other
Linux blocks' summaries do not establish what they emitted about this particular
test. The first view therefore answers the pinned corresponding-script comparison,
with a declared limit for the remaining blocks. Neither reader produced complete
test-result coverage for all 24 blocks.

| Input | SHA-256 |
| --- | --- |
| Native prefix | `e7320f29d53523b71a0a809a3f3638f04591050815bfaf2b86b20ae56a9b76ba` |
| Installed view | `e1a0c37a9ad44f6c4a88a6144a0e553b03e4a0d1e5c40fe3af97d98b853a8d66` |

The [full machine-readable observation](../../fixtures/gh-actions/readability-jq-run-script.json)
contains the prompt, answers, exact hashes, independent expected locations and
clock endpoints. Timing starts immediately before the sole file read and ends
when the prepared answer is written, before final response delivery. The native
answer's shorter duration is an incomplete observation; no time to a correct
six-job answer was established for that arm. This is one non-human observation
per input and supports evidence availability, not a statistical or human speedup.
The [hosted snapshot](../evidence/gh-actions-logs/e5d2a47/README.md) retains both
inputs and the installed recovery/source-fidelity proof.
