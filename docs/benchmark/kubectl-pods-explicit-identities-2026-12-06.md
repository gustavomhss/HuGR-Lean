# Prospective check: explicit identities for unresolved replicas

This note freezes one presentation change and one follow-up experiment before
new model responses. Results belong to the accompanying evidence and [draft
PR #195](https://github.com/gustavomhss/HuGR-Lean/pull/195). The existing
[round-4 question, scorer and execution protocol](kubectl-pods-round-4-protocol.md)
remain unchanged. No prior answer or timing is regraded or replaced.

## Observed problem and bounded change

The prior current-view baseline at
`f6c41d045ae99ea35462bec7e2c9cee9d3a2a0d9` produced five correct billing
diagnoses but zero correct checkout diagnoses from the candidate. All five
checkout responses omitted `checkout-75fc6785dc-6bgwb/app`; native describe
answered both cases correctly in all five trials. The omitted pod and its
original readiness evidence were present in the candidate observation.

The renderer now keeps the complete pod name and current status on one
individual index row whenever pod readiness or any regular/init container's
readiness is False or Unknown. Only identities whose rendered readiness is
True at both levels may share a generated status row. Their historical events
do not change this rule. Missing events remain unavailable. If grouping is not
smaller, the complete expanded index remains the fallback.

Literal source blocks, source references, grouping by observed ReplicaSet,
container ownership, exact field equality and ordering are unchanged. Equal
source fields still appear once with all their witnesses. This change tests a
presentation hypothesis; the previous experiment did not isolate a cause.

The independent view decoder accepts individual and bare identities in the
same index. It still requires every group member exactly once, one verified
status per identity, all identities before the generated-status header, and
the complete unchanged multiset of original observation lines. Historical
expanded and fully grouped views remain verifiable.

## One prospective measurement

1. Publish a compiling candidate with focused preservation tests, typecheck and
   a restored mutation probe. Run hosted capture CI on that exact SHA for both
   pinned clients, both workloads and default/true/false event modes.
2. Regenerate the two fixed timed views from the clean candidate using the
   original v1.37.0 explicit-events captures. Count every displayed byte,
   reference, header and actual recall hint using tiktoken 1.0.22/o200k_base.
   Require at least 40% fewer tokens in each before inference.
3. Freeze the existing round-4 runner's complete plan in a fresh directory:
   exact candidate/runtime SHA, source hashes, unchanged question and scoring,
   original input/truth/Warning hashes, current view hashes, settings and all
   30 scheduled trials. Execute once into a separate empty directory.
4. Use Nemotron 3 Ultra through OpenRouter, Nvidia only, temperature 0, reasoning
   off, no fallback/retries, the existing randomized seed and 60-second limit.
   Five fresh requests per arm and workload cover native, candidate and Warning
   events. Keep every failure; stop further requests on the first provider or
   infrastructure refusal. Do not tune or rerun after observing responses.
5. Report strict correctness, diagnostic dimensions, actual HTTP times and
   penalty-based time-to-correct separately, including cache and usage. Warning
   success means correct abstention. The workloads are reused, not unseen
   holdouts, and HTTP response timing is not command-to-answer latency.

Prior plan SHA-256:
`32b84284f3818bb9983f7507233395330c0b464442a99750fdc7bc04004eb08c`.
Prior raw results SHA-256:
`eaa8c738a448b6f5fc18c60c030db5da694c873480831d3d070e7df8c917cae4`.
Unchanged question SHA-256:
`65a5806586657367f1c5174918000140ff74bec75e0fa4850a7977a093d899fd`.

## Acceptance remains separate

No process admission, global activation, command rewriting or harness adapter
is added. The external comparator's genuine command-path comparison remains unavailable under
the recorded authorization blocker; this experiment does not retry or bypass
it. Even a win against native in both cases cannot satisfy all of K3 without
the external comparator. K1/K4/K5/K6 integration waits for the complete value gate. Keep the PR
draft for review, with no merge, tag or release.
