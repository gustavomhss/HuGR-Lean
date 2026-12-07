# P13 — bounded Native/Lean evidence-contract replication

## Disposition

**Execution completed; proposed Lean use remains HOLD under both contracts.**
The observed token reductions exceed the prospective 20% threshold, but each Lean
condition retains a common critical failure and has fewer wholly correct answers
than its comparable Native condition. [decision.json](decision.json) applies the
frozen gate to the complete accounting and reconciled judgments. Experimental
Kafka behavior remains outside default activation; this is a completed unfavorable
use decision, not an infrastructure STOP or a missing-result placeholder.

The single authorized campaign completed all **32 planned workflows**, with all
32 native observations qualified. It used **32 observed SDK attempts, zero native
retries, and 32 outbound gateway dispatches**. The original report's
`completed; independent semantic grading required` status is retained byte for
byte in [terminal-report.json](terminal-report.json). The final interpretation
belongs to the separate decision and sealed semantic reviews, not a rewritten
execution report.

## What was compared

The four previously inspected controlled Kafka cases cover payload revisions and
provenance, partial fanout with failed items, equal payloads with distinct source
occurrences, and a singleton preview with no applied write. Each case appears in
four conditions and two repetitions: eight final answers per condition, 32 in all.
The original questions, common critical rubric, expected facts, Latin order,
captured results, public contracts and historical compiled Lean candidate were
reused unchanged from the frozen bundle.

`native` means the original captured result; `lean` means the frozen historical
candidate view. `current` is the existing evidence-only JSON answer contract.
`explicit` appends instructions to attribute claims to request/current
receipt/historical metadata, report address components with their observed types,
give short evidence paths, distinguish present-null from absent fields, and retain
unknowns. It supplies no case-specific answer values. Comparisons of representation
are made within the same contract; comparisons of contracts are made within the
same representation.

The historical candidate source tree is
`78ee9ba04ac329c27ca20937eb1373f949d84be1`. It was not rebuilt from the later
production registry. The production source tree remains
`af7d9732e7d5cc8890c848cff57591f463bd7b37`, as in the delivered baseline.

## Complete observed token accounting

| Condition | Final answers / qualified observations | Input tokens | Output tokens | Complete tokens |
|---|---:|---:|---:|---:|
| native-current | 8 / 8 | 25,106 | 7,495 | 32,601 |
| lean-current | 8 / 8 | 17,478 | 7,383 | 24,861 |
| native-explicit | 8 / 8 | 25,986 | 7,919 | 33,905 |
| lean-explicit | 8 / 8 | 18,358 | 7,873 | 26,231 |
| **Total** | **32 / 32** | **86,928** | **30,670** | **117,598** |

Lean used **7,740 fewer complete tokens (23.7416%)** under the current contract and
**7,674 fewer (22.6338%)** under the explicit contract. These totals include the
systems, evidence, complete answers and all observed attempts. No common overhead,
failed semantic answer or singleton was subtracted. Inclusive token detail fields
are reconciled without double counting. The token threshold alone does not decide
reader correctness or deployment acceptance.

| Case | Current-contract token reduction | Explicit-contract token reduction |
|---|---:|---:|
| Revisions and provenance | 28.3246% | 28.5216% |
| Partial fanout | 19.3124% | 15.2502% |
| Equal payload, distinct occurrences | 28.7637% | 26.7068% |
| Singleton preview | 0.0636% | 2.2541% |

The singleton's Native and Lean evidence and serialized requests are byte
identical within each contract. Its input counts are also identical: 1,140 tokens
per current-contract request and 1,250 per explicit-contract request. Its small
total differences arise from the separately generated answers, not input
compression. Keeping it in the aggregate avoids selecting only favorable cases.

Switching from current to explicit adds 1,304 complete tokens for Native and 1,370
for Lean, a descriptive difference of 66 tokens between the two contract effects.
This crossed comparison is not a compression-only estimate. Per-case and per-trial
counts are retained in [accounting.json](accounting.json); the full ordered ledger
is [slot-ledger.json](slot-ledger.json). Evidence-view UTF-8 byte sizes are recorded
separately in [view-sizes.json](view-sizes.json), not presented as model tokens.

All 32 SDK/provider metadata records report monetary cost zero. This is an
observed reported cost, not an independent billing receipt. The gateway ledger
proves 32 dispatch attempts, 32 local transport completions and 32 complete HTTP
200 responses, with zero rejected requests or violations. Provider-internal work
and an independently billed amount remain unknown. P11 and P12 remain terminal
STOP with their historical usage unknown; no combined three-campaign total is
invented.

## Independent semantic review

