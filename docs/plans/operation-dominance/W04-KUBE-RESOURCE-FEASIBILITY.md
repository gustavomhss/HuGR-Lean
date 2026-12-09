# W04-A — Kubernetes resource inventory expansion, codec feasibility

Status: CONTRACT_FROZEN. Offline controlled-data feasibility only.
Parent: [Operation Dominance](../OPERATION-DOMINANCE.md).
Do not modify the released Pod route, decoder, registries, process admission or
concurrent Docker/Turbo work. No new wrapper, hook, adapter, provider or cluster.

## Candidate and corpus

Reuse the exact existing pure `encodeKubectlJsonV2` / `decodeKubectlJsonV2`
codec and existing bounded source parser, from delivery source
`624da70d48e601b9e602790db987ecf7e57284d3`. Test a separate readable
resource index plus its exact self-contained codec body. This is not a Pod
view or evidence that other resource types already work natively.

Freeze four resource families: apps/v1 Deployments, apps/v1 ReplicaSets,
v1 Services, and v1 Nodes. For each use three deterministic synthetic List
inventories: 1 item (small preservation/control), 48 structurally similar
items (repeated shape), 32 varied items (mixed namespaces, labels, conditions,
and spec/status shapes). One additional empty List per family. Preserve all
16 observations and both alternatives in each: (a) native-style formatted JSON,
(b) compact candidate with readable index and entire recovery body. Measure the
same source string once per alternative; include all index/header/reference
tokens. The source is generated from frozen code, not a real cluster capture.
These sizes are selection-study cohorts, not representative production claims.

Index every item by kind, namespace (nodes are cluster-scoped), name, UID and
source ordinal. For Deployments and ReplicaSets retain desired/ready/available
replica values; for Services retain type, cluster IP and complete port entries;
for Nodes retain unschedulable and all condition types/status values. Use
literal values from the admitted data; do not guess omitted status, claim
readiness from absence or truncate conditions. Full fields remain in the
self-contained body. The independent oracle parses source and checks every
index row against the original resource, then decodes exact source bytes and
compares hashes. Missing/invalid identity, wrong kind/API version, duplicate
resource identities, malformed JSON, unknown grammar or failed inverse must
not expose a candidate. Include explicit negative controls. No token count
or compression claim is accepted from a failed control.

## Metrics and acceptance

Use pinned o200k_base tokenizer @dqbd/tiktoken@1.0.22. Report per-family,
per-scenario, weighted large-cohort, and global native/effective output tokens,
including zero savings and full recovery. Small/empty are predeclared controls,
not artificial compression successes. Output must be smaller in tokens and
UTF-8 bytes; otherwise retain original. Record candidate code/source hash,
corpus hashes, index oracle, exact recovery, and runtime duration separately.
40% floor; 70–90% target. A pilot reaching the floor permits a new real-client
capture/holdout proposal only. It is not registered product coverage.
Before product promotion: actual representative native captures, independent
oracle and model utility, bounded performance, fail-open, exact recovery and
existing native process route qualification on the installed package.


## First controlled-data disposition

[Run 48200448622](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48200448622)
completed successfully at `ca0fef789de0817f0be0df0a5686f6313db291db`.
16/16 observations, zero errors. Unchanged runtime verified by the CI diff gate.
[Artifact 16236121219](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48200448622/artifacts/16236121219),
CI-reported ZIP SHA-256 `ab7d878314bbc466ec6f3b8194a0cbc6342a007498e8601a4aa8ea0a3cf1077b`.

| Family | Large cohort native → effective tokens | Reduction | Global reduction | Disposition |
| --- | ---: | ---: | ---: | --- |
| Deployment | 72,028 → 11,124 | 84.56% | 83.75% | TARGET on synthetic cohort |
| ReplicaSet | 73,899 → 13,726 | 81.43% | 80.66% | TARGET on synthetic cohort |
| Node | 82,796 → 19,368 | 76.61% | 75.89% | TARGET on synthetic cohort |
| Service | 29,070 → 18,123 | 37.66% | 37.10% | HOLD below floor |
| All | 257,793 → 62,341 | 75.82% | 75.07% | Diagnostic aggregate only |

The all-family average does not waive the Service miss. No runtime activation.
The three stronger families can proceed to a separate real-client controlled API
capture experiment, then representative real-cluster capture and model utility
qualification. The existing Pod codec and release contracts remain unchanged.
