# CLI

The installed `hugr-lean` command works without OpenCode. It filters captured stdin, manages
the raw store and launches a process with the POSIX shell collector enabled in its environment.
Compiled-entry tests and clean-installed package/bin smoke are separate evidence.
The [native process contract](../../docs/NATIVE-PROCESS-CONTRACT.md) requires this wrapper
to stay independent of agent-harness hooks, adapters and policy rewrites. Unknown process
or stream ownership retains original output.

## Scope

- [Git scopes](MANUAL.md#git-scopes) narrow global eligibility. [Uninstall](MANUAL.md#uninstall) verifies generated files before removal.
- [Agent check](MANUAL.md#agent-activation-check) separates global state, an observed child-shell search and verification in the caller. Plain doctor output remains unchanged.
- `hugr-lean filter --command COMMAND` accepts optional `--exit-code N`, `--complete`, and `--terminal-rendered`; it reads stdin bytes and writes only replacement or exact passthrough bytes.
- Command mode filters through the automatic pipeline (legacy registry first, then `auto-cli`/`auto-cdp`/`auto-json`) only with `--exit-code 0 --complete`; `--terminal-rendered` uses the legacy registry only and `--format` remains the advanced structured path. No new flag.
- Recovery surface: `hugr-lean recall --help` lists full, line, literal, test, diagnostic, timing and nearby-line queries. `filter --receipt` reports verified IDs on stderr. Store operations include `hugr-lean raw list`, `hugr-lean raw get ID`, and `hugr-lean raw purge`, each with optional `--directory PATH`.
- `hugr-lean doctor` writes package/node/profile/default-directory JSON; `hugr-lean --version` or `version` writes package version. Neither establishes host compatibility.
- Core owns filtering and RawStore owns persistence. The `filter` command consumes supplied observations.
- `omni -- PROGRAM [ARGS...]` executes a finite command through a separately installed Omni package and shares the verified output path with `filter`.
- `hugr-lean launch -- PROGRAM [ARGS...]` activates the collector through inherited `SHELL` and `PATH` shell lookup. See [native shell selection](MANUAL.md#native-shell-selection).
- `hugr-lean-shell` delegates to the real shell and collects eligible command output outside the command's process group. See [native shell selection](MANUAL.md#native-shell-selection).
- `captured-document.ts` selects complete-document reducers for runner and relay; `captured-shell.ts` owns the existing Linux Bash process/descriptor guard. `runner.ts` applies that guard to a selected literal command and keeps cancellation, native exit and delivery authority distinct from report selection.
- The 0.10.1 `test-report-summary.ts` and `iac-event-summary.ts` selectors add the finite [Vitest/Playwright JSON](MANUAL.md#readable-test-reports) and [Terraform/OpenTofu plan-event](MANUAL.md#readable-iac-plan-events) routes. They own argv matching and verified default raw publication; the pure profiles own source grammar and readable views. Nonzero exits, stderr and unsupported boundaries remain native. See [distribution status](../../docs/DISTRIBUTION.md) for publication receipts.
- Deployment, ReplicaSet and Node summaries use this same captured-document seam with their own selectors. Changes to shared selection or relay lifetime need those resource and GH regressions alongside the affected report tests; they do not add IDs to the global/default profile arrays.
- Since v0.8.0, the source routes explicitly scoped native pod JSON through `kubectl-native.ts`, `kubectl-context.ts` and `kubectl-shell.ts`. The CLI owns command/process admission; the unchanged pure v2 representation owns evidence and self-contained recovery. See [candidate pod JSON](MANUAL.md#candidate-pod-json-integration) and the [qualification protocol](../../docs/benchmark/kubectl-native-protocol-2026-12-07.md).
- Foreground curl uses the literal HTTPS route in [the manual](MANUAL.md#http-json-terminal-view). The [GraphQL candidate](../../docs/GRAPHQL.md) adds canonical introspection GET/literal POST and verified original recall; generic JSON recovery is unchanged. See [extension guide](../../docs/EXTENSIONS.md) and [delivery status](../../docs/DELIVERY.md) for release boundaries.
- GH matrix logs use `gh-actions.ts` and the isolated verified raw receipt in the qualified foreground terminal route. Merged #233 integrates the same qualified reducer through the existing Linux Bash captured-shell entry and relay, including global activation. See the [supported scope](../../docs/GH-ACTIONS-LOGS-SUPPORTED-SCOPE.md); ordinary direct producer calls stay native.
- [package.json](../../package.json) declares both bins. `tests/cli.test.ts` and `tests/cli-shell.test.ts` exercise their compiled entry points.

Read [ownership](OWNERSHIP.md), [maintenance](MAINTENANCE.md), [manual](MANUAL.md), [blast radius](BLAST_RADIUS.md), and [coverage](../../docs/COVERAGE.md).

The optional [MCP server](MANUAL.md#mcp-recall) gives a client one tool
for querying a known receipt. Normal commands never start the server.
