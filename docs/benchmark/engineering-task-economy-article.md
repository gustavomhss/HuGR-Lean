# The cheapest output isn't necessarily the cheapest fix

*Benchmarking noise reduction, information preservation and engineering-agent economy.*

**Disclosure:** The author is affiliated with HuGR Lean. This article was drafted with AI assistance (native Dot Astra) from the project's own benchmark records and independent deterministic test evidence. It is not an independent product endorsement. The results are exploratory.

## Abstract

We evaluated unmodified tool output, RTK, HuGR Lean CLI and HuGR Lean MCP through genuine engineering tasks, independent test verification and deterministic replay of historical tool observations. All four approaches repaired both bugs in a matched two-task experiment. Lean MCP exhibited the lowest observed total context-transfer volume, while RTK produced the smallest individual test-output payloads. Recovery-aware replay demonstrated that retrieving omitted diagnostic information can erase or reverse RTK's initial advantage. These findings characterize an information-preservation versus economy trade-off. They do not establish universal product superiority, actual model-token consumption or billed cost per successful repair.

## 1. What should a context-management benchmark measure?

Suppose two tools process the same test report. One returns 100 tokens; the other returns 400. By an output-size benchmark, the first wins. But if the smaller result omits information the agent subsequently needs, the agent might retrieve the original report, search another file, repeat a command or make an unsuccessful edit. Every additional operation has an economic cost.

HuGR Lean's premise is **total context consumption per verified task**, including searches, failed attempts, retries, recovery and review. It reduces noise rather than maximizing compression.

## 2. Experimental design

We compared four approaches:

- **Raw:** unmodified public test output.
- **RTK v1.4.0:** actual test-output presentation and recovery.
- **Lean CLI v0.16.2:** Lean's command-line presentation and recall.
- **Lean MCP v0.16.2:** Lean's presentation with verified MCP-based recall.

The live experiments used independent native Dot Astra solvers, with read-only Lucy reviewers. Tasks used pinned historical source snapshots, common action budgets and external acceptance tests. Successful repairs required an actual source change, complete expected public and held-out test results, and passing typecheck.

Only public test-output presentation was treated. Ordinary source reads remained unchanged. The real adapters executed in deterministic GitHub-hosted runners, with results relayed through a common text broker. This is not a measurement of native CLI-versus-MCP integration or schema overhead inside Dot.

We separated the investigation into four evidence levels:

1. **Live tasks:** actual repairs and reconstructed incoming context bytes.
2. **Identical-output replay:** token-proxy counts on the same captured tool output.
3. **Historical reconstruction:** tokenization of recoverable portions of completed exchanges.
4. **Conditional recovery replay:** fixed-task sequences under alternative retrieval requirements.

A replay cannot establish how an autonomous agent would have behaved under a treatment it never received.

## 3. What happened on real engineering tasks?

The principal matched experiment involved two genuine historical Lean bugs:

- R04: a TAP admission policy incorrectly summarized a mixed-failure report despite marginal savings.
- R05: a structured-event renderer failed to preserve complete repeated rows and their individual evidence spans.

Each approach independently attempted both repairs. All eight attempts produced complete fixes. Every R04 candidate passed 21/21 public and 78/78 external hidden tests; every R05 candidate passed 33/33 and 40/40. All eight passed typecheck.

### Table 1. Observed reconstructed context transferred

| Approach | TAP task (bytes) | Events task (bytes) | Verified fixes | Bytes per fix |
| --- | ---: | ---: | ---: | ---: |
| Raw | 63,984 | 28,057 | 2/2 | 46,020.5 |
| RTK | 33,921 | 25,661 | 2/2 | 29,791 |
| Lean CLI | 44,009 | 35,336 | 2/2 | 39,672.5 |
| Lean MCP | 32,478 | 10,533 | 2/2 | 21,505.5 |

Lean MCP exhibited 27.8% fewer total reconstructed bytes per verified fix than RTK and 53.3% fewer than Raw in these two tasks.

However, RTK consumed fewer solver-only bytes than Lean MCP: 17,226 versus 23,918. Their reviewer traffic was 42,356 versus 19,093 bytes, respectively. Different review scope and source-reading decisions materially influenced the total. Lean CLI also made an additional public-test attempt after an intermediate edit failed.

