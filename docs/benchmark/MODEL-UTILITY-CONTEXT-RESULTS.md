# Contextual work replay: correct decisions, mixed task costs

> Campaign disposition, 12 December 2026: this completed experiment retains its original candidate, criteria and results. The [current campaign ledger](../plans/LEAN-UTILITY-CAMPAIGN.md) withdraws the later read/JSON experiments from the integration candidate. Historical next-step suggestions below are not an active collection queue; no model collection or universal reduction floor is reopened.

## Decision

**Both blinded reviewers approved all 30 first final answers. The unchanged
candidate used 7.99% more total tokens across this predeclared five-task basket.**
The two JSON decisions saved tokens in every pair, as did the historical CI-step
triage. The large code read was more expensive in every pair and outweighed
those gains. The small identical read is a control; its tiny generation
variation cannot be attributed to compression.

This is a result for the **unpublished candidate** in PR #251. It is not a new
release, a complete native working session, or a general performance estimate.
The previous reconstruction/recovery measurements remain intact and retain
their negative outcomes.

- Product: `215750db5e37893fa8c94079f6ced98116991acc` (unchanged).
- Evaluation commit: `6baa23286c1258851683db2bd8f802c68173e931`.
- [Collection CI: PASS](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48902250965),
  job `150396011027`, attempt 1.