| Condition | Correct common critical criteria | Answers with every critical criterion correct | Wholly correct answers / qualified task credits | Full public-contract compliance (House / Lamport) |
|---|---:|---:|---:|---:|
| native-current | 47 / 50 | 5 / 8 | 4 / 8 | 3 / 8 · 4 / 8 |
| lean-current | 49 / 50 | 7 / 8 | 3 / 8 | 3 / 8 · 3 / 8 |
| native-explicit | 49 / 50 | 7 / 8 | 3 / 8 | 0 / 8 · 0 / 8 |
| lean-explicit | 47 / 50 | 5 / 8 | 1 / 8 | 0 / 8 · 0 / 8 |
| **Total** | **192 / 200** | **24 / 32** | **11 / 32** | **6 / 32 · 7 / 32** |

All observations are qualified and all answers structurally valid, so the final
whole-answer counts equal qualified task credits in this campaign. They are still
separate concepts. Thirteen answers satisfy every common critical criterion but
fail whole-answer correctness because of additional unsupported factual claims.
The original per-reviewer assertion lists, limitations, unknowns and compliance
judgments remain visible; they were not collapsed into one diagnostic opinion.

The Lean current-contract failure is the disputed grouping in **R09**
(`case-1-versions-lean-current-2`): indices 2 and 7 are correctly labeled revision
7/released but split into two separately named groups instead of the requested
shared group `[2,7]`. The explicit Lean failures are unambiguous factual mistakes
in the second repetition: **R08** assigns revision 5 to index 7 instead of the
referenced revision 7; **R24** reports four source occurrences despite the three
actual addresses; **R07** classifies absent approval as present-null. Native also
makes critical errors, including an incorrect occurrence count, contradictions
about absent/null approval, and current-copy attribution to retained historical
headers. Those baseline errors do not approve a Lean failure.

Whole-answer failures additionally include invented requested cluster values,
attribution of original production location to earlier copied-from metadata,
incorrect timing/chronology claims, and assertions that repeat markers cover
fields they do not cover. The complete evidence and specific explanations are in
[House's review](grading/house/review.md), [Lamport's review](grading/lamport/review.md)
and their exact judgment files. Missing extra field paths were not made into a
new common critical criterion; additional contract adherence remains a distinct
outcome. Both reviewers found zero of the 16 explicit-contract answers fully
compliant with all requirements of that public contract.

The explicit contract changes Native critical correctness from 47/50 to 49/50,
but whole-answer correctness falls from 4/8 to 3/8. For Lean, critical correctness
falls from 49/50 to 47/50 and whole-answer correctness from 3/8 to 1/8. Thus this
replication does not demonstrate the intended overall correctness improvement
from the extra contract. The complete token differences are reported above;
none of these descriptive contrasts establishes a population effect.

Before adjudication, the two reviewers agreed on **194/200 critical correctness
judgments** and **31/32 whole-answer judgments**. All seven conflicting booleans
are retained in [initial-reconciliation.json](grading/initial-reconciliation.json).
The [explicit resolutions](grading/resolutions.json) read five negative delivery
statements in the question's supplied-call/result scope, rather than adding a
universal statement about unrelated operations. This also resolves R29's
whole-answer disagreement. They enforce the requested shared grouping in R09.
These are disclosed interpretation decisions made after both seals; neither
original review was edited.

The final [reconciliation](grading/reconciliation.json) preserves both original
diagnostic opinions. [sensitivity.json](grading/sensitivity.json) separately
applies the same use gate to each untouched independent review: both still yield
HOLD for both Lean conditions. Crediting R09's grouping under House's alternative
reading, while holding the other adjudications fixed, would give lean-current
50/50 common critical criteria; its 3/8 wholly correct answers would still be
below native-current's 4/8. The unfavorable use decision therefore does not rest
solely on that disputed grouping.

Two fresh AI reviewers, labeled House and Lamport, received the same public packet
and their own template. Their session histories, costs, administrative
condition/trial/order labels, private mapping and each other's judgments were
withheld until their individual judgments were sealed. Notation and system text
can reveal treatment; the claim is administrative blinding only. The raw answer
text is authoritative; parsed JSON is a convenience. All 32 positions and all
200 common critical criteria are retained.

Common critical correctness, whole-answer correctness, unsupported extra claims,
honest unknowns, additional public-contract compliance, observation qualification
and qualified task credit are separate outcomes. A syntactically valid answer or
a valid evidence pointer does not establish correctness. Missing extra paths do
not retroactively fail a common question that did not require them; invented paths
remain unsupported claims. The original independent judgment bytes and any
explicit later adjudication are retained separately.

The prospective use gate requires preservation, every critical criterion correct
in both repetitions, no worse whole-answer result than the comparable Native
condition, and at least 20% reduction in complete tokens within that same contract.
A Native failure cannot rescue a failing Lean gate. The reconciler itself neither
recomputes cost nor decides promotion; [decision.json](decision.json) records that
separate determination.

