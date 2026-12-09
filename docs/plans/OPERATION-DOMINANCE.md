# Operation Dominance — coverage expansion roadmap

**Revision:** 1.0 — frozen 2026-12-08 by product-owner direction.
**Baseline:** HuGR Lean 0.8.0; delivery source `624da70d48e601b9e602790db987ecf7e57284d3`.
**Scope:** product roadmap, not release evidence, not authorization to change the native process contract.
**Mission:** become the most complete, useful and verifiably reliable deterministic compressor of technical process outputs.

This roadmap is the execution order and acceptance policy for the expansion campaign.
[PLAN.md](../../PLAN.md), [native process contract](../NATIVE-PROCESS-CONTRACT.md),
[architecture](../ARCHITECTURE.md), [feature ledger](../FEATURES.md) and
[coverage](../COVERAGE.md) remain normative. Do not weaken them to achieve a metric.

## 1. Frozen product principles

- One standalone package, one existing native activation model, one wrapper.
- No new harness-specific hook, plugin, adapter, API proxy, prompt instruction, command rewrite, or permission-policy change.
- Native executable selection, literal argv, environment, cwd, descriptors, streams, status, signals and process lifecycle remain intact.
- Admit only a qualified observation and destination. Unknown, ambiguous, incomplete, failed or unsupported observations preserve native behavior under the applicable contract.
- Preserve mandatory evidence, ordering, identity, associations, multiplicity, diagnostics and required numeric precision. Where the native display omits bytes, verify exact original recovery before replacement per the native contract.
- Pure grammars, compression primitives, rendering and recovery codecs remain separate from process and storage I/O. Reuse existing module boundaries. No new services or runtime dependencies.
- Zero LLM calls in the compression runtime. Model evaluation is a separate test activity, never a runtime requirement.
- No feature-count inflation: passthrough recognition, command aliases, identity-only fixtures, optional APIs and research experiments do not count as shipped effective coverage.
- No deployment, tag, release or merge authorization is implied by this roadmap.

## 2. Frozen numerical targets

| Measure | Gate / objective |
| --- | --- |
| Weighted token reduction for each representative, predeclared compressible operation/route cohort | **40% minimum** |
| Preferred weighted token reduction for each such cohort | **70–90% target**; >90% is welcome if all correctness gates pass |
| Mandatory evidence correctness | 100% in the independent acceptance suite |
| Exact recovery for every qualifying native replacement and other modes promising byte-exact recovery | 100% in the acceptance suite |
| Native command invocation count | Exactly one; never rerun a producer to recover from capture failure |
| New agent-specific activation mechanisms, command rewrites and runtime LLM calls | Zero |
| Weighted reach of qualified compression routes over relevant technical output | Aspirational >=95%; publish both overall and eligible-only reach |
| Qualified operations | Aspirational 250+ distinct, meaningful operations; not an arbitrary quota |
| Tested operation/argument/format/version combinations | Aspirational 1,500+ distinct, meaningful variants |
| Incremental local overhead on a common-command size class | Target p95 <10 ms; size classes and hardware frozen before measurement |
| Complete-task quality and net token cost | No demonstrated material quality regression; target lower net token cost than both competitors on matched tasks |

A cohort below 40% is **FAIL / not complete**. A cohort from 40% to <70% passes the
minimum only; retain its improvement opportunity unless the owner accepts the result
as final. Do not chase marginal improvements at the expense of correctness or complexity.
The 70–90% band is a target, not a cap. A new benchmark must not redefine a failing cohort
post hoc. Cases with little or no meaningful removable information may be predeclared
preservation controls, with independent justification; no floor applies to these controls.
A difficult but genuinely compressible workload is not a preservation control. Exceptions
to the floor require explicit owner scope change, with original results retained; never
silently promote a failure to PASS.

## 3. Measurement and coverage accounting

Use actual model-tokenizer counts, not bytes/4, characters or compressed file sizes.
Freeze producer version, platform, invocation, route, original bytes, tokenizer revision,
fixture hashes, mandatory evidence, and expected task answers before measuring.

For a cohort, let B = total baseline output tokens, C = compact visible tokens
(including required headers, dictionaries, indexes and recovery references).
Report weighted reduction = 1 - C/B, where B > 0. Include every eligible observation,
including zero/negative savings, refusals and fallback results; report empty observations
separately. Report p50/p95 by size class and actual incremental overhead. If a compact
representation expands token count, record that fact, and retain native output wherever
the documented contract requires it.

