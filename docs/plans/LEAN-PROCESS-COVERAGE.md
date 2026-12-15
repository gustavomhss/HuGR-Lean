# PR 289 · Native process coverage

## Definition of Done

Demonstrate what reaches the next request from Codex CLI and OpenCode with an absolute /bin/sh, using the same literal search and a packed Lean installation. Report each route as proved or held.

## Invariants

Preserve the native process contract, the five lifecycle work packages and other sessions. Never rewrite a command, alter an installed agent, inject a hook, proxy traffic, change a permission or replace a system shell.

## Quality Standards

Validate these five sections before implementation. Use isolated homes, local deterministic model fixtures, typed checks and independent byte comparisons. Keep the PR open for review.

## Completeness Criteria

Both target routes have controls and a recorded outcome. Only verified reductions count. An unproved route stays on hold with exact output and a documented boundary.

## Success Criteria

A user can identify the actual eligible route and see shorter output only where the full contract holds.

# WP1 · Codex CLI

## Definition of Done

Reproduce exec_command with a plain four-match search under launch. Compare the content the next request actually receives against full and grouped bytes.

## Invariants

Keep tool arguments and native shell selection intact. No host-specific code in the product, no external model and no writes to real settings.

## Quality Standards

Use a real installed CLI with a disposable project, a loopback model fixture, baseline, candidate and failure controls.

## Completeness Criteria

Record host version, shell route, eligible output or exact fallback, and why the result is admissible. A child-shell probe alone is insufficient.

## Success Criteria

Only count a pass if the same successful command is grouped and failures stay complete on the actual tool route.

# WP2 · OpenCode absolute shell

## Definition of Done

Exercise OpenCode with the explicit /bin/sh setting and compare it with the inherited shell control.

## Invariants

Keep the absolute executable selection and plugin-free native invocation. Never silently substitute a different shell.

## Quality Standards

Require exact next-request bytes, retained exit facts and a native negative control with an isolated project and loopback fixture.

## Completeness Criteria

Report absolute and inherited cases separately with a positive and a refusal control. Never project an inherited-shell result onto the absolute route.

## Success Criteria

The absolute shell case qualifies only if the original search itself is grouped without weakening fallback.

# WP3 · Generic process admission

## Definition of Done

Identify and implement only a demonstrated generic process boundary. Document unavailable boundaries and make unsupported routing observable.

## Invariants

Keep unrelated commands, pipes, redirection, failures, ambiguous destinations and process metadata native. Preserve recovery and the Git scopes. Never infer display authority from a host name, process ancestry or descriptor shape.

## Quality Standards

Use positive and negative process tests, byte comparisons, single execution and a deliberate preservation mutation followed by restoration.

## Completeness Criteria

Confirm an eligible path and refusal paths independently. Missing evidence blocks that path. Never broaden producer capture merely to pass a host test.

## Success Criteria

Ordinary pipeline users keep their original bytes and confirmed display views retain required evidence.

# WP4 · Release evidence

## Definition of Done

Run focused tests and typecheck, verify the packed candidate and report exact-commit CI and route-specific limitations on the draft.

## Invariants

Work from the checked PR revision. Stage named files, compare the remote before pushing, retain concurrent work. No merge, release or deployment.

## Quality Standards

Record reproducible commands, host versions, bypasses and failures. Keep all existing gates intact.

## Completeness Criteria

Close only when both target routes are proved. Keep any unresolved item explicit in the review, with evidence and the smallest remaining decision.

## Success Criteria

The reviewer can independently verify both claims and decide whether PR 289 is ready.

## Results

**Merge on hold.** One literal search on macOS Intel, Node 22.17.1, the PR's
packed CLI and local model fixtures. Each test starts a fresh CLI. No plugin
or external model participates. The fixture asks for the same command in all
cases and compares the completed tool result to the next model request.

| Caller | Shell selection | Search output in bytes | Decision |
| --- | --- | ---: | --- |
| Codex CLI 0.152.0 | default `exec_command` | 103 → 103 | Hold |
| OpenCode 1.19.4 | fixed `/bin/sh` | 103 → 103 | Hold |
| OpenCode 1.19.4 | inherited `SHELL` with `/bin/sh` underneath | 103 → 68 | Grouped |
| OpenCode 1.19.4 | absolute `hugr-lean-shell` delegating to `/bin/sh` | 103 → 68 | Grouped |

The held routes returned all four original paths. In a separate identity check,
Codex received the launcher's `SHELL` but reported `/bin/zsh` as `$0` and
resolved its own copy of `rg`. Its [shell selection code](https://github.com/openai/codex/blob/rust-v0.152.0/codex-rs/shell-command/src/shell_detect.rs)
consults the account shell on Unix. OpenCode's [shell setting](https://opencode.ai/docs/config/#shell)
can point straight to `/bin/sh`. An absolute invocation skips the launcher's
shell lookup. A successful `doctor --agent` child probe cannot qualify either
bypass. Keep both on hold until the ordinary command reaches a supported
collector without changes to the host, command, permissions or user settings.

### Reproduce

Use local `codex`, `opencode` and `rg` binaries on PATH. From the repository root
with dependencies installed, run each qualification separately. Exit 2 means
at least one route kept its full successful output. An assertion or execution
error fails the check separately. The host tests are opt-in and independent of
the synthetic process checks in CI.

```sh
npm run build
prefix=$(mktemp -d)
archive=$(npm pack --ignore-scripts --silent --pack-destination "$prefix")
npm install --prefix "$prefix" --ignore-scripts --no-audit --no-fund "$prefix/$archive"
node scripts/process-coverage.mjs "$prefix" codex
node scripts/process-coverage.mjs "$prefix" opencode
```

The [fixture](../../scripts/process-coverage.mjs) first runs each host without
Lean. It then uses `hugr-lean on --process --` and checks this tool command.

```sh
rg -n --no-heading --with-filename --color=never needle example.txt
```

The unfiltered output repeats `example.txt:` on every line. The grouped output
below is reversible by prepending the first line to each remaining line.
The counts include LF terminators and exclude host metadata. They apply only
to this output. No token or task-cost claim follows from these bytes.

```text
example.txt:
1:needle one
2:needle two
3:needle three
4:needle four
```

A missing input file returned the same diagnostic as the unlaunched control
and exit status 2 on every route. Separate [process tests](../../tests/activation-lifecycle.test.ts)
check single execution, successful pipelines, file redirection
and failing producers with complete stdout, both with and without stderr.
