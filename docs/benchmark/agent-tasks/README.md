# What did the model spend to reach a CI decision?

The [Node spec study in this repository](repository/README.md) uses real
test reports from a source build. The earlier experiments below use
generated checkout and refunds projects with Lean 0.11.0.

In the original 8,192-token follow-up, both conditions answered **8/8 correctly**.
The full reports used **67,115 total tokens**. Lean used **39,559**, including
all follow-up requests. This is a **41.06% reduction** over these eight tasks.
The two-job investigation cost **18.80% more** with Lean. The smaller-budget
pilot had eight incomplete answers and is reported separately below.

In the [labeled control](#labeled-report-control), the model also scored **8/8**
in both groups. Lean used **7.64% more** total tokens. These are separate runs.

## Labeled report control

[Collection](https://github.com/gustavomhss/HuGR-Lean/actions/runs/49608844006) ·
[Receipts](receipts-8192-labeled.json) · [Protocol](protocol.md#labeled-reports)

Could the model tell when it already had the whole report? We labeled every
observation as full or summarized in both arms. The unchanged refund failure
was labeled full. We kept the same model, 8,192-token generation limit,
questions, frozen reports and grading. The model could still request originals.
All 16 attempts were correct, with zero incomplete answers.

| Decision | Full tokens | Lean tokens | Reduction | Calls full / Lean | Original requests full / Lean |
| --- | ---: | ---: | ---: | ---: | ---: |
| Allow checkout | 5,656 | 9,266 | -63.83% | 2 / 4 | 0 / 2 |
| Ship both jobs | 11,756 | 11,573 | 1.56% | 4 / 6 | 0 / 2 |
| Identify covered currencies | 8,720 | 7,415 | 14.97% | 2 / 4 | 0 / 2 |
| Diagnose refunds only | 1,636 | 1,636 | 0.00% | 2 / 2 | 0 / 0 |
| All attempts | 27,768 | 29,890 | -7.64% | 10 / 16 | 0 / 6 |

Each row sums two attempts per arm. Neither arm requested an original it had
already seen in full. The model fetched the original after all six checkout
summaries, including both simple pass decisions. The extra 3,610 tokens on
those two decisions outweighed the reductions on release and coverage.

Full reports used 21,076 input tokens (12,076 cached) and 6,692 generated.
Lean used 19,530 input tokens (9,492 cached) and 10,360 generated. That is
1,546 fewer input tokens and 3,668 more generated, or 2,122 more overall.

In the original higher-budget run below, six baseline requests and two Lean
requests were redundant. The labeled run had zero in each arm. These runs
took place separately, so variation in model responses or the service could
also explain differences between runs. We do not pool them.

## Complete decisions at the higher budget

[Collection](https://github.com/gustavomhss/HuGR-Lean/actions/runs/49464094025)
and [receipts](receipts-8192.json). Each row sums two attempts per arm.
All attempts were correct. A negative reduction indicates higher consumption.

| Decision | Full tokens | Lean tokens | Reduction | Calls full / Lean | Original requests full / Lean |
| --- | ---: | ---: | ---: | ---: | ---: |
| Allow checkout | 18,418 | 7,402 | 59.81% | 4 / 4 | 2 / 2 |
| Ship both jobs | 12,088 | 14,361 | -18.80% | 4 / 6 | 0 / 2 |
| Identify covered currencies | 26,839 | 8,184 | 69.51% | 4 / 4 | 2 / 2 |
| Diagnose refunds only | 9,770 | 9,612 | 1.62% | 4 / 4 | 2 / 2 |
| All attempts | 67,115 | 39,559 | 41.06% | 16 / 18 | 6 / 8 |

- **Release investigation.** Both conditions correctly blocked shipment.
  Checkout passed all 48 tests. Refunds passed one and failed one. After
  inspecting refunds, the model with Lean also reopened the checkout report
  on both attempts. Prompt tokens fell from 10,398 to 7,506, but completion
  tokens rose from 1,690 to 6,855. That reversed the saving.
- **Currency coverage.** The summary omitted test names. Reading the original
  supplied evidence for BHD, GBP and JPY. The baseline also requested the
  original twice despite already having it. The large difference includes
  variation in reasoning tokens and repeated context.
- **Unchanged failure.** Both arms correctly identified the multiple-refund
  discrepancy of 50 minor units. They saw identical reports and used 2,834
  input tokens apiece. The 158-token difference came entirely from generation.

Full reports used 41,372 input and 25,743 completion tokens. Lean used 21,184
input and 18,375 completion tokens. The overall reduction uses summed totals,
with no averaging of percentages. This small study concerns one model and two
generated job reports. It cannot predict savings across agents, workflows or
different reasoning budgets.

## Measurement

Each trial starts with one job report. A model can ask for another job, reopen
a full report or return its decision. Each answer is graded against an exact
[answer key](../../../scripts/agent-tasks/trials.mjs). A release decision must
also inspect both jobs. No grading feedback goes back to the model.

We used real Node.js 22.17.1 TAP output from a [generated checkout and refunds
project](../../../scripts/agent-tasks/prepare.mjs) on Linux. Checkout has 48
passing conversions across three currencies. The refund suite passes its
single-refund case and fails the multiple-refund case. The actual balance is
400 instead of 350. Both arms received that failure byte for byte.

The baseline presents the full capture. The Lean arm presents the installed
0.11.0 CLI filter result from the same bytes and exit code. The checkout
report shrank from 7,069 to 120 bytes. The runner also verified the output
through the installed generic Bash shell, ignoring elapsed times in that
separate smoke test. The model trials use [saved reports](captures.json).
Original reads come from the benchmark archive. This measures decisions over
tool responses, without establishing automatic coverage in a particular agent.

Meta served `meta/muse-ember-1.1:free` via OpenRouter at temperature zero.
There are two trials per task and condition per run. Order reverses for
the second pair. The same observations are reused. The repetitions give a
small check of variability, not independent evidence across projects.

- **Tokens** sum all provider-reported prompt and completion tokens across every
  generation. That includes history sent again, any original reads, the final
  answer, cached input and reasoning already included in completion tokens.
  Provider-reported charges were zero. Token differences do not establish
  monetary savings.
- **Reads** include the initial observation. The model can ask for three more
  reports at most. Each is followed by another generation, so read counts and
  model calls coincide in these runs. Original requests include redundant
  rereads in the baseline. Each task has fresh history.
- **Correct** requires the entire requested answer. A length stop without a
  complete response counts as incomplete. All observed usage stays in totals.
  We only compare reductions for pairs where both answers were correct.

## Pilot with a 2,048-token generation budget

[Collection](https://github.com/gustavomhss/HuGR-Lean/actions/runs/49463292479)
and [receipts](receipts-2048.json). Each row sums two attempts per arm.

| Decision | Full correct | Lean correct | Full tokens | Lean tokens | Calls full / Lean | Original requests full / Lean |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Allow checkout | 2/2 | 2/2 | 18,420 | 7,405 | 4 / 4 | 2 / 2 |
| Ship both jobs | 2/2 | 0/2 | 12,101 | 7,472 | 4 / 4 | 0 / 0 |
| Identify covered currencies | 0/2 | 2/2 | 9,029 | 8,233 | 2 / 4 | 0 / 2 |
| Diagnose refunds only | 0/2 | 0/2 | 5,134 | 5,260 | 2 / 2 | 0 / 0 |
| All attempts | 4/8 | 4/8 | 44,684 | 28,370 | 12 / 14 | 2 / 4 |

Eight attempts stopped at the generation limit. Only the two checkout pairs
were correct on both sides. They used 59.80% fewer tokens with Lean. For the
release task, lower Lean usage accompanied two incomplete answers. Both
versions ran out of budget on the identical failure-only input. This motivated
a separately [specified budget sensitivity check](protocol.md).

## Verify without calling a model

From the repository root on Node.js 22.17.1, run

```sh
node scripts/agent-tasks/check.mjs
node scripts/agent-tasks/replay.mjs
```

The offline replay rebuilds each request from the saved inputs, preceding
responses and task prompts. It checks request hashes, unique generation IDs,
provider usage, answer grading and optional reads. The receipts include the
returned answer or a null response and the finish reason. They omit hidden
reasoning text. Complete request files are also in the linked workflow artifacts
for their 90-day retention period. The workflow only makes new model requests
when explicitly dispatched with the measurement option enabled.
