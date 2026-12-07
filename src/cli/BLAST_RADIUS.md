# CLI blast radius

## Dependency edges
- Inbound: package `bin` points to `dist/cli/index.js`; `tests/cli.test.ts` spawns the compiled entry. Clean-installed bin discovery remains a separate proof.
- Harness shell selection invokes `dist/cli/shell.js`. Its POSIX relay owns the pipes that remain readable after the command group dies. Recheck real shell argv, exit metadata and both streams when changing the relay.
- `src/cli/launch.ts` stages package-local shell entry points and sets `SHELL` and `PATH` for the launched process. Verify both routes with the compiled CLI and check executable modes in the installed tarball.
- `src/cli/global.ts` appends Bash or Zsh PATH setup under the user's home and stages user-local shims. Verify startup file integrity, native tool lookup and both on/off states using `tests/cli-global.test.ts`.
- Pod JSON uses an additive extension of the existing Docker prompt context, the configured Bash shell entry and the same document/pipe brokers. Its optional Linux bootstrap is compiled during activation and must decline to the native route when unavailable. A change can affect Docker hook coexistence, shell `PIPESTATUS`, inherited environment/signals/descriptors, native executable selection or nested pipelines even when the v2 view stays unchanged. Keep those regressions in the focused scope.
- Outbound: [core filter](../core/index.ts), [profile registry](../profiles/index.ts) for doctor, [raw store/default directory](../raw/index.ts), Node filesystem reads of the package manifest, and stdin/stdout/stderr streams/arguments.

## Change impact
- Flags/defaults/result rendering affect supplied-output identity, completeness, presentation, exact bytes/newlines, stdout/stderr, and exit statuses 0/1/2; run `tests/cli.test.ts` and [core tests](../../tests/core.test.ts).
- Command mode depends on the [automatic core](../core/automatic.ts) and its registry; automatic reducer changes alter CLI stdout for complete exit-0 input. Run `tests/cli.test.ts` with `tests/automatic-core.test.ts`.
- Raw commands affect local `hugr-lean/raw/2` records, persisted writer expiry and purge; run [raw tests](../../tests/raw.test.ts), [expiry tests](../../tests/raw-ttl.test.ts) and CLI list/get/purge controls. Registry/manifest changes affect doctor JSON/profile IDs and version output.
- Bin/build/export changes affect installation and plugin loading; keep the root plugin-only default and `hugr-lean/core`/`hugr-lean/raw` library subpaths intact. Compiled-entry evidence does not establish clean-installed package behavior; align [manual](MANUAL.md).
- Pod JSON integration does not add network I/O to a reducer or fetch missing Events. It must leave unsupported commands and ambiguous process boundaries native. Recovery is self-contained; RawStore settings and credentials are not an admission shortcut. Report terminal, controlled-client and real-harness transport coverage independently.
