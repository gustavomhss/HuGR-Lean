# Contributing

Issues and pull requests are welcome at <https://github.com/gustavomhss/HuGR-Lean>.

## Setup

Node 22+ and npm for the general product suite; CI uses Node 22.17.1.

```sh
npm ci
npm run check   # structure, typecheck, product tests, build
npm run smoke   # pack, install and inspect the actual tarball
```

`npm test` executes the general product partition. Run a focused test with
`node --import tsx --test tests/<name>.test.ts`. Six retained research test files
are a separate partition because they reproduce an exact historical Linux x64
Node 24.22.3 executable. In that verified runtime, run `npm ci` and
`npm run test:research`. The official distribution and executable hashes are in
[scripts/observed-output/integration-runtime.sh](scripts/observed-output/integration-runtime.sh).
The partition script rejects the wrong runtime; neither partition is waived by
release CI. This does not execute additional live model experiments.

For a real-host check, point `OPENCODE_BIN` at an OpenCode binary. The scripts use an isolated
temporary HOME/XDG and a local model mock; they never read your OpenCode configuration.

```sh
OPENCODE_BIN=/path/to/opencode node scripts/package-smoke.mjs --opencode
OPENCODE_BIN=/path/to/opencode node scripts/opencode-raw-smoke.mjs
```

## Rules

- Keep one small TypeScript package. Build, test and release Lean without Omni. Only the explicit `omni` command may load it. Core and profiles do no I/O.
- Native extensions use the existing process-boundary wrapper, not agent-harness hooks,
  plugins, adapters, command rewrites or policy overrides. Qualify the actual process/descriptor
  contract or retain the original. Read the [native process contract](docs/NATIVE-PROCESS-CONTRACT.md).
- Conservative filtering must preserve unknown, failed and truncated observations.
  The separate summarize path preserves recognized diagnostic evidence under its
  documented pattern-based contract; never expose a material lossy summary without
  saving the original first. See the [core manual](src/core/MANUAL.md) and
  [adapter manual](src/opencode/MANUAL.md) for mode and recovery limits.
- A new profile needs real captured fixtures with their source recorded in a `SOURCES.md`,
  and tests that show the required evidence survives. Copied third-party material needs its
  path, commit, license and a modification record (see [NOTICE](NOTICE)).
- Source spans use UTF-16 indices; size metrics use UTF-8 bytes.
- Files should stay under 400 lines (hard limit 750); each `src/` module keeps its README,
  OWNERSHIP, MAINTENANCE, MANUAL and BLAST_RADIUS documents current. `npm run structure` checks this.
- Maintain the [feature ledger](docs/FEATURES.md) when registries, native activation, corpus classifications or research dispositions change. The [architecture and documentation guards](docs/ARCHITECTURE.md#ongoing-architecture-gate) run in the root test suite; they check layer imports, registry/corpus identity and current documentation links.
- Add a line to [CHANGELOG.md](CHANGELOG.md) for user-visible changes.

By contributing you agree that your contribution is licensed under the MIT License.

### Optional Omni compatibility check

Run the normal Lean checks without installing Omni. To test the optional command,
install the candidate tarball and Omni in a separate temporary project. From
the Lean checkout with development tools installed, run the following in Bash.

```sh
consumer=$(mktemp -d)
npm install --prefix "$consumer" --ignore-scripts "$LEAN_TARBALL" hugr-omni@0.1.0
LEAN_OMNI_CLI="$consumer/node_modules/hugr-lean/dist/cli/index.js" \
  node --import tsx --test tests/omni-executor.integration.ts
```

Set `LEAN_TARBALL` to the absolute path of the candidate archive first. This
check is independent of both products' release workflows.
