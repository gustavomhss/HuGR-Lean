# W05 SQLite result rows and EXPLAIN — decision: HOLD

Decision after the fresh framed-CSV trial at 27889cd1afed81dba1ac0ac0909944a3ad2dcb08. Research is complete for the tested candidates, not product qualification. Retain the exact-recovery work and benchmark evidence for lead review in [PR #243](https://github.com/gustavomhss/HuGR-Lean/pull/243). The current native behavior must remain unchanged. No new command admission, activation, merge, release, or feature-ledger promotion follows from this packet.

## Evidence chain

| Evidence | Run | Result |
|---|---|---|
| Generic scalar result rows | R3 / R4 / R5 | R3: 108 observations, 48 eligible, 60.82% overall; independent/high-entropy identifier cohort 5.92%, below floor. Later variants did not qualify. HOLD. |
| Dense bytecode codec | [48333449491](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48333449491) | 52 archived observations, 40 eligible; B2 JSON 75.95%, B3 CSV 47.04%, combined 67.25% offline. |
| Selector and local recall | [48367030451](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48367030451), [48370703505](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48370703505) | 72 observations; 56 eligible. Isolated CLI report reduced 53/56 with exact local original recovery; 206,661 -> 70,230 tokens (66.02%). No installed native route or installed recall proof. |
| Dense utility | [48398452314](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48398452314) | 144 submitted; 82 text responses; output limit/reasoning confound; utility HOLD. |
| Sparse explicit-row display | [48409331601](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48409331601) | JSON 75.31%, CSV 42.81%, combined 65.52% offline. |
| Sparse utility and continuation | [48465776773](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48465776773), [48468385597](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48468385597) | 74/144 submitted, 71 text responses, 3 unknown-cost transport failures, 70 unsubmitted; USD 0 confirmed. 12 eligible matched pairs: 47/60 native vs 39/60 sparse correct; 97,870 -> 102,802 total provider tokens. INCOMPLETE; no qualification. |
| Conventional complete CSV projection (JSON source only) | [48473905902](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48473905902) | 72 observations; JSON eligible 144,416 -> 64,900 visible tokens (55.06%); CSV remains native. |
| Conventional projection utility and forensic audit | [48474490766](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48474490766), [48632496917](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48632496917) | 72/72 text and usage receipts, USD 0. Eligible strict accuracy 80/140 -> 135/140, factual diagnostic 136/140 -> 135/140, one factual regression. 264,949 -> 191,486 total tokens (27.73% observed reduction). FIRST_SCREEN_HOLD. |
| Framed projection, fresh shipping domain | [48639365139](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48639365139) | 92 observations, 20 fresh, 8 controls, zero errors. JSON 187,279 -> 86,128 visible tokens (54.01%); fresh JSON 42,863 -> 19,676 (54.10%). All five JSON corpus aggregates pass the 40% floor. |
| Fresh typed debugging utility | [48640200654](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48640200654) | 20/20 answers and usage receipts, USD 0, no transport failure or unknown cost. FRESH_FIRST_SCREEN_HOLD. |

Visible-output measurements include the full displayed legend, report and recall reference, not model-mediated recall or full task costs. Archived recovery tests are local; these are not installed-native proofs. Retain all original grades, including incomplete/failed runs; do not pool across task protocols, remove failed cohorts, or reinterpret historical types.

## Final fresh evidence (exact frozen protocol)

| Eligible JSON pairs (8) | Native | Framed |
|---|---:|---:|
| Correct questions | 29/32 | 31/32 |
| Fully correct tasks | 5/8 | 7/8 |
| Provider prompt tokens | 57,149 | 30,920 |
| Provider completion tokens | 33,166 | 62,422 |
| Provider total tokens | 90,315 | 93,342 |
| Matched regression count | — | 0 |

Observed eligible prompt reduction 45.90%; total tokens increased 3,027 (+3.35%). All ten pairs including controls: 35/38 -> 37/38 correct, 7/10 -> 9/10 fully correct, 92,843 -> 95,939 total tokens. Both preservation controls fully correct on both arms. Every miss was the control_flow question: native failed scan-gaps, depot-tree and two-stage-rank; framed failed depot-tree only. The same task failed on both arms. There is no evidence of a new representation-specific regression in this small fresh sample, and no proof of 100% mandatory accuracy or net savings. Different tasks and corpus prevent causal attribution of the change versus conventional CSV; do not average these trials into a single qualified result.

Evidence artifacts: fresh corpus 16451859515 (sha256:31dd242b93cd7dc80d8a007d371db0c007c8c30b5f8d1efef3f9c82e90c1d52d); prompts 16452971282 (sha256:f1554d1b33070bd880dbe8b6fbca95c4e933f10b7d1dc1d42533dde8d1073a81); key 16451984334 (sha256:4bebd4575b9af34ff0944aa5c62610143f3081faab61a3dff3ae1e20872faec4); fresh provider receipts 16453558554 (sha256:de5cf2e50737c92d49f4fad2893b6233e4b5d778c9270143dbe5e09ee8a22a7b); grades 16453258846 (sha256:30531a3710c920fc628be6f209e6a947b2c5767cfd692edd6cc6ce8d7086dd13). GitHub Actions artifacts are subject to retention; these IDs/digests and the committed scripts are evidence references, not a permanent copy of those archives.

## Stop conditions and handoff

- **Native CSV:** 36 eligible fresh+historical observations remain explicitly native/HOLD; 80,731 -> 80,731 visible tokens, 0% reduction. Combined JSON+CSV 268,010 -> 166,859 (37.74%), below 40% floor. Never publish JSON-only gains as qualification of the entire SQLite route.
- **Native JSON:** viable deterministic research candidate, above the offline floor, but insufficient utility and complete-task evidence. No promotion. Offline framing dropped the old corpus's conventional JSON savings by roughly one percentage point and did not prove reduced model reasoning consumption.
- **Gate:** frozen 40% minimum per predeclared compressible cohort, 70–90% target, 100% mandatory evidence and exact recovery, net-positive full task savings and actual supported native boundary still required. No per-model runtime switch, hints injected into harness prompts, new adapters, answer repair, or automatic model calls.
- **Research stop:** do not repeat these matrices or spend additional requests on minor encoding refinements. The next investigation must have a materially different mechanism and a prospectively fixed utility protocol, including measured recall and correction costs. A deterministic structured operation may be valuable outside this candidate, but must have its own independently qualified native evidence; don't change the denominator or misclassify a held route.
- **Ownership:** preserve #237 shared process-boundary files and #236 ledger ownership; keep this branch isolated. The lead may review the research work and decide whether to archive it or authorize a materially new candidate. No merge or release requested or performed.

Conclusion: significant technical progress, exact local recovery demonstrated, but **HOLD for effective coverage**. Prefer moving engineering effort to another meaningful W05 operation rather than chasing a perfect repeated model sample. 
