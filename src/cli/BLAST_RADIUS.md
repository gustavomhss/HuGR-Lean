# CLI blast radius

- `graphql.ts` composes only the existing foreground curl document route. Query
  binding, original verification and refusal affect `curl-json.ts`; generic GET
  composition must remain unchanged. Keep projection loading inside reduction,
  after native success, to avoid eager `node:util` descriptor side effects.
  Run archived projection parity, CLI admission, canonical-body mutation and
  normal installed-package smoke. No global activation or broker change is needed.

## Dependency edges
- Inbound: package `bin` points to `dist/cli/index.js`; `tests/cli.test.ts` spawns the compiled entry. Clean-installed bin discovery remains a separate proof.
- Harness shell selection invokes `dist/cli/shell.js`. Its POSIX relay owns the pipes that remain readable after the command group dies. Recheck real shell argv, exit metadata and both streams when changing the relay.
- `src/cli/launch.ts` stages package-local shell entry points and sets `SHELL` and `PATH` for the launched process. The Linux route uses the existing native-bootstrap preservation guards before shell/Node startup. Verify ordinary capture, native exported-function/startup/descriptor fallback, strict environment byte encoding/unique names, production data versus Node startup, custom/login argv0, metadata-free file and directory aliases plus distinct executable controls, missing/mismatched helper, executable modes and actual installed archive; libc-family/version refusal and both packaged architecture identities (including distinct symlink paths) must be verified on a same-tarball consumer. Native build/relink/provenance and canonical archive checks are distribution boundaries; do not claim a receipt for native passthrough.
- `activation-scope.ts` gates global capture per invocation. Verify repository identity, HEAD
  changes, native fallback and managed terminal exclusions in `tests/activation-lifecycle.test.ts`
  and `tests/cli-session-output.test.ts`. `installation.ts` records ownership for `uninstall.ts`.
  Test restoration, conflicting edits and both recovery stores with isolated homes.
- `src/cli/global.ts` appends Bash or Zsh PATH setup under the user's home and stages user-local shims. Verify startup file integrity, native tool lookup and both on/off states using `tests/cli-global.test.ts`.
- Pod JSON uses an additive extension of the existing Docker prompt context, the configured Bash shell entry and the same document/pipe brokers. Its optional Linux bootstrap is compiled during activation and must decline to the native route when unavailable. A change can affect Docker hook coexistence, shell `PIPESTATUS`, inherited environment/signals/descriptors, native executable selection or nested pipelines even when the v2 view stays unchanged. Keep those regressions in the focused scope.
- Outbound: [core filter](../core/index.ts), [profile registry](../profiles/index.ts) for doctor, [raw store/default directory](../raw/index.ts), Node filesystem reads of the package manifest, and stdin/stdout/stderr streams/arguments.

## Change impact

- `captured-shell.ts` is shared by the GH, Deployment, ReplicaSet, Node,
  test-report and IaC event capture selectors;
  weakening it can affect native pipes, startup behavior or output destinations.
  `captured-document.ts` must be used by both runner and relay so asynchronous
  recovery retains the existing cancellation/deadline behavior. Check all three
  resource routes plus GH, original owner/status/spec evidence, native failures
  and exact default recall. Node catalog omission must not hide unknown fields.
- `test-report-summary.ts` and `iac-event-summary.ts` affect only their literal
  complete-document commands. Changing their grammar or verified-raw footer can
  omit test diagnostics or IaC events, expose a record under the wrong source
  pointer, or publish without recoverable original bytes. Recheck archived
  streams, independent source associations, nonzero/stderr refusals and full
  recall with the readable-report package proof. Legacy plain runner profiles,
  explicit `filter` and default automatic registries retain their scope.
- `runner.ts` must route selected reports through the existing capture guard
  before replacing descriptors. A new selector match must not admit an ordinary
  pipe, merged destination, login shell or startup-capable environment. Its
  document decision also controls cancellation and post-exit delivery, so keep
  runner/relay selection aligned and verify native fallback while raw save or
  readback is pending. Report-specific limits must not alter unrelated routes.
- GitHub Actions log routing uses `gh-actions.ts`, the pure `profiles/gh-actions*` view and RawStore. Changes to asynchronous receipt handling affect the shared document broker also used by curl: run the installed GH PTY/SIGKILL proof and the existing curl SIGKILL regression. Keep budgets scoped to the report and publish only after exact readback; a timed-out reduction may be abandoned only after the broker completes original delivery. The #233 generic shell route also affects `runner.ts`, `shell-relay.ts`, `shell.ts` and `global-run.ts`: preserve unrelated profile limits and signal/status behavior; run the installed generic CI, including global on/off, actual GH source, outer FIFO refusal, extra descriptors, late writers, wrapper death and interrupted recovery.
- Native-exit acknowledgement affects both document and line collectors. Keep it separate from final delivery/handoff authority; verify handled SIGINT/SIGTERM returning zero, default fatal signals, and post-exit readback interruption. Run `tests/foreground-handled-signals.test.ts` and the installed handled-signal smoke on Linux with Ruby; a skipped local native test is not coverage.
- Flags/defaults/result rendering affect supplied-output identity, completeness, presentation, exact bytes/newlines, stdout/stderr, and exit statuses 0/1/2; run `tests/cli.test.ts` and [core tests](../../tests/core.test.ts).
- Command mode depends on the [automatic core](../core/automatic.ts) and its registry; automatic reducer changes alter CLI stdout for complete exit-0 input. Run `tests/cli.test.ts` with `tests/automatic-core.test.ts`.
- Raw commands affect local `hugr-lean/raw/2` records, persisted writer expiry and purge; run [raw tests](../../tests/raw.test.ts), [expiry tests](../../tests/raw-ttl.test.ts) and CLI list/get/purge controls. Registry/manifest changes affect doctor JSON/profile IDs and version output.
- Bin/build/export changes affect installation and plugin loading; keep the root plugin-only default and `hugr-lean/core`/`hugr-lean/raw` library subpaths intact. Compiled-entry evidence does not establish clean-installed package behavior; align [manual](MANUAL.md).
- Pod JSON integration does not add network I/O to a reducer or fetch missing Events. It must leave unsupported commands and ambiguous process boundaries native. Recovery is self-contained; RawStore settings and credentials are not an admission shortcut. Report terminal, controlled-client and real-harness transport coverage independently.

The explicit MCP process can return plaintext from any known local receipt
in the default and GitHub Actions stores. Review ID validation, full-output
opt-in by ID alone, client-visible errors and stable continuations before
changing this boundary. No activation or native process capture depends on it.
