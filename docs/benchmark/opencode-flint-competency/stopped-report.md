# Flint 1.1 + OpenCode competency pilot — stopped at fourth physical POST

[Draft #318](https://github.com/gustavomhss/HuGR-Lean/pull/318) is the first of two prospectively authorized independent new candidates, after #316 and #317. No scored allocation, no verified repair, no product comparison. Earlier drafts and product remain unchanged. The live request is stopped, never to be rerun.

## Instrument and oracle

Same real historical #164 read-cap defect, byte-identical public/hidden tests, fixed base and source-only reference, OpenCode 1.18.17 Build native tools, Lean CLI 0.16.2, isolated agent and trusted $0 gateway as preceding competency pilots. Original snapshot passed 12/13 public and 2/12 hidden; reference passed 13/13 and 12/12, plus typecheck. The actual secretless mock exercised native edit and bash once per arm; Raw 3,085 bytes unchanged, Lean CLI **3,085 →187 bytes (93.94% reduction including receipt)** with raw recovery verified byte-for-byte and the shown output hash in the next actual model request. This is a qualification of the instrument, not model engineering competence.

## Live attempt

[Run 51988983187](https://github.com/gustavomhss/HuGR-Lean/actions/runs/51988983187), request-only head `3aab43e323dc33563e27a0f8a6361436d309491e`. Authenticated gate: **98/1,000 free requests remaining**, fixed `recursive/flint-v1.1:free`, Recursive BF16 `recursive/flint-v1.1-20261202:free`, 262,144 context and $0 pricing, 100% reported uptime 5/30 minutes, 87.92% over one day. Native unforced auto tool selection, no explicit forced tool choice. Raw start persisted before inference.

| Physical POST | Result | Tool requests | Prompt tokens | Completion tokens | Provider time |
|---|---|---|---:|---:|---:|
| 1 | $0 verified Recursive reply | bash ×2 | 5,679 | 49 | 4,744ms |
| 2 | $0 verified Recursive reply | bash ×1 | 6,744 | 37 | 1,897ms |
| 3 | $0 verified Recursive reply | read ×3 | 6,822 | 50 | 2,379ms |
| 4 | TimeoutError; no HTTP/usage returned | Unknown | Unknown | Unknown | 150,019ms |

Six actual native tool completions (three bash/three read), zero edit calls and zero changed files. No successful required public test command observed. Total known **19,245 prompt + 136 completion =19,381 tokens**, reported $0 for three successful calls; fourth usage unknown (not imputed). Session wall time 167.596s. The SDK received a permanent local error and made zero additional retries/refusals; exactly four physical outbound POSTs. No fallback or paid route; Lean conditional arm never initiated.

The material finding is the repeated timeout: the fourth Flint request includes the **same three read results (13,142, 13,025 and 914 bytes, identical hashes)** as the fourth interrupted Nvidia Lightning request in #317. The fixed non-streaming transport has a 150-second total deadline. Neither endpoint returned a usable HTTP response or diagnosis. This common pattern is a reason to investigate long-generation versus transport behavior, NOT evidence that either model cannot repair the task or that Lean is faulty. No context-overflow or daily-quota diagnosis is established. Do not reroll the attempt. The separately authorized Gemma backup is an independent candidate, not a fallback or pooling of these observations.

## Evidence

Independent audit [51989964891](https://github.com/gustavomhss/HuGR-Lean/actions/runs/51989964891) retrieved all four immutable sanitized ZIPs, verified sizes and SHA-256, exact start/outcome/qualification copies, all four physical calls, three verified Recursive usage records and no Lean start. Audit artifact [17927308963](https://github.com/gustavomhss/HuGR-Lean/actions/runs/51989964891/artifacts/17927308963), SHA-256 `551128b98959e420741e6647f848cfcfb83093ca33c82f5e1a6f1e0ee05cba0d`. [audit.json](results/audit.json) is the durable sanitized evidence including call-level hashes and artifact identities; original ZIPs expire March 2027. No raw model responses, private reasoning, credentials or raw provider error bodies retained. No candidate patch. No merge/release/product change. A scored comparison requires genuine externally test-verified repair competence first.
