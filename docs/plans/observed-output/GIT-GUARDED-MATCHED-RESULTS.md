# Guarded Git matched replay — terminal research disposition (2026-12-07)

**PASS for the controlled matched replay; production activation remains false.**
The approved plan is `e02aa33eb63a2c1fe866acf6ca059b1af678106ffa7bb53bc348477c0733a387`.
This closes the bounded research campaign, not a universal production release.

## Actual paired results

| Arm | Receipts | Input tokens | Output tokens | Total tokens | Exact facts | Strict answers |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Native | 9/9 | 352436 | 5226 | 357662 | 144/144 | 9/9 |
| Pack | 9/9 | 95298 | 5226 | 100524 | 144/144 | 9/9 |

Total-token reduction = 100 × (1 − 100524 / 357662) = **71.89413468582069%**.
Saved 257138 tokens. All nine corresponding answers are textually identical.
All 18 unique NVIDIA receipts report zero cost; no retries or replacement slots.
Cached prompt tokens (included in input totals): Native 197280; Pack 61376.
No paid cost-saving or latency claim. The earlier 65.35% local input estimate and
63.53% frozen wire-byte reduction are separate measurements, not the live result.

## Scope and acceptance

Real OpenCode 1.18.17 native Git captures, synthetic generated repository, nine
fixed history stages, paired Native/Pack requests with symmetric occurrence labels,
identical question, no tools called by the replay model. Model:
`nvidia/nemotron-3-ultra-550b-a55b:free`, NVIDIA only, no fallback.
This is not a natural autonomous model loop, representative customer workload,
or proof of performance for other models and tasks.

Owner explicitly authorized the 18 bodies and destination in
[authorization record](https://github.com/gustavomhss/HuGR-Lean/pull/214#issuecomment-7495645185)
and approved lead review instead of independent agents in
[review exception](https://github.com/gustavomhss/HuGR-Lean/pull/214#issuecomment-7496289708).
Lead review PASS; independent agent review NOT_PERFORMED. A separate deterministic
Python inspection verified hashes and unique raw receipts, original Git-row-derived
truth, strict JSON and exact answer equality; no claim of independent reviewer identity.
[Terminal review](https://github.com/gustavomhss/HuGR-Lean/pull/214#issuecomment-7496724771).

## Provenance and durable original archives

All archives below are stored unchanged under
`fixtures/observed-output/git-guarded-matched/20261207/`.
The historical initial plan was never dispatched; corrected plan supersedes it.
The live execution workflow and changed lead-exception runner are archived as
text snapshots only, not installed as active workflows.

| Archive | Workflow run | Artifact ID | SHA-256 |
| --- | --- | --- | --- |
| initial-plan.zip | [47907854639](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47907854639) | 16098293485 | 671dc7f32a998686717db55878b50f4614636d33373998f6f5bb3c7a9d2b2ff9 |
| corrected-plan.zip | [47911919363](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47911919363) | 16099764224 | 6b716903cf999d821214a363692f5ab742ff5e234b0aa82774025dceb9cdb2bb |
| initial-fixture.zip | [47915647267](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47915647267) | 16102947514 | 0359e0bd31cdbf593be2937355f1336d127c6d5c38e08eb7d03e6acf48fbe571 |
| qualified-fixture.zip | [47919469064](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47919469064) | 16103523218 | b1371e09cdcf8dae1e4209d10526fca9cd4a77b265d377a468979884b3ec9c85 |
| actual-live.zip | [47920616636](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47920616636) | 16106215162 | f0ac1fc67b503262cc148f4cf79eb2f71386ee0c1817dde85f494cbbe0d8c38f |

Frozen corrected source: `450010bd8ed9778a9b6cab94cdb03b1edf35c303`.
Qualified fixture/audit source: `72c21b65ff64c5ac82d86969222267c221db8bf5`.
Single live launch source: `44d1cf8b7fbbafa636e3d846978934404f42142b`.

No previous STOP/HOLD result was rewritten. No further inference or optimization
is requested for this campaign. Research evidence was integrated in [PR #218](https://github.com/gustavomhss/HuGR-Lean/pull/218), merge `e89aa0802033b036be73824b89c139dc35fe47c0` on `delivery/github-ready`, after [exact-head offline CI](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47924208077). Delivered-tree comparison found zero differences from the tested candidate. Default behavior, production registry, dependencies and release remain unchanged. See the [feature ledger](../../FEATURES.md) for current product/research status.
