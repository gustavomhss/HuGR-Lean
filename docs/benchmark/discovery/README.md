# Dot handoff · Discovering saved logs in HuGR Lean

## Five axioms fixed before execution

1. **Invariants.** Preserve the original reports, failure semantics, generic tools, product, other checkouts and the closed [#311](https://github.com/gustavomhss/HuGR-Lean/pull/311) study ledger. Use GitHub-hosted runners only.
2. **Success.** Measure spontaneous native recall, selective retrieval, evidence available before the answer, correct submission and cumulative work separately.
3. **Quality.** Freeze inputs, prompts, schemas, order, provider, budgets and judging before scoring. Keep all keys, private reasoning, expected answers and future questions outside the worker.
4. **Completeness.** Reconcile every assignment, including missing answers, tool errors, interruptions and missing usage. No retries of started slots.
5. **Done.** Deliver reproducible evidence, limitations and a reviewable draft. No merge, product edits, release or public announcement.

## Your first day

Lean 0.16.2 summarizes eligible command output locally and issues a receipt for the original. The agent can retrieve details through CLI or a Model Context Protocol (MCP) tool. The earlier [audit](https://github.com/gustavomhss/HuGR-Lean/blob/9fa34a154b4771bcae4b0a8bbd0059212778d180/docs/benchmark/progressive/final-delivery.md) used Nemotron 3.5 Lightning. CLI recall was never chosen. Nine MCP calls included one selective query. The generic search tool could already read originals by job name. In 16 Lean follow-ups for CRLF and legacy bookmarks the evidence was present, but only two submissions passed. A model can find the fact and still omit the mandatory answer call.

**Question.** Does a typed receipt or a clearer description of selectors change the route chosen and improve task completion or cost? This is a study of presentation in a controlled replay. It cannot establish model intent, real shell activation or universal savings.

## Frozen 2 × 2 design

| Group | Receipt field in model-visible JSON | Native tool descriptions |
|---|---|---|
| A | Original JSON string | Original |
| B | Parsed object, same fields and ID | Original |
| C | Original JSON string | Capability wording |
| D | Parsed object, same fields and ID | Capability wording |

Only the field type and top-level native descriptions change. Names, parameter schemas, ID length, CLI access, tool implementations, instructions, generic direct search, line reads and answer format remain unchanged. No extra hints. The CLI stratum has lean_cli. The MCP stratum has both lean_cli and lean_recall. Compare A–D within each stratum. Do not credit all native calls to MCP.

Four repetitions × four groups × two interfaces × three tasks = **96 slots** in 24 matched blocks. Each task/interface/repetition shares a tool order. Each group occupies every execution position once and sees native tools first twice and last twice per task/interface. Order is balanced as a nuisance factor. Repetition and order are coupled, so a causal position claim would need a separate study.

| Task | Phase 1 | Phase 2 |
|---|---|---|
| coverage | Count passes and failures | Give the CRLF title and timing |
| large | Count 10,000-test suite results | Recover the legacy bookmarks test number |
| slowest | Rank five timings across two jobs | Identify the third test and its job |

Use the exact [questions and judge](https://github.com/gustavomhss/HuGR-Lean/blob/9fa34a154b4771bcae4b0a8bbd0059212778d180/docs/benchmark/progressive/pack.py) inside the controller only. Large is a controlled stress case. Report it separately. The other two use recorded reports. No raw/RTK arm in this study.

## Qualification and execution

Read AGENTS.md, PLAN.md, src/types.ts and docs/NATIVE-PROCESS-CONTRACT.md. Work on codex/lean-recall-discovery in the original repo, base delivery/github-ready. Check current head and owner before each named-file commit. Never force-push or reset. Own docs/benchmark/discovery/, scripts/agent-tasks/discovery/ and .github/workflows/lean-recall-discovery*.yml only.

The [offline workflow](../../../.github/workflows/lean-recall-discovery.yml) is the runner recipe. It checks out the earlier controller at 9fa34a154b4771bcae4b0a8bbd0059212778d180 in a separate directory. It does not start any of its workflows. Preserve published binary checksums, [qualified archive](https://github.com/gustavomhss/HuGR-Lean/actions/runs/51665289906/artifacts/17800352292), manifest pin and the schedule digest in this PR. Stop on drift or expired evidence. Never replace captures silently.

[study.py](../../../scripts/agent-tasks/discovery/study.py) wraps the pinned trial at the provider boundary. Pass only visible requests to the transport. Use trial(pack, row, provider, mode="scored") with each exact schedule row. Keep PYTHONPATH as in CI. Preserve transport request_hash and separate presentation_hash. Keep the controller's original isolated session, history, bounds, evidence checks and strict judge. [check.py](../../../scripts/agent-tasks/discovery/check.py) is an offline oracle using published binaries and scripted answers. Never import it into live collection. The discovery-offline artifact contains a schedule and scripted checks only.

### Remaining assignment for Dot

1. Verify write access to this PR branch and workflows, Actions reads and artifact downloads. Use ubuntu-24.04 exclusively. No dependency on a Mac. Implement a separate lean-recall-discovery-collect.yml, new discovery ledger, sanitized export and read-only auditor. Do not reuse #311 start IDs, trigger files, schedules, state or write paths. Use a unique study ID, schedule hash, frozen driver SHA and slot ID. The earlier transport is pinned for reference. Keep its fixed destination and credential isolation.
2. Prove the full orchestration with a fake provider first, including malformed requests, invalid receipt, missing usage, model drift, pagination, interrupted run and restart on a fresh runner. Reject duplicate starts. Keep ordinary pushes, PR events and forks secretless. A new workflow on this branch cannot rely on manual dispatch from the default branch. Use an explicit, owner-authorized request-only commit on the exact original branch with a single fixed request path. Verify actor, tested parent code, immutable workflow, checkpoint chain and green offline checks before access. Do not run untrusted refs. Limit runner token to contents/actions read. One concurrency group, no cancellation or simultaneous batches.
3. Inject repository secret LEAN_OPENROUTER_NATIVE_TEST_KEY as OPENROUTER_API_KEY only into the trusted transport step. No key in subprocesses, logs or artifacts. Qualify nvidia/nemotron-3.5-lightning:free on Nvidia via OpenRouter with the exact endpoint and tag from the pinned ledger. Validate free pricing, quota, context, function support, health and a minimal unscored exchange. Temperature 0, reasoning low, four-second minimum spacing, 90 seconds per request, 4096 completion tokens per generation, ten generations and twelve tool calls per slot, 16,384 UTF-8 bytes per observation. Maximum 960 scored requests, never a target. No paid calls, fallback, reroll or model change. Pause on provider faults or uncertain cost. Complete all independent work if blocked.
4. Before each scored start persist and verify a unique durable start artifact. Save each outcome with hashes and a sanitized receipt. Resume from the full verified chain across ephemeral runners. Preserve orphan starts as interrupted. Never blindly rerun a failed workflow. Stop on conflicting or missing history. A batch must finish with enough time for uploads.
5. Publish evidence in this draft PR only. Provide exact source, workflow runs, SHA-256 checks, all 96 slot statuses and a reproducible machine-readable report. No private reasoning, secrets or raw provider messages.

## Prespecified analysis

Primary endpoint is the fraction of scheduled trials in which at least one native recall was attempted. Show observed denominators too. Separate absence of evidence from verified non-use. Report CLI and MCP calls individually, selective attempts, successful selectors, full reads, first data route, generic searches, errors and redundant reads. Distinguish setup (opening a job) from inspecting its details. Group bundled calls as simultaneous decisions. Do not infer a reaction to a result in the same bundle.

For each phase show evidence delivered before submission, structured submission, exactness, strict grounded success and finish reason. A missing answer stays missing even if evidence was present. Do not infer free-text correctness. Show actual cumulative input plus completion, schema overhead, repeated context, tool calls, bytes and time. Never double-count cached or reasoning tokens. Missing usage is unknown. Include unsuccessful work and separately show complete matched successes with denominators.

Within each task/interface block report B−A, D−C, C−A, D−B and interaction (D−C)−(B−A). Average matched contrasts equally and show raw counts, missing blocks and order strata. Four repetitions are exploratory. More recall calls alone are insufficient to recommend a product change. Do not alter this design mid-study. Short IDs, renamed tools and alternative submission formats belong to separate follow-ups.

## Final review

Collection complete: 96 unique scored starts and outcomes, no untouched slots. See [final delivery and recommendations](final-delivery.md) and [audited results](results/final-report.md). No further model calls are needed.
