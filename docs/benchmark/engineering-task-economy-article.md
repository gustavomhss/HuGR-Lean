# The Cheapest Output Isn’t Necessarily the Cheapest Fix

*Benchmarking noise reduction, information preservation and engineering-agent economy.*

**Disclosure:** The author is affiliated with HuGR Lean. This article was drafted with AI assistance (native Dot Astra) from the project's own benchmark records and independent deterministic test evidence. It is not an independent product endorsement. The results are exploratory.

## Abstract

We evaluated unmodified tool output, RTK, HuGR Lean CLI and HuGR Lean MCP through genuine engineering tasks, independent test verification and deterministic replay of historical tool observations. All four approaches repaired both bugs in a matched two-task experiment. Lean MCP exhibited the lowest observed total context-transfer volume, while RTK produced the smallest individual test-output payloads. Recovery-aware replay demonstrated that retrieving omitted diagnostic information can erase or reverse RTK's initial advantage. A separate nine-arm mechanical benchmark showed a workload-dependent trade-off: Lean preserved more initial sampled diagnostic literals, while Sift delivered substantially smaller archived-log payloads with exact original recovery. These findings characterize an information-preservation versus economy trade-off. They do not establish universal product superiority, actual model-token consumption or billed cost per successful repair.

## 1. What should a context-management benchmark measure?

Suppose two tools process the same test report. One returns 100 tokens; the other returns 400. By an output-size benchmark, the first wins. But if the smaller result omits information the agent subsequently needs, the agent might retrieve the original report, search another file, repeat a command or make an unsuccessful edit. Every additional operation has an economic cost.

HuGR Lean's premise is **total context consumption per verified task**, including searches, failed attempts, retries, recovery and review. It reduces noise rather than maximizing compression. Its zero-loss design constraint concerns the recoverable original bytes: a shorter presentation must have a verified inverse or saved original, and unsupported boundaries pass through. It is not a guarantee that every fact is initially visible, that an agent retrieves the right evidence, or that retention never expires. The current [0.16.3 release](https://github.com/gustavomhss/HuGR-Lean/releases/tag/v0.16.3) uses local retention for changed reports (72 hours by default). These benchmarks evaluated 0.16.2, not 0.16.3.

## 2. Experimental design

We compared four approaches:

- **Raw:** unmodified public test output.
- **RTK v1.4.0:** actual test-output presentation and recovery.
- **Lean CLI v0.16.2:** Lean's command-line presentation and recall.
- **Lean MCP v0.16.2:** Lean's presentation with verified MCP-based recall.

The live experiments used independent native Dot Astra solvers, with read-only Lucy reviewers. Tasks used pinned historical source snapshots, common action budgets and external acceptance tests. Successful repairs required an actual source change, complete expected public and held-out test results, and passing typecheck.

Only public test-output presentation was treated. Ordinary source reads remained unchanged. The real adapters executed in deterministic GitHub-hosted runners, with results relayed through a common text broker. This is not a measurement of native CLI-versus-MCP integration or schema overhead inside Dot.

We separated the task-economy investigation into four evidence levels:

1. **Live tasks:** actual repairs and reconstructed incoming context bytes.
2. **Identical-output replay:** token-proxy counts on the same captured tool output.
3. **Historical reconstruction:** tokenization of recoverable portions of completed exchanges.
4. **Conditional recovery replay:** fixed-task sequences under alternative retrieval requirements.

A replay cannot establish how an autonomous agent would have behaved under a treatment it never received. The later Evidence Atlas adds a separate broad mechanical comparison, not an additional live task cohort.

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