These results do not establish inherent MCP efficiency.

An earlier experiment involving a JSON reference-label collision produced three successful repairs and one unsuccessful Raw attempt. The Raw agent encountered a native `max_output_tokens` error before editing. Its initial prompt and first two source read responses were byte-identical to those of the Lean arms. The interruption preceded any difference in Raw versus Lean treatment, so it cannot establish a Lean reliability advantage.

## 4. Identical output: direct reduction

We replayed 13 genuine test-command captures from the two matched tasks, including the failed intermediate public-test attempt. Each adapter consumed identical raw bytes, command arguments and exit codes.

Using the pinned public `o200k_base` tokenizer, the complete displayed-body totals were:

- **Raw:** 17,406 proxy tokens.
- **RTK:** 601 proxy tokens.
- **Lean CLI:** 3,476 proxy tokens.
- **Lean MCP:** 3,476 proxy tokens.

RTK produced the smallest complete output in all 13 cases. Both Lean interfaces produced identical bodies.

RTK wins on displayed output size. Output-only and task-level measurements answer different questions.

## 5. Information availability and recovery

The expanded deterministic analysis examined 17 genuine public TAP captures, four of them failures.

Across the four failing captures, RTK omitted the literal names of the failed tests and 117 selected diagnostic-line fragments from its displayed output (distinct fragments counted per capture). Lean and Raw retained those literals on the first page. A failure's identity, assertion details and diagnostic lines can help an agent choose its next investigation, although the experiment does not establish that every omitted fragment was necessary for its corresponding repair.

Nor did the experiment show irreversible information loss. All four RTK failure receipts recovered the exact original bytes. Lean transformed 13 passing captures and verified exact native full recovery for every transformed capture in each interface.

RTK issued no native receipt for the 13 passing results in this tested path. The experiment's common broker retained the original raw output for generic retrieval.

The distinction matters: **information omitted from the initial view may remain recoverable, but accessing it can require additional context and tool calls.**

## 6. Recovery changes the economics

We reconstructed historical observation sequences and reapplied all four adapters to the same captures, preserving known source reads, edit receipts and reviewer messages where those could be verified.

The no-retrieval condition follows the historical observation pattern. A conditional failure-recovery policy retrieves the full original whenever a selected failing-test name or diagnostic fragment is absent. We count the additional synthetic request and response framing, not just recovered content. It is a conservative sensitivity policy, not a prediction of actual agent decisions.

### Table 2. Fixed three-trace sequence replay

| Approach | No recovery | Recover missing failure literals | Recover complete originals |
| --- | ---: | ---: | ---: |
| Raw | 34,427 | 34,427 | 34,427 |
| RTK | 25,937 | 30,926 | 35,258 |
| Lean CLI | 30,729 | 30,729 | 35,187 |
| Lean MCP | 30,727 | 30,727 | 35,179 |

*Public-tokenizer proxy counts over the known observation portions of three previously successful #325 repair paths, held fixed for all four views. These are not new agent outcomes or total billed tokens.*

RTK has a substantial advantage without extra recovery. If the omitted failure diagnostics have to be recovered, that advantage practically disappears.

The result also depends on the workload. For R04, RTK remained cheaper than Lean CLI under failure recovery: 2,292 versus 2,980 proxy tokens across four captured sequences. For R05, the ordering reversed: 4,514 versus 3,669. Those R04/R05 numbers cover capture-backed portions only, not the agents' complete task exchanges.

