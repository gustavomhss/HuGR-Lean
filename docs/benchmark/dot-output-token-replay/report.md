# Which context layer yields the smallest tool-output payload?

**Answer for this audited TAP cohort: RTK.** On the exact same 13 genuine captured command outputs, it emitted the smallest complete body in all 13 matched comparisons. Lean CLI and Lean MCP produced byte-identical output bodies for all 13; their small framed-count differences come from opaque record identifiers, not protocol overhead. This is a deterministic output-token proxy, not native Astra token usage or billing, and not a new agent benchmark or product KPI. Lean is a context/noise reducer, not a maximum-compression objective: the useful signal retained, recovery integrity and all downstream costs of finding and using information matter. A smaller view alone does not prove greater economic efficiency or information loss.

## Exact same-capture replay

13 captures from two real engineering tasks in #326: 4 opening captures (related passing regressions and real baseline failures), 9 actual candidate public-test attempts (all, including the failed intermediate CLI attempt). All are genuine Node/tsx TAP. For each, reapply Raw, RTK v1.4.0, Lean CLI and Lean MCP 0.16.2 to the **identical original bytes, command argv and exit code**. 52 matched replay views. 25 already-observed presentations (16 initial, 9 public) reproduced modulo actual opaque receipt identifiers. We verified artifact ZIP byte lengths and SHA-256, original raw/show identity, and package hashes. No test rerun, new model request, hidden test output, private conversation trace, or credentials beyond the GitHub Actions read-only artifact token.

Fixed public tokenizer `@dqbd/tiktoken@1.0.22`, `o200k_base`, package SHA-256 `67ae64fbbe889ff19b74d4e95a16da403b24aee6a506b74a9b84908a5d6f15a1`, Node 22.17.1. Each exact text body or framed message was encoded as one string (special-token spellings are ordinary text). First body page is capped at 6,000 UTF-8 bytes without splitting code points. Framed columns include a reconstructed common #326-style receipt/paging/count/exit header, not native MCP tool serialization or the exact platform prompt. Receipt IDs are legitimate generated IDs; bytes and tokens can vary slightly across independent replay of an ID.

| Arm | Full body proxy tokens | Reduction vs Raw | First body page | Framed first page | Reduction vs Raw | Framed full | Transformed | Exact native recovery proven |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| raw | 17,406 | 0.00% | 15,700 | 16,294 | 0.00% | 17,988 | 0/13 | 0/13 |
| rtk | 601 | 96.55% | 601 | 1,189 | 92.70% | 1,189 | 13/13 | 3/13 |
| lean-cli | 3,476 | 80.03% | 3,044 | 3,801 | 76.67% | 4,231 | 10/13 | 10/13 |
| lean-mcp | 3,476 | 80.03% | 3,044 | 3,789 | 76.75% | 4,219 | 10/13 | 10/13 |

RTK body was 601 proxy tokens versus Lean 3,476, a **82.71% smaller RTK payload**; with uniform framing and first-page limit, RTK 1,189 versus Lean CLI 3,801 and MCP 3,789. Both Lean arms compress 10/13; all 10 transformed captures have verified native full recovery. RTK compressed all 13; native receipt issued on 3/13 (each exact verified), no receipt observed on the 10 passing captures. The common broker still has exact original raw bytes for every arm. No forced or observed model recall added to these counts.

| Cohort | Matched captures | Raw full | RTK full | Lean CLI full | Lean MCP full |
|---|---:|---:|---:|---:|---:|
| initial | 4 | 3,485 | 203 | 773 | 773 |
| public | 9 | 13,921 | 398 | 2,703 | 2,703 |
| pass | 10 | 14,860 | 420 | 930 | 930 |
| fail | 3 | 2,546 | 181 | 2,546 | 2,546 |

RTK removed more body content on passing TAP (420 vs Lean 930, Raw 14,860) and failed TAP (181 vs Lean and Raw 2,546). Lean conservatively passed through all three failed captures unchanged; RTK emitted summaries with exact native recall on those three. On the ten passing captures Lean generated verified native receipts; RTK did not in this particular command/replay path. That is a measurable product tradeoff, not a claim of absent RTK recovery universally. No forced recall in this exercise. If all shortened reports were later read in full via generic raw access, extra raw payload would need to be counted separately; replay does not presume an agent requests it.

