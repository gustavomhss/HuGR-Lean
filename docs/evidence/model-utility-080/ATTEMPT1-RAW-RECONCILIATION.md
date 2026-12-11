# Attempt 1 — independent primary-receipt reconciliation

Scope: frozen 62-case corpus, 3 planned repetitions, exact published HuGR-Lean 0.8.0 package, frozen-observation-080-v1. This is semantic replay on Nvidia Nemotron through OpenRouter; it does not establish native-host activation or total native-session economy.

Raw input: `lean080-run1/execution`. Read requests, raw responses, receipts, task summaries and saved answers/grades. Recomputed counts from raw usage and independently parsed answers against the frozen RAW-derived expected objects; no model calls or oracle edits.

## Attempt accounting

23 request attempts, 22 received generation IDs, 20 complete tasks forming 10 complete repetition-1 pairs. The next task (`auto-cli-ps`, native, repetition 1) received HTTP 502 without usage. Known subtotal is **7,686 input + 1,147 output = 8,833 tokens**. The 502 attempt has **unknown usage**, never zero. No duplicate generation ID. No request/response hash, model/provider identity, configuration, task summary or saved-grade inconsistency in the 20 completed tasks. All known reasoning/cache subcounts are zero in these raw provider receipts.

The campaign’s 351 as-yet-unattempted task slots are separate from the 502 attempt. None is treated as measured zero consumption. A future continuation must retain this attempt and distinguish new unexposed slots from retries.

## Structured events: confirmed quality failure and input-down/total-up example

The raw source has four event occurrences, including an identical repeated event. Native answered all four references and timestamps correctly in one call. Lean answered three occurrences in every one of its three calls: `[node-7,node-8,node-7]` instead of `[node-7,node-7,node-8,node-7]`, with the corresponding repeated timestamp missing. The first message string remained correct. The strict grader’s failure is reproduced independently; it is not JSON formatting noise.

The compact view replaces the second identical occurrence with a standalone `=` line. The observed answers count the three explicitly expanded event rows and omit that repeated occurrence. This locates the visible discrepancy without claiming a general causal result beyond this task/model/harness.

- Observation UTF-8 bytes: 1,011 → 331 (−67.260%).
- First-call input: 459 → 306 (−33.333%).
- Native complete task: 459 input + 87 output = **546 total**, 1 call, no recall/retry, correct.
- Lean attempted task: 1,281 input + 216 output = **1,497 total**, 3 calls, no recall, 2 generic answer retries, still incorrect at the declared limit.
- Lean calls: 306+72=378; 427+72=499; 548+72=620.
- Cumulative input increased 179.085%; output increased 148.276%; total increased **174.176% (+951 tokens)**.

This satisfies **firstInputDownTotalUp**, and **observationBytesDownTotalUp**. It does **not** satisfy cumulativeInputDownTotalUp. Its case status is already **FAIL de qualidade**, because a complete paired native task succeeds while Lean remains wrong. It is not an economic PASS even though its initial payload/input is smaller.

## Complete repetition-1 pairs

No one-repetition success can be promoted to the predeclared 3-pair PASS. Remaining case-level statuses are BLOQUEADO/PARCIAL pending complete execution.

| Case | Native input/output/total | Lean input/output/total | Correct native/Lean | Total delta |
| --- | ---: | ---: | --- | ---: |
| structured-json | 216/41/257 | 205/41/246 | True/True | -4.280% |
| structured-table | 227/52/279 | 196/52/248 | True/True | -11.111% |
| structured-progress | 340/51/391 | 269/51/320 | True/True | -18.159% |
| structured-processes | 216/24/240 | 185/24/209 | True/True | -12.917% |
| structured-files | 240/38/278 | 215/38/253 | True/True | -8.993% |
| structured-windows | 231/47/278 | 210/47/257 | True/True | -7.554% |
| structured-events | 459/87/546 | 1281/216/1497 | True/False | +174.176% |
| structured-accessibility | 597/68/665 | 473/68/541 | True/True | -18.647% |
| structured-accessibility-properties | 580/33/613 | 401/33/434 | True/True | -29.201% |
| structured-accessibility-scope | 597/68/665 | 548/68/616 | True/True | -7.368% |

Machine-readable details: `run1-reconciled/{calls,tasks,pairs,cases,summary}.json`. Frozen cases SHA256: `2b0e25a65fdb4e096a7a6a5735fcb4c7d05872870578f936f185c8f69ef67a67`. Plan SHA256: `dd7e2f377b87669f87ffe5af07c490272d096bba50754d1234162167ccf648d1`. Optional frozen executor hash check passed.
