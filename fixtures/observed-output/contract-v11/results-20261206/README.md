# Protocol 11 — interrupted run, preserved evidence and mechanical closure

**Disposition: STOP / incomplete observation; no P11 utility comparison and no promotion.** One exact user prompt was submitted to the native OpenCode host. The available evidence does not establish how many SDK or provider HTTP requests occurred, what tokens or monetary cost accrued, or a qualified native shutdown. The 31 later workflows were not initiated. No final answer text was recovered.

The admitted source is `3ca6ca31fd295cd8d313da84e31062392cf8b7be`; the published input freeze is `b14d22136d3a8bd9761a622dbc81345a06217a6c`. The frozen manifest remains `69441567b3e488a5db4fb942b4c028e0dcb8769fef47908a5ce56c330e8f66c5`. This closure changes no source, model, contract, question, capture, rubric, prior result or historical approval. It made no new provider request and does not resume or replace the interrupted matrix.

## What is known

| Quantity or property | Supported state |
|---|---|
| Planned final workflows | 32 |
| Known submissions to the native host | 1 |
| Later workflows not initiated | 31 |
| Observed SDK request count | Unknown |
| Provider HTTP request count | Unknown |
| Native retries | Unknown |
| Incurred input, output and total tokens | Unknown |
| Monetary cost | Unknown |
| Recorded final answer texts | 0 |
| Qualified completed workflows | 0 |
| Qualified normal cleanup | Not established |
| Semantic judgments | None produced |
| Token reduction and contract-effect comparisons | Unavailable |

The [independent interruption audit](interruption-audit.md) identifies the native session associated with this run's exact working directory. Its user message matches the 23,712-byte frozen first prompt and its SHA-256. An assistant placeholder with no answer parts and native streaming-path log entries establish entry into native processing. They do not prove an HTTP request, completed SDK attempt or provider response. The SQLite placeholder's zero counters are defaults and cannot be used as evidence of zero usage. The [scoped native extract](native-extract.json) retains the relevant session projection and selected log events without publishing a global database.

The original run never persisted its terminal `report.json`, first-slot `result.json`, SDK span export, session export, SSE closure, backend/process termination or native lifecycle receipts. The launch receipt still says `running`; that is an unchanged startup record, not a current execution status. The audit's later absence of the named PIDs does not prove normal bounded cleanup.

## Administrative interruption

Automatic approval review rejected the launch. Its [literal rejection](POLICY-REJECTION.txt) and [provenance](policy-provenance.json) are retained. It stated that external egress to OpenRouter, temporary credential use and prompts it characterized as private Kafka captures lacked sufficient end-user-authored payload/destination authorization. That statement is the platform review's reason, not a replacement for the independently established corpus provenance.

The audit traced the corpus to controlled, code-authored seed data captured through an unmodified producer in two disposable Linux CI Kafka clusters. This supports a controlled native corpus; the retained construction evidence does not support describing it as private production Kafka activity. That provenance finding does not waive the rejection. No workaround, indirect provider call, matrix continuation or replacement was attempted by this closure work. A future external study needs explicit destination/payload authorization and a separate prospective protocol.

## Original evidence and exact retention

`raw.zip` is 1,423,234 bytes, SHA-256 `3d7aee46643116fafb46809d2ea70a26271871b8aafcee4e7336f17b9da8fe0a`. Its [index](raw-index.json) lists all 433 members and distinguishes original execution/launcher artifacts, earlier synthetic qualification, policy transcript records, derived audit and retention metadata.

The archive preserves all 427 retained files from the original execution and launch directories. Their bytes were rechecked against the originals after copying. Only the two reproducible copied `node_modules` trees were omitted, with paths, sizes, counts and retained validation-receipt references recorded in [original-source-index.json](original-source-index.json). No original run or launch file was rewritten. The exact local expansion is `raw-evidence/`; it is reproducible from the archive and need not be committed separately.

Earlier synthetic native controls are present under `execution/admission-evidence/` because the runner copied its admission evidence. They belong to qualification and are **not P11 real inference attempts or costs**. The interrupted-run accounting never reads them as such.

The audit is explicit about its own read-only SQLite inspection: the first inspection changed shared-memory bookkeeping while the main/WAL modification times remained at the interrupted run. It does not claim byte preservation of that cache. Subsequent scoped queries used a transient copy. No global database is included in this package.

## Derived accounting and grading availability

[slot-ledger.json](slot-ledger.json) and [accounting.json](accounting.json) are **post-interruption projections**, not original runner receipts. The separate `derived-observation/` directory contains the same projected report and 32 projected result files so the existing offline packet builder can retain every planned slot. The originals remain only in the retained raw evidence.

Relative provenance paths inside the projected report, including its byte-identical `accounting.json` copy, use `derived-observation/` as their base. Thus `../raw-evidence/audit/...` refers to the exact audit member after expanding `raw.zip` into `raw-evidence/`. It is not a path relative to the top-level accounting copy.

The projection follows the audit: first `attempted: true` means submission to the native host, while `nativeSubmissionKnown: true`, `providerRequests: null`, unknown SDK/retry/usage and `observationComplete: false` keep the evidentiary boundaries explicit. The other 31 slots have `attempted: false`. No `answer` field is invented. `finalAnswerValid: false` denotes lack of a recorded valid final answer, not a semantic judgment about an unseen response.

The unchanged pure `studySummary` function computed the totals. Its `known*Subtotal` fields are zero because there are no retained qualified attempt records; they do **not** establish zero incurred tokens, zero provider calls or zero cost. All full condition totals, full campaign tokens and comparisons remain null. The projected report SHA-256 is `4525d6566d8179842c2a8a9fe7cfd97ba1293c373d0a00547e33507bde32e99f`.

The unchanged offline grading-packet builder produced 32 positions with no recorded answer fields. Two fresh independent AI reviewers then inspected all 32 positions and sealed their own availability reviews: 200 critical judgments, 32 whole-answer judgments and 32 contract-compliance judgments remain null in each review. They assigned no semantic score. The original generated templates remain `ungraded`. Both real seals were validated before [reconciliation](grading/reconciliation.json); no differences required adjudication, and no quality-agreement percentage is inferred from zero available answers. See [GRADING-AVAILABILITY.md](GRADING-AVAILABILITY.md) for the generic packet schema's terminology limits under this derived input.

## Delivery consequence

The [decision](decision.json) closes this matrix without a utility result. Earlier P10 HOLD findings remain unchanged. This evidence can be integrated with the authorized delivery work while Kafka search/copy experiments remain inactive by default. Such integration is not feature promotion and does not include npm publication or a tag release.
