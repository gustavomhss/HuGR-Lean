# Extension results and evidence index

Historical measurement snapshot: 2026-12-07, delivery baseline [1604bab6](https://github.com/gustavomhss/HuGR-Lean/commit/1604bab6e47cb1b3db82fb2ecfdba9a33024cdb4). This index reconciles existing evidence; it does not repeat captures, model calls, tests or publish a release. Original reports remain immutable historical records.

**Publication update, 12 December 2026:** the
[original release run](https://github.com/gustavomhss/HuGR-Lean/actions/runs/49009085268)
qualified the closed archive and published it to npm from frozen source
`493d56c78123c182305ed09e36a02ac6ed3a61e5`. A separate recovery verified identical
registry bytes and created the [v0.9.0 GitHub Release](https://github.com/gustavomhss/HuGR-Lean/releases/tag/v0.9.0).
The [artifact identity and both execution receipts](../DISTRIBUTION.md#published-090--artifact-identity)
remain separate from the product integration proofs and historical measurements
below. The following preparation paragraph retains its then-current publication
status; no model campaign or measurement was repeated by this publication.

**Release preparation, 12 December 2026:** the published baseline is v0.8.0; the
unpublished 0.9.0 candidate adds [GraphQL](../GRAPHQL.md) and the
[summary/original-recovery corrections](../plans/LEAN-NOISE-EDITOR-DELIVERY.md).
Their merged source passed the [Linux integration gate](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48997861263)
and [GraphQL package gate](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48998009117)
at `e27719dc352e56bd78217698eecbbbf113b13c65`. These are product integration proofs,
not new model-cost measurements or qualification of a later 0.9.0 release archive.
The measurements below retain their original inputs, units, source identities and limits.

See [evidence availability and reproduction boundaries](EVIDENCE-AVAILABILITY.md) before treating a historical measurement as an independently replayable capture.

## Reading measurements

- **Bytes** means UTF-8 output bytes unless labeled wire bytes (the serialized HTTP request).
- **Local tokens** means the named tokenizer's count of the specified captured view; this is not billed provider usage, complete workflow cost or extra context capacity guaranteed in all workloads.
- **Complete workflow tokens** includes the observed input and actual output usage where receipts exist. Unknown attempts are not zero.
- **Accuracy** means exact answers on the stated fixed sample and judge. Reversibility does not imply model comprehension.
- **Latency** distinguishes local filter time from end-to-end time to a correct answer. No pooled universal percentage or speedup is asserted.

| Integrated capability | Measured reduction | Evidence boundary |
| --- | --- | --- |
| Docker tables | 26.27–29.30% stdout bytes | Three captured default tables; every field preserved |
| Turborepo | 40.27% stdout bytes | One 32-task hosted report, all warning-signal lines retained |
| HTTP JSON | 75.65% local tokens versus native across the original six endpoints; 35.40% incremental versus the previous Lean view | Independent lexical comparison; per-payload native comparisons below |
| Kubernetes Pod JSON v2 | 67.12–76.33% local first-view tokens | Four fixed capture/client combinations, full recovery material included |

## Docker tables

Docker client/daemon 29.4.2 Linux/amd64, [native capture receipt](../../fixtures/profiles/docker-ps/receipt.json) and [source report](../RTK-COVERAGE-IMPLEMENTATION.md).

| Command | Native bytes | Compact bytes | Reduction |
| --- | ---: | ---: | ---: |
| docker ps | 472 | 348 | 26.27% |
| docker ps -a | 686 | 485 | 29.30% |
| docker ps --all | 686 | 485 | 29.30% |

The additional six cases are native refusal/failure controls; no token, real-model correctness percentage or general latency claim is derived from the table. [PR #189](https://github.com/gustavomhss/HuGR-Lean/pull/189) records native proof and limits. The [observer correction](docker-strace-observer-results-2026-12-07.md) is a developer-harness correction, not a new production compression feature: exact Linux run [47850119363](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47850119363), 2,240 passed / 0 failed / 2 skipped, separate optional OpenCode job skipped.

## Turborepo

[Original replay report](turbo-warnings.md) · [PR #190](https://github.com/gustavomhss/HuGR-Lean/pull/190).

- Native 1,996,476 → Lean 1,192,511 bytes (40.27%); 12,113 → 7,426 lines.
- 77 examples from 28 packages indexed. Median first indexed example 9,301 → 49. All 522 warning-signal lines retained; every omitted line belongs to a validated generated-file inventory.
- Larger measurement is a replay, not a new live model comparison. Smaller native proof exercised Turbo 2.9.6 through Bash and OpenCode 1.19.4 with a local test model endpoint. No task-quality, time-to-correct-answer or token metric was measured.

## HTTP JSON

[PR #191](https://github.com/gustavomhss/HuGR-Lean/pull/191) records eight same-payload comparisons. The original six endpoints are the benchmark set; the last two are additional holdouts. Local tokenizer: o200k_base, as specified by the [reproduction](../../scripts/http-json-benchmark.mjs). These are fixed historical observations, not a claim about new live endpoint contents. The original payload/view pairs were not located in the delivered tree or cited CI artifact inventories; the script performs new live requests, not an exact historical replay.

| Payload | Native tokens | Revised Lean tokens | Reduction |
| --- | ---: | ---: | ---: |
| GitHub repositories | 35,591 | 4,948 | 86.10% |
| GitHub issues | 21,666 | 6,535 | 69.84% |
| World Bank population | 1,773 | 624 | 64.81% |
| Pokémon | 1,127 | 726 | 35.58% |
| World Bank countries | 5,675 | 2,147 | 62.17% |
| npm registry | 1,449 | 1,401 | 3.31% |
| Codeberg projects (holdout) | 14,737 | 5,244 | 64.42% |
| GitLab projects (holdout) | 3,749 | 2,466 | 34.22% |

Original six: 67,281 native → 16,381 revised Lean tokens (75.65%). The previously implemented Lean view totaled 25,357 tokens, so the revised view saves a further 35.40% relative to that baseline. Do not pool the two holdouts into the historical six-endpoint result. The largest original-set response's median local reducer time changed 13.92 → 18.67 ms over 25 warmed passes; this is overhead, not an end-to-end speedup. Independent JSON lexical recovery, native file/pipe hashes, HTTP error preservation and controlled collector-disconnect recovery were checked. There is no claim of byte-exact reconstruction of the original whitespace from the terminal view or general semantic accuracy from these tests.

## Kubernetes pod JSON

### Model utility (historical fixed r2 campaign)

[Report](kubectl-pods-json-v2-k3-r2-results-2026-12-07.md) · [structured summary](kubectl-pods-json-v2-k3-r2-summary-2026-12-07.json) · [native acceptance decision](kubectl-pods-native-acceptance-2026-12-07.json).

| Client / observed workload | Native tokens | Full Lean view tokens | Reduction |
| --- | ---: | ---: | ---: |
| 1.32.2 cart | 35,327 | 9,080 | 74.2973% |
| 1.32.2 dispatch | 35,987 | 11,833 | 67.1187% |
| 1.37.0 cart | 39,161 | 9,269 | 76.3310% |
| 1.37.0 dispatch | 39,942 | 12,126 | 69.6410% |

The fixed comparison includes the actual installed recovery instruction and all recovery data. 10/10 reduced-view answers, 10/10 native answers, and 10/10 Warning-only abstentions were correct under the unchanged judge (Nemotron 3 Ultra). Not universal accuracy. The historical K3 latency gate remains **NOT_PASSED**: adjusted cart median 6.09% slower, dispatch 22.91% faster. Both dispatch cases also missed the original 70% target. The owner subsequently accepted the observed reduction conditional on accuracy, without relabeling K3 or reopening model evaluation.

### Installed qualification and final integration

[Original installed report](kubectl-native-results-2026-12-07.md) and [JSON receipt](kubectl-native-summary-2026-12-07.json) bind the original qualified implementation at 0a2c4eb5. They remain historical, not the final combined package identity.

[PR #195 final integrated qualification](https://github.com/gustavomhss/HuGR-Lean/pull/195):

| Record | Identity and result |
| --- | --- |
| Exact tested combined candidate | c22a8a5e069d823ee47fdcfbc66530f8d3a5a09b |
| Candidate tree | 7d59c3bed4c8d3017c2b0beaaa50b284162822c9 |
| Full Linux verification | [47898150900](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47898150900): 2,583 general + 78 retained-research tests passed; 0 failed, 4 environment-dependent general skips; separate optional OpenCode Docker job skipped |
| Installed native matrix | [47898120360](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47898120360): 4/4 Bash/Zsh × kubectl 1.32.2/1.37.0 |
| Package | 395,124 bytes; SHA-256 `35fc571d4c5fb34d8307c2f7f0a6bf2abce63535aa56d39e395cc9f379f382c9` |
| Package evidence | [16095594487](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47898150900/artifacts/16095594487), [native matrix](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47898120360#artifacts), [Kafka HOLD checks](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47898150900/artifacts/16094632154), [retained research](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47898150900/artifacts/16096050799) |
| Delivered merge | [1604bab6](https://github.com/gustavomhss/HuGR-Lean/commit/1604bab6e47cb1b3db82fb2ecfdba9a33024cdb4), 2026-12-07; no version bump, tag or release |

Per matrix job: 32 offline controls, 27 replay terminal cases (6 exact recoveries), 11 real-client terminal cases (8 exact recoveries). Four real OpenCode/Bash normal-tool cases verified model-bound transport with a deterministic local endpoint (eight requests, no external inference). The controlled API reuses recorded objects, not a new cluster/holdout. Zsh normal-tool transport and other harness/platform combinations remain unqualified. Arbitrary consumer closure inside the OpenCode relay remains outside the qualified scope.

All 17 frozen renderer/codec/parser/recovery blobs remained identical. The final merge contains disjoint research-only changes from [PR #213](https://github.com/gustavomhss/HuGR-Lean/pull/213); [comparison with exact tested candidate](https://github.com/gustavomhss/HuGR-Lean/compare/c22a8a5e069d823ee47fdcfbc66530f8d3a5a09b...1604bab6e47cb1b3db82fb2ecfdba9a33024cdb4) exposes nine research paths. There is no separately recorded full post-merge CI run for this exact merge. Earlier failing runs, receipt limitations, and negative K3 remain preserved in the original reports and PR discussion.

## 0.8.0 closed-archive rehearsal

The separately retained [#232 package rehearsal](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48130015964/attempts/2)
verified the new generic Linux Bash captured-shell lane on the exact archive recorded in
[distribution](../DISTRIBUTION.md#qualified-080-candidate--immutable-rehearsal-evidence).
On the same pinned jq matrix, 2,034,193 native local o200k_base output tokens became
3,298 (explicit shell) and 3,292 (global managed shell), both 99.84% rounded, with
one observed native execution per route and byte-exact recall. These are separate
measurements from the earlier #233 campaign below; they are not provider usage or
a model-consumption claim. [Rehearsal native receipt](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48130015964/artifacts/16199414093).

## GitHub Actions generic capture

The 8 December 2026 integrated [#233 qualification](../plans/GH-GENERIC-CAPTURE-CANDIDATE.md)
is separate from the earlier 7 December extension snapshot. On pinned jq run
46908238911 attempt 1, real gh 2.79.0 produced 5,079,086 native bytes and the
existing Linux Bash generic shell yielded 8,629 bytes in both routes.

| Route (exact final 1b7fbb0) | Native local tokens | Compact local tokens | Reduction |
| --- | ---: | ---: | ---: |
| Explicit captured shell | 2,034,193 | 3,291 | 99.84% |
| Managed shell after global activation | 2,034,193 | 3,290 | 99.84% |

Both recall the pinned original digest exactly, with one native executable
invocation and independently verified source excerpts. [Focused CI](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48067326186)
passed 49 installed scenarios; [deterministic CI](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48067326147)
passed 2,998 general tests, four skips, 78 retained research tests and 19 restored
mutations; the focused gate adds two more restored mutations. The [delivery merge](https://github.com/gustavomhss/HuGR-Lean/commit/cc42120a70ebc10bef18dc338c14f87ce8aa5b0a) has the identical tested tree. This is an integrated delivery-source measurement, not a published package or specific model-consumption claim. Ordinary direct producer calls and unqualified
consumers remain native.

## Research measurements

The [guarded Git matched replay terminal result](../plans/observed-output/GIT-GUARDED-MATCHED-RESULTS.md) (merged #218) recorded 18 real receipts: 357,662 → 100,524 total input+output tokens, 71.8941% reduction, 288/288 facts and nine identical answer pairs. This was a controlled synthetic fixed-history replay on one model, with owner-authorized lead review; not an enabled product capability. See [research ledger](../RESEARCH.md) for Actions, Kafka, JSON packing, request boundaries and Git context. Research/HOLD figures are not included in the product capability table. Historical [real-world](../BENCHMARK_REAL.md) and [fixture](../BENCHMARK.md) evaluations remain separate from this extension snapshot.
