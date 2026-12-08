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
