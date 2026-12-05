# Native harness qualification and environment history

Native harness acceptance requires its own successful execution receipt. A
normal terminal proof, an installed-library replay, and a mocked model response
do not satisfy it. The exact candidate and current run results are recorded in
[PR #189](https://github.com/gustavomhss/HuGR-Lean/pull/189).

## Real model proof on GitHub Actions

Dispatch `ci.yml` from the candidate branch with `candidate_sha` equal to that
branch's full head SHA and `native_harness_only: true`. The separate Ubuntu job
installs the actual candidate tarball, creates disposable real Docker containers,
and runs `scripts/docker-ps-opencode-smoke.py`. The ordinary full CI matrix remains
the default and must also pass at the same SHA.

The harness is the official OpenCode **1.18.17** Linux x64 binary, from immutable
release [v1.18.17](https://github.com/anomalyco/opencode/releases/tag/v1.18.17),
source commit `02546dfc2e4515a4f90aaf9ceb3890df2ac2b479`. The workflow verifies the
downloaded archive's SHA256 before extracting it:

```text
3f14a4c61c7f6b0d3b6d933d1d212e64e19683eba6fa453ad98e46303afe144a
```

It selects the real `opencode/big-pickle` model through the harness's built-in
public provider. No provider subscription, credentials, mocked response, local
provider, Lean plugin, or harness adapter is supplied. Free-provider availability
is external: an unavailable model fails the proof instead of producing a pass.

The proof uses a fresh user directory and ordinary login shell. It preserves the
runner's native shell selection; only the production `hugr-lean on` startup code
may advertise Lean's managed shell entry. The proof never sets OpenCode's shell
configuration or substitutes `SHELL` to obtain a reduction. One activation serves
both the literal terminal command and the harness's built-in `bash` tool. Initial
and final `off` controls must retain the native output.

The artifact includes original Docker writes reconstructed from that same
execution, exact argv and execution counts, terminal transcripts, OpenCode JSON
events, exported sessions, and the canonical native tool result. A subsequent
real model response must identify the random container IDs in observed order;
the prompt does not supply those IDs. This proves consumption of the tool result
without an intercepting provider proxy. It is not described as an HTTP payload
capture.

### Qualified host boundary

This proof qualifies the pinned OpenCode v1 host with separate captured stdout
and stderr. It does not claim all OpenCode versions. In OpenCode v2.4.5, the
[native process daemon](https://github.com/anomalyco/opencode/blob/891bb1ba27226896e237752663fa4d9e5067ed1d/packages/process-daemon/src/service/pipe/unix.rs)
aliases both output descriptors to one pipe. Lean continues to decline that
boundary, retaining native output and ordering. The proof does not disable that
daemon or loosen descriptor admission to manufacture compatibility.

## Execution environment checked

- Linux 6.18.64, x86_64.
- Codex CLI `0.172.0-alpha.2` is installed at `/opt/codex/bin/codex`.
- No `opencode` executable was on `PATH`; the standard OpenCode configuration
  and authentication locations checked under the current account were absent.
- Neither `/var/run/docker.sock` nor `/run/docker.sock` existed.
- Docker CLI `28.1.1`, build `4eba377`, was downloaded to a task-owned temporary
  directory. No system Docker installation or user shell startup was changed.

## Observed blockers

A normally invoked Codex CLI was asked only to return an access-check string,
without running any tools. Startup stopped before a model response:

```text
Error: failed to initialize in-process app-server client: Read-only file system (os error 30)
```

The same failure remained when the documented configuration override mechanism
pointed `sqlite_home` and `log_dir` at task-owned writable directories. Existing
authentication files were not edited and no credentials were printed or moved.

A disposable Docker daemon was attempted inside a separate user, mount, PID,
and network namespace with its data, runtime, and socket paths confined to the
task directory. Startup stopped at the native boundary:

```text
failed to load listeners: can't create unix socket ...: socket: operation not permitted
```

A direct Python `socket(AF_UNIX)` check also returned `EPERM`. There was no
working local Docker daemon to pair with a model harness. No successful Docker
capture is attributed to this environment.

## Reproduction requirements

On a Linux or macOS host with real Docker and an already usable native harness,
install the candidate tarball into an isolated user environment. Record the
normal host launch, harness version, native shell-tool call arguments, and its
model-visible result for the literal `docker ps -a`, first with Lean off and
then after the same single activation used by an ordinary login terminal.
The command must have no Lean prefix, new adapter, or artificial shell setting.
Record the original and visible UTF-8 byte counts, the full seven-column field
equivalence check, the final off control, and the installed candidate SHA.

`scripts/docker-ps-native-smoke.py` supplies only Docker and normal-terminal
proof. Its scoped `harness.status = "pending"` does not establish that a runner
cannot run a harness. The separate OpenCode receipt is authoritative for the
native-host criterion and must complete successfully at the reviewed SHA.
