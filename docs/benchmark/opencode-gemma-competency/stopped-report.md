# Gemma 4 31B + OpenCode backup competency pilot — stopped before model response

[Draft #319](https://github.com/gustavomhss/HuGR-Lean/pull/319) is the second prospectively authorized separate candidate after Flint #318. No scored allocation or product comparison. Earlier studies and product remain untouched. Request is stopped and not eligible for rerun.

## Same-run secretless qualification

The same public historical #164 task, source-only reference, discriminating oracle and native OpenCode 1.18.17 Build/Lean CLI 0.16.2 instrument qualified. Baseline 12/13 public, 2/12 hidden; reference 13/13 and 12/12 plus typecheck. Both deterministic host arms actually completed native edit and bash, and the output hash appeared in the subsequent mock model request. Raw 3,083 bytes unchanged; Lean CLI **3,084 →187 bytes (93.94% reduction including receipt)**, verified complete raw recovery. No external model inference in these controls. The test instrument is functional, not a proof of model engineering competence.

## Real attempt

[Run 51990063403](https://github.com/gustavomhss/HuGR-Lean/actions/runs/51990063403), request-only head `9db2807997fee25ecba8aac4b58d60422f844dcd`. At 18:33 UTC the authenticated gate verified **94/1,000 daily free requests remaining**, fixed `google/gemma-4-31b-it:free` provider Google AI Studio, endpoint `google/gemma-4-31b-it-20260402:free`, 262K context, tools/auto supported, zero prompt/completion prices and 100% reported uptime in all three recent windows.

The first physical POST returned **HTTP 429 identified upstream Google AI Studio rate limit**, 226ms. No model message or usage returned. This was not exhaustion of the shared daily quota. Raw stopped after 2.683s wall time, zero tool calls, zero edits, zero files changed. Zero local retries/additional outbound calls; one unknown usage due to refusal, no known cost; the gate enforced zero price. Conditional Lean trial never started. Gemma coding capability was not measured, not disproven.

## Consequence

The two genuinely distinct providers Decart/GLM #316 and Google AI Studio/Gemma #319 returned 429 despite authenticated available quota and public route health. Nvidia Lightning #317 and Recursive Flint #318 each gave three real tool-call replies but timed out on the fourth request with identical large read results. None completed a repair. The common non-streaming transport deadline is worth examining using proper SSE progress and strict terminal-usage validation before any further coding configuration. Do not pool these outcomes, reroll, or launch a scored benchmark. A meaningful comparison requires actual competent model repair with external tests. No paid inference, alternate account or quota workaround authorized.

## Evidence

Independent secretless audit [51990751679](https://github.com/gustavomhss/HuGR-Lean/actions/runs/51990751679) downloaded all four immutable artifacts, verified ZIP digests/bytes and exact qualification/start/outcome copies, one physical attempt and absent Lean start. Artifact [17928123816](https://github.com/gustavomhss/HuGR-Lean/actions/runs/51990751679/artifacts/17928123816), SHA-256 `7d68388005b2dd0b99cb1bd2c8422207bf1f1608703997574092d271b1a518ad`. Durable [audit.json](results/audit.json) contains sanitized receipt and manifest; original ZIPs expire March 2027. No raw replies, private reasoning, credentials or raw error body persisted. No candidate source patch was produced. No merge, release, publication or product changes.