## Source, qualification and execution identity

| Stage | Identity / evidence |
|---|---|
| Delivered baseline | `4ca959b3d8a8412f4db32ca960e7ec945eaad31c` |
| Qualified prospective source | `37e636076609d6274d9b4edcfa7e4b56fd7197af` |
| Exact-source synthetic CI | [47736516807, attempt 1](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47736516807) |
| Published execution/admission commit | `42484dabc7c7411603714bc763e97bf464e21bbf` |
| Single live CI | [47738843724, attempt 1](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47738843724) |
| Terminal report SHA-256 | `ef9aedac1c3dfc1ad96b294712f17458927c7612dde5e6d9980e410cbde71d39` |
| Original Actions artifact SHA-256 | `d589b69913ad7c5675d51415894c2014a0986f8196ff7448e3ff9960e2cec33d` |

Qualification passed 64 JavaScript/TypeScript tests, 14 launcher tests and 13
bootstrap tests, plus structure, typecheck and build. Two synthetic native
controls exercised the two contracts through the new gateway in a loopback-only
network namespace. The [admission](../admission/source-37e6360/admission.json)
retains the actual independent method approvals and the exact qualification.
Two earlier preparation failures and their prospective fixes remain in
[preparation](../preparation/); neither launched a real model request.

The live run started at `2026-12-07T02:55:34Z` and the Actions run was completed by
`2026-12-07T03:18:03Z`. The campaign name retains its original planning date. Each
slot used a fresh neutral native session, the fixed Nemotron 3 Ultra free model,
NVIDIA-only zero-price routing and no fallback. A single-use lease preceded each
external dispatch. There was no model availability probe, operator retry, answer
repair, replacement matrix or resume. The live branch remains at its execution
commit; it is not deleted/recreated or used as an integration trigger.

The live environment was an ordinary unprivileged GitHub Linux runner. It is not
equated with the special loopback-only qualification environment. The real key was
injected only into the admitted live step and delivered to the gateway through a
private descriptor; native sessions used synthetic local gateway credentials.
Raw outputs were preserved with explicit runtime/cache/database exclusions.

## Integrity and independent raw replay

The original [ci-artifact.zip](ci-artifact.zip) is 3,602,187 bytes. Its Actions
digest, safe member inventory and all 1,307 file hashes were verified. Its `live/`
subtree contains 1,277 retained files. The exact offline copy used for the frozen
verifier is documented outside those original bytes in
[offline-copy-origin.json](verification/offline-copy-origin.json). The
[frozen terminal verifier](verification/terminal-offline.json) passed.

The independent [House terminal audit](verification/house-terminal-audit.json)
decoded raw native SSE, checked it against retained NDJSON, reran `analyze()` from
SDK spans/native events/session exports, and reconciled the original external SSE
responses, request bodies, configuration snapshots and gateway journal for all
32 slots. Every recomputed analysis matched. It also verified the 19 prospective
source files, 70 historical pins and the current dependency installation receipt.
This auditor is distinct from the fresh semantic reviewer with the House label.

All 32 original cleanup receipts passed without timeout or forced kill. The
smallest observed monotonic gap from the final resource capture of one workflow
to preparation of the next was 10,007.456 ms. The longest workflow was 79,911.251 ms,
within the 300,000 ms cap. The audit retains 42,439 available process-status readings
and five unavailable `ENOENT` readings without filling their values. It does not
claim to identify the historical P12 SIGKILL cause.

The replay source, accounting derivation and artifact-ingestion verifier are in
[analysis](analysis/). Actions metadata and the decoded job log as returned by the
connector are retained in [ci](ci/) and [ci-job.zip](ci-job.zip). Temporary download
URLs and credential values are not part of this result package. The supplemental
credential-pattern scan is not presented as proof against every possible secret.

## Limits and delivery

These are four previously inspected controlled cases with semantic hints in their
payloads, observed twice per condition. They are not a new holdout or a production
workload. Criteria within an answer and repetitions of a case are dependent; 32
positions do not represent 32 independent cases. The fixed temperature and order
do not establish identical controlled randomness between paired generations.
The results support the bounded diagnosis reported here, not population-level
superiority, universal reliability or general noninferiority.

The research result and the delivery gate are distinct. P13 adds research
orchestration and evidence while preserving the production source, package
dependencies, historical studies and explicit research access. Final integration
uses its own exact-candidate Linux CI and independent review, recorded in
[PR #205](https://github.com/gustavomhss/HuGR-Lean/pull/205). This report does not
claim that the earlier execution CI qualifies a later integration tree. No default
Kafka activation, npm release or tag is part of this campaign.
