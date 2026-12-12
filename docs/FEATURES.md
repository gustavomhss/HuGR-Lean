# Feature ledger

**Published 0.9.0, 12 December 2026:** the frozen
[release source `493d56c7`](https://github.com/gustavomhss/HuGR-Lean/commit/493d56c78123c182305ed09e36a02ac6ed3a61e5)
includes the [qualified GraphQL foreground view](GRAPHQL.md) and the
[readable-output and original-recovery corrections](plans/LEAN-NOISE-EDITOR-DELIVERY.md).
The published baseline is [v0.9.0](https://github.com/gustavomhss/HuGR-Lean/releases/tag/v0.9.0),
with archive qualification and registry readback recorded in the
[distribution ledger](DISTRIBUTION.md#published-090--artifact-identity). The tables
describe current delivery source, with later unreleased additions marked separately.

**Unreleased delivery addition after the 0.9.0 cut:** the source adds a
[readable Deployment inventory](KUBECTL-DEPLOYMENTS.md) on one existing generic
Linux Bash capture route. Complete original status blocks and verified full-output
recall are retained. This does not add an automatic registry entry or qualify
arbitrary Kubernetes commands. This implementation is absent from the published
0.9.0 release.

The subsequent [ReplicaSet summary](KUBECTL-REPLICASETS.md) uses that same explicit
capture with its own command/source grammar. It preserves the complete original
owner-reference array and status, displays only a declared Deployment controller
reference and provides verified default raw recall. It is also unreleased and
absent from the published 0.9.0 archive.

The separate unreleased [Node summary](KUBECTL-NODES.md) retains original
labels/spec and every non-image status value. Known image catalogs become
entry counts; their details remain in verified full JSON. One literal
cluster-wide command is admitted without health or scheduling inference. This
implementation is also absent from the published 0.9.0 archive.

**Historical delivery closeout, 8 December 2026.** The delivery manifest was
**v0.8.0**; [#232 merged after exact-artifact qualification](DISTRIBUTION.md#qualified-080-candidate--immutable-rehearsal-evidence).
At that dated closeout, the latest public artifact remained **v0.7.0**. This
historical qualification is not the release receipt for the later 0.9.0 candidate.
Publication requires its own tag workflow and registry readback. This ledger
describes source registration, not automatic availability in earlier installed versions.
See [delivery](DELIVERY.md), [release preparation](RELEASE.md), [coverage contracts](COVERAGE.md),
[extension examples](EXTENSIONS.md), [benchmark evidence](benchmark/EXTENSION-RESULTS.md)
and [research history](RESEARCH.md).

**Status vocabulary:** published = versioned release evidence; integrated = committed source,
not necessarily published; registered = actual default runtime registration in delivery source;
identity = recognized grammar with no approved plaintext reduction; research PASS = qualified
named experiment only; HOLD/STOP = not promoted; pending = not integrated. A command name,
fixture directory or decoder is not an assertion of universal compaction.

## Product surfaces

| Surface | Owner | Admission / preservation |
| --- | --- | --- |
| `hugr-lean/core` | [core](../src/core/MANUAL.md) | Pure filter, automatic and structured APIs; no command execution or persistence. Source-backed evidence and strict smaller-byte acceptance. |
| `summarize()` | [core](../src/core/MANUAL.md) | Separate lossy/recovery contract for bounded eligible text; callers must save before exposing material summaries. Version 0.9.0 omits silent successes from complete flat mixed Node TAP while retaining failed blocks verbatim; unsupported or uncertain failed TAP remains exact. Not the conservative API. |
| Root / `hugr-lean/server` | [OpenCode adapter](../src/opencode/MANUAL.md) | Native after-hook and bounded MCP text blocks; host owns execution and metadata; default summarize mode, configurable lossless mode and recall. Accepted profile presentations remain whole, with original recovery wherever the previous second summary required it. |
| `hugr-lean/raw` | [raw](../src/raw/MANUAL.md) | Local exact-string store, capacity/TTL/lock bounds, optional eviction and caller-managed access control. |
| `hugr-lean filter` | [CLI](../src/cli/MANUAL.md) | Captured stdin, actual exit/completeness, explicit command or structured format; exact passthrough on refusal; never executes the command. |
| `raw list/get/purge`, `recall` | [CLI and raw](../src/cli/MANUAL.md) | Record ID, line-range or bounded literal search; original coordinates and explicit incomplete/missing/expired status; not an archive service. |
| `doctor`, `version` | [CLI](../src/cli/MANUAL.md) | Installed package facts and version; not a real-host compatibility test. |
| `on/off/status`, `launch`, `terminal`, `hugr-lean-shell` | [activation and execution](../src/cli/MANUAL.md#global-activation) | Managed shell/terminal boundaries; literal executable/argv, native fallback, descriptor and process checks. |
| `recover kubectl-pods-json[-v2]` | [CLI recovery](../src/cli/MANUAL.md#candidate-pod-json-recovery) | Integrated standalone decoders; only v2 native compaction enabled, v1 decoder is retained compatibility/research. |

## Default profile registry

Exact order in [profiles/index.ts](../src/profiles/index.ts) (22 IDs).
The [profile manual](../src/profiles/MANUAL.md) and [coverage witnesses](COVERAGE.md#profile-coverage)
are authoritative for literal flags, versions, schemas and refusals. Every conservative
profile needs complete exit-zero observations; the ordinary core does not run a producer.

| ID | Delivery behavior |
| --- | --- |
| `cargo-test` | Bounded Cargo test grammar; preserve suites, executables, skips, metrics. |
| `cargo-build` | Bounded build grammar; only admitted leading progress. |
| `cargo-check` | Bounded check grammar; diagnostic suffix exact. |
| `pytest` | Recognized wrapped passing progress; preserve skips/warnings/summary. |
| `go-test-verbose` | Bounded Go text test grammar; retain nested/parallel evidence. |
| `jest` | Identity for admitted plaintext; safe presentation normalization separate. |
| `vitest` | Identity for admitted plaintext; separate terminal route is not this profile. |
| `git-status` | English human status, enumerated advice only; conflicts and associations remain. |
| `rg` | Unambiguous numbered matches, consecutive same-path grouping. |
| `tsc` | Bounded verbose reference builds, repeated timestamp prefixes. |
| `node-test` | Admitted Node/tsx TAP, only silent passing leaf blocks removable. |
| `go-test-json` | Closed event lifecycle, preserve every Output and relevant metrics. |
| `pnpm-install` | Closed flags, validated install progress only. |
| `cargo-clippy` | Leading compile/check progress only; diagnostic suffix intact. |
| `eslint` | Admitted stylish warnings, two outer LF bytes only. |
| `biome` | Admitted check/lint decorative bars only. |
| `ruff` | Closed exit-zero JSON grammar, lexical layout only. |
| `go-mod` | Admitted default get, exact paired same-version download/addition. |
| `pyright` | Closed versioned JSON schema, lexical layout only. |
| `pylint` | Separate admitted JSON/JSON2 schemas, lexical layout only. |
| `docker-ps` | Integrated after v0.7.0; default tables, alignment padding only. |
| `turbo` | Integrated after v0.7.0; direct profile reducer folds task prefixes and validated inventory. Built-in core filter and captured-shell route may also use the source-backed warning index. |

## Default automatic registry

The five entries below are in [automatic-registry.ts](../src/core/automatic-registry.ts).
Legacy bash profile precedence and matched refusals are preserved. All admission rules,
producer bindings and exact evidence are in [automatic coverage](COVERAGE.md#automatic-native-views).

| ID | Delivery behavior |
| --- | --- |
| `auto-cli` | Bounded ps, ls and ffmpeg observations. |
| `auto-files` | Metadata-bound native glob, grep and directory read. |
| `auto-snapshot` | Admitted Playwright/DevTools ref-leading accessibility snapshots. |
| `auto-cdp` | Bounded CDP accessibility-node JSON; not live event streaming. |
| `auto-json` | Generic lexical JSON/NDJSON last; not arbitrary cross-call deduplication. |

## Explicit structured registry

Ten opt-in formats in [structured-types.ts](../src/core/structured-types.ts) and
[structured-registry.ts](../src/core/structured-registry.ts). Actual producer schemas
and selection semantics: [structured tools](STRUCTURED-TOOLS.md).

| ID | Model-visible representation |
| --- | --- |
| `json` | Lexical whitespace compaction; no numeric reserialization. |
| `table` | JSON-lexeme TSV; retain all rows. |
| `progress` | Last completed progress and every result/warning/diagnostic. |
| `processes` | Retain every process row in admitted record layout. |
| `files` | Retain paths, metadata and symlink targets. |
| `windows` | Retain IDs, titles, focus, state and geometry. |
| `events` | Explicit completed event array; every occurrence is a complete row, preserving multiplicity and order. |
| `accessibility` | All admitted nodes and relationships. |
| `accessibility-properties` | Only specified empty optional properties omitted. |
| `accessibility-scope` | Explicit scoped selection; retain protected modal trees, focus and ancestry. |

## Native activation programs

The [native process contract](NATIVE-PROCESS-CONTRACT.md) governs this table: one wrapper,
no new harness-specific hook/adapter or command rewrite; unsupported process or stream
boundaries stay native. The optional historical OpenCode API above is not a native dependency.

Exact [globalPrograms](../src/cli/global.ts) list in source order (17) in this delivery source.
A shim can delegate natively. The [CLI manual](../src/cli/MANUAL.md#global-activation)
is the executable/argv/configuration contract, not this inventory.

| ID | Qualified route / status |
| --- | --- |
| `bash` | Captured literal shell commands; managed shell selection. |
| `sh` | Captured literal shell commands; native fallback. |
| `rg` | Narrow numbered foreground search; original descriptors/session checked. |
| `bun` | Bounded install/build/test captures and admitted foreground run scripts. |
| `tsc` | Admitted verbose compiler reports. |
| `tsgo` | Admitted native compiler forced-build reports. |
| `npm` | Admitted local run scripts and producer-aware framing; not arbitrary install compaction. |
| `pnpm` | Admitted local run scripts; configuration restrictions. |
| `yarn` | Admitted local run scripts; configuration restrictions. |
| `vite` | Narrow producer-aware foreground reports; fixture exact-only status is separate. |
| `vitest` | Narrow foreground report route, not plain profile reduction. |
| `eslint` | Version 0.9.0 preserves the complete foreground transcript; the explicit profile remains separate. |
| `docker` | Published in v0.8.0: literal default ps tables, prompt/descriptor guards. |
| `turbo` | Published in v0.8.0: complete captured stdout; direct interactive stays native. |
| `curl` | Literal foreground HTTPS JSON in v0.8.0; v0.9.0 adds [canonical GraphQL GET and literal POST](GRAPHQL.md) with verified original recall. Ordinary pipes/files and unsupported POST stay native. |
| `kubectl` | Published in v0.8.0: bounded Linux Pod JSON v2 and exact self-contained recovery. Unreleased after the 0.9.0 cut: [Deployment](KUBECTL-DEPLOYMENTS.md), [ReplicaSet](KUBECTL-REPLICASETS.md) and [Node](KUBECTL-NODES.md) summaries on explicit generic Bash capture with original diagnostic evidence and verified raw recall. Node image catalogs are counted; other Node status values remain original. |
| `gh` | Published in v0.8.0: bounded foreground-terminal matrix-log view, verified local receipt and exact recovery. #233 integrated the additional qualified Linux Bash captured-shell entry (including global activation). Ordinary non-TTY producer shim and unqualified hosts stay native; see the [supported scope](GH-ACTIONS-LOGS-SUPPORTED-SCOPE.md). |

Configured Zsh shell selection and managed terminal are separate entry paths, not extra
`globalPrograms` IDs. Installed native proof is route-specific; do not extrapolate hosts.

## Native corpus remaining families

These 18 families are enrolled without the identity-only classification. This is a
corpus classification, not a separate default registry: even an admitted family may
have exact-only cases (including plaintext Jest/Vitest). See [coverage](COVERAGE.md)
for the finite grammar, captures and witnesses.

| ID | Corpus status |
| --- | --- |
| `biome` | Enrolled, not marked identity-only |
| `cargo-build` | Enrolled, not marked identity-only |
| `cargo-clippy` | Enrolled, not marked identity-only |
| `cargo-test` | Enrolled, not marked identity-only |
| `docker-ps` | Enrolled, not marked identity-only |
| `eslint` | Enrolled, not marked identity-only |
| `go-mod` | Enrolled, not marked identity-only |
| `go-test-json` | Enrolled, not marked identity-only |
| `go-test-text` | Enrolled, not marked identity-only |
| `jest` | Enrolled, not marked identity-only |
| `pnpm-install` | Enrolled, not marked identity-only |
| `pylint` | Enrolled, not marked identity-only |
| `pyright` | Enrolled, not marked identity-only |
| `pytest` | Enrolled, not marked identity-only |
| `ruff` | Enrolled, not marked identity-only |
| `tsc` | Enrolled, not marked identity-only |
| `turbo` | Enrolled, not marked identity-only |
| `vitest` | Enrolled, not marked identity-only |

## Native corpus identity-only families

The [native corpus index](../fixtures/profiles/index.json) contains 43 families:
18 not marked exact-only and these 25 identity-only entries. They are not 43 active
reducers. The [exact evidence table](COVERAGE.md#native-exact-evidence-inventory)
links each finite case, producer pin and limitation.

| ID | Corpus status |
| --- | --- |
| `bun-install` | Identity-only corpus |
| `bun-test` | Identity-only corpus |
| `cargo-bench` | Identity-only corpus |
| `cargo-doc` | Identity-only corpus |
| `cargo-fetch` | Identity-only corpus |
| `cargo-fmt` | Identity-only corpus |
| `cargo-nextest` | Identity-only corpus |
| `esbuild` | Identity-only corpus |
| `go-bench` | Identity-only corpus |
| `go-build` | Identity-only corpus |
| `golangci-lint` | Identity-only corpus |
| `markdownlint` | Identity-only corpus |
| `mypy` | Identity-only corpus |
| `next` | Identity-only corpus |
| `npm-install` | Identity-only corpus |
| `pip-install` | Identity-only corpus |
| `playwright` | Identity-only corpus |
| `prettier` | Identity-only corpus |
| `rollup` | Identity-only corpus |
| `shellcheck` | Identity-only corpus |
| `stylelint` | Identity-only corpus |
| `uv-install` | Identity-only corpus |
| `vite` | Identity-only corpus |
| `webpack` | Identity-only corpus |
| `yarn-install` | Identity-only corpus |

Corpus classification is not the same as separately qualified native Bun/Vite/etc. routes.

## Research and pending integration

| Capability | Current disposition | Evidence |
| --- | --- | --- |
| GitHub Actions matrix logs | Published in v0.8.0: delivery #217 foreground terminal compaction/recovery and #233 qualified Linux Bash generic captured shell with exact recall, one activation and real-source measurement. Ordinary direct Codex and other unqualified routes remain native. | [supported scope](GH-ACTIONS-LOGS-SUPPORTED-SCOPE.md) · [generic proof](plans/GH-GENERIC-CAPTURE-CANDIDATE.md) |
| Kafka search and multi-hop copy | HOLD, absent from default automatic registry | [research](RESEARCH.md#kafka-and-multi-hop) |
| Named-field and JSON packing | HOLD / incomplete; historical negative utility evidence preserved | [research](RESEARCH.md#kafka-and-multi-hop) |
| Guarded request transport / Git context | Research PASS: #218, 18 real receipts, 71.89% complete tokens, all 288 facts and nine answer pairs exact; not enabled | [terminal report](plans/observed-output/GIT-GUARDED-MATCHED-RESULTS.md) |
| CDP continuous events / WebSocket / SSE | Unqualified and inactive | [research](RESEARCH.md#cdp-websocket-and-sse-events) |
| Kubernetes describe and v1 JSON | Historical research; v1 decoder retained; no native compaction | [research](RESEARCH.md#historical-kubernetes-alternatives) |

Update the ledger in the same change that modifies a registry, activation program, corpus
classification, delivery/release boundary or research decision. The inventory regression test
checks exact source order and identity against all six mechanical tables above, including every native corpus family. Semantic
admission, quality and benchmark claims still require the underlying witnesses.