When every original output was required, Raw had the lowest aggregate proxy cost within each of the three completed-trace groups (the successful #325 traces, R04 and R05). On the separate interrupted #325 prefix, Raw and both Lean views tied at 4,814 proxy tokens; RTK was 4,923. Additional recovery also exceeded some historical retrieval-call budgets.

Aggressive reduction may be economical when omitted information is irrelevant; conservative presentation can be cheaper when it must be recovered. Raw can win when essentially everything is required.

## 7. What the evidence cannot establish

The live experiments did not expose trustworthy native model-token usage or billing. We report reconstructed UTF-8 incoming context bytes and reproducible public-tokenizer proxies, not dollar savings.

Historical reconstruction has limits. In #325, every nonempty recorded broker response was recovered at its contemporaneous SHA-256 and byte length: 35 messages, 28,899 proxy tokens, and 114,253 of 153,668 recorded incoming bytes. Adding opening/reviewer test-body components separately covers 84.8% of the historical measured bytes. Separate body tokenization does not recover the unknown complete prompt.

Only 18.0% of #326 historical measured bytes were recoverable as tokenizable capture-backed components; source reads and other exchanges whose exact text was not retained remain unknown. Coverage differs markedly by arm, so those partial sums are not a ranking of total task tokens.

The two-task cohort was prospectively selected for supported TAP outputs with meaningful initial reduction. It is small and not representative of every engineering workload. Manual broker relay, differing agent choices and review scope further constrain causal interpretation.

No agent explicitly requested additional output or recall in these completed live attempts. The recovery analysis is a conditional sensitivity study, not an observed retrieval-frequency estimate. Raw's failed prefix remains an attempted expenditure, not a successful fix. None of the counterfactual presentations are credited with a repair.

Earlier calibration and competency studies are separate evidence, not pooled with these engineering repairs. The planned #329 replication admitted no scored solver and contributes no efficacy data.

## 8. Conclusion

The evidence supports a limited but useful conclusion: **minimizing a single tool response does not establish engineering-task economy.**

RTK demonstrated exceptional output reduction in the measured TAP cohort. Lean demonstrated a contrasting strategy: retain failure-diagnostic information in the displayed context, reduce other noise and provide exact recovery where transformations are applied.

The relative economic value of those strategies depends on the information the agent subsequently needs.

The next decisive test would be a larger, preregistered matched engineering-task campaign with complete, mechanically recorded interactions and independent external test verification. Its primary metric should be total transferred context-token proxy across **all attempts** (including failed, interrupted and successful attempts, recovery and review) divided by the count of externally verified complete fixes. When no fix is verified, report total expenditure and failure count rather than dividing by zero. Actual native model-usage telemetry would be necessary to extend that comparison to billed cost.

## Reproducibility

The following pinned draft benchmark reports include methodology, source revisions, tool versions, sanitized measurements and successful deterministic validation. Token-proxy replay used `@dqbd/tiktoken@1.0.22`, `o200k_base`, package SHA-256 `67ae64fbbe889ff19b74d4e95a16da403b24aee6a506b74a9b84908a5d6f15a1`. Artifact availability is documented in the source reports.

- [#325 Native matched task](https://github.com/gustavomhss/HuGR-Lean/blob/b1010713f544f20f604f9d89fa6f314967b79c71/docs/benchmark/dot-native-matched/report.md) · [CI](https://github.com/gustavomhss/HuGR-Lean/actions/runs/52010808279)
- [#326 Two-task engineering benchmark](https://github.com/gustavomhss/HuGR-Lean/blob/3d54afe06f101d6a9d34025d79c89d50856373c3/docs/benchmark/dot-initial-context/report.md) · [CI](https://github.com/gustavomhss/HuGR-Lean/actions/runs/52015406338)
- [#327 Identical-output replay](https://github.com/gustavomhss/HuGR-Lean/blob/9fe3a25e3937ab764c3bc3f83a459571acc1dded/docs/benchmark/dot-output-token-replay/report.md) · [CI](https://github.com/gustavomhss/HuGR-Lean/actions/runs/52030382856)
- [#330 Historical traffic reconstruction](https://github.com/gustavomhss/HuGR-Lean/blob/0242e6420896d0b8fa3ecb9f48f7156eeb211f8e/docs/benchmark/dot-task-traffic-reconstruction/report.md) · [CI](https://github.com/gustavomhss/HuGR-Lean/actions/runs/52042547576)
- [#331 Fixed-task recovery replay](https://github.com/gustavomhss/HuGR-Lean/blob/a6483dace6dcd035615463592871358f1587a145/docs/benchmark/dot-fixed-task-replay/report.md) · [CI](https://github.com/gustavomhss/HuGR-Lean/actions/runs/52043941583)