- [Protocol and catalog fixed before inference](https://github.com/gustavomhss/HuGR-Lean/blob/6baa23286c1258851683db2bd8f802c68173e931/docs/benchmark/MODEL-UTILITY-CONTEXT-PROTOCOL.md).
- [Complete evidence index](../evidence/model-utility-context/README.md).

## What was corrected in the evaluation

The earlier five tasks asked for original source-line coordinates and detailed
JSON reconstruction, including exact numeric spellings. Those are legitimate
fidelity probes. They do not, by themselves, establish the cost of making
ordinary engineering decisions. No earlier answer, cost, artifact or negative
classification was removed.

This round instead gives the same working context and objective to both arms:
review a retention setting, review a changed curl argument vector, plan the
continuation of an interrupted collection, assess a CI qualification snapshot,
and choose the artifact for a remaining failed job. The evidence consists of
real repository files and retained historical records. These scenarios are
constructed work replays; they are not transcripts of executed human journeys.
The JSON documents are curated snapshots, not new HTTP captures.

The installed formatter receives only original text and presentation metadata.
It never sees the question or quality rubric. The model receives no rubric or
answer key. It stops at its first final answer, including a wrong or truncated
one. Only requested recovery can create another model turn. There is no
"try again" feedback from an online grader.

Both arms have the same tool schema and, for recoverable cases, the same access
line identifying the original record. The original product receipt remains
inside the Lean observation as well. This design makes access equal, but does
not reproduce every native host's display conventions; the shell behavior
below makes that limitation concrete.

## Quality and complete task cost

There are three native/Lean pairs per case. Counts below are totals across the
three repetitions, including all input, output, reasoning and recovery
continuations. Delta means `(Lean - native) / native`; negative values are lower
observed token use. Each arm has **3/3 approved answers in every case**.

| Work decision | Native total | Lean total | Aggregate change | Median paired change | Observed result |
| --- | ---: | ---: | ---: | ---: | --- |
| Review RawStore retention | 29,875 | 56,179 | **+88.05%** | +86.45% | Higher in all three pairs |
| Review curl `-L` admission | 5,072 | 5,083 | +0.22% | +0.24% | Identical observation control |
| Resume the interrupted CI collection | 42,518 | 39,410 | **−7.31%** | −5.95% | Lower in all three pairs |
| Assess CI qualification | 16,641 | 10,427 | **−37.34%** | −37.05% | Lower in all three pairs |
| Choose the failed Codex job's artifact | 24,660 | 17,158 | **−30.42%** | −30.50% | Lower in all three pairs |
| **Predeclared basket** | **118,766** | **128,257** | **+7.99%** | — | **9,491 more tokens with Lean** |

The JSON gains and the code-read loss coexist. Publishing only one side of that
table would give an incomplete account. The basket is a deliberately small
collection of five decisions from one repository, not an estimated distribution
of a developer's daily work. Its aggregate must not be generalized to other
workloads, models or full sessions.

Per-pair totals, quality joins, input/output components, reasoning/cache subsets
and all observations are retained in
[analysis/results.json](../evidence/model-utility-context/analysis/results.json).
The unchanged CI outputs are in
[collection/](../evidence/model-utility-context/collection/).

## Why the large read cost more

The model was not asked to enumerate the file or recover exact line numbers.
It was asked whether increasing only a reader's TTL could recover an old record
and provide the intended future retention. The original code contains the
stored deadline and the reader's own lifetime bound; a correct answer must
recognize that the earlier deadline still governs.

The Lean view initially saved substantial input, but Muse chose to page through
almost all of the remaining file instead of using the literal find tool. Each
Lean repetition made two range recalls. In repetition 1 the calls were
`lines: "97-400"` and `lines: "400-700"`, returning 17,301 and 4,047 bytes.
These ranges are physical lines of the retained read observation, including its
wrapper, not newly asserted source-code coordinates. No tool or task limit was
hit.

| Repetition 1 | Input | Output, including reasoning | Total |
| --- | ---: | ---: | ---: |
| Native, one generation | 7,500 | 2,391 | **9,891** |
| Lean, initial view | 1,957 | 489 | 2,446 |
| Lean, after first recovery | 6,814 | 94 | 6,908 |
| Lean, after second recovery | 8,019 | 1,548 | 9,567 |
| **Lean, complete task** | **16,790** | **2,131** | **18,921** |

The additional cost here comes from sending the growing conversation through
multiple generations. Lean's output was actually smaller in this example.
A much smaller initial observation therefore did not yield a smaller completed
task. The two further repetitions show the same broad retrieval pattern and
higher totals.

This identifies a concrete issue in the tested model/presentation/recovery
combination. It does not isolate a universal product defect or prove that a
specific new cutoff, prompt or retrieval policy would solve it. Future work
should address unnecessary broad paging and test a separate candidate, keeping
this negative result available. Rewording this completed task to force `find`,
discarding it, or treating only the first generation as its cost would erase
the observed problem rather than resolve it.

The factual call sequence is retained in
[recovery-traces.json](../evidence/model-utility-context/analysis/recovery-traces.json)
and in the complete raw archive.

## The shell result has an additional replay limitation

For the interrupted collection, Muse requested the **entire same retained step
in both arms**, once per repetition. The original native observation already
contained that complete step. Thus all six shell answers include a redundant
full recovery of 7,074 bytes. The Lean arm still used fewer complete-task tokens
in this setup, but the result includes that shared recovery behavior.

The common access receipt and this task's framing are possible contributors;
this round does not isolate their effect. The 7.31% saving must not be presented
as a measurement of an ordinary native terminal session without that behavior.
The baseline's redundant recovery is preserved, not removed from the accounts.

## Whole-observation reduction and the 70% floor

The local proxy is `@dqbd/tiktoken@1.0.22`, `o200k_base`. It measures the complete
product observation, including headers and recovery receipts. It does not
replace the provider's complete-task input/output counts. The shared access
line is counted in both arms' provider requests; it is outside this
observation-only proxy.

| Case | Original tokens | Lean tokens | Reduction | At least 70%? |
| --- | ---: | ---: | ---: | --- |
| RawStore read | 6,604 | 1,080 | **83.65%** | Yes |
| Small curl read | 221 | 221 | **0%** | No; explicit identity control |
| Failed CI step | 2,576 | 2,288 | **11.18%** | No |
| Qualification JSON | 4,020 | 1,971 | **50.97%** | No |
| Artifact JSON | 6,552 | 3,668 | **44.02%** | No |
| **Basket, observations counted once** | **19,973** | **9,228** | **53.80%** | **No** |

No case was removed or made exempt after seeing its reduction. The small
identity control is included explicitly; it provides no compression claim.
Correct answers and lower task totals do not turn values below 70% into a
passing observation-floor result. Conversely, the large read's 83.65% initial
reduction did not prevent its complete-task regression.

## Complete accounting and review

- **42 unique generations; 184,311 input + 62,712 output = 247,023 tokens.**
- Reported reasoning: **51,528**, already included in output.
- Cached input: **124,508**, already included in input.
- **12 executed recalls**, zero answer retries, zero client HTTP retries,
  zero duplicate generation IDs and zero unknown-usage attempts.
- Zero task-budget failures or infrastructure blocks in the collected round.
- Provider-reported monetary cost: **0**, using the pinned free Meta route.
  This does not price CI execution or estimate a paid model's bill.

Both reviewers received the same original evidence, frozen questions/rubrics
and neutrally identified first final answers, with arm labels and costs hidden.
Each approved all 30 answers. Their files were hashed and fixed before the map
and costs were opened; there were no disagreements. These are independent
assistant reviews, not human reviews or a proof that reviewers cannot err.
Answer wording can also reveal that a recovery happened; that limitation was
recorded before collection.

[Reviewer A](../evidence/model-utility-context/review/review-a.json),
[reviewer B](../evidence/model-utility-context/review/review-b.json),
[seal](../evidence/model-utility-context/review/review-seal.json) and
[joined quality results](../evidence/model-utility-context/review/quality.json)
are retained. The collection's original summary still says
`pending_offline_blind_review` because CI did not grade answers; the separate
quality artifact records the subsequent reviews without rewriting CI evidence.

The frozen reconciler reproduced **all six CI result files**. Four were byte
identical; only the absolute execution-root paths changed in `calls.json` and
`tasks.json`. A separate Python standard-library audit, with no harness imports,
agreed on every task and aggregate usage total. Comparison with all **121**
previous generation IDs found no reuse among this round's 42 generations.
The complete ZIP matches GitHub's published artifact digest.

## Historical consumption stays visible

| Collection | Total reported tokens |
| --- | ---: |
| #250 fixes and continuation, including its blocked attempt | 246,370 |
| #251 reconstruction probes | 126,986 |
| This contextual round | 247,023 |
| **All three collections** | **620,379** |

The earlier 1,947-token interrupted attempt is already included in #250's
246,370; it is not added a second time. This ledger accounts for consumed model
tokens. The different task sets must not be combined into a single percentage
of product savings.

## Current disposition

The evaluation method and its scope are corrected, and the contextual pilot
is complete. The two JSON decisions provide useful bounded positive evidence;
the code-read workflow and the observation floor remain unresolved. The
candidate stays a draft for lead review under `AGENTS.md`. No product source
was changed during this round, and no general release/economy approval follows
from the green collection CI.
