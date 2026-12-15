# Profiles

Internal, pure full-stream parsers for narrow native success grammars and explicit structured interchange formats. Core owns final size acceptance for registered reductions; separate captured-document helpers return a candidate body, and CLI owns verified raw publication and the full view's size decision.

The 0.10.1 [test-report-summary.ts](test-report-summary.ts) and
[iac-event-summary.ts](iac-event-summary.ts) helpers provide readable
[test reports](../cli/MANUAL.md#readable-test-reports) and
[IaC plan events](../cli/MANUAL.md#readable-iac-plan-events) through the existing
CLI captured-document selector. The first abbreviates recognized passed
records while keeping complete critical/unknown test objects and source
associations. The second renders recognized planned changes and keeps every
other event literal, including diagnostics and output tails. Both keep original
lexemes and require CLI-verified full recovery; neither joins the default
profile or automatic registry. Their retained sources and maintenance oracles
are separate from the historical W03/W04 research codecs. Publication receipts
are tracked in [distribution status](../../docs/DISTRIBUTION.md).

The v1 `kubectl-pods-json.ts` and its view/codec files are a **pure, unregistered prototype** for the
explicit native `kubectl get pods ... -o json` command. They validate a complete
supported JSON List, identify values by actual member paths and UTF-16 spans,
and associate each status with its named container. Shared configuration requires
literal equality across every observed group member. Events are unavailable.
The self-contained view factors repeated JSON values and an exactly reversible
layout; the decoder checks complete original bytes, SHA-256 and the regenerated
display. The 0.8.0 CLI exposes `hugr-lean recover kubectl-pods-json` for this
format, but the comparison is not a `Profile`, public package export, automatic
reducer or `hugr-lean on` route. The [first JSON measurements](../../docs/benchmark/kubectl-pods-json-results-2026-12-06.md)
missed the 40% token threshold in both cases and both client versions. No model
trial or activation followed, as required by the [K1–K6 contract](../../docs/KUBECTL-PODS-BRIEF.md).

The versioned `kubectl-pods-json-v2*.ts` representation uses shared structures and
exact deltas plus a compact evidence index. Its recovery command is
`hugr-lean recover kubectl-pods-json-v2`. V1 decoding remains unchanged. Counts on
the already exposed workload designs are feasibility/regression evidence, not
fresh K3 qualification. The completed r2 campaign recorded 30/30 correct
responses; its original timing criterion remained negative. The user subsequently
accepted the observed 67–76% complete-view token reduction and authorized native
qualification of this unchanged representation. The published 0.8.0
[CLI route](../cli/MANUAL.md#candidate-pod-json-integration) owns activation,
command grammar, identity and process checks. These modules remain pure, outside
the profile and automatic registries; v1 and describe routes stay unactivated.

The other `kubectl-pods*.ts` files retain the historical describe-text research.
Its measured views and separate recovery codec do not establish arbitrary source
ownership in describe text. `kubectl describe pods` remains native. The
[historical evaluation](../../docs/benchmark/kubectl-pods-native-gate-2026-12-06.md)
applies only to its recorded inputs, not to the new JSON representation.

The foreground HTTP JSON view uses the pure [json-references.ts](json-references.ts) implementation and row/string layout. Its separate native curl route is described in the [extension guide](../../docs/EXTENSIONS.md#http-json-compact-repeated-values-and-row-structure). It is not an automatic JSON reducer or installed byte-exact whitespace recovery API.

The [GraphQL candidate](../../docs/GRAPHQL.md) uses the pure `graphql/` modules for
query identity, complete introspection admission, compact presentation and exact
fact reconstruction. The CLI owns selection and original storage; this is not
an additional core or automatic registry entry. See [provenance](../../docs/GRAPHQL-PROVENANCE.md).

## Scope
- [runners.ts](runners.ts) is a compatibility collection; defaults delegate existing Cargo/Go behavior through [cargo-test.ts](cargo-test.ts), [cargo-build.ts](cargo-build.ts) and [go-test-text.ts](go-test-text.ts), and reuse [pytest.ts](pytest.ts) plus [node-test.ts](node-test.ts) for TAP and plain, flat Node spec reports.
- [formats.ts](formats.ts): `jest`, `vitest`, `git-status`, `rg`; its compatibility `tsc` stub is excluded from defaults. [tsc.ts](tsc.ts) supplies actual T01 timestamp-only reduction.
- Legacy plain Jest and Vitest profiles validate existing grammars but retain every source row, including PASS/check markers and timings: config-only reporters can emit the whole stream as user evidence. Plain streams return `passthrough/not_smaller`; legacy plain Jest/Vitest reduction support is withdrawn. Safe presentation normalization remains core-owned; the separate captured JSON route does not widen these profiles.
- [index.ts](index.ts) registers 22 IDs, including cargo-check, Go JSON/mod, pnpm, Clippy, ESLint, Biome, Ruff, Pyright and Pylint. [Manual](MANUAL.md) and [coverage](../../docs/COVERAGE.md) map every ID to source, native pins and witnesses; registration does not imply all variants.
- Reducers return source-backed `Reduction` or `undefined`; unknown lines, unsupported diagnostics, inconsistent totals, or incomplete/failed observations decline. Admitted diagnostics remain required evidence.
- No generic deduplication, synthetic runner totals, command execution, or I/O belongs here.
- `structured-*.ts` implements ten opt-in views via the separate core structured registry. Record views retain all rows; event views emit each exact repeated occurrence as a complete row. [Structured tools](../../docs/STRUCTURED-TOOLS.md) defines producer schemas, native Darwin ps scope and accessibility semantics.
- [json-layout.ts](json-layout.ts) removes canonical JSON layout only after tool-specific closed schema admission; [go-mode.ts](go-mode.ts) owns text/JSON/bench routing and [runner-utils.ts](runner-utils.ts) shares span/metadata helpers.
- Default automatic reducers (`AutomaticReducer`) are registered in the core [automatic registry](../core/automatic-registry.ts), not in [index.ts](index.ts): [auto-cli.ts](auto-cli.ts) (ps/ls/ffmpeg), [auto-files.ts](auto-files.ts) (glob/grep/directory read), [auto-snapshot.ts](auto-snapshot.ts) (Playwright/DevTools snapshots), [auto-cdp.ts](auto-cdp.ts) (CDP AX nodes), then [auto-json.ts](auto-json.ts) (lexical JSON/NDJSON). The retained [Kafka search](auto-kafka-search.ts) and [copy receipt](auto-kafka-copy.ts) experiments remain HOLD and require explicit research injection; normal plugin/core calls do not select them. They change presentation with reconstructible evidence; no record, ref, key or value is dropped. Scope and refusals: [automatic native views](../../docs/COVERAGE.md#automatic-native-views).
- Native corpus enrolls 43 bounded families; 25 explicit exact-ledger families add evidence without runtime stubs. Missing/unimplemented/ambiguous variants remain explicit; the current publication/CI evidence is in [delivery status](../../docs/DELIVERY.md), and historical performance does not measure later changes.

[Coverage](../../docs/COVERAGE.md), [runner provenance](../../fixtures/runners/SOURCES.md), and [format provenance](../../fixtures/formats/SOURCES.md) record the exact admitted scope and captures.
See the [canonical feature ledger](../../docs/FEATURES.md) for exact registered IDs and distinct activation routes.
Read [ownership](OWNERSHIP.md), [maintenance](MAINTENANCE.md), [manual](MANUAL.md), and [blast radius](BLAST_RADIUS.md).
