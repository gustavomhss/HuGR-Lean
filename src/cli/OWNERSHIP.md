# CLI ownership

Accountable owner and review contact: `gustavomhss`; the lead assigns an independent CLI/package reviewer.

- Owned implementation: `src/cli/index.ts`, integrated at rebuild `795df94`; `tests/cli.test.ts` witnesses the compiled entry and package `bin` declares its path.
- Native shell entry and relay: `src/cli/shell.ts` and `src/cli/shell-relay.ts`. `tests/cli-shell.test.ts` witnesses process-group termination and exact output.
- Process activation and package-local shell entry points: `src/cli/launch.ts`. The compiled CLI tests cover environment activation and argv, and the package smoke checks the installed entry point.
- Native pod JSON admission is CLI-owned in `kubectl-native.ts`, `kubectl-context.ts`, `kubectl-shell.ts` and `kubectl-bootstrap.ts`, with global dispatch and the existing terminal/pipe brokers. The optional native entry preserves inherited state before Node; the pure v2 view remains outside the profile and automatic reducer registries. Changes require identity, pipeline, recovery and installed-host evidence under the [pod contract](../../docs/KUBECTL-PODS-BRIEF.md).
- GH matrix-log capture admission, relay lifetime and exact receipt publication are CLI-owned in `gh-actions.ts`, `runner.ts`, `shell-relay.ts`, `shell.ts` and `global-run.ts`; the pure profile and raw persistence retain their own layers. Require [installed generic and foreground evidence](../../docs/GH-ACTIONS-LOGS-SUPPORTED-SCOPE.md) and an independent review.
- Responsibilities: strict filter/raw flags, supplied-byte I/O, raw list/get/purge access, doctor/version reporting, and error/exit semantics 0/1/2.
- Command mode maps supplied facts into the core automatic pipeline; reducer scope is owned by [core](../core/OWNERSHIP.md) and [profiles](../profiles/OWNERSHIP.md).
- Coordinate observation defaults/results with [core](../core/OWNERSHIP.md), local storage guarantees with [raw](../raw/OWNERSHIP.md), and host diagnostics with [OpenCode](../opencode/OWNERSHIP.md).
- Review must use actual built/installed entry points and byte-exact failure/unknown-output controls; mocked argument calls alone do not prove packaging.
- Keep `--terminal-rendered`, raw-only `--directory`, exact stdout, and doctor package facts aligned with compiled-source tests; clean-installed package proof remains separate.
- Follow [maintenance](MAINTENANCE.md), [manual](MANUAL.md), and [blast radius](BLAST_RADIUS.md); stop for lead review after green CI.

`structural-bound-docker.ts` is an internal candidate composition of pure 70% admission and verified local persistence. The existing structural recovery command dispatches to its exact reader; preparation is not registered with a native capture route. Require installed recovery and fresh holdout proof, then separate native/utility review before activation.

`structural-hybrid-docker.ts` owns the internal hybrid composition and exact per-substitution 70% gate with existing local recovery. It does not register a new command or native route. Actual installed recovery, independent utility and native preservation review remain mandatory before activation.

On the isolated native hybrid branch, the existing bounded Docker dispatch uses the frozen hybrid selector in a one-shot process with distinct RawStore lock owner PID. Refusals are native. No new activation or producer ownership; historical explicit profile and Turbo stay separate. See docs/showcase/NATIVE-HYBRID-PROMOTION.md. Not release-qualified.
