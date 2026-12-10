# Profile ownership

Accountable owner and review contact: `gustavomhss`; the lead assigns an independent grammar/evidence reviewer.

- Owned implementation: [registry](index.ts), compatibility [runners.ts](runners.ts)/[formats.ts](formats.ts), Cargo/Go/pytest/Node parsers and family files listed in [manual](MANUAL.md). New family ownership: cargo-build/test/clippy, go-test-text/json/mod, tsc, pnpm-install, eslint, biome, ruff, pyright, pylint. Automatic reducers: [auto-cli.ts](auto-cli.ts), [auto-files.ts](auto-files.ts), [auto-snapshot.ts](auto-snapshot.ts), [auto-cdp.ts](auto-cdp.ts), [auto-json.ts](auto-json.ts) (CDP reuses JSON carrier/lexical helpers). Shared helpers: [runner-utils.ts](runner-utils.ts), [go-mode.ts](go-mode.ts), [json-layout.ts](json-layout.ts); lead owns registry/helper seams.
- Responsibilities: exact identity matching, entire-output admission, summary consistency, critical-evidence declarations, and conservative refusal.
- Review evidence: tests/profile-<family>.test.ts where implemented, existing runner/format/utility tests, independent native goldens and per-family CASES/SOURCES mapped in [coverage](../../docs/COVERAGE.md). Exact-only fixture families do not own new runtime modules. Developer [corpus reader](../../scripts/native-corpus.mjs) is outside pure runtime ownership.
- Observed-output candidate reducers: [auto-kafka-search.ts](auto-kafka-search.ts) and [auto-kafka-copy.ts](auto-kafka-copy.ts), with independent test-only lexical oracles under `tests/helpers/kafka-*-oracle.ts`. Integration, qualification status and adversarial findings are recorded in [the campaign evidence](../../docs/plans/observed-output/EVIDENCE.md). Their native route is the existing MCP text hook; no shell binding is added.
- Coordinate shared span/types/formatting changes with [core](../core/OWNERSHIP.md); coordinate command-coverage claims with [OpenCode](../opencode/OWNERSHIP.md) and [CLI](../cli/OWNERSHIP.md).
- New copied fixtures require repository, pinned commit/path/license, and modification record in the applicable existing `SOURCES.md`; new copying is not implied by this documentation.
- Follow [maintenance](MAINTENANCE.md); update [coverage](../../docs/COVERAGE.md) only when the named grammar and preservation witnesses change.

The internal `structural/docker-bound-*` candidate is owned by the pure profile layer. Its independent decoder and exact complete-view 70% admission require the focused bound Docker tests and immutable replay; no registry or native activation follows from the port.

The typed `structural/docker-operational-*` partial-view candidate is pure profile code; the independent visible-field reader must verify every name, state and selected field against the original native cells. No registry change follows from the port.