With full recovery, Raw had the lowest aggregate proxy cost in each completed group (#325 successful, R04, R05). The interrupted #325 prefix tied Raw and both Lean views at 4,814 proxy tokens; RTK reached 4,923. Some paths exceeded their original retrieval-call budgets.

Aggressive reduction may be economical when omitted information is irrelevant; conservative presentation can be cheaper when it must be recovered. Raw can win when essentially everything is required.

## 7. A broader comparison: Lean, RTK, Sift and other tools

The [Evidence Atlas](https://github.com/gustavomhss/HuGR-Lean/blob/1dc35c3e4e3398129c6ebf25848a480117254931/docs/benchmark/evidence-atlas/report.md) reserved 120 observations across six strata: 100 genuine commands on ten frozen public repositories and 20 archived CI failure-log reads. The raw corpus and literal-marker rubric were frozen before treatment. Eight of nine arms measured all 120; LeanCTX's wrapper could replay only 71. No models were run.

| Approach (pinned version) | Initial proxy tokens | Initially visible diagnostic literals | Exact original available |
| --- | ---: | ---: | ---: |
| Raw | 4,806,950 | 2,691/2,691 | 120/120 |
| HuGR Lean 0.16.2 | 4,801,808 | 2,605/2,691 | 120/120 |
| RTK 1.4.0 | 4,694,820 | 1,862/2,691 | 92/120 |
| TRS 0.12.2 | 4,515,347 | 1,390/2,691 | 105/120 |
| Sift (ctx 2.7.1) | 3,734,847 | 1,297/2,691 | 120/120 |
| l0-compressor 0.3.1 | 81,328 | 450/2,691 | 51/120 |
| Context Compress 2026.8.3 | 658,414 | 1,094/2,691 | 54/120 |
| CCA 0.2.0 | 4,585,106 | 2,325/2,691 | 119/120 |
| LeanCTX 3.12.29 (71 eligible) | 239,859 | 641/1,943 | 29/71 |

These are tested presentation routes, not a ranking of complete products. Lean's initial diagnostic coverage was the highest among treated arms with complete cohorts (96.8%), at 99.89% of Raw token volume. It left 114 outputs unchanged and restored all six changed originals exactly. Sift restored all 65 changed originals and made the original available on 120/120. A route without verified recovery is not proof of irreversible loss. The rubric counts sampled distinct normalized literal fragments, not semantic equivalence or causally necessary evidence; 92 overlong lines were unadjudicated and 19 observations had no selected marker.

RTK's 20 passing tests had only 2.42% of Raw's initial token volume. Sift was especially effective on archived CI logs: 78.08% of Raw volume, all 1,067 sampled diagnostic literals and 20/20 exact original recovery. Those archived reads accounted for 81.53% of Raw volume; they were replayed as successful file reads, not native failing commands. Lean passed them through. Neither this ratio of totals nor the smallest test report measures agent economy.

The [paired Lean–Sift analysis](https://github.com/gustavomhss/HuGR-Lean/blob/ad0556e4f3c2445ccf837749cac0baa50ccd9e5b/docs/benchmark/lean-sift-economics/report.md) asks what happens if a counterfactual reader requires every sampled diagnostic literal. On 100 non-archived observations, the receipt-only conditional lower bound is 887,174 proxy tokens for Lean versus 1,220,116 for Sift (Lean 27.29% lower). On the entire 120-observation cohort it reverses: 4,806,165 versus 4,280,235 (Sift 10.94% lower). The calculation chooses the cheapest already measured qualifying path using hindsight about missing markers. It includes recovery request, response and discovery costs; it is not an autonomous retrieval policy or measured model behavior. Requiring all bytes, applying selective retrieval and changing the workload can yield different outcomes.

The Atlas also found a real Lean native-launch incompatibility with Bats on its historical candidate, addressed separately in [#336](https://github.com/gustavomhss/HuGR-Lean/pull/336) and integrated into 0.16.3. The historical adverse result is preserved; the release qualification is not a rerun of these economy experiments.

## 8. What the evidence cannot establish

The live experiments did not expose trustworthy native model-token usage or billing. We report reconstructed UTF-8 incoming context bytes and reproducible public-tokenizer proxies, not dollar savings.

Historical reconstruction has limits. In #325, every nonempty recorded broker response was recovered at its contemporaneous SHA-256 and byte length: 35 messages, 28,899 proxy tokens, and 114,253 of 153,668 recorded incoming bytes. Adding opening/reviewer test-body components separately covers 84.8% of the historical measured bytes. Separate body tokenization does not recover the unknown complete prompt.

Only 18.0% of #326 historical measured bytes were recoverable as tokenizable capture-backed components; source reads and other exchanges whose exact text was not retained remain unknown. Coverage differs markedly by arm, so those partial sums are not a ranking of total task tokens.

The two-task cohort was prospectively selected for supported TAP outputs with meaningful initial reduction. It is small and not representative of every engineering workload. Manual broker relay, differing agent choices and review scope further constrain causal interpretation.

No agent explicitly requested additional output or recall in these completed live attempts. The recovery analysis is a conditional sensitivity study, not an observed retrieval-frequency estimate. Raw's failed prefix remains an attempted expenditure, not a successful fix. None of the counterfactual presentations are credited with a repair.

Earlier calibration and competency studies are separate evidence, not pooled with these engineering repairs. The planned #329 replication admitted no scored solver and contributes no efficacy data.

## 9. Conclusion

The evidence supports a limited but useful conclusion: **minimizing a single tool response does not establish engineering-task economy.**

RTK demonstrated exceptional output reduction in the measured TAP cohort, and Sift showed a strong combination of diagnostic visibility and exact recovery on archived CI logs. Lean demonstrated a contrasting strategy: retain failure-diagnostic information in the displayed context, reduce other noise and provide exact recovery where transformations are applied. The broader, purposefully stratified mechanical cohort also showed many passthroughs and near-Raw total initial exposure.

The relative economic value of those strategies depends on the information the agent subsequently needs.

The next decisive test would be a larger, preregistered matched engineering-task campaign with complete, mechanically recorded interactions and independent external test verification. Its primary metric should be total transferred context-token proxy across **all attempts** (including failed, interrupted and successful attempts, recovery and review) divided by the count of externally verified complete fixes. When no fix is verified, report total expenditure and failure count rather than dividing by zero. Actual native model-usage telemetry would be necessary to extend that comparison to billed cost.

## Reproducibility

The [versioned numerical citation snapshot](engineering-task-economy-evidence.json) preserves the article's key numerical inputs and their original public commit/blob identities. The following pinned draft benchmark reports provide the complete methodology, source revisions, tool versions and sanitized measurement records. They are public but unmerged; linked time-limited Actions artifacts are historical evidence and may expire. Neither the snapshot nor the article republishes raw outputs, private agent traces or executable artifacts. The snapshot supports arithmetic and provenance checks, not complete raw replay after artifact expiry. Token-proxy replay used `@dqbd/tiktoken@1.0.22`, `o200k_base`, package SHA-256 `67ae64fbbe889ff19b74d4e95a16da403b24aee6a506b74a9b84908a5d6f15a1`. Artifact availability is documented in the source reports.

- [#325 Native matched task](https://github.com/gustavomhss/HuGR-Lean/blob/b1010713f544f20f604f9d89fa6f314967b79c71/docs/benchmark/dot-native-matched/report.md) · [CI](https://github.com/gustavomhss/HuGR-Lean/actions/runs/52010808279)
- [#326 Two-task engineering benchmark](https://github.com/gustavomhss/HuGR-Lean/blob/3d54afe06f101d6a9d34025d79c89d50856373c3/docs/benchmark/dot-initial-context/report.md) · [CI](https://github.com/gustavomhss/HuGR-Lean/actions/runs/52015406338)
- [#327 Identical-output replay](https://github.com/gustavomhss/HuGR-Lean/blob/9fe3a25e3937ab764c3bc3f83a459571acc1dded/docs/benchmark/dot-output-token-replay/report.md) · [CI](https://github.com/gustavomhss/HuGR-Lean/actions/runs/52030382856)
- [#330 Historical traffic reconstruction](https://github.com/gustavomhss/HuGR-Lean/blob/0242e6420896d0b8fa3ecb9f48f7156eeb211f8e/docs/benchmark/dot-task-traffic-reconstruction/report.md) · [CI](https://github.com/gustavomhss/HuGR-Lean/actions/runs/52042547576)
- [#331 Fixed-task recovery replay](https://github.com/gustavomhss/HuGR-Lean/blob/a6483dace6dcd035615463592871358f1587a145/docs/benchmark/dot-fixed-task-replay/report.md) · [CI](https://github.com/gustavomhss/HuGR-Lean/actions/runs/52043941583)
- [#334 Evidence Atlas](https://github.com/gustavomhss/HuGR-Lean/blob/1dc35c3e4e3398129c6ebf25848a480117254931/docs/benchmark/evidence-atlas/report.md) · [Tool pins](https://github.com/gustavomhss/HuGR-Lean/blob/1dc35c3e4e3398129c6ebf25848a480117254931/docs/benchmark/evidence-atlas/tools.json) · [Audit CI](https://github.com/gustavomhss/HuGR-Lean/actions/runs/52141169770)
- [#335 Paired Lean–Sift analysis](https://github.com/gustavomhss/HuGR-Lean/blob/ad0556e4f3c2445ccf837749cac0baa50ccd9e5b/docs/benchmark/lean-sift-economics/report.md) · [CI](https://github.com/gustavomhss/HuGR-Lean/actions/runs/52146899597)

**Demo context:** The README's [historical demonstration](https://github.com/gustavomhss/HuGR-Lean/blob/ad64d07f6b57fe78ffac888dd5270400e6206696/README.md#demo-35-seconds) reports a Lean 0.11.0 single-output replay (3,406 to 54 proxy tokens). It excludes receipts, retrieval and follow-up calls. The current installation pin is 0.16.3; neither the demo nor the studies above should be attributed to that version as new measured task savings.


## Addendum — 29 December 2026: observed task economy when CI-log reduction activates

The preceding article and its evidence remain unchanged. To examine retrieval under an active reduction route, I extended the experiment to genuine public GitHub Actions diagnosis tasks using **Lean 0.16.3**, with native Dot Astra assistance. The historical eight-run [capture experiment](https://github.com/gustavomhss/HuGR-Lean/actions/runs/52424330154) contained three paired failures on which Lean activated. Its fourth failing-run acquisition (Prettier) did not return a usable original and remains recorded as an acquisition failure; it is not counted as a treatment outcome. I retained that run unchanged, selected all three eligible failing pairs, and [preregistered the follow-up protocol](https://github.com/gustavomhss/HuGR-Lean/blob/c823eab42856da5bab881d252015468d22b5668c/docs/benchmark/gh-native-external-20261229/diagnosis-study-protocol.md) on a separate branch.

The new [capture CI](https://github.com/gustavomhss/HuGR-Lean/actions/runs/52575427185) passed all three gates. Using gh 2.79.0, Lean 0.16.3 and RTK 1.4.0, I verified the actual child-command arguments, matched all original stdout SHA-256 digests to the historical captures and verified byte-exact Lean native recovery in every case. The combined original was 25,777,188 bytes; new Lean and RTK file-log outputs were 30,611 and 6,087 bytes respectively. The fresh compact views of both tools had different SHA-256 digests from the historical compact views. They were genuinely recaptured from the same verified originals, not byte-exact historical compact replays; the cause of those differences was not established.

### Four treatments, three cases, one attempt each

The task was CI diagnosis: identify a concrete failing operation, the affected job/platform, a distinctive diagnostic and one targeted next check. One evidenced failure cluster sufficed for a multi-failure run. An independent Astra oracle froze the rubric from upstream sources and original bytes before any solver ran. Twelve fresh native Dot Astra 6.2 solvers, one per case/treatment, had the same instructions and action budget. A separate blinded Astra grader judged their answers without treatment names or costs; another Astra independently reconstructed the application-level exchanges and verified their token counts. All 12 answered correctly and met all four rubric components (3/3 per treatment). This is independence within the same model family, not external peer review or independent third-party reproduction.

The treatments were Raw native `gh run view --log`, Lean's native presentation of that command, RTK's native invocation of that command (an identity output in these cases), and RTK's distinct `log` file mode with the original input available. The solvers navigated authentic captured bytes via a common simulated console, not live independent shells. The console displayed at most 16,384 initial bytes (head/tail for larger outputs), supported up to 12 optional literal-search or pagination requests with responses capped at 8,192 bytes, and permitted explicit access to the original. Lean's original was the previously executed and verified native recall result; RTK file mode's original was the exact retained input file. Neither compact arm was required to recover anything. The console returned requested snippets of the opened original; it did not inject an entire multi-megabyte recall response. Solver isolation was procedural, not a dedicated security sandbox.

| Public CI failure (attempt 1) | Raw | Lean native | RTK native | RTK file-log |
| --- | ---: | ---: | ---: | ---: |
| [jq](https://github.com/jqlang/jq/actions/runs/52243252441) | 10,068 | 2,595 | 8,345 | 1,715 |
| [Prometheus](https://github.com/prometheus/prometheus/actions/runs/52382882920) | 8,641 | 5,859 | 9,175 | 2,046 |
| [pytest](https://github.com/pytest-dev/pytest/actions/runs/52272472606) | 10,350 | 5,638 | 9,693 | 3,249 |
| **Total application interaction proxy tokens** | **29,059** | **14,092** | **27,213** | **7,010** |
| Total application interaction bytes | 81,741 | 40,387 | 75,441 | 22,210 |
| Correct diagnoses | 3/3 | 3/3 | 3/3 | 3/3 |
| Optional follow-up requests | 15 | 2 | 11 | 9 |
| Explicitly opened compacted original | Already original | 1/3 | Already original | 3/3 |

The diagnosed clusters were Windows ARM64 MSYS2 package-signature trust during jq database synchronization; Prometheus's Windows `TestDelayedCompaction/delay_not_enabled` execution exceeding its five-second bound; and pytester's `test_popen_stdin_bytes` failure when communicating with already-closed stdin. These are observed failures, not verified root causes or completed repairs.

Lean used 51.5% fewer application-level proxy tokens than Raw and 48.2% fewer than RTK's native invocation. **RTK file-log was the cheapest treatment on this interface**, using 50.3% fewer proxy tokens than Lean; it opened the original in every case, whereas Lean did so once. Lean completed the jq and pytest diagnoses without follow-up. The finding is consistent with selective access being much less costly than injecting a complete original. Raw and RTK native started from identical bytes yet followed different trajectories, a useful reminder of one-attempt sampling variability.

### What the measurement does and does not mean

Counts include the solver instructions, initial view, canonical request arguments, actual returned text, submitted diagnosis and confirmation, tokenized componentwise with the same pinned public `o200k_base` encoding. They do not include the full provider prompt, hidden reasoning, cache behavior, model usage/billing, back-end I/O, or any bytes of the source not actually displayed. The source originals opened by the compacted treatments amounted to 15,070,005 bytes for Lean and 25,777,188 for RTK file-log; those totals are not model-facing traffic. This interface's broker-side searching of originals is a consequential condition of the experiment. The cheapest treatment here need not be the cheapest if a harness transfers full recovery responses or charges for back-end processing.

This selected three-case series is exploratory evidence of actual diagnostic interactions under active CI-log reduction. It is not a representative workload, a causal estimate of savings, proof of universally lossless initial presentation, or a billed-cost benchmark. The two matched repair tasks and earlier conditional replay remain separate findings, not pooled with these diagnosis tasks.

The [numeric citation snapshot](engineering-task-economy-active-ci-addendum.json) preserves per-case measurements, completeness, original identity digests, recovery gates and fixed tool/tokenizer versions. It contains no raw logs, receipts, private solver transcripts or credentials. The public branch retains the capture protocol and sanitized metrics as time-limited CI evidence; encrypted views had one-day retention, and the recipient's ephemeral private key was removed after verification. The snapshot supports arithmetic and provenance checks, not independent retokenization of the original exchanges. A separate matched reproduction with a harness that exposes actual usage and charges recovery at the real model boundary would be valuable.
