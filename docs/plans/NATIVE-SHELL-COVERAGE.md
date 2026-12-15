# Native shell coverage

## Definition of Done

Determine whether both original routes can select the existing generic Lean shell without changing what runs.

## Invariants

Keep original command, interpreter, argv, state, permissions, status and verified recovery. No agent integration, user config edits, model changes or merge.

## Quality Standards

Use pinned versions in isolated homes and require evidence at the next model request.

## Completeness Criteria

Account for the installed defaults, fixed /bin/sh, upstream feasibility, supported controls and failure cases.

## Success Criteria

Treat unqualified routes as held even if an alternative works.

# WP1 · Eligibility

## Definition of Done

Trace the operator's shell choice through the real launch paths.

## Invariants

No executable replacement based on caller identity, ancestry, markers or stream shape.

## Quality Standards

Check public source against the local versions and the existing native contract.

## Completeness Criteria

Record which process owns the display and the explicit authority for selection.

## Success Criteria

Exclude anything that changes a fixed interpreter or bypasses a native refusal.

# WP2 · Codex

## Definition of Done

Evaluate the default execution path without adding a shell field to a tool request.

## Invariants

Maintain account shell semantics and the original approval, sandbox and command paths.

## Quality Standards

Compare a real unmodified client with any authorized isolated candidate. Keep alternatives separate.

## Completeness Criteria

Verify ordinary search, exact recovery, failed command and downstream pipes.

## Success Criteria

Only count unchanged tool requests reaching the authorized display boundary.

# WP3 · OpenCode

## Definition of Done

Evaluate fixed absolute /bin/sh and inherited-shell controls independently.

## Invariants

Keep /bin/sh as the interpreter for the fixed case. No plugin or host settings edits.

## Quality Standards

Inspect the real model-bound result and preserve native failure facts.

## Completeness Criteria

Verify ordinary search, exact recovery, failed command and downstream pipes.

## Success Criteria

A successful inherited-shell control cannot close fixed-shell coverage.

# WP4 · Independent review

## Definition of Done

Deliver evidence, reproducible tests and precise remaining limits.

## Invariants

Work in a separate checkout. Do not modify other branches, publish releases or merge.

## Quality Standards

Probe the preservation oracle with negative mutations, restore, typecheck and verify exact revision CI.

## Completeness Criteria

Report changes to Lean separately from any proposed upstream change. Distinguish client binaries from test doubles.

## Success Criteria

No unsupported claims about stock hosts, filtered output, permissions or recoverability.

## Running the candidate comparison

Use the [packed installation and stock controls](LEAN-PROCESS-COVERAGE.md)
first. Keep their exit status separate. Exit 2 indicates a route that
delivered the original search results. A candidate pass cannot clear it.

The following commands require separate experimental Unix CLI builds that
accept an operator-selected absolute executable via `--shell-entry` on
`exec` or `run`. Stock clients at the versions below lack that option.
Use only a trusted local build. The harness runs it with an isolated home
and a loopback provider. It does not send a request to a live model.

```sh
node scripts/process-coverage.mjs "$prefix" codex --candidate /absolute/path/to/codex
node scripts/process-coverage.mjs "$prefix" opencode --candidate /absolute/path/to/opencode
```

The comparison targets the local default direct `exec_command` route in
Codex 0.152.0 and local `run` with the V1 shell tool configured for
`/bin/sh` in OpenCode 1.19.4. The test starts the candidate alone, then
under process activation with the entry omitted, then with the existing
`hugr-lean-shell` executable selected. The delegated interpreter is the
Unix account shell for Codex and `/bin/sh` for OpenCode. No Lean runtime
component selects a host or supplies these flags.

The candidate must preserve the native default without selection. With
selection the search must group, reconstruct byte for byte and retain
the same missing-file diagnostic and exit code. Both the native control
and the selected route must report the same interpreter via `$0`, pass
the complete search to `cat` and preserve the client's representation of
empty output after redirection. These checks cover this fixture only.
They do not qualify interactive sessions, remote execution, other shell
modes, all sandbox policies or a published client release.
