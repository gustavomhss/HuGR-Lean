# Reconciliation: Kubernetes v2 and GitHub Actions capture

Scope: HuGR-Lean source `624da70d48e601b9e602790db987ecf7e57284d3`, published `hugr-lean@0.8.0`, tarball SHA-256 `e48a79524644f3f4957059f84884a6fc3a59a442e1d2fe7626b61384abdd9687`. This audit changed no product source and made no model call. New offline replay and independent recalculation supplement the existing receipts.

## Findings that can close existing items

### Kubernetes Pod JSON v2: PASS for the bounded R2 question/configuration

Downloaded both complete historical model artifacts; ZIP sizes, SHA-256, CRC and unique paths were verified. Re-read **all 60 R1/R2 raw requests, raw responses, answers and trial results**. For each response, verified the response/request/answer hashes, unique generation ID, exact returned model, `finish_reason=stop`, exact original observation in the request, plan slot, and provider usage identity. Recomputed the frozen judge from the original PodList, with byte-identical judge code, and compared every dimension with the recorded result. Nothing was dropped.

| Campaign / task | Native correct | Lean correct | Native input → Lean input | Native output → Lean output | Native total → Lean total | Delta total |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| R2 cart, 5 pairs | 5/5 | 5/5 | 231,725 → 63,410 | 2,035 → 2,035 | 233,760 → 65,445 | −72.0033% |
| R2 dispatch, 5 pairs | 5/5 | 5/5 | 237,185 → 80,450 | 2,065 → 2,065 | 239,250 → 82,515 | −65.5110% |
| R2 combined, 10 pairs | 10/10 | 10/10 | 468,910 → 143,860 | 4,100 → 4,100 | 473,010 → 147,960 | **−68.7195%** |
| R1 cart, 5 pairs | 1/5 | 1/5 | 161,690 → 42,440 | 2,948 → 2,256 | 164,638 → 44,696 | Cost reduction does not establish task success |
| R1 inventory, 5 pairs | 0/5 | 0/5 | 215,225 → 62,535 | **2,655 → 3,030 (+14.1243%)** | 217,880 → 65,565 | Cost reduction does not establish task success |

Each campaign also contains ten Warning-only abstention controls: 10/10 correct. Warning-only input is not a competing complete readiness observation and is not pooled into native/Lean totals. R2 total including those controls is 630,485 tokens. All 30 R2 calls and all 30 R1 calls returned usage. Each trial is one provider call, with zero tools, zero recall and zero client retries; reported reasoning is zero. Cached input is a subcount already included in prompt tokens. In R2, native cache read is 350,720 and Lean cache read 65,760; neither is added again. Reported cost is zero. These are fresh conversation requests with provider-side cache reuse, not guaranteed cold-cache inference.

The original R1 strict failures remain failures. R2 deliberately clarified evidence ownership in the common question before execution; it is not a post-hoc regrade of R1. R1 most often had correct diagnosis but invalid source-evidence ownership. The exact common question matters to the pass. Do not treat lower token use on a wrong answer as successful completion. No R1/R2 pair has input down and total up; the explicit R1 inventory **output growth** above is still retained.

R2 original K3 speed gate remains **NOT_PASSED**: cart median HTTP plus rendering budget is about 6.09% slower; dispatch is about 22.91% faster. This audit does not replace the original combined speed criterion with the token result.

### Transfer to the published route is now verified offline

The old freeze list has **14/17** byte-identical files against v0.8.0, not 17/17: CLI index, package manifest and lockfile changed. The diff shows added GH recall dispatch, version 0.8.0 and test partition scripts. All v2 renderer, codec and v2 recovery files are unchanged.

To avoid relying only on that diff, executed the **installed published native admission and renderer** against all eight R1/R2 client/workload originals (v1.32.2 and v1.37.0). All eight outputs match the historical complete views byte-for-byte. Installed `hugr-lean recover kubectl-pods-json-v2` recovers every original under LF and CRLF transport: 8/8 each. `k8s-published-replay.json` records literal argument forms, original/view hashes and package identity.

