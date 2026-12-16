# Architecture and repository map

This is a modular monolith: one MIT TypeScript package, one runtime dependency (`hugr-omni@0.1.0`),
five production modules and two root compatibility/entrypoint files. Do not split
it into services or separately deployed packages simply to reduce file counts.
[Feature ledger](FEATURES.md) describes what is registered, native, research-only
or published; [delivery status](DELIVERY.md) identifies the actual artifacts.

## Where work belongs

| Module | Responsibilities and ownership | Deliberate dependencies |
| --- | --- | --- |
| [core](../src/core/README.md) | Observation admission, literal command recognition, UTF-16 spans, bounded parser/rendering, automatic and structured routing, separate summarize API. | Pure profile composition and pure helpers. No storage, shell or host I/O. |
| [profiles](../src/profiles/README.md) | Producer-specific grammars, lexical views, validators, evidence spans, pure recovery codecs. | Core contracts and pure lexical helpers. Never execute a producer or open storage. |
| [raw](../src/raw/README.md) | Local opt-in exact string recovery, bounded capacity/TTL, locking and publication. | Node local filesystem/crypto/path/time; no core/profile/host dependency. |
| [opencode](../src/opencode/README.md) | Map actual host observations into core, atomically replace admitted model-visible text, save material originals and expose recall. | Core and raw. No CLI dependency; host owns execution. |
| [cli](../src/cli/README.md) | CLI arguments, installed binaries, local shell/terminal activation, process/descriptor admission, foreground capture, recovery commands. | Core, profiles, raw; no OpenCode dependency. |

Each module contains README, OWNERSHIP, MAINTENANCE, MANUAL and BLAST_RADIUS.
The public package entry is `src/index.ts` (OpenCode); `src/types.ts` is a type
compatibility shim. Actual public export and executable mappings are in
[package.json](../package.json) and checked by [API tests](../tests/api-surface.test.ts).

### Native process boundary

The [native process contract](NATIVE-PROCESS-CONTRACT.md) is normative for CLI/native
extensions. Reuse the existing wrapper and brokers; do not install agent-harness hooks,
adapters, plugins, API proxies or rewrite command arguments. Native admission comes from
an explicitly qualified process/stream contract, never host identity alone. If the wrapper
cannot prove safe replacement, preserve the original. Existing explicit OpenCode/library
compatibility surfaces are separate, not dependencies or patterns for native extensions.

### Runtime flow

1. External producers execute through the existing host or native CLI route; core
   never runs a command. The host/CLI supplies observed output and execution facts.
2. Core admits complete conservative observations, chooses a registered grammar
   or automatic/structured view, and validates the declared preservation evidence
   and strictly smaller UTF-8 output. Unknown or unsupported conservative inputs
   retain the original. The separate summarize mode has a lossy/recovery contract.
3. Pure profiles own grammar and output representation. The CLI owns native
   executable/argv, process and descriptor guarantees for direct terminal routes;
   it does not replace a missing producer observation with guessed data.
4. Raw persistence is optional at the appropriate integration boundary and must
   complete before exposing a material lossy summary that requires recovery.
   Self-contained Kubernetes v2 recovery is a separate pure representation, not
   RawStore.

Core-to-profile composition lives in `engine.ts`, `automatic.ts`,
`profile-selection.ts`, `automatic-registry.ts`, and `structured-registry.ts`.
The engine also references the explicit Turbo captured-output renderer.
Profiles depend back on core types, command and span/JSON helpers. This is a
**module-level bidirectional relationship, not a runtime import cycle**.
Do not introduce registry imports from a parser or move process/storage logic
into core. Type-only imports are tracked separately from runtime imports.

The GraphQL candidate composes `cli/curl-json.ts` with `cli/graphql.ts`. Its pure
query identity helper can load during selection; the projection/inverse in
`profiles/graphql/` loads only inside reduction after native success. This avoids
early `node:util` initialization affecting inherited stderr flags on Node 22.17.1.
RawStore owns verified publication; neither profiles nor core open storage.
See [scope and evidence](GRAPHQL.md).

The Deployment, ReplicaSet and Node additions use `cli/captured-shell.ts` for the
unchanged Linux capture guard and `cli/captured-document.ts` to select GH,
`cli/kubectl-deployments.ts`, `cli/kubectl-replicasets.ts` or `cli/kubectl-nodes.ts`
reports in both runner and relay. Deployment/ReplicaSet copy complete status
source spans; ReplicaSet also retains the original owner-reference array.
Node preserves original labels/spec and every non-image status value, counting
only a validated image catalog and retaining its details in full JSON. CLI owns
verified default RawStore publication; the existing document lifecycle owns
timeouts, cancellation and exact fallback. No automatic registry, new process
collector or host-specific activation is added.

## Evidence and developer tree

| Location | Purpose |
| --- | --- |
| `src/` | Runtime implementation and the five module manuals |
| `tests/` | Public/API, producer, boundary, preservation, mutation and retained research tests |
| `scripts/` | Build, deterministic verification, installed host harnesses, benchmark and research tools |
| `scripts/observed-output/` | Experiment admission, codecs, actual capture and accounting tools; not installed runtime routing |
| `fixtures/` | Pinned native inputs, goldens, exact-only cases, receipts and original research archives |
| `docs/` | Current ledger, manuals, release/delivery boundary, benchmarks and historical plans |
| `diagnostics/` | Retained diagnostic records, not production modules |

