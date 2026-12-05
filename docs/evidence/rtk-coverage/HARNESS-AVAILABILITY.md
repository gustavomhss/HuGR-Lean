# Native harness availability

The native harness acceptance item is **pending**. A normal terminal proof, an
installed-library replay, and a mocked model response do not satisfy it.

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

## Required follow-up evidence

On a Linux or macOS host with real Docker and an already usable native harness,
install the candidate tarball into an isolated user environment. Record the
normal host launch, harness version, native shell-tool call arguments, and its
model-visible result for the literal `docker ps -a`, first with Lean off and
then after the same single activation used by an ordinary login terminal.
The command must have no Lean prefix, new adapter, or artificial shell setting.
Record the original and visible UTF-8 byte counts, the full seven-column field
equivalence check, the final off control, and the installed candidate SHA.

`scripts/docker-ps-native-smoke.py` supplies Docker and normal-terminal proof
on a controlled runner. Its `harness.status = "pending"` must not be relabeled
as passed unless the separate native-host execution actually completes.
