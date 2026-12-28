# Lightning + OpenCode competency pilot — stopped on a transport timeout

**No verified genuine repair, no scored allocations, no product comparison.** Independent draft [#317](https://github.com/gustavomhss/HuGR-Lean/pull/317). User authorized this one Lightning attempt after #316's Decart upstream 429. Drafts #311–316, production, releases and deployments remain unchanged. The live request is stopped, not eligible for automatic retry.

## What was qualified

Exactly the same real public historical #164 read-report cap task, visible regression, 12 hidden assertions, external grader, OpenCode 1.18.17 Build native tools and Lean CLI 0.16.2 hook as [#316](https://github.com/gustavomhss/HuGR-Lean/pull/316). The real historical defect occurred after the pinned August 2026 model release; the pre-fix snapshot is fixed, and the historical source-only reference must pass before model work. The snapshot had 12/13 public, 2/12 hidden; reference had **13/13 public, 12/12 hidden** and typecheck success. No model sees the future repair or hidden tests. Fresh workspace; allow only the in-scope source change, externally regrade in pristine snapshot. No answer/submission-tool score.

The same-run deterministic mock successfully exercised native **edit and bash** in both arms. Raw returned 3,084 bytes unchanged. Lean CLI returned **187 of 3,085 bytes (93.94% reduction, including receipt)**, with exact raw recall and proven hash in the actual next model request. This is instrument qualification, not observed AI engineering efficiency. The runner has no external egress or provider credential; a trusted separate gateway verifies identity, price and daily quota, enforces five-second pacing, ≤24 physical POSTs per attempt, and blocks all further outbound calls after an error. 

Compared with #316, only the model/route and prior qualified model-specific low reasoning setting change; namespaces are separate. #316 produced zero model responses, so it cannot support a comparison of GLM versus Lightning. #315 used a different agent interface and tasks, so causal harness effect cannot be established from these pilot outcomes.

## Authenticated live outcome

[Live run 51972586812](https://github.com/gustavomhss/HuGR-Lean/actions/runs/51972586812), sealed request-only head `0c53505867ef8b77b02d80043edcd9092896ae47`. Repeated secretless oracle and host checks passed before the gate. The 16:09 UTC gate verified **102/1,000 daily free requests remaining**, exact `nvidia/nemotron-3.5-lightning:free` model / Nvidia `nvidia/nemotron-3.5-lightning-20260807:free`, NVFP4, one million context, tool support, $0 input/output and reported 100% uptime over the last five minutes, 30 minutes and 24 hours. Raw start was durably uploaded before inference.

| Physical POST | Verified upstream result | Native tool requests | Prompt tokens | Completion tokens | Observed provider time |
|---|---|---|---:|---:|---:|
| 1 | Nvidia tool calls, $0 | read ×1 | 6,166 | 68 | 1,280ms |
| 2 | Nvidia tool calls, $0 | read ×3 | 6,349 | 93 | 1,503ms |
| 3 | Nvidia tool calls, $0 | read ×3 | 8,215 | 114 | 2,458ms |
| 4 | **TimeoutError**, no verified HTTP response/usage | Unknown | Unknown | Unknown | Unknown |

Seven native `read` tools actually completed, and their results were hashed into the subsequent requests. The fourth POST was attempted after those reads, including two ~13KB tool results; it timed out in the trusted bounded transport (120s socket / 150s total deadline). There is no returned upstream HTTP status or diagnosis to distinguish provider delay from network/transport. It would be incorrect to label this a Lean failure, model reasoning failure, context overflow, or daily quota exhaustion. The model had not yet demonstrated an edit or run a public test. Five retry attempts by the SDK were blocked locally: exactly four physical upstream POSTs, no repeat, alternate route, credential or paid fallback. 

Session wall time 237.168s includes read tools, pacing, transport timeout and refused local retry delays, not simply inference latency. Known tokens **20,730 prompt +275 completion =21,005**, reported model cost $0 on three verified replies, fourth usage unknown. Zero-price gate enforced. This is a preserved interrupted attempt, not a completed failed repair under the oracle.

| Live arm | Started | Native edits | Public test command | Candidate passed independent oracle |
|---|---|---:|---:|---|
| Raw | Yes, one | 0 | 0 | No candidate; interrupted after reads |
| Lean CLI | No | 0 | 0 | Conditional stop; not evaluated |

## Decision

The OpenCode instrument is genuinely functional (native edit/test and model-bound zero-loss CLI compression proven against the deterministic controller). Neither actual model pilot yielded a completed verified repair: #316 never received a model answer due Decart 429; #317 received three Lightning tool-call replies then transport timeout. None of the eight #315 attempts made a source edit, and no additional scored allocation was run here. Keep all results and limitations, no reroll. No claim of inability to repair this task under a competent uninterrupted Lightning session, nor any real-world Raw/RTK/Lean CLI/Lean MCP efficiency claim. 

The practical next gate is availability of a **reliable coding-capable model/agent session** that can finish at least one actual fix with external tests, before launching even a first comparative block. Do not spend another large campaign on interrupted or non-editing sessions. Any further model/route/harness choice or paid expenditure requires distinct owner authorization; no automatic fallback or quota workaround.

## Independent evidence

The separate secretless audit [51973747702](https://github.com/gustavomhss/HuGR-Lean/actions/runs/51973747702) downloaded all four immutable sanitized ZIPs, verified their exact bytes/SHA-256 and checked matching qualification, start and outcome copies, all four physical starts/results, three exact Nvidia usage receipts and the absent Lean start. Audit artifact [17921103980](https://github.com/gustavomhss/HuGR-Lean/actions/runs/51973747702/artifacts/17921103980) SHA-256 `c02ba358f5d76c5109214e6984b89836ec07703ffe1293869730a0948ab528ed`. [Versioned audit.json](results/audit.json) retains the sanitized call-level evidence, manifest, gate quota, output hashes and exact unknown usage. Original Actions artifacts expire March 2027; the report and audit remain versioned. No raw model responses, private reasoning, credential values, raw provider error body or transcripts retained. There is no source patch to preserve because none was made. [Protocol](protocol.md) remains the frozen prospective plan; live request now stopped.

Prior draft heads verified unchanged: #311 `9fa34a154b4771bcae4b0a8bbd0059212778d180`, #312 `85f84d2b37ac727b5ae1c227aff041800da0fd27`, #313 `3f72410e87924a5fd52792fc84cbce2d9a616cd1`, #314 `c7f66a5d2496427d72bbd810d4a25fc6f336fb60`, #315 `aa0fd1d5789b13bd69e9d3fe8ab9bb36033fed09`, #316 `07492a25b06e6a8f4427cdaa8c84e1349a98d9a6`. No merge, release, publication or production modification.
