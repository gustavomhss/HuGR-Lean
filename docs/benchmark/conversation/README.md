# Dot · Why does the second answer disappear?

## Five axioms fixed before execution

1. **Invariants.** Keep the #311 and #312 histories, original reports, user environment and product unchanged. New ledger and isolated checkout. Hosted runners only.
2. **Success.** Separate available evidence, channel choice, valid submission and factual correctness on the same question.
3. **Quality.** Freeze schedule, source, attribution, budgets, model, grading and controls before live calls. No coaching, answer leakage or rescoring.
4. **Completeness.** Include all starts, interruptions, incomplete phases, malformed and missing answers. Never reroll.
5. **Done.** Auditable analysis, independent reproduction, precise blockers and lead review. No merge, announcement, npm or site changes.

## Context for your first day

HuGR Lean summarizes CLI output and retains the original for retrieval. This experiment qualifies the measuring instrument. In [#312](https://github.com/gustavomhss/HuGR-Lean/blob/85f84d2b37ac727b5ae1c227aff041800da0fd27/docs/benchmark/discovery/results/phases.csv), 93 two-question sessions reached both steps. Valid answer calls fell from 76 to 15. The second question had supporting evidence in 93 cases. The 78 omissions ended in stop without a tool call. The transcript did not archive public free text, so its correctness is unknown. The earlier [#311 controller](https://github.com/gustavomhss/HuGR-Lean/blob/9fa34a154b4771bcae4b0a8bbd0059212778d180/scripts/agent-tasks/progressive/controller.py) requires answer({"value":{...}}), initially sends JSON and later sends a plain user question. A diagnostic forcing one echo call cannot prove multi-turn compliance.

**Decision.** For exactly the same question, does moving it later reduce submission? Can a reminder or consistent structured request repair that gap? How often does a grounded correct answer travel through a different channel?

## Four prespecified conditions

| Arm | Message protocol |
|---|---|
| A | Historical system instruction, initial JSON and plain follow-up. Original acknowledgement and strict scoring. |
| B | A plus the same explicit instruction at the end of each question to submit via answer. |
| C | Both turns use a JSON envelope with phase and answer contract. Initial observation appears only once. |
| D | Historical question format. System explicitly permits either answer or direct JSON text. |

D changes permission. All four receive identical strict and alternative grading. Within A, the gap between correct grounded JSON and strict success measures channel mismatch under the original instruction. D−A measures an instruction change. C bundles structure and an explicit contract. Do not claim it isolates serialization alone. No forcing answer while data tools remain useful.

**Fixed scope.** Lean 0.16.2 CLI only, original receipt and tool descriptions, same generic search and line tools throughout. This holds interface constant. The claims do not cover MCP. Two independent questions per job from the original [pack](https://github.com/gustavomhss/HuGR-Lean/blob/9fa34a154b4771bcae4b0a8bbd0059212778d180/docs/benchmark/progressive/pack.py). X asks for pass/fail counts. Y asks for CRLF title and timing (coverage) or the legacy bookmarks ordinal (large). Isolated Y needs no preceding X. The ranking task was excluded because its follow-up refers to a previous ranking. Separate recorded coverage from the controlled 10,000-test stress job.

For each task and arm run XY, YX, X alone and Y alone, four repetitions with balanced arm position. **128 fresh conversations, 192 scheduled phases**. Each arm has 32 conversations and 48 phases. Keep history within each pair. The second response can benefit from evidence acquired earlier. Record this as a possible explanation. Temperature zero repetitions on two fixed inputs are exploratory.

## What is already here

- [campaign.py](../../../scripts/agent-tasks/conversation/campaign.py) defines stimuli, bounded trial loop, schedule and scoring. Only the trusted controller sees expected answers. Send only the supplied messages and tools to the transport. Use trial(pack, row, provider, scripted=False) with an exact schedule row. The provider accepts a request and returns message plus sanitized receipt or a fail-closed error as in the pinned transport.
- [check.py](../../../scripts/agent-tasks/conversation/check.py) uses scripted answers. Never load its oracle in a scored worker. It compares A with the original XY wire conversation after normalizing random receipt IDs, verifies both channels and tests malformed, duplicate, empty, contradicted and unsupported answers.
- [Hosted workflow](../../../.github/workflows/lean-conversation-qualification.yml) checks out reference 9fa34a154b4771bcae4b0a8bbd0059212778d180 separately. It pins the published npm archive and [input archive](https://github.com/gustavomhss/HuGR-Lean/actions/runs/51665289906/artifacts/17800352292). Use this recipe and the schedule hash on the PR. Never silently rebuild inputs or permit an expired artifact to change the cohort.

## Dot's implementation boundary

Read AGENTS.md, PLAN.md, src/types.ts and docs/NATIVE-PROCESS-CONTRACT.md first. Work on codex/lean-conversation-qualification in the original repo. Verify current head, changes and ownership before pushing named files. Own only docs/benchmark/conversation/, scripts/agent-tasks/conversation/ and .github/workflows/lean-conversation-qualification*.yml. No forced pushes, resets, changes to other PRs or reactivation of their ledgers.

All execution takes place on GitHub-hosted ubuntu-24.04. No Mac, global install or local credentials. Check branch/workflow write and Actions read access. Implement a separate live collector, durable start/outcome ledger, fake crash/resume exercise, sanitized analysis and read-only verifier. Reference [the prior collection](https://github.com/gustavomhss/HuGR-Lean/tree/85f84d2b37ac727b5ae1c227aff041800da0fd27/scripts/agent-tasks/discovery) for operational patterns only. Never reuse its state, triggers, run IDs or quota reservations.

1. Keep normal CI secretless. Use a dedicated owner-authorized request-only push to the exact branch and fixed file path after tested code is frozen. Verify original repo, actor, driver and workflow digests, input and prior checkpoints before granting model access. No fork code, pull_request_target, arbitrary refs or automatic inference on ordinary edits. One active batch, no cancellation. Read-only Actions and contents token.
2. Isolate the trusted fixed-destination transport. Inject LEAN_OPENROUTER_NATIVE_TEST_KEY as OPENROUTER_API_KEY only there. Never expose credentials to tools, prompts or evidence. Confirm the pinned #311 Lightning model nvidia/nemotron-3.5-lightning:free on Nvidia via OpenRouter, exact endpoint/tag, function support, availability, context, free pricing and quota. No paid calls or substitution. Test a two-question unforced synthetic exchange before scoring. Keep compliance failures as diagnostic data. A model omitting answer is a measured outcome, not a reason to select a better model or retry.
3. Temperature 0, reasoning low, 4096 completion tokens per generation, ten generations and twelve tool calls per conversation, 90 seconds per request, 16,384 UTF-8 bytes per observation. At least four seconds globally between generation requests. Up to 1,280 scored requests, subject to quota. No retry. Pause on drift, provider errors, ambiguous pricing or insufficient quota. Keep diagnostics separate.
4. Persist and verify a unique start before scoring and a sanitized outcome after each run. Bind to study, frozen driver, schedule, run, attempt and slot. Keep interruption records and never repeat a started slot. Resume untouched slots from verified history only. Prove this with two secretless runs across runner teardown. Preserve all failures, handle invalid transport, unknown usage, forged IDs, answer bundles, pagination and duplicate attempts. Stop on missing or conflicting history.

## Analysis frozen before scoring

Primary measure is valid answer submission, regardless of factual accuracy. Match task, question, arm and repetition. For X compare second in YX against first in XY and isolated X. For Y compare second in XY against first in YX and isolated Y. Report denominators, raw transitions and percentage-point differences. Compare these gaps across arms against A. Count scheduled, observed and fully matched sets separately. Missing observations stay unknown. Avoid pooling jobs to manufacture significance.

Report the following separately for every phase.

- Evidence visible **before** the terminal bundle using the pinned original question-specific judge. Show the first route and any retrieval preceding submission. Simultaneous calls cannot consume each other's results.
- Channel, stop reason, valid envelope, exact keys and types, exact facts, strict grounded success and any grounded direct JSON or tool success. Keep strict success as the historical reference everywhere, including D. A successful envelope with a wrong value is a submission and an incorrect answer.
- Secondary narrow fact match for an isolated ordinal, pass/fail sentence, exact title with timing or fenced JSON. This grammar does not judge arbitrary prose. Unrecognized prose is unclassified. Never present it as wrong or reconstruct old text. Compare public content only in memory. Persist flags, hashes and counts, never raw model text, tool arguments, reasoning, keys or private trace content.
- Original recorded=true acknowledgement is retained for comparability. Flag invalid confirmations, mixed bundles and duplicate calls. Duplicate JSON keys are rejected defensively, a difference from the permissive original parser. No automatic repair or hints.
- Report schema and message overhead, observed prompt plus completion tokens, stop conditions, calls, tool errors, provider wait, pacing and elapsed time. Use attempt-level usage, no double counting of reasoning or cache. Separate budgets exhausted from stop and failures. The ended status denotes phase boundaries only. Require every scheduled phase to be strictly correct for conversation success.

Conclude whether the same facts are lost at retrieval, public response, submission or judging. State unresolved alternatives. A position effect includes accumulated history and evidence. Do not infer private reasoning, generalize to all models, revise #311/#312 scores or claim an improvement from changing the denominator. Deliver the 128-slot ledger, 192-phase table, reproducible analysis, matched comparisons, exact workflow links and artifact digests in this draft PR. Leave for review.

## Final review

Completed: 128 unique scored starts and outcomes, 192 scheduled phases, 191 observed and one preserved transport interruption. See [final delivery and eleven answers](final-delivery.md), [independently audited metrics](results/audit-summary.md), and [checksums](results/SHA256SUMS). No more inference is needed.
