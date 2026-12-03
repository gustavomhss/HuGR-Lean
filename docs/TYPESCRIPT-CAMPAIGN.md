# Standalone TypeScript campaign

Install Lean and activate it once for the process tree. Run ordinary tool commands
with the original arguments. Qualify coverage in the installed collector as well as
the pure filter. Report activation routes separately from recognized output formats.
Failures and unrecognized or incomplete results keep the original streams and exit
status. Keep one package and the existing pure core.

## Integrated terminal coverage

The [installed Ubuntu Bash verification](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47223902207)
covers recognized verbose reference builds from `tsc` and `tsgo`, Vite build and
Vitest run reports including the qualified React + TypeScript configuration, and
ESLint warnings. The suites each activate Lean once for their commands.
The supported Vite, Vitest and ESLint package scripts run through Bun, npm, pnpm
and Yarn. See the [CLI manual](../src/cli/MANUAL.md#global-activation) for the
admitted commands, configurations and shell prerequisites.

Direct `bun install`, `bun build` and `bun test` currently compact only with
separate stdout and stderr capture pipes. In a terminal, Bun retains its
original descriptors, job group, shell-visible PID and exit status. Passing
the terminal preservation smoke alone does not demonstrate terminal filtering.
The [installed Bash smoke](../scripts/bun-terminal-smoke.py) accepts
`--require-filter` to require a measured reduction for each direct command in
the same activation, alongside the native behavior checks.

## Expansion roadmap

| Track | Producers and journeys | Next evidence |
| --- | --- | --- |
| Compiler | Classic tsc 5.x/6.x, native tsc 7.x, tsgo preview. Single project, solution references, cold/warm/force, emit/declarations, diagnostics and watch | This change qualifies forced verbose reference builds. Capture natural argv, version switches, project-reference graphs and cold/warm/watch outputs before adding grammars. |
| Bun | test, run, build, install, workspace filters, coverage and CI | Bun 1.3.14 writes its test banner to stdout and plain test reporting to stderr, including on a successful run. Design a per-producer, stream-aware reduction with independent evidence for failure, arbitrary test logging and file reporter artifacts. |
| Node and package managers | Node/tsx, npm/npx, pnpm, Yarn Classic/Berry and Deno. Locked clean/cached install, workspace invocation and script exit behavior | Measure actual command variants. Preserve peer warnings, lifecycle output, trust prompts and lockfiles. Admit only known outputs from qualified paths. |
| Tests | Node test, Vitest, Jest, Playwright, Cypress. Default/reporters, nested suites, skipped/flaky tests, coverage and snapshots | Record artifacts separately from terminal output. Assert totals, failure diagnostics, stack frames and suite identity. Keep existing plaintext refusal controls. |
| Build and frameworks | Vite, Next.js, esbuild, Rollup, webpack, tsup, Rolldown, Angular CLI and other workspace builds | Choose representative applications and capture production builds, including plugin diagnostics and output artifacts. Admit producer-specific progress only after a complete independent oracle. |
| Monorepos and quality | Turborepo, Nx and workspace fan-out; ESLint, Biome, Oxlint, Prettier | Qualify task identity, cache hits, parallel/compound runs and per-task exit status. Preserve entire mixed reports where the producer or boundary is ambiguous. |
| Activation and portability | Installed launcher and shell selection, nested shells, parallel jobs, macOS/Linux and Windows | Evidence per shell/platform/launch route with native control. Treat interactive/PTY, absolute-shell and direct-exec paths as distinct boundaries. |

## Acceptance

Use pinned projects, tool versions and native captures. Each claimed reduction
needs a smaller UTF-8 result with an independent preservation oracle. Probe
unexpected diagnostics, failed and incomplete captures, Unicode paths, ANSI/CRLF,
and confusingly similar output. Validate exit status, stdout and stderr at the
normal installed entry point after a single activation. Test native version and
platform differences instead of inferring coverage from product names.

Record command families and bytes that were captured, reduced or retained, with
reasons and latency. Build the expansion order from representative workflows and
measured recoverable volume. Measure a full TypeScript journey from dependency
install to typecheck, build and tests before making a suite-wide claim.

## First compiler slice

Stable native tsc and preview tsgo reports can show relative build actions and a
bare tsconfig.json solution root. The qualified forced-build grammar removes
only repeated timestamp prefixes after binding every action to its project.
Existing classic captures and their preservation tests remain in the suite.
The POSIX shell-selector smoke exercises classic tsc 5.9.3, stable tsc 7.0.2,
preview tsgo 7.0.0-dev.20260707.2 and Bun 1.3.14. It invokes each command
through the same configured packaged `hugr-lean-shell` and compares it with
`/bin/sh`. This is separate from process-launcher activation proof.

Build and pack the candidate, then install its tarball into an isolated npm
prefix. Run the smoke with that prefix's absolute `node_modules/.bin/hugr-lean-shell`
path, a bin directory containing the two pinned native compiler commands, and
a separate bin directory for the pinned classic compiler. Bun 1.3.14 is looked
up on the existing PATH.

See [capture provenance](../fixtures/profiles/tsc/native-compiler/SOURCES.md) and
[standalone smoke](../scripts/typescript-campaign-smoke.mjs).