Maintain distinct metrics:

- Observation reach: token volume on genuinely qualified and observed boundaries / all
  observed technical output token volume. Include unsupported and internal tool routes in
  the denominator; distinguish shell-reachable output from all agent tool output.
- Effective compression coverage: count of distinct qualified operation/route pairs passing
  the floor and correctness gates, plus share of baseline token volume actually reduced.
- Eligible-cohort compression: all predeclared compressible cases, including failures.
- Global output reduction: all original observed output tokens, including passthrough,
  preservation-only, and unsupported routes; publish separately from cohort performance.
- Complete-task net savings: all actual model inputs/outputs, additional tool calls,
  recovery, retries, overhead prompts, caching/accounting and task-quality results.

Count a meaningful operation by its command/subcommand and output semantics; flags,
aliases and repeated fixtures are variants, not additional operations. Keep separate
registries for reducers, operation/route pairs, fixtures and explicit library surfaces.
Do not equate a captured replay with an installed native route or local tokens with
provider billing.

## 4. Baseline and concurrency

At freeze, the source inventory records 22 default profiles, five automatic reducers,
ten explicit structured formats, 17 native activation program IDs and 25 identity-only
corpus families. These overlapping registries are not additive compression counts.
Use the live ledger and exact published artifact as the starting point; re-read before
assigning packets.

