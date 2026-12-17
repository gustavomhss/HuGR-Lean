# Feature ledger

**[Published 0.16.0](DISTRIBUTION.md#published-0160--artifact-identity)** · [MCP recall](../README.md#mcp-recall) exposes a single stdio tool for a saved ID, including bounded pages and log tails.

**[Published 0.15.0](DISTRIBUTION.md#published-0150--artifact-identity)** ·
[Selective recall](../README.md#inspect-a-saved-report) finds tests, error markers,
reported durations and nearby lines in a saved original. `filter --receipt`
identifies the report for that command. The optional `hugr-lean omni --` command
uses a separately installed Omni for one noninteractive command.

**[Published 0.14.0](DISTRIBUTION.md#published-0140--artifact-identity)** · Scoped activation, verified cleanup and local recovery
with configurable 72-hour retention. See the [qualification plan](plans/LEAN-0140-QUALIFICATION.md).

**[Published 0.13.0](DISTRIBUTION.md#published-0130--artifact-identity)** · [Node spec](../src/profiles/MANUAL.md) retains the eight summary lines of complete flat passes. See the [repository study](benchmark/agent-tasks/repository/README.md) for output size and decision costs.

**Published 0.12.1** · [v0.12.1](https://github.com/gustavomhss/HuGR-Lean/releases/tag/v0.12.1) adds the [agent activation check](../src/cli/MANUAL.md#agent-activation-check).
See the [publication receipt](DISTRIBUTION.md#published-0121--artifact-identity) for the exact archive and installed check.

**Published 0.11.0:** [verified release](https://github.com/gustavomhss/HuGR-Lean/releases/tag/v0.11.0) and [archive identity](DISTRIBUTION.md#published-0110--artifact-identity). [#276](https://github.com/gustavomhss/HuGR-Lean/pull/276)
delivers exact Jest JSON, grouped Turbo and explicit-shell Docker replica
views. [#271](https://github.com/gustavomhss/HuGR-Lean/pull/271) adds the marginal TAP admission guard. The
[performance evidence ledger](PERFORMANCE-LEDGER.md) and
[campaign closeout](plans/NOISE-CAMPAIGN-CLOSEOUT-20261213.md) distinguish
integrated evidence, publication and historical research. No new registry
IDs or activation mechanism are introduced.

**Historical 0.10.2 publication:** [v0.10.2](https://github.com/gustavomhss/HuGR-Lean/releases/tag/v0.10.2) binds source [`b927bbec97ed27642575370bd11f95b45444d574`](https://github.com/gustavomhss/HuGR-Lean/commit/b927bbec97ed27642575370bd11f95b45444d574), with the
closed archive and verified publication in the [distribution receipt](DISTRIBUTION.md#published-0102--artifact-identity).
The test-report and IaC correction meets the fixed-cohort byte gate at 70.44%
and 71.79%, with complete recovery footers and declared individual exceptions.
The [comparison](benchmark/READABLE-REPORTS-REDUCTION.md) preserves the 0.10.1
baseline and reports the extra Vitest-small summary separately.
The five bounded families first shipped in 0.10.1; they retain the existing
explicit Linux Bash capture and verified original recall, without new registry
or activation IDs.

**Historical 0.9.0 publication, 12 December 2026:** the frozen
[release source `493d56c7`](https://github.com/gustavomhss/HuGR-Lean/commit/493d56c78123c182305ed09e36a02ac6ed3a61e5)
includes the [qualified GraphQL foreground view](GRAPHQL.md) and the
[readable-output and original-recovery corrections](plans/LEAN-NOISE-EDITOR-DELIVERY.md).
Its [archive qualification and registry readback](DISTRIBUTION.md#published-090--artifact-identity)
remain separate from later releases. The tables below describe the current source inventory.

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
named experiment only; HOLD/STOP = not promoted; pending = the named integration,
qualification or publication step is still open. A command name,
fixture directory or decoder is not an assertion of universal compaction.

## Product surfaces

| Surface | Owner | Admission / preservation |
| --- | --- | --- |
| `hugr-lean/core` | [core](../src/core/MANUAL.md) | Pure filter, automatic and structured APIs; no command execution or persistence. Source-backed evidence and strict smaller-byte acceptance. |
| `summarize()` | [core](../src/core/MANUAL.md) | Separate lossy/recovery contract for bounded eligible text; callers must save before exposing material summaries. Complete flat mixed Node TAP omits silent successes only when its complete display saves at least 1 KiB and 10%, retaining failed blocks verbatim; marginal, unsupported or uncertain failed TAP remains exact. Not the conservative API. |
| Root / `hugr-lean/server` | [OpenCode adapter](../src/opencode/MANUAL.md) | Native after-hook and bounded MCP text blocks; host owns execution and metadata; default conservative mode with verified storage, unchanged output with `raw: false` and opt-in summarize mode with recall. Accepted profile presentations remain whole, with original recovery wherever the previous second summary required it. |
| `hugr-lean/raw` | [raw](../src/raw/MANUAL.md) | Local exact-string store, capacity/TTL/lock bounds, optional eviction and caller-managed access control. |
| `hugr-lean filter` | [CLI](../src/cli/MANUAL.md) | Captured stdin, actual exit/completeness, explicit command or structured format; exact passthrough on refusal; never executes the command. |
| `raw list/get/purge`, `recall` | [CLI and raw](../src/cli/MANUAL.md) | Record ID, line-range or bounded literal search; original coordinates and explicit incomplete/missing/expired status; not an archive service. |
| `doctor --agent [--json]` (0.12.1) | [Agent check](../src/cli/MANUAL.md#agent-activation-check) | Reports activation and a shell probe. Confirm the agent’s own route with the printed command. |
| `doctor`, `version` | [CLI](../src/cli/MANUAL.md) | Installed package facts and version; not a real-host compatibility test. |
| `on/off/status`, `uninstall`, `launch`, `terminal`, `hugr-lean-shell` | [activation and execution](../src/cli/MANUAL.md#global-activation) | Process launch, global and Git-scoped activation, verified removal, managed terminal boundaries; literal executable/argv, native fallback, descriptor and process checks. |
| `recover kubectl-pods-json[-v2]` | [CLI recovery](../src/cli/MANUAL.md#candidate-pod-json-recovery) | Integrated standalone decoders; only v2 native compaction enabled, v1 decoder is retained compatibility/research. |

## Published captured document reports — 0.10.2

The following source integrations compose in
[`captured-document.ts`](../src/cli/captured-document.ts), separately from the six
mechanical inventories below. The existing explicit Linux Bash capture requires
complete exit-zero stdout, empty process stderr and verified default raw recovery.
Each literal command and bounded source grammar is documented in its scope guide.
The published archive and its qualification are recorded in the [distribution ledger](DISTRIBUTION.md#published-0102--artifact-identity).

| Report | Preserved evidence and scope |
| --- | --- |
| [Deployments](KUBECTL-DEPLOYMENTS.md) | Resource identity and complete original status, including conditions and unknown fields. |
| [ReplicaSets](KUBECTL-REPLICASETS.md) | Declared Deployment controller reference, complete owner-reference array and status. |
| [Nodes](KUBECTL-NODES.md) | Original labels/spec and every non-image status value; known image-catalog entry counts with details in raw, without health/scheduling inference. |
| [Vitest / Playwright JSON](TEST-REPORTS.md) | Silent passes are counted by suite. Complete diagnostic/retry/flaky/unknown objects and original known-skip values remain visible; only validated routine metadata stays in raw. No inferred missing attempt history; Jest remains native in 0.10.2. The exact Jest JSON addition is published in 0.11.0 and documented separately. |
| [Terraform / OpenTofu plan events](IAC-PLAN-EVENTS.md) | Original timestamp/address/action/reason/provider lexemes, replacement/count reconciliation and all other event lines literal. No state/saved-plan/apply or streaming expansion. |

## Published captured reports — 0.11.0

| Report | Admission and preserved evidence |
| --- | --- |
| [Jest JSON](TEST-REPORTS.md) | Exact retained invocation; native stderr, complete successful stdout, known silent passes counted, diagnostics and verified raw recall. |
| [Grouped Turbo](benchmark/turbo-warnings.md) | Exact grouped capture; identical literal inventories shared, task association, unique payloads and native stderr preserved. |
| [Docker replicas](benchmark/docker-replica-summary.md) | Existing explicitly invoked Linux Bash shell; exact contiguous routine replicas, exceptional rows literal, 70% complete-view byte floor, verified raw. Global activation unchanged. |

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
| `vitest` | Identity for admitted plaintext; separate terminal and published JSON capture routes are not this profile. |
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
| `vitest` | Narrow foreground report route; the 0.10.1 JSON report uses separate captured-document selection, not a new shim. |
| `eslint` | Version 0.9.0 preserves the complete foreground transcript; the explicit profile remains separate. |
| `docker` | Published in v0.8.0: literal default ps tables, prompt/descriptor guards. |
| `turbo` | Published in v0.8.0: complete captured stdout; direct interactive stays native. |
| `curl` | Literal foreground HTTPS JSON in v0.8.0; v0.9.0 adds [canonical GraphQL GET and literal POST](GRAPHQL.md) with verified original recall. Ordinary pipes/files and unsupported POST stay native. |
| `kubectl` | Published in v0.8.0: bounded Linux Pod JSON v2 and exact self-contained recovery. Version 0.10.1 adds [Deployment](KUBECTL-DEPLOYMENTS.md), [ReplicaSet](KUBECTL-REPLICASETS.md) and [Node](KUBECTL-NODES.md) summaries on explicit generic Bash capture with original diagnostic evidence and verified raw recall. Node image catalogs are counted; other Node status values remain original. |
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

Corpus classification is not the same as separately qualified native Bun/Vite/etc.
routes or the published Playwright JSON captured-document view. The original
identity-only corpus and all registry/activation arrays remain unchanged.

## Research and pending integration

| Capability | Current disposition | Evidence |
| --- | --- | --- |
| GitHub Actions matrix logs | Published in v0.8.0: delivery #217 foreground terminal compaction/recovery and #233 qualified Linux Bash generic captured shell with exact recall, one activation and real-source measurement. Ordinary direct Codex and other unqualified routes remain native. | [supported scope](GH-ACTIONS-LOGS-SUPPORTED-SCOPE.md) · [generic proof](plans/GH-GENERIC-CAPTURE-CANDIDATE.md) |
| Kafka search and multi-hop copy | HOLD, absent from default automatic registry | [research](RESEARCH.md#kafka-and-multi-hop) |
| Named-field and JSON packing | HOLD / incomplete; historical negative utility evidence preserved | [research](RESEARCH.md#kafka-and-multi-hop) |
| Guarded request transport / Git context | Research PASS: #218, 18 real receipts, 71.89% complete tokens, all 288 facts and nine answer pairs exact; not enabled | [terminal report](plans/observed-output/GIT-GUARDED-MATCHED-RESULTS.md) |
| CDP continuous events / WebSocket / SSE | Unqualified and inactive | [research](RESEARCH.md#cdp-websocket-and-sse-events) |
| Kubernetes describe and v1 JSON | Historical research; v1 decoder retained; no native compaction | [research](RESEARCH.md#historical-kubernetes-alternatives) |
| W03 readable test reports | Published in 0.10.1; 0.10.2 meets the fixed-cohort reduction gate after installed and exact-archive qualification; historical codecs remain research | [delivery](plans/operation-dominance/W03-TEST-REPORTS-DELIVERY.md) |
| W04 completed IaC plan events | Published in 0.10.1; 0.10.2 meets the fixed-cohort reduction gate after installed and exact-archive qualification; state/saved plans and streaming excluded | [delivery](plans/operation-dominance/W04-IAC-DELIVERY.md) |
| SQL #243 | Archived unmerged at `fa77d868ca8c44add9fc87fe32abb28e778ecea1`; HOLD, no SQL runtime route | [finite disposition](RESEARCH.md#december-closeout--0101-published) |

Update the ledger in the same change that modifies a registry, activation program, corpus
classification, delivery/release boundary or research decision. The inventory regression test
checks exact source order and identity against all six mechanical tables above, including every native corpus family. Semantic
admission, quality and benchmark claims still require the underlying witnesses.