The published-package native receipt from release run 48141524155, artifact **16205524946**, independently binds the exact tarball to real kubectl v1.37.0 and OpenCode 1.18.17/Bash. Its subsequent normal tool requests embed the same complete R2 views, with cart hash `c9bd3fcd0afe227595d12a4068645f19b868c10f0b3f33bf29118b5907f96bcb` and dispatch hash `4ffa30143d99ff29c4f38b71c6f973e3583b5e142293a2e66694b17c16c5444f`. Those hashes match both the historical provider requests and this installed replay. The native host receipt uses a local deterministic provider, zero external inference.

**Scope of the reusable pass:** same complete v2 views, R2 task/question, Nemotron 3 Ultra/Nvidia-only, temperature 0, reasoning disabled, 4,096 output cap, no tools or recalls. This is not evidence of whole-session token savings under OpenCode, other models, Zsh model interaction, or tasks that need recovery. Published host delivery and direct-HTTP semantic utility are two separately proven axes.

Primary links:

- [R2 raw run/artifact](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47842958783/artifacts/16071390979), ZIP SHA-256 `27b2227f355393dfc68a41526e6def15ee2da9744b27d3f0b8adfce827bc1260`, 2,599,173 bytes, 316 members.
- [R1 raw run/artifact](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47823492860/artifacts/16061551931), SHA-256 `639a0c36c75a54e14d96a981728d1b8a849bfc38c54d220d1ecab588b1b5da21`, 2,230,083 bytes, 270 members.
- [Published package native K8s artifact](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48141524155/artifacts/16205524946), SHA-256 `5e983a3d1aa871b060d8316c60965509181e28606d14c34cd10d4e28b5566550`.
- [Integration PR #195](https://github.com/gustavomhss/HuGR-Lean/pull/195), [release closeout #235](https://github.com/gustavomhss/HuGR-Lean/pull/235).

## GitHub Actions: historical model evidence is broader than the initial matrix, but no complete A/B

Read old #193 and #217 histories/comments, including model rejections and prompt interventions; downloaded five additional OpenHands archives and compared with six retained primary receipts in Git. `gh-existing-reconciled.json` indexes **11 distinct historical observations**. They use different prompts and package candidates; do not pool them as eleven statistical repetitions.

Three retained successful compact tasks expose aggregate provider counts derived by the pinned native transcript verifier:

| Candidate / receipt | Input | Output | Total | Disposition |
| --- | ---: | ---: | ---: | --- |
| 5fd4876, retained Git receipt | 41,528 | 469 | 41,997 | Historical compact task success only |
| 45aa445, artifact 16093688645 | 41,488 | 439 | 41,927 | Historical compact task success only |
| 28c54590, artifact 16119027703 | 41,652 | 526 | 42,178 | Historical native delivery + strict answer pass |

No native/off arm accompanies those tasks. Raw provider completion files were deliberately not uploaded; per-call usage and cache/reasoning subcounts cannot be independently recalculated from the bounded receipts. Failed observations consumed model calls but omitted usage and usually the raw answer. Those costs are unknown, never zero. Thus an all-attempt task-cost comparison cannot be reconstructed, and compact success alone cannot close economic utility.

Preserved negative observations include original receipt/digest confusion at ee9602d, wrong source-result body/line at 3a52f67, and duplicate command-anchor entries at 08a6adf5. The final 28c54590 prompt clarified command occurrence/order. Its success does not erase those failures. A single-arm model rejection establishes failed task completion in that trial, not causal degradation relative to Lean off.

Last successful OpenHands observation uses CLI 1.16.0, SDK 1.21.0, official tmux terminal, model `nvidia/nemotron-3.5-super-vl:free`, two completions and one terminal call. Exact original recovery is verified by the test harness; the model did **not** execute a recall, and must not be credited with recovered-answer utility. The independent oracle verified 38 displayed source rows, 26 excerpts and six jobs. The task reproduces literal commands, source lines, UNKNOWN STEP, receipt and digest. Its tarball is 0.7.0 with digest `d0d35466dc42d7a4a992a8c4ce863010a0a1c9a33fd7b7fa0cb32a27ea7886d5`, not the published 0.8.0 tarball.

Between 28c54590 and v0.8.0, the GH profile change is documentation-only and the terminal report function is unchanged; the new generic-shell route and shared activation/relay code did change. The original full native log was not retained publicly in that OpenHands artifact, so exact source/complete new-route replay cannot be manufactured from hashes. Keep the historical pass scoped to that observation and qualify the new shell route separately.

Primary links:

- [Last OpenHands raw bounded artifact](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47952779343/artifacts/16119027703), SHA-256 `6fd2d2a601b9e8f9424b14a9bace12d010d70fe58c03e4879107a23c0ad7823d`.
- [Earlier successful artifact](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47896703513/artifacts/16093688645), SHA-256 `6e89cdda8fa07b09b5565ca7b4562d1094dc99245a636a7eecc5a651671e7061`.
- [Command-anchor failure](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47939446079/artifacts/16113292597), SHA-256 `8525539d71683d28111a77df3119f4ea75e9a838f7eb9a13903b82ddbd1ea9f4`.
- [Source-evidence failure](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47907258706/artifacts/16098782813), SHA-256 `10608db8450d3bc05a5a9c29ba3a916247e5bc26b8bb9bdc2e82fee91c80e72e`.
- [Receipt failure](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47893491710/artifacts/16092048697), SHA-256 `7d49f84fab54518ad52e008033e20864932afa7f946ba6e0a47fc8961558ba9c`.

### Published generic capture has exact installation evidence

Downloaded [release artifact 16207832892](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48141524155/artifacts/16207832892), SHA-256 `ff73251e10dd1a9980f28739d8ce10acc8c5f2ffa8de6936d7f34b4d9c079bbb`. It binds the published tarball digest, 49 installed controls, both preservation mutations with exact restoration, and two real-source capture/recovery receipts. The original pinned jq output is 5,079,086 bytes, hash `fabeff3083b980433c39cfd3e75f8ba580972d4e53fdd40d0fb9939338e872b9`; each view is 8,629 bytes and each recall is exact.

Recomputed tokenizer reductions: explicit generic shell 2,034,193 → 3,293 local tokens (−99.8381%); global configured shell 2,034,193 → 3,289 (−99.8383%). Earlier #233 counts are a different archive/run; do not overwrite them or confuse either with provider billing. This final published-package artifact has **zero external model calls**. Delivery/preservation PASS; task quality and total provider economy remain a real gap.

## New semantic cases prepared without inference

`gap-cases.json` has six pre-exposure tasks: named GH log; UNKNOWN STEP GH log; failed-only log with explicit absent-sibling control; summarize shell, file-read and webfetch with needed facts outside the initial view. All payloads use installed 0.8.0 runtime. Originals range from 6,294 to 29,661 bytes. Expected facts come from the original generated sources, not from the compact view. Complete recovery suffixes, IDs and exact RawStore records are retained. Installed CLI recall was byte-exact for all six cases.

These are controlled semantic replays, not new native harness qualification. The summarize tasks intentionally require recovery and can reveal input savings followed by higher whole-task cost. The runner must count the actual recall tool response and every subsequent model call. `setup-recovery.mjs` restores exact records with required permissions after transport; use retained IDs and do not regenerate views after the protocol freezes.

## Search boundary and files

Consulted #195/#233/#235 bodies and discussions, #193/#217 histories and 35 #217 comments, original R1/R2 plans/question/usage/journal/raw trial data, v0.8.0 source diffs, nine downloaded evidence archives, R2/OpenHands/published K8s/published generic-capture CI job logs, and older Kubernetes describe/MCP/v1/v2 feasibility reports. Earlier describe campaigns use a different renderer and producer from active Pod JSON v2; their model counts are not transferred. V2 feasibility report before R1 explicitly made no model calls. Development-only structural Docker/Turbo and other inactive implementations are excluded.

Machine-readable audit files: `k8s-recomputed.json`, `k8s-published-replay.json`, `gh-existing-reconciled.json`, `artifact-verification.json`, and `ci-log-excerpts.json`. Reproduction code: `reconcile_k8s.py`, `replay_k8s.mjs`. New-case material: `gap-cases.json`, `gap-cases/`, `recovery/`, `recovery-manifest.json`, `prepare_gap_cases.mjs`, `setup-recovery.mjs`.