| Concurrent work | Treatment |
| --- | --- |
| [#236](https://github.com/gustavomhss/HuGR-Lean/pull/236), canonical performance ledger | Consume qualified evidence; do not duplicate its work or call it merged prematurely |
| [#237](https://github.com/gustavomhss/HuGR-Lean/pull/237), Docker/Turbo structural promotion | Reuse the ongoing campaign and acceptance results; no overlapping implementation |
| Git-context, Kafka/multi-hop, CDP/event streaming and other research | Inventory, reuse existing tests and representations if applicable; no automatic promotion or assumed native compatibility |

## 5. Campaign sequence (stable IDs)

P0 packets may run concurrently once W00 assigns non-overlapping ownership and freezes
shared seams. W07 qualification is transversal from day one. Ordering within a wave
comes from measured token-weighted gaps, not number of commands.

| ID | Priority | Campaign | Exit evidence / dependency |
| --- | --- | --- | --- |
| W00 | P0 | Foundation and competitive gap inventory | Pinned baseline, operation/route matrix, matched corpus, weighted ranking, ownership and packet contracts |
| W01 | P0 | Promote eligible existing research | Independently qualified native implementations; reuse #237 and Git research; all mandatory gates |
| W02 | P0 | Git, GitHub, filesystem and search | Versioning/search coverage by actual operation; depends on W00 and relevant primitives |
| W03 | P0 | Builds, tests, linters and package managers | Existing identity-only and coverage gaps prioritized before new ecosystems |
| W04 | P0 | Containers, CI/CD, infrastructure and cloud | Generalize proven large-report patterns without weakening process admission |
| W05 | P1 | Structured data, APIs and databases | Typed/ordered record and schema preservation; reusable structural primitives |
| W06 | P1 | Observability and operational reports | Event identity, timestamps, order, multiplicity, source association and recall |
| W07 | P0, transversal | Native compatibility | Real installed-route evidence across harness/platform matrix; unsupported paths stay exact |
| W08 | P2 | Browser and bounded streaming | Extend existing snapshot/AX work; explicit separate stream lifecycle and backpressure contract before activation |
| W09 | Transversal | Competitive evaluation and analytics | Matched native/Lean/RTK/LeanCTX output and complete-task benchmark, public reproducibility, regression gates |

### W00 — Foundation

Freeze an operation-level comparison matrix against pinned RTK and LeanCTX versions,
including their recommended configurations, actual reach, variant behavior, correctness,
recovery, overhead and token savings. No copying implementation without pinned provenance,
license compliance and architecture review. This is a scope comparison, not a claim that
the competitors' self-reported coverage is already equivalent.

Inventory existing registrations, identity-only families, research and route blockers.
Collect representative non-secret real workloads, including common small outputs, large
reports, genuine failures and out-of-scope controls. Rank each gap by observed baseline
token volume, expected safely removable share, frequency and product reach; note uncertainty.
Use disjoint file ownership, explicit acceptance witnesses and shared-contract reviews.

### W01 — Promote proven work, not experiments by decree

First consume the Docker/Turbo promotion campaign. Qualify existing Git structural/context
research for the exact native output boundaries where it is applicable. Research from a
different representation or request boundary cannot certify a native reducer. Evaluate
Kafka and CDP research only at their respective later wave gates. Keep rejected artifacts
and negative results; never claim a research gain in the shipped ledger.

### W02 — Source control, files and search

Git diff/log/show/status/blame, branch/reflog/stash listing, ls-files/worktree/shortlog;
GitHub PR view/diff/checks/list, issue view/list, run view/list, API reads; ls/tree/find/du/stat/file/wc;
rg/grep/ag/fd/ast-grep/git grep; diff/sdiff/comm; cloc/tokei/scc and dependency reports.
Use only observed outputs, preserve paths, line ranges, hunk signs, offsets, ordering,
commit identity and associations. Do not strip meaningful source lines merely to meet targets.

### W03 — Development stacks

Deepen existing Rust, Go, Python and JS/TS profiles before claiming new coverage.
Candidate families: npm/pnpm/Yarn/Bun, Node/tsx, tsc/tsgo, Vite/Next/Angular/Webpack/Rollup/
esbuild/SWC/SvelteKit, Jest/Vitest/Playwright/Cypress/Mocha, pip/uv/Poetry/pytest/unittest/
mypy/Ruff/Pyright/Pylint, Cargo/Clippy/Nextest/rustdoc, Go test/build/vet/mod/golangci-lint,
.NET dotnet/MSBuild/NuGet, Java/Kotlin Maven/Gradle/JUnit, C/C++ GCC/Clang/CMake/Ninja/Make/CTest,
Ruby Bundler/RSpec/Rails/RuboCop, PHP Composer/PHPUnit/PHPStan/Psalm, Elixir Mix/ExUnit/Credo,
and monorepos Turbo/Nx/Bazel/Buck2/Pants. Preserve failing test identity, skip reasons,
warnings, diagnostics, source locations, build graph, dependency facts and requested metrics.

### W04 — Infrastructure and CI/CD

Docker ps/images/inspect/logs/stats/history/build reports, Compose ps/logs/config/images/build reports,
Kubernetes get/describe/logs/events/top/rollout status/history, Helm list/status/history/template/diff,
Terraform/OpenTofu plan/show/state list/output, Pulumi preview/stack output,
Ansible inventory/report/recap, AWS/Azure/GCP read-oriented inventory and deployment reports,
GitHub Actions matrix/job logs and artifacts, GitLab pipeline/job reports,
Azure DevOps builds/pipelines/test results, Jenkins and Argo CD logs/status.
These are output-format candidates, not permission to execute mutating cloud operations.
Use controlled captures, no live production access by default. Preserve exact failure context.

### W05 — APIs, databases and structured data

HTTP curl/wget/HTTPie reports, JSON/NDJSON/YAML/XML/CSV/TSV and eligible schema-aware representations;
PostgreSQL/MySQL/SQLite/DuckDB/SQL Server, MongoDB/Redis/Elasticsearch, Spark/Polars/DataFusion,
dbt/Airflow/Dagster, REST/GraphQL/gRPC responses and explain plans. Preserve numeric lexemes,
types, nulls, key/column identity, requested order, duplicates, schemas and relations.
Use only approved fixtures and read-only controlled observations, no credentials or private data.

### W06 — Observability

journalctl, dmesg, structured application logs, Logfmt/Log4j/Serilog, Loki/CloudWatch/
Elasticsearch/Splunk reports, Prometheus/VictoriaMetrics, OpenTelemetry/Jaeger, ps/top/lsof,
perf/strace and exception/error reports. Keep exact diagnostic context, event identity,
timestamps, original source references, counts and order; qualified recovery for omitted bytes.
Do not summarize distinct failures as equivalent.

### W07 — Native compatibility

Test the same existing activation across Claude Code, Codex CLI, Gemini CLI, OpenCode,
Cursor, Aider, Amp, OpenHands, HuGR Orchestra, GitHub Actions and ordinary Linux containers;
qualify terminal and captured shell separately. Linux CI is the primary execution environment.
Additional macOS/Windows and shell/platform claims require actual independent evidence and
owner-approved runner scope; no implicit authorization to create runners or spend money.
Record versions, mode, native executable/argv, descriptors, status/signals, invocation count,
consumer-visible output, fallback and recovery. Internal non-shell tool output outside the
boundary stays unsupported unless a legitimate generic process route can be qualified.
Never add harness-specific hooks, adapters, wrappers, policy overrides or rewrite commands.

### W08 — Browser and streaming

Extend existing Playwright/DevTools snapshots and accessibility/CDP representations
with bounded DOM/network/console/performance observations. Separately research Kafka,
Redpanda, RabbitMQ, NATS, WebSocket, SSE and Redis Streams using owned fixtures.
Before any native streaming change, freeze explicit contracts for destination, completeness,
ordering, loss, latency, framing, cancellation, signals, backpressure and recovery. No implicit
batch capture, no indefinite buffering, no cross-stream deduplication without proven semantics.
Keep these lanes research-only until the applicable native contract and acceptance gates pass.

### W09 — Competitive proof and user-visible measurement

Establish four matched arms (native, HuGR Lean, RTK, LeanCTX), each pinned and configured
according to its documented recommended route. Begin with identical captured inputs and
independent evidence oracles, then matched installed-native invocations and representative
complete tasks. Include unsupported and zero-saving calls, actual recall/retry costs, tokenizers,
provider usage where authorized, task correctness and latency. Publish exact methodology,
non-secret fixtures, raw scores, uncertainty and reproducible commands. Do not claim
overall superiority from a selected workload or an unequal integration setup.
Local opt-in stats/inspection are candidates after measurement contracts are frozen;
no telemetry upload, context gateway or unrelated product expansion is implied.

## 6. Shared primitives — reuse, do not rebuild

Reuse current core/profile/storage/process seams. Inventory and qualify shared pure
primitives for prefix/path factoring, dictionary encoding, repeated schema and column
factoring, exact run-length and multiplicity encoding, tree factoring, sparse layouts,
diagnostic grouping, build/test hierarchy, event fingerprinting and bounded delta views.
Keep evidence invariants at the producer boundary; no arbitrary cross-output deduplication.
New reversible representations and independently validated decoder contracts require
review against PLAN.md and the native process contract before any integration. Do not
introduce a generic lossy fallback that changes unknown output.

## 7. Packet definition of done

Each packet starts with a stable ID, owner, baseline SHA, paths, dependencies, producer
versions, operation/route matrix, capture provenance, independently specified evidence
oracle, negative controls, frozen cohort and expected material utility. The packet closes only if:

1. Real representative captures, all planned variants and refusal controls are accounted for.
2. Native route tests prove one invocation, unchanged executable/argv/environment/cwd,
   descriptors, status/signals, unchanged pipes/redirections/files and exact fallback.
3. Independent evidence and required recovery checks pass; mutation probes demonstrate
   the protecting tests catch regressions and are restored afterward.
4. Measured token reduction meets the 40% cohort floor, with 70–90% target and misses visible.
5. Overhead, memory/bounds and complete-task utility are measured for the claimed scope;
   no new paid provider usage without authorization. Unmeasured metrics are explicitly null.
6. Qualified installed package and focused CI/typecheck/structure checks pass; run required
   integration gates before merge. Record exact commits and artifact digests.
7. Feature ledger, coverage, manuals, evidence, performance records and applicable changelog
   are updated. No silent widening of compatibility or transfer of research metrics.
8. Independent reviewer checks correctness, code ownership, simplicity and evidence.
   Open a PR, verify its checks, stop for lead review per AGENTS.md. Never self-merge.

Status vocabulary: NOT_STARTED, INVENTORIED, CONTRACT_FROZEN, IMPLEMENTING, VALIDATING,
PASS, FAIL, HOLD, MERGED, RELEASED. PASS is qualification, not MERGED or RELEASED.
Use exact sub-status per operation/route rather than marking a whole family PASS.

## 8. Change control and scope boundaries

This file is the frozen roadmap. Maintain execution state in a separate packet/coverage
ledger; append dated decisions with rationale, owner authorization and evidence links.
Scope, architectural invariants and numerical gates may change only by explicit owner
decision recorded as a new revision. Do not silently reorder priorities or redefine metrics.
The roadmap is deliberately milestone-based, not a calendar promise.

Out of scope: agent memory, orchestration, RAG, knowledge graphs, code-editing intelligence,
prompt management, provider proxies, agent-specific integration mechanisms, arbitrary
machine-readable stream rewriting and unapproved external services. Keep native process
compression the product's identity.
