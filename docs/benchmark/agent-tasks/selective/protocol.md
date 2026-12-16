# Selective recall with the published 0.15.0 CLI

## Fixed before model calls

Repeat the [repository](../repository/captures.json) and [generated CI](../captures.json)
decisions separately. Reuse their public inputs byte for byte, including the original
exit status, task order, [repository questions](../../../../scripts/agent-tasks/repository.mjs),
[generated questions and exact judge](../../../../scripts/agent-tasks/trials.mjs).
The published and candidate reports describe a historical regression check.
Only the filter and retrieval CLI change to 0.15.0. Verify the registry tarball SHA-256
`65f2dc8049ad99bd7b3186a8da726a69fc65b97e8093744005df2c8a77355781`.
Reject any change to the saved reports, expected filtered outputs, intact failures
or exact full retrieval before and after the study.

## Conditions

1. Original reports, including explicit full rereads on request.
2. Lean summaries with the original full-read protocol.
3. The same summaries and full-read option, plus the two literal queries in
   [the selective protocol](../../../../scripts/agent-tasks/selective.mjs).
   The model picks the report and text. A query costs one read. Only previously
   observed summaries can be queried. Return the CLI JSON verbatim, with zero
   surrounding lines. Never supply a correct selector or expected answer.

Retain the old observation labels, including intact failures. The harness maps
each public job to its verified ID and holds the optional stderr receipt outside
the prompt. Record actual receipts separately for local token counting. Provider
totals include instructions, replies, reasoning, requested rows, full rereads
and repeated context. Local receipt counts are not added to provider totals.
Report whether selective retrieval actually happened, even when unused.

The [initial Muse run](https://github.com/gustavomhss/HuGR-Lean/actions/runs/49878876018/job/153708791324)
stopped at HTTP 404 before receiving any generation. The free route had no
endpoints. Keep that interruption separate and unscored. Start both cohorts
from scratch on the same free Nvidia endpoint for all three conditions.
Use `nvidia/nemotron-3-ultra-550b-a55b:free` via OpenRouter, temperature zero, 8,192
completion tokens, four generations per trial and 48 calls maximum per cohort.
Run four questions twice per condition, reversing all three arms on repetition
two. Preserve the original versus Lean relative order. Rotate the position of
the selective arm by task. Space calls at least four seconds apart. No fallback
model, grading feedback, replacement trials or quality retries.

## Reporting

Show all attempts, exact correctness, input, generated and total tokens, calls,
full reads, selective queries and summed request times. Compare savings only
on matched correct decisions. Report incomplete or interrupted collections
explicitly. Request times exclude local filtering and deliberate pacing and
include provider variability. These are decisions over saved reports, not
autonomous editing, measured billing savings or proof of automatic activation.

## Separate follow-up for a known test name

After the repository run, both discovery attempts requested an empty string.
The harness rejected these requests before lookup. The instructions said
literal text but did not specify that empty text was invalid. Keep both scores.

Freeze a new workload before any follow-up calls. Look up the exact duration
of the first and last passing test in each of the two suites, core and
boundaries. The question gives a unique name fragment to every condition.
The model decides whether to use it in a query, request the whole report or
answer directly. Require the correct numeric milliseconds and proof that the
relevant row reached the model. Score a correct guess without evidence as
unsupported. The model never sees the answer key or grader feedback.

Keep the same three arms, instructions, order, model, limits and captures.
Do not pool these eight decisions with either discovery cohort. This is a
targeted lookup diagnostic selected after observing the original study.
