# Historical real-model audit — immutable HuGR-Lean 0.8.0

Reference: `624da70d48e601b9e602790db987ecf7e57284d3`, published package SHA-256 `e48a79524644f3f4957059f84884a6fc3a59a442e1d2fe7626b61384abdd9687`.

## Decisions that can be reused

1. Docker #189 is authentic native model-consumption evidence. Downloaded primary artifact, CRC checked, rescored all three final answers independently against producer output, and counted both assistant turns in every session. The published package produces the exact same consumed active Docker payload on deterministic replay. This closes the historical representation/IDs/header slice, **not** native delivery for the changed published startup path or task-economy acceptance.
2. #163 contains useful per-session historical aggregates and negative observations. Raw session exports, model call identities, answers, raw recall records and excluded-attempt token usage are absent from that commit and its associated package artifact. Recorded 11/12 versus 11/12 success cannot be independently rescored from those aggregates. This remains **PARCIAL for current 0.8.0 / historical INCONCLUSIVE**, and it cannot satisfy full-task cost including retry attempts.
3. No input-token-down/total-up pair appears among the 12 retained #163 pairs or the two descriptive Docker comparisons. There are three #163 total-token regressions, one Lean quality failure, and a Docker comparison with fewer tool bytes but greater total use. These are preserved; do not relabel tool bytes as provider input tokens.

## Docker: recovered raw proof