Preserve original archives, rejected attempts and dated decision records. Add a
current status overlay instead of silently rewriting historical evidence.
Research code in `src/profiles` (for example the Kafka candidates and older
Kubernetes codecs) is not automatically registered. Some research helpers and
compatibility decoders are deliberately retained even without a live route.
The package compiles the source tree; public export restrictions and actual
registry/CLI reachability determine feature admission, not filename presence.
Live execution workflow snapshots from #218 remain inert text in the fixture
archive. No production gateway or external model call is enabled by that result.

## Structural audit — exact delivered baseline

Source: [e89aa080](https://github.com/gustavomhss/HuGR-Lean/commit/e89aa0802033b036be73824b89c139dc35fe47c0)
(merged research #218). [Read-only snapshot CI](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47925526935)
captured the exact tree; a local inspection verified every extracted file's Git
blob identity against the tree inventory (1,019/1,019, plus 374/374 documentation
candidate files). The repository had 5,150 tracked paths; 4,278 were fixtures,
so raw repository file count is not runtime size.

| Production area | TypeScript files |
| --- | ---: |
| Core | 17 |
| Profiles | 66 |
| Raw | 1 |
| OpenCode | 3 |
| CLI | 33 |
| Root entry/type shim | 2 |
| Total | 122 |

Static AST graph: 275 unique runtime import edges, 111 type-only import
occurrences, zero runtime strongly connected components containing a cycle,
zero unresolved local imports, zero nonliteral import/require sites, zero
byte-identical production source files. Runtime cross-module edges:

| From | To | Distinct source/target pairs |
| --- | --- | ---: |
| CLI | Profiles | 18 |
| CLI | Core | 15 |
| CLI | Raw | 1 |
| Core | Profiles | 19 |
| Profiles | Core | 64 |
| OpenCode | Core | 7 |
| OpenCode | Raw | 1 |
| Root entry | OpenCode | 1 |

The only network-named module import in a pure profile is the named
`isIP` string validator from Node net; named `createHash` calls implement
deterministic recovery checks. No socket creation or filesystem/process imports
were found in pure layers. This is static source inspection, not a dynamic
security sandbox. Computed spawn/URL launch paths and native helpers require
process-boundary tests; a file absent from static import reachability is not
necessarily dead code.

High fan-in: core command (27), structured JSON (21), lines (20). These are
shared grammar primitives. High fan-out: CLI global-run (20), profiles registry
(18); these are composition roots, not evidence of cycles. Keep edits to their
admission/dispatch behavior under installed-route regression. Separate
producer-specific package-manager configuration gates are intentionally not
collapsed just because the code looks similar: their semantics differ.

[Exact candidate CI 47924208077](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47924208077)
reported 497 inspectable JS/TS source/test/script files and all five module
documentation sets; zero >750 logical LOC violations. Fifteen files exceeded
the 400-line target, two test files in the 601–750 tolerated band
(`perf-reducers-equivalence.test.ts` 623; `raw.test.ts` 695). The sole production
warning was `core/structured-json.ts` (478, allowed). It is a central lexical
parser and performance-sensitive helper, not a hard-limit breach. No gratuitous
production split is justified by the current size or import graph; future
changes should keep the parser/renderer responsibilities bounded and run
equivalence tests. RawStore remains one cohesive persistence/lock boundary.
This review does not claim exhaustive semantic duplicate detection or
universal correctness. The prior structure checker did not measure Python,
shell or native helper LOC.

## Ongoing architecture gate

Run `node scripts/check-architecture.mjs`, `node scripts/check-documentation.mjs`
and `node --import tsx --test tests/architecture-ledger.test.ts tests/documentation-current.test.ts`
after installing locked development dependencies. The normal root test suite runs both guards.
The architecture guard checks static imports/reexports (including import-equals), literal
dynamic imports, local resolution, allowed module edges, full-path core composition seams,
profile runtime imports into the named pure core helpers, runtime cycles and the pure-layer
import boundary (named deterministic hash/IP functions only). Only `src/cli/omni-executor.ts` imports the published `hugr-omni` package.
Other external runtime imports must be explicit Node builtins. The CLI loads the executor on demand for
supervised finite commands, the agent diagnostic and the optional activation compiler. Native shell and
terminal paths retain their descriptor, IPC and process group contracts.
The native CLI guard also rejects known harness-specific entry filenames and host hook,
rewrite and policy protocol symbols. Mutation fixtures exercise these violations. This is a
regression tripwire, not an exhaustive semantic detector. This is source analysis, not a sandbox or
proof about arbitrary runtime code. The feature test checks registry/format/activation identities
and all 43 native corpus IDs against [FEATURES.md](FEATURES.md), including strict table rows.
The documentation test checks the named current documents and module manuals, tracked local
and delivery-branch inline targets, ATX heading anchors and fenced examples without fetching
external URLs or treating historical Markdown as a live status page. The existing
`npm run structure` retains its 400/600/750 logical LOC and module-document
checks. A lead should review doc truth, semantic coupling, release status and
host proof in addition to these mechanical tests. No source or published API
change is required by this architecture/documentation audit.

The historical counts above predate the #217 GH Actions integration. Its bounded terminal route and the separately qualified, integrated #233 Linux generic captured-shell route share `gh-actions.ts`, the pure view and the isolated RawStore namespace; the existing CLI foreground broker and shell relay own admission and delivery. See the [generic qualification record](plans/GH-GENERIC-CAPTURE-CANDIDATE.md). The architecture guard and feature ledger continue to check the same five modules and existing activation registry. No new public executable, adapter, registry profile or host-specific activation is added.
