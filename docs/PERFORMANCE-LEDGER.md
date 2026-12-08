# Performance ledger

One product inventory, multiple non-interchangeable measurement boundaries. This
is the canonical measurement contract linked from [FEATURES.md](FEATURES.md).
The release being benchmarked is [0.8.0](https://github.com/gustavomhss/HuGR-Lean/releases/tag/v0.8.0),
source `624da70d48e601b9e602790db987ecf7e57284d3`, archive SHA-256
`e48a79524644f3f4957059f84884a6fc3a59a442e1d2fe7626b61384abdd9687`.
The registry readback is [48164875898](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48164875898).
The source of truth for the site is a qualified versioned JSON ledger, not this prose
or the arithmetic of a selected example. No publication or runtime change is involved.

## Measurement policy

- Include every inventory row (including inactive research and preservation-only
  families); validate registry identity against the installed release. Counts across
  overlapping inventory groups are not counts of distinct reducers.
- Retain every fixture, empty result, refusal, exact passthrough and token expansion.
  Compute weighted reduction from totals, as well as min/median/mean/max and case
  counts. Keep raw per-case measurements and hashes. Do not average percentages
  to obtain aggregate savings.
- Tokenize exact visible output using pinned `@dqbd/tiktoken@1.0.22`,
  `o200k_base`. Include actual recall receipt or self-contained recovery material.
  Local output tokens are not provider billed input tokens or net task savings.
- Separate retained capture replay, controlled fixtures/scaling, negative controls,
  native process lanes, original historical observations and real-model evaluation.
  A replay does not qualify a native host route. Never transfer a metric across them.
- Local latency: 20 warmups and 100 timed samples per case, p50/p95/p99; tokenizer
  and validation outside timing. No model/network latency attribution. For storage
  record save/readback separately and report recovery workload cost, not a speedup.
- Preserve source-evidence/golden checks; distinguish exact byte recall, narrower
  semantic/lexical contracts and selective summaries. Correctness on an actual
  model task is null without a fixed judged trial.
- Product target for compressible workload cohorts: floor 40% weighted token
  reduction; preferred 70–90%. Report misses explicitly. Preservation-only and
  non-compression operations are not judged against that target.
- Missing, unavailable and unqualified measurements stay null/not measured.
  A successful inventory check is not a completed measurement campaign.

## Evidence register (prior and published-release observations)

The [extension results](benchmark/EXTENSION-RESULTS.md) and
[evidence availability](benchmark/EVIDENCE-AVAILABILITY.md) remain authoritative
for historical scope. These records do not become measurements of a new replay.

| Capability and boundary | Before → after | Unit | Evidence |
| --- | --- | --- | --- |
| GitHub Actions, published archive, managed Linux Bash | 2,034,193 → 3,288 | local output tokens | [release run, native GH lane](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48158790251/job/147821300610), exact recall |
| GitHub Actions, same published archive, explicit shell | 2,034,193 → 3,294 | local output tokens | same job, separate route |
| Docker default tables | 472 → 348; 686 → 485; 686 → 485 | bytes | [retained cases](../fixtures/profiles/docker-ps), earlier field-preserving captures; not token measurements |
| Turbo, historical 32-task report | 1,996,476 → 1,192,511 | bytes | [replay](benchmark/turbo-warnings.md), 522 warning-signal lines preserved; median first indexed example 9,301 → 49 |
| HTTP JSON, original six captures | 67,281 → 16,381 | local output tokens | [historical comparison](benchmark/EXTENSION-RESULTS.md#http-json), original pairs unavailable |
| Kubernetes JSON v2, four fixed cases | 67.12–76.33% reduction | local output tokens | [historical comparison](benchmark/EXTENSION-RESULTS.md#kubernetes-pod-json), full recovery included; K3 latency gate not passed |
| Summary mode, 0.4.0 private session replay | 1,626.1 → 955.3 MB | bytes | [historical 343,045-call replay](BENCHMARK_REAL.md#lean-20-summarize-replay-2026-10-12), private/unreproducible, upper bound only |
| Native historical corpus | 842 cases | bytes, wall/CPU latency | [historical JSON](NATIVE-CAMPAIGN-BENCHMARK-RECONCILED.json), earlier version, some behaviors withdrawn |

## First published-artifact campaign

The read-only workflow fetches the npm tarball by exact version and verifies its
digest, then executes its actual installed/extracted implementation against the
full native/legacy/utility corpus, existing automatic capture builders, all ten
structured public format oracles and bounded summary/recovery fixtures.
The output is `performance-ledger.json` (all inventory rows, per-cohort
statistics) and `performance-cases.json` (individual measurements, identities
and latency samples). The first pass deliberately reports unmeasured route
entries rather than assigning core-profile savings to terminal interception.

Subsequent lanes must independently qualify native terminal/managed-shell,
complete retained Turbo replay, Kubernetes views with decoder, curl HTTP JSON
and legacy adapter/storage operations. Missing original HTTP responses require
fresh explicitly labelled observations. GH release evidence is already retained.
Only validated records can be promoted to the website. Until a successful
measurement artifact is reviewed, this document is a contract and evidence
index, not a claim that every feature has been measured.

## 2026-12-08 extension readback and full-product showcase gate

This is an evidence overlay, not final qualification of the JSON ledger or a
publication authorization. The site must communicate the whole product, not
only the four latest extension lanes, while keeping measurements bound to the
actual implementation, representation, workload and route.

### Published archive measurement extension

[Run 48184016821](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48184016821),
benchmark head `be86ed5d55bd72c61df6a4d39558bd999cfbb4c5`, verified the pinned
0.8.0 npm archive above. Three lanes passed and one failed. Exact totals from
the individual job summaries (local o200k_base output tokens; not provider
usage):

| Lane / scope | Cases | Tokens before → after | Weighted token reduction | Bytes before → after | Evidence / disposition |
| --- | ---: | ---: | ---: | ---: | --- |
| Docker native terminal, same invocation including refusals | 15 | 2,710 → 2,696 | 0.52% | 8,705 → 8,209 | [Docker artifact](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48184016821/artifacts/16228611852); native field equivalence, below target |
| Kubernetes v2 retained-capture replay | 4 | 150,417 → 42,308 | 71.87% | 844,709 → 108,390 | [Kubernetes artifact](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48184016821/artifacts/16227138187); complete self-contained view, exact inverse and truncated-refusal checks |
| HTTP JSON fresh public captures, installed pure renderer | 6 | 68,468 → 18,047 | 73.64% | 230,504 → 51,338 | [HTTP artifact](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48184016821/artifacts/16227319758); lexical round-trip, not byte-exact whitespace recovery or live terminal qualification |
| Turbo historical 32-task replay | — | — | — | — | Failed source identity gate, no new measurement |

The Turbo job retrieved source hash
`d9e6be348f488db43eada4c394e61c269abf33f529eed9ef49c8918807e41a8a`
instead of the pinned
`12cabdea2a9cc0de21c7cc6c204bcaa835ea1814e918a87f7c7d93f87b675cee`.
Do not replace the pin or carry the historical 40.27% byte metric into a
new token result. Recover the immutable original capture if available, or
freeze a new named real capture as a separate experiment.

### Docker / Turbo structural research reconciliation

The owner's approved higher-savings campaign was real, but was not integrated
into the published implementation. [Owner approval and measured results](https://github.com/gustavomhss/HuGR-Lean/pull/227#issuecomment-7503942166)
explicitly stop marginal optimization of achieved research results, rather
than waiving runtime qualification. The later [fixed-policy CI](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47977957870)
and [bounded-work closeout](https://github.com/gustavomhss/HuGR-Lean/pull/229#issuecomment-7515175834)
remain on isolated research branches, not delivery/github-ready.

| Controlled workload | Approved research result | Fixed-policy pilot |
| --- | ---: | ---: |
| Docker heterogeneous 16 rows | 1,220 → 445 tokens (63.52%) | 63.52% |
| Docker homogeneous 64 replicas | 81.26% | 79.26% |
| Turbo heterogeneous 16 tasks | 4,020 → 919 tokens (77.14%) | 77.14% |
| Turbo repeated 32 tasks | 93.75% | 93.75% |

The fixed pilot admitted 6 of 14 eligible frozen cases, five at target; eight
eligible cases did not meet the floor. The work-bounded research closeout is
merged into its research base only. The structural implementation is a
production-promotion gap, not a reason to discard Docker and Turbo from the
product roadmap or claim these gains for the shipped conservative reducer.
Model utility, representative native workloads, installed package, process
semantics, recovery and release gates remain outstanding. Preserve both
research and released metrics with independent labels.

### Whole-product coverage and editorial selection

The [phase-one run](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48183331748)
measured 937 workloads including 856 retained corpus fixtures with 93,700 local
timing samples. Its 112 overlapping inventory entries are not 112 distinct
compression features. Sixty-three inventory entries have direct measurements in
that phase. The extension above adds observations on specific boundaries; it
does not automatically fill all unmeasured routes.

| Product family | Website narrative and required evidence |
| --- | --- |
| Local process-boundary activation | Normal supported commands, one wrapper, original argv/exit/descriptors and native fallback. Explain the actual route, not a universal harness claim. Qualify each supported activation lane independently. |
| CI/CD logs and large reports | Lead with released real GitHub Actions matrix evidence: 2,034,193 → 3,288 local output tokens, 99.84% rounded, exact recall in the named managed Linux Bash route. Show before/after and original recovery; do not imply every host or log has this result. |
| Containers, orchestration and monorepo builds | Kubernetes v2 is a measured hero; Docker/Turbo have a production-promotion blocker above. Distinguish released field/diagnostic preservation from structural research, and native execution from replay. |
| HTTP, JSON and structured data | Show repeated API records with lexical preservation; explicit table, progress, processes, files, windows, completed events and accessibility formats are separate contracts. Scale tiny schema demonstrations before assigning hero metrics. |
| Builds, tests, lint and package managers | Inventory all registered profiles and native producer lanes, including Node, Cargo, Go, Python, JS/TS and npm/pnpm/yarn. Demonstrate substantial real reports and failure preservation, not decorative whitespace or tiny passing outputs. Native Vite/Vitest routes require separate measurements from exact-only corpus fixtures. |
| Search, files and terminal tools | Show repeated path/search structure, grouped file metadata and tool outputs with useful scale. Keep small grep/status examples and ordinary ps/ls padding out of the headline metric set. |
| Browser / accessibility observations | Explain bounded snapshots, AX-node views and explicit accessibility scope. Show useful actual browser workflows when qualified. Do not market continuous CDP/WebSocket/SSE research as shipped. |
| Summarization and original recovery | Separate conservative views from summary mode. Four controlled summary fixtures total 98,424 → 4,936 tokens (94.98%); not a real-session/model or universal lossless claim. Demonstrate storage admission, raw recall, line-range retrieval and explicit expiry/missing behavior. Qualify adapter/store overhead independently. |
| Core library and existing OpenCode adapter | Document public APIs, explicit CLI filtering and existing adapter boundaries. Keep the historical optional adapter distinct from native process activation. Do not count configuration commands as compression features. |
| Advanced research | Keep structural encoders, guarded Git/request packing, Kafka/multi-hop, named-field packing and continuous streaming in a separately labeled evidence/roadmap register. The guarded Git #218 matched trial achieved 71.89% complete actual input+output token savings with 288/288 facts, but is not enabled production functionality. |

Editorial policy: cover every meaningful product family, use only evidence-backed
substantial examples in public demonstrations, omit identity-only controls and
cosmetic byte savings from headline marketing, and expose the exhaustive technical
inventory and negative cases through a separate linked ledger. No unqualified
result is promoted by omission. A site draft is not final until missing native
route, adapter, storage, representative scale, structural promotion and
claim-to-artifact checks are accounted for explicitly.
