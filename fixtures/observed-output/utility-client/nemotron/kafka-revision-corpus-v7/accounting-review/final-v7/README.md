# Protocol 7 accounting and retention audit

This is an offline, read-only reconciliation of the completed Kafka revision campaign. It does not grade answers, change results, call OpenCode or a provider, read credentials, or qualify promotion.

The original report remains byte-identical, SHA-256 `7c89380f9add1174882bf4e22ed6724e3a4fd05e1cfca0b1da55734eb254a675`. The frozen manifest is `9303c025ee4ea82ae450d28ee90e01bfcee0b4eb11d973015406e90d182a841d`.

## Accounting

| Measure | Observed result |
| --- | ---: |
| Physical sessions attempted | 18 |
| Distinct native session IDs | 18 |
| Structurally successful observations | 17 |
| SDK leaf attempts / outer spans | 18 / 18 |
| Native retries | 0 |
| Inclusive input tokens observed | 15,892 |
| Inclusive output tokens observed | 4,956 |
| Total tokens observed in all SDK leaves | 20,848 |
| Accepted primary subtotal from the 17 complete trials | 20,341 |
| Tokens observed in the remaining, unqualified trial | 507 |
| Accepted primary total for the full campaign | Unknown |
| SDK-delivered monetary cost reported across all attempts | 0 |
| Raw provider HTTP request count | Unknown |

The 24 logical cells refer to 18 physical sessions. Six task cells reuse this round's native session for the same case and trial. Their tokens are counted in that condition's comparison total, without counting them again as physical spend.

| Logical condition | Cells | Accepted primary tokens |
| --- | ---: | ---: |
| Native | 8 | 10,975 |
| Candidate | 8 | Unknown; known subtotal 7,974 |
| Task workflow | 8 | 7,519 |

No reduction percentage is filled in for the incomplete candidate condition. Inclusive input and output are summed once per SDK leaf; outer span usage and cache/reasoning details are not added again.

## Last session

`kafka-no-gain-candidate-2` completed the attached CLI with exit 0, retained the read-only export, and reached the evidence barrier at `2026-12-05T21:43:52.813Z`. One leaf and its outer span closed normally. The leaf reports 363 input + 144 output = 507 tokens, finish reason `stop`, and monetary cost 0. Native SSE and export agree, and the final SSE frame is complete.

Cleanup then exceeded the configured 1,500 ms SIGTERM grace. The backend receipt records `forced: true`, `signal: SIGKILL`, and closure at `21:43:54.351Z`, 1,538 ms after intentional close began. The SSE transport ended with `TypeError: terminated`, cause `UND_ERR_SOCKET`. Its complete frame alone was insufficient: the frozen guard also requires a normal owner cleanup receipt.

That guard correctly left the session primary total unknown. Its failure callback aborts the observer, which accounts for the additional `native session interrupted` problem. This happened in final cleanup, so an absent `result.error` does not indicate success. Both process timeout flags are false, telemetry errors and access blocks are empty, and there is no quota evidence. The captures do not establish why the native backend failed to exit within the SIGTERM grace.

## Native observation and retention

The audit hashes all 312 emitted capture files, totaling 2,105,602 bytes, before and after reconciliation. It does not traverse the runtime directory. All 657,642 raw SSE bytes decode to the same 2,544 events as the NDJSON, in the original arrival order. All native/export ledgers are complete. Final offline analysis reproduces every retained result, including the unknown last trial, and regenerates the original aggregate report exactly.

Each literal attached CLI stdout contains only one `step_start` event (250 bytes). It is retained separately and agrees with the corresponding native part. A complete CLI answer transcript is not claimed: full observation comes from native SSE, the separately obtained export, and SDK spans. No CLI events are synthesized.

## Deliverables

- `ACCOUNTING-RECEIPT.json`: compact findings, hashes, reuse mapping and cleanup diagnosis.
- `audit.json`: per-session accounting, process receipts and comparisons, with response text replaced by hashes and byte lengths.
- `retention-manifest.json`: hashes and sizes of the 312 original files.
- `physical.csv`: 18 physical session rows.
- `logical.csv`: 24 comparison rows; six point to reused native sessions.
- `attempts.csv`: all 18 observed SDK leaf attempts, including the unqualified final one.
- `SHA256.json`: hashes and sizes of the five detailed audit products.

Both session CSVs use the requested schema. A blank `primary_tokens` means unknown. Observed input/output and reported monetary cost remain present for the unqualified trial. The attempt CSV preserves its 507 observed tokens without promoting them to an accepted session total.

The standalone script `../audit-campaign.mjs` validates the frozen helper hashes before importing their pure analysis functions. It was executed with `--campaign /workspace/scratch/4a5060ca59f0/kafka-revision-corpus-v7 --out /workspace/scratch/4a5060ca59f0/kafka-revision-accounting-audit/final-v7`. Repeating the read-only audit requires a fresh output directory under the same audit folder.