| Task | Matched captures | Raw full | RTK full | Lean CLI full | Lean MCP full |
|---|---:|---:|---:|---:|---:|
| lean-tap-admission | 6 | 6,329 | 270 | 945 | 945 |
| lean-event-occurrence | 7 | 11,077 | 331 | 2,531 | 2,531 |

All original initial observed views (not newly generated receipts) produce body sums Raw 3,485, RTK 203, both Lean 773; reconstructed framed first-page sums Raw 3,445, RTK 393, both Lean 982. Thus the controlled opening result is not an artifact of rerendering. The nine public results are included in the fully matched replay rather than naively comparing their originally assigned arms, since number of attempts and observed outputs vary.

## Separate engineering-agent economy evidence (#326)

Two real tasks, all four arms solved both externally; eight attempts total, no reroll. Reconstructed UTF-8 bytes of actual solver/reviewer prompts and broker responses (including failed attempts, not tokenizer counts):
 
| Arm | Solver bytes | Lucy bytes | Sum | Bytes per complete fix |
|---|---:|---:|---:|---:|
| Raw | 47,457 | 44,584 | 92,041 | 46,020.5 |
| RTK | 17,226 | 42,356 | 59,582 | 29,791 |
| Lean CLI | 28,687 | 50,658 | 79,345 | 39,672.5 |
| Lean MCP | 23,918 | 19,093 | 43,011 | 21,505.5 |

This partition uses measured reviewer start prompt + reviewer source-read responses (review result goes back to solver, no other reviewer output/recall requests). The smallest solver-only traffic is RTK; the lowest observed end-to-end traffic with Lucy is Lean MCP. **This is not a causal comparison of adapter overhead.** Lucy and solver chose different generic reads; CLI had an extra failed test; known manual relay discrepancies were recorded in #326. The native Dot API does not expose total per-turn tokens or billing and those full message texts were not persisted for exact offline tokenization. A deterministic body proxy cannot convert these bytes into total native tokens. Neither the actual relative bill nor broader economic superiority is established.

## Interpretation

For a tool layer that merely returns TAP reports in this measured cohort, RTK was the cheapest payload proxy. Lean gives exact recoverability on shortened passing reports and preserves original failures; both Lean interfaces return identical bodies. Deciding which is cheaper for an engineering agent requires measuring all actually delivered prompts, reads, edits/test outputs, receipts/retrieval, review, and failed attempts, divided by complete external test-verified fixes. Holding the context layer as sole treatment and separating solver and Lucy matters; do not infer native model price from any proxy or conflate direct payload savings with total work cost.

Only two TypeScript tasks, one output format (Node TAP), and repeated related test captures are represented. 13 captures are not 13 independent task outcomes. This study has zero additional model inference and cannot establish model performance, generalized token savings for other output formats, or intrinsic CLI/MCP API schema/transport costs. For future real comparisons, mechanically count each exact delivered broker message with this pinned tokenizer; preregister representative task and format blocks, include all failed attempts, and use external fix success as quality guardrail. Native per-call input/output usage would supersede the proxy only if supported and authorized.

## Reproducibility

- [#326 final report](https://github.com/gustavomhss/HuGR-Lean/blob/3d54afe06f101d6a9d34025d79c89d50856373c3/docs/benchmark/dot-initial-context/report.md) and its [CI audit](https://github.com/gustavomhss/HuGR-Lean/actions/runs/52015406338).
- [Tokenizer pin](https://github.com/gustavomhss/HuGR-Lean/actions/runs/52029786257).
- [Exact matched replay](https://github.com/gustavomhss/HuGR-Lean/actions/runs/52029999485): 11 output-bearing original ZIPs verified, 13 captures, 52 matched views, 25 observed views, no external inference. Sanitized numeric result artifact ID 17943952710, digest sha256:885c09f90d3502eb38c6db6af645d231e61daa39e0daf1d907b3e04207caf9c6. Original capture artifacts expire 2027-03-26, exact timestamps in #326 manifest; this study does not preserve raw output archives beyond original retention. Report, numeric JSON/CSV, package pins, code and checksums are versioned. Prior studies untouched, new PR remains draft, no merge/release/product change.
