# CLI blast radius

## Dependency edges
- Inbound: package `bin` points to `dist/cli/index.js`; `tests/cli.test.ts` spawns the compiled entry. Clean-installed bin discovery remains a separate proof.
- Harness shell selection invokes `dist/cli/shell.js`. Its POSIX relay owns the pipes that remain readable after the command group dies. Recheck real shell argv, exit metadata and both streams when changing the relay.
- `src/cli/launch.ts` stages package-local shell entry points and sets `SHELL` and `PATH` for the launched process. Verify both routes with the compiled CLI and check executable modes in the installed tarball.
- `src/cli/global.ts` appends Bash or Zsh PATH setup under the user's home and stages user-local shims. Verify startup file integrity, native tool lookup and both on/off states using `tests/cli-global.test.ts`.
- Outbound: [core filter](../core/index.ts), [profile registry](../profiles/index.ts) for doctor, [raw store/default directory](../raw/index.ts), Node filesystem reads of the package manifest, and stdin/stdout/stderr streams/arguments.

## Change impact
- GitHub Actions log routing uses `gh-actions.ts`, the pure `profiles/gh-actions*` view and RawStore. Changes to asynchronous receipt handling affect the shared document broker also used by curl: run the installed GH PTY/SIGKILL proof and the existing curl SIGKILL regression. Keep budgets scoped to the report and publish only after exact readback; a timed-out reduction may be abandoned only after the broker completes original delivery.
- Native-exit acknowledgement affects both document and line collectors. Keep it separate from final delivery/handoff authority; verify handled SIGINT/SIGTERM returning zero, default fatal signals, and post-exit readback interruption. Run `tests/foreground-handled-signals.test.ts` and the installed handled-signal smoke on Linux with Ruby; a skipped local native test is not coverage.
- Flags/defaults/result rendering affect supplied-output identity, completeness, presentation, exact bytes/newlines, stdout/stderr, and exit statuses 0/1/2; run `tests/cli.test.ts` and [core tests](../../tests/core.test.ts).
- Command mode depends on the [automatic core](../core/automatic.ts) and its registry; automatic reducer changes alter CLI stdout for complete exit-0 input. Run `tests/cli.test.ts` with `tests/automatic-core.test.ts`.
- Raw commands affect local `hugr-lean/raw/2` records, persisted writer expiry and purge; run [raw tests](../../tests/raw.test.ts), [expiry tests](../../tests/raw-ttl.test.ts) and CLI list/get/purge controls. Registry/manifest changes affect doctor JSON/profile IDs and version output.
- Bin/build/export changes affect installation and plugin loading; keep the root plugin-only default and `hugr-lean/core`/`hugr-lean/raw` library subpaths intact. Compiled-entry evidence does not establish clean-installed package behavior; align [manual](MANUAL.md).
