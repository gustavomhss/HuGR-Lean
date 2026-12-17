# CLI ownership

Accountable owner and review contact: `gustavomhss`; the lead assigns an independent CLI/package reviewer.

- Owned implementation: `src/cli/index.ts`, integrated at rebuild `795df94`; `tests/cli.test.ts` witnesses the compiled entry and package `bin` declares its path.
- Native shell entry and relay: `src/cli/shell.ts` and `src/cli/shell-relay.ts`. `tests/cli-shell.test.ts` witnesses process-group termination and exact output.
- Process activation and package-local shell entry points: `src/cli/launch.ts`. The compiled CLI tests cover environment activation and argv, and the package smoke checks the installed entry point.
- Native pod JSON admission is CLI-owned in `kubectl-native.ts`, `kubectl-context.ts`, `kubectl-shell.ts` and `kubectl-bootstrap.ts`, with global dispatch and the existing terminal/pipe brokers. The optional native entry preserves inherited state before Node; the pure v2 view remains outside the profile and automatic reducer registries. Changes require identity, pipeline, recovery and installed-host evidence under the [pod contract](../../docs/KUBECTL-PODS-BRIEF.md).
- GH matrix-log capture admission, relay lifetime and exact receipt publication are CLI-owned in `gh-actions.ts`, `runner.ts`, `shell-relay.ts`, `shell.ts` and `global-run.ts`; the pure profile and raw persistence retain their own layers. Require [installed generic and foreground evidence](../../docs/GH-ACTIONS-LOGS-SUPPORTED-SCOPE.md) and an independent review.
- Responsibilities: strict filter/raw flags, supplied-byte I/O, raw list/get/purge access, doctor/version reporting, and error/exit semantics 0/1/2.
- Deployment capture admission/publication belongs to `kubectl-deployments.ts`;
  `captured-shell.ts` retains the existing process/descriptor guard, while `captured-document.ts`
  is the shared report-selection seam in runner/relay. Changes need the installed
  Deployment proof, GH regression, namespace binding and exact raw/status checks.
- Node admission/publication belongs to `kubectl-nodes.ts`; its literal
  cluster-wide command uses the same selector/guard. The pure Node profile owns
  scope, catalog validation and original field preservation. Require the combined
  three-resource installed proof and verified full recall.
- ReplicaSet admission/publication belongs to `kubectl-replicasets.ts`; it uses
  the same selector and transport guard while retaining a separate source grammar.
  The pure profile owns controller-reference validation. Check both resource
  routes, plus the separately admitted Node route, before changing shared selection.
- Readable test-report admission/publication belongs to `test-report-summary.ts`;
  finite Terraform/OpenTofu plan-event admission/publication belongs to
  `iac-event-summary.ts`. Both use complete successful stdout, empty stderr and
  verified default raw recovery. Their pure source grammars belong to
  [profiles](../profiles/OWNERSHIP.md), outside the core/default registries.
- `captured-document.ts` owns report selection for both `runner.ts` and
  `shell-relay.ts`. `runner.ts` applies `captured-shell.ts` before starting an
  admitted capture and retains native exit/cancellation authority during raw
  verification. Review shared changes against GH, all three resource routes
  and the test-report/IaC routes. The independent installed source oracle and
  [readable-report package proof](../../scripts/readable-reports-package.mjs)
  are distinct from unit-level selector checks.
- Command mode maps supplied facts into the core automatic pipeline; reducer scope is owned by [core](../core/OWNERSHIP.md) and [profiles](../profiles/OWNERSHIP.md).
- Coordinate observation defaults/results with [core](../core/OWNERSHIP.md), local storage guarantees with [raw](../raw/OWNERSHIP.md), and host diagnostics with [OpenCode](../opencode/OWNERSHIP.md).
- Review must use actual built/installed entry points and byte-exact failure/unknown-output controls; mocked argument calls alone do not prove packaging.
- Keep `--terminal-rendered`, raw-only `--directory`, exact stdout, and doctor package facts aligned with compiled-source tests; clean-installed package proof remains separate.
- Follow [maintenance](MAINTENANCE.md), [manual](MANUAL.md), and [blast radius](BLAST_RADIUS.md); stop for lead review after green CI.

The CLI owns the optional stdio transport in `mcp.ts` and tool arguments,
paging and continuations in `mcp-recall.ts`. Raw owns record integrity and
shared search semantics. Keep protocol imports lazy and independent of activation.