- [PR #189](https://github.com/gustavomhss/HuGR-Lean/pull/189); no conversation/review comments returned.
- Candidate `df7382864222cf09604b50511c9700d74f389965`, tree `24c85abc1c6b2e5c35035cc4ea3b163ef5194b85`; run [47470151847](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47470151847), attempt 1, SUCCESS, exact head confirmed from Actions API.
- [Primary artifact 15911845218](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47470151847/artifacts/15911845218): **996,919 bytes, 208 members**, SHA-256 `1e3a1202f3ce16ce97f5ace30ca4248c9cb2f730ea8177ab08e997b013d5ebed`, CRC valid.
- Included tarball `hugr-lean-0.7.0.tgz`: **262,400 bytes**, SHA-256 `f803ac2a694416fb8a850b497ee18afc12fb2d900ce066815274833165ae9515`.
- Official OpenCode **1.18.17**, source `02546dfc2e4515a4f90aaf9ceb3890df2ac2b479`, model `opencode/big-pickle`, Docker client/daemon **29.4.2**, Linux x86_64. Literal command `docker ps -a`, one producer execution and one bash tool call per phase. Three fresh sessions in off/on/off order.
- Answers contain exactly the seven correct column labels and all three producer-random IDs in observed order. Independently rescored **3/3**. Questions do not establish interpretation of status, ports, commands or operational decisions.

| Phase | Input including cache | Visible output | Reasoning | Generated total | Official total | Calls | Tool bytes |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Initial off | 16,152 | 98 | 120 | 218 | 16,370 | 2 | 660 |
| On | 16,162 | 98 | 86 | 184 | 16,346 | 2 | 474 |
| Disabled again | 16,144 | 98 | 30 | 128 | 16,272 | 2 | 668 |

Compared with initial off, on input is **+10**, total **−24 (−0.1466%)**. Compared with final off, on input is **+18**, total **+74 (+0.4548%)**, even though tool output falls 668→474 bytes. The native age labels vary between phases. No repetitions, balanced randomized design or economic acceptance margin were predeclared. Therefore **PARCIAL / economy INCONCLUSIVE**, not PASS.

The official `total` is checked separately in every assistant message. Count each `info.tokens` once; the matching `step-finish.tokens` repeats the same usage. The pinned [OpenCode getUsage implementation](https://github.com/anomalyco/opencode/blob/02546dfc2e4515a4f90aaf9ceb3890df2ac2b479/packages/opencode/src/session/session.ts) removes cache from exported `input` and removes reasoning from exported `output`. Therefore exported `input + cache.read + cache.write + output + reasoning` equals the provider total in all six calls. Provider output already including reasoning must not have it added again. The historical public-provider cost is zero in all six records; this says nothing about other providers.

### Published representation transfer

`replay-docker.mjs` ran both the historical tarball and exact published 0.8.0 installation on all six same-execution original Docker stdout captures. It compared both `filter` and `dockerPsTerminalReport`, for three admitted aliases. **18/18 renderer replays are byte-identical**. The single historical active harness payload is reproduced byte-for-byte, SHA-256 `8d0a84f57cb96cf17af246185782e6706fd27aff5df6038d582dc231b307aba1`.

Eight relevant packaged files are byte-identical: `dist/profiles/docker-ps.js`, `dist/cli/docker-ps.js`, `dist/core/index.js`, `dist/core/command.js`, `dist/core/normalize.js`, `dist/core/lines.js`, `dist/core/profile-selection.js`, `dist/cli/docker-context.js`. Full hashes are in `docker-replay-result.json`. Registry changes append Turbo; engine changes introduce a separate Turbo renderer, while Docker uses the same non-Turbo transform. Current startup, `runner`, `shell-relay`, `global-run` and foreground terminal files differ. Whole executable/native-delivery equivalence is **not** claimed. Alias replay on ps-a captures demonstrates presentation equivalence, not a real execution/model test of `docker ps` or `docker ps --all`.

## OpenCode #163: aggregates and missing primary records

- [PR #163](https://github.com/gustavomhss/HuGR-Lean/pull/163), candidate `6929a7fec5420a7424ab3a31f4a65a84831ef89a`, merge `0d590400fad5b38e6656caeb7bc002ff64b883ba`; no comments returned.
- [Frozen protocol](https://github.com/gustavomhss/HuGR-Lean/blob/6929a7fec5420a7424ab3a31f4a65a84831ef89a/docs/BENCHMARK_AB.md), [per-run aggregate](https://github.com/gustavomhss/HuGR-Lean/blob/6929a7fec5420a7424ab3a31f4a65a84831ef89a/bench/results/ab-0.4.0.json), [Lean effects](https://github.com/gustavomhss/HuGR-Lean/blob/6929a7fec5420a7424ab3a31f4a65a84831ef89a/bench/results/ab-0.4.0-lean-effect.json).
- Aggregate SHA-256 `12362de0293239b8d4bdb59bd6ad54e99ca00d5900a342e5d700f296519501ae`; effects SHA-256 `148c3a4402f68504a14c606c11aff3f0ef1709d35de39f2dcb4eb6186a06dc62`.
- Associated successful [CI 38433458044](https://github.com/gustavomhss/HuGR-Lean/actions/runs/38433458044) has four artifacts: package plus three candidate identity records. Jobs are build/test/package, not the local model campaign. Downloaded [package artifact 11833620097](https://github.com/gustavomhss/HuGR-Lean/actions/runs/38433458044/artifacts/11833620097), 333,081 bytes, SHA-256 `2ede4190ebd7bb5234bc7f0df33dd213dec172e7dfe3c25a54e6d74fe7e14f8c`, CRC valid. Its 191-member npm tarball contains no session exports or benchmark raw runs.

Model `openai/gpt-6-luna`, OpenCode 1.18.17, macOS x64, npm `hugr-lean@0.4.0` defaults; 24 valid sessions of planned 48. Seven excluded infrastructure attempts are described, including three that reached model sessions before ENOSPC. Their usage is not retained in the aggregate, and completed replacements record `retries: 0`; those zeroes must not erase the described failed attempts.

Recomputed **valid-session known subtotal**, using the recorded export-field semantics:

| Arm | Input incl cache | Visible output | Reasoning | Reconstructed total | Model calls | Offset reads | Recall |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Base | 2,213,388 | 15,614 | 4,050 | 2,233,052 | 137 | 24 | 0 |
| Lean | 1,756,617 | 15,633 | 2,732 | 1,774,982 | 150 | 32 | 0 |

Subtotal change **−20.5132%**, not a complete all-attempt campaign total, and not independently matched to raw provider receipts. Retained protocol's input confidence interval contains zero. No new confidence claim is inferred from this reconstruction.

| Negative retained pair | Base total | Lean total | Change | Recorded task success | Consequence |
| --- | ---: | ---: | ---: | --- | --- |
| CI log, r2 | 75,316 | 162,541 | +115.81% | both correct | 7→13 model calls; 0→2 offset reads; two Lean summaries |
| Large file, r1 | 72,350 | 198,142 | +173.87% | base correct, Lean failed | 7→16 calls; unsorted `__all__`; zero summaries but read line-number removal active |
| Large file, r3 | 114,343 | 193,037 | +68.82% | both correct | 10→16 calls; discarded prior ENOSPC attempts still uncounted |

The old report calls large-file failure a model ordering mistake, but no-summary does not mean no transformation: lossless read line-number removal was active. Causality is unproven; keep the observed quality regression and the relevant route. Input decreases but generated output grows in Rust, Vitest, Git r2 and control; their known total still decreases.

Source at #163 equals v0.4.0 for src/package/lock. Current summarize/adapter changed in `cde0b04681a91ddc630025a3317faa896cedd21c`: failure continuation handling, head/tail preservation, read caps, CR recovery, recall command text, automatic dispatch and input bounds. Raw historical observations are unavailable for replay, so executable/payload equivalence for those tasks is not established. No shell, read, webfetch, MCP, lossless, Cargo/Go/pytest/Vitest or GH-native PASS can be extended from that aggregate to current 0.8.0.

## Search coverage and exclusions

GitHub searches `usage is:merged`, `tokens is:merged`, `A/B is:merged`, `model is:merged` inspected repository PR results; full snapshots retained in `search-*.json`. Read bodies of #85, #129, #153, #160, #163, #166, #169, #171, #189, #190, and current documentation at the immutable base. Git history search across all fetched refs plus tags v0.4.0/v0.4.1/v0.5.0/v0.6.0/v0.7.0/v0.8.0 retained in `git-search.txt`.

Additional host proofs are useful but not inference utility: #153 automatic routes use local deterministic model; #169/#171 Goose use synthetic loopback responses; real-world utility native host checks use local HTTP/SSE mock; #190 Turbo uses a local test endpoint, and its large public build is offline replay. #160 recorded-session replay measures bytes only, with live recall costs explicitly unknown. #166 installed harness evidence concerns output/process integrity; it supplies no paired real-provider usage campaign in the inspected body.

Search hits #192/#202–214/#218 are research/inactive Kafka, request packing or guarded Git. Their model receipts cannot qualify active published profile routes without a separate executable/payload equivalence proof. #237/#246/#247 development implementations were not admitted. Other historical GH/kubectl investigations are assigned separately to avoid duplicate work. These are bounded search conclusions, not a claim that no other private/transient raw records can exist.

## Local deliverables for parent integration

`docker-recomputed.json`, `reconcile-docker.py`, `docker-replay-result.json`, `replay-docker.mjs`, `ab-163-recomputed.json`, original aggregate JSONs, original downloaded ZIPs, primary extracted Docker records, searched PR/query snapshots. All are under `audit-historical/`; no repository source file was changed and no model request was made by this audit.
