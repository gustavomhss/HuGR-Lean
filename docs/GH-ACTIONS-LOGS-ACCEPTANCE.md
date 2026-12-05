# GitHub Actions matrix-log acceptance

This is the unreleased candidate for [draft PR #193](https://github.com/gustavomhss/HuGR-Lean/pull/193),
targeting `delivery/github-ready`. The work started from the requested handoff
`7a8ece164d370befee6d12c0e4ed74e6fd440185` on `codex/lean-ci-matrix-logs`.
The first compiling candidate was pushed as `54c9ea5ea2176ddf0c493c83b9cc4d5c8509fee8`.
No version, tag, release or merge is part of this handoff.

The implementation puts original failure evidence and corresponding job locations
early in a bounded terminal view. An omitted byte is authorized only after the
complete original is saved, read back and compared byte for byte. The independent
collector from [#191](https://github.com/gustavomhss/HuGR-Lean/pull/191) still owns
the original and the terminal writer if the Node process dies.

**Qualification is still in progress.** Controlled process, recovery and real
OpenCode native-tool observations have passed. The complete real `gh` PTY oracle
and final exact-head regression run remain to be closed. The final reviewed scope
must follow the receipts linked below, rather than treating a compiling build or
a pure parser measurement as installed feature coverage.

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
[original: <bytes> bytes; SHA-256 <digest>; local retention up to 7 days]
```

`hugr-lean recall gh-actions:<id>` returns the complete original, with original ordering,
line endings and control bytes. `hugr-lean recall gh-actions:<id> --lines 3034-3076` can inspect
the source range displayed by the full mixed-run example. Reordered display text
escapes terminal controls; recall is the exact original stream. A native terminal
progress prefix is retained in recovery and does not shift physical line numbers.

Run-plus-job syntax deliberately stays native: `gh 2.79.0` warns and ignores the
run ID when `--job` is supplied. No-ID selection, normal summaries, JSON, help and
unqualified grammar also stay native. The implementation does not claim every
GitHub CLI version or every terminal-output shape.

## Acceptance ledger

The governing contract is [A1–A6 in the brief](GH-ACTIONS-LOGS-BRIEF.md).

| ID | Implemented evidence | Qualification and limits |
| --- | --- | --- |
| A1 — Invocation | Strict admission, exact original argv, explicit run and job-only forms, `--attempt`, `-a`, `--repo`, `-R`, equals and separate values; unsupported native routes | Controlled installed Bash/Zsh checks pass. Real native per-invocation trace proof is being finalized. Live interactive selection is not automated. |
| A2 — Evidence | Mixed and successful public matrices, named-step holdout, repeated labels/anchors, retry boundaries, full short failure body, UTF-16 spans, UTF-8/BOM, tabs, CRLF/LF, Unicode and controls | Public source ranges and raw round trips pass. Unknown boundaries decline; no inferred job IDs or conclusions. Retry ambiguity is tested with controlled fixtures. |
| A3 — Readability and scale | First views under 16 KiB; public captures, pinned tokenizer, view/save timings; five fresh-agent first-view observations; native and gh-bench baselines | Pilot supports evidence availability, not a statistical or human speedup. Historical 7.2 MB hash was not reproduced; current public capture and separate 7.209 MB controlled test are identified below. |
| A4 — Exact recovery | Save plus readback before replacement, printed receipt, byte equality and SHA-256, owner-only modes, finite TTL/capacity, mismatch/save/full/expiry/encoding/boundary/stall/oversize checks | Public pure-view recovery and controlled installed recovery pass. Independent real merged-PTY verification remains a separate gate. Raw logs and raw-store entries are excluded from artifacts. |
| A5 — Process boundary | Bash/Zsh PTYs; stdout/stderr pipes and files; pipefail; native nonzero status; Ctrl-C/SIGTERM; SIGINT/SIGTERM during readback; three Node SIGKILL stages; startup fault and one-execution checks | Controlled installed suite and existing curl collector smoke pass at `35c99f9`. Final shared-broker regression suite is pending. |
| A6 — Native tool and package | Exact-SHA pack/install, native OpenCode 1.18.17 Bash invocation, distinct subsequent model response, pipe/redirection controls, mutation and byte-exact restoration | Actual native tool consumption passed without an adapter. Compact OpenCode support stays pending because its ordinary non-PTY tool cannot safely be distinguished from user pipes. Final exact-head CI is pending. |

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
| [jqlang/jq holdout 47538711099](https://github.com/jqlang/jq/actions/runs/47538711099) | 4,352,730 | 1,697,119 | 5,133 | 1,736 |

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
| jq holdout | `26f2e985bbc831f8b222b983d51c6dddde627265c536cff6a3e326879414a1d7` |

The mixed capture has six observed blocks; the jq holdout has 24 and includes
actual named steps. The three CLI sample hashes reproduce the handoff references.
The public metadata, run attempt, source commit, timings, counts and per-excerpt
validation totals belong to `public-measurements.json` in each exact-SHA CI artifact.

At candidate `35c99f90c0c16c9df9a6a02e5f99d4699c4f79b5`, the median of three pure-view
constructions and the single save/readback measurement were:

| Capture | Native fetch, ms | Pure view median, ms | Save + verified readback, ms |
| --- | ---: | ---: | ---: |
| cli mixed | 1,521.35 | 17.04 | 9.59 |
| cli failed-only | 893.12 | 2.98 | 5.74 |
| cli successful | 1,652.23 | 21.07 | 12.50 |
| Lean current | 1,491.08 | 281.23 | 104.69 |
| jq holdout | 5,526.13 | 189.10 | 63.05 |

These are observed phases on one runner, not an isolated end-to-end overhead
estimate. The benchmark's cumulative maximum RSS reached 400,260 KiB and includes
the tokenizer, successive captures and retained allocations; it is not the feature's
isolated memory cost. Installed terminal timings are recorded separately. The
7.209 MB controlled installed invocation completed in 940.13 ms with a 12,457-byte
view in that run.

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
uses the same prompt and one read per independent agent:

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

## Collection, failures and storage

The pure parser/view performs no I/O. The CLI owns the per-invocation RawStore
publication and readback. Input admission is capped at **16 MiB**, view construction
reserves **12 KiB**, and the complete displayed view including receipt is capped at
**16 KiB**. This route uses a **2-second** idle release and a **12-second** complete
broker exchange budget. The existing curl limits remain scoped to curl.

The original uses the existing RawStore in the dedicated
`~/.cache/hugr-lean/gh-actions` directory, with **64 MiB aggregate serialized
capacity**, **seven-day TTL**, owner-only **0700 directory / 0600 file** modes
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

At candidate `1c86f6a9638207621b7c65d82a3c7ccbf11de697`, the independent stdout
baseline, native tool output and exported completed tool state had the same
**20,886 bytes**, SHA-256
`64df58cca3d934e2de0c3ce2f06a0700e248693fd3b40134076f08980b91fc8e`.
Native `execve` observation established one execution and unchanged argv. A
distinct subsequent model response reproduced `dispatch`, `Set up job` and runner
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
and the per-SHA CI links in the draft PR. The current scratch host lacks system
Ruby and ptrace permission; local passthrough and pure tests do not substitute for
the hosted native terminal evidence.
