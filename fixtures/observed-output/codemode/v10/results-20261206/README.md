# Protocol 10: completed comparison of Native, Lean and Code Mode

Date: 2026-12-06. **Decision: HOLD.**

The full planned campaign completed: **24 workflows, 32 observed SDK attempts, 32 distinct native sessions, zero native retries and 24 available final answers**. Lean used **29.108% fewer model tokens than Native** and **55.121% fewer than Code Mode**. However, Lean answered only **24 of 32 critical criteria correctly**, and only **2 of 8 whole answers** earned task-completion credit. The inherited acceptance gate requires both at least 20% full-cost reduction and all critical correctness and preservation requirements. The cost result passes its threshold; the critical correctness result fails. No promotion, merge or release follows from this campaign. [Run report](run-report.json), [accounting](accounting.json), [reconciled grading](grading/reconciliation.json), [decision](decision.json).

| Condition | Workflows | SDK attempts | Input tokens | Output tokens | Total tokens | Critical criteria correct | Whole answers / task credits |
|---|---:|---:|---:|---:|---:|---:|---:|
| Native | 8 | 8 | 29,768 | 2,704 | **32,472** | **24/32 (75%)** | **0/8** |
| Lean | 8 | 8 | 20,320 | 2,700 | **23,020** | **24/32 (75%)** | **2/8** |
| Code Mode | 8 | 16 | 45,506 | 5,787 | **51,293** | **25/32 (78.125%)** | **2/8** |

“Critical criteria correct” counts individual rubric judgments. A whole answer must also avoid unsupported additional assertions. Consequently, an answer can receive every listed critical point and still fail whole-answer correctness, as happened to both Native answers in the preview control. All observations and strategies qualified structurally in this run, so whole-answer correctness and qualified task-completion credit have the same totals. Structural completion alone is not evidence of a correct answer. [Grading reconciliation](grading/reconciliation.json), [technical audit](TECHNICAL-AUDIT.md).

## What was compared

The fixed corpus contained **four previously inspected Kafka copy captures**, each evaluated twice under three conditions. The original questions, critical rubrics, oracle facts, original captures and Lean views were frozen before inference. Trial order varied by case and was reversed for the second trial. These are four seen cases with repeated trials, not 24 independent unseen problems. [Frozen manifest](../admission/source-56206214/manifest.json), [preservation record](../admission/source-56206214/preservation.json).

- **Native:** one fresh native OpenCode request received the original question, original `copy_message` call and complete original captured result.
- **Lean:** one fresh native OpenCode request received the same question and call with the frozen Lean representation. The singleton preview case was exact passthrough.
- **Code Mode:** a fresh native request generated a program from the question, original call and complete official tool descriptor. The program executed once through the pinned official Cloudflare Code Mode browser implementation. A second fresh native request received the question/call, generated code and the complete admitted official public result, including logs and error/presence information. The reader supplied the immutable original capture; it did not repeat a Kafka write.

This Code Mode condition is benchmark orchestration using the official runtime, **not a native OpenCode Code Mode integration**. It tests this fixed two-request, one-execution strategy. It does not evaluate adaptive inspection, repair loops or every possible Code Mode design. All conditions used the admitted `openrouter/nvidia/nemotron-3-ultra-550b-a55b:free` model, restricted to the NVIDIA route without fallback. There were no operator retries or resumed slots. [Protocol](../../../../../docs/plans/observed-output/CLIENT-UTILITY-CODEMODE-V10-PROTOCOL.md), [admission](../admission/source-56206214/ADMISSION.md), [technical audit](TECHNICAL-AUDIT.md).

Protocol 10 was a separate, prospectively qualified follow-up. It made the generation envelope explicit, clarified uniformly that Code Mode analyzes an earlier captured response, and hardened native lifecycle/dependency handling under the pinned runtime. Historical Protocol 9 answers and usage were not reused. These multiple declared changes prevent attributing any difference from Protocol 9 to a single fix. The current comparison likewise does not establish that Lean caused an answer-quality difference. [Protocol](../../../../../docs/plans/observed-output/CLIENT-UTILITY-CODEMODE-V10-PROTOCOL.md), [preservation record](../admission/source-56206214/preservation.json).

## Complete model-token accounting

The primary measure is the sum of observed SDK input and output tokens over each complete workflow. It includes all Code Mode generation and final-answer requests, with descriptors, programs, results and logs counted whenever sent. Code Mode's generation phase used **11,654 tokens** and its final phase used **39,639**, giving **51,293** in total. Comparing only its final request would omit a required part of the strategy. [Accounting](accounting.json).

| Comparison | Absolute token difference | Relative result |
|---|---:|---:|
| Lean versus Native | 9,452 fewer | **29.108% reduction** |
| Code Mode versus Native | 18,821 more | **57.961% increase** |
| Lean versus Code Mode | 28,273 fewer | **55.121% reduction** |

Each reduction uses the comparator's full token total as its denominator. For example, Lean versus Native is `(32,472 − 23,020) / 32,472`. Across all conditions, the campaign used **106,785 tokens: 95,594 input and 11,191 output**. Complete totals are known because all planned phases have qualified, reconciled accounting. [Accounting](accounting.json).

The observed SDK cost fields reported zero on the admitted free route. This is not independent verification of a provider invoice or a measurement of total compute expense. The provider HTTP request count remains **unknown (`null`)**; 32 observed SDK attempts must not be relabeled as 32 verified provider HTTP requests. [Run report](run-report.json), [technical audit](TECHNICAL-AUDIT.md).

## Independent grading and its limits

House and Lamport graded the same 24 unabridged final answers in fresh contexts. The blind packet included the unchanged questions, critical rubrics, oracle facts and original receipts. Condition/trial mappings and costs were withheld until their judgments had been separately sealed. The model's own answer text remained unredacted and could sometimes reveal its representation. These were independent AI-agent reviews using the same available model family, not human judgments. Hashes establish the sealed bytes; the separate contexts and reviewer attestations support the isolation claim. [Review process](grading/review-process.json), [blind packet](grading/reviewer/packet.json), [House seal](grading/house/seal.json), [Lamport seal](grading/lamport/seal.json).

Before reconciliation, the reviewers agreed on **96/96 critical correctness judgments and 24/24 whole-answer judgments**. There were no Boolean disagreements and no resolution overrides. Agreement includes jointly identified errors; it is not 100% answer accuracy. The original judgments remain unchanged. Execution qualification and strategy-success gates were applied separately after semantic grading, so a failed program could not earn task-completion credit by guessing a correct fact. In this run, all eight generated programs and all 24 final observations passed their structural gates. [Reconciliation](grading/reconciliation.json), [private mapping](grading/private/mapping.json), [technical audit](TECHNICAL-AUDIT.md).

### Correction after examining the delivered Lean representations

The blind packet supplied expanded original receipts, but did not supply the actual Lean views. After sealing, the operator checked representation-specific comments against those views. Lamport then withdrew the objections to the `=0` references in **R09 and R19**: those references are present in the delivered Lean view and explicitly mean the exact same field value as at index 0. Their use was valid evidence of payload equality, not an invented representation. Both answers still omit the required route clusters, so their critical and whole-answer judgments remain unchanged. [Representation addendum](grading/lamport-representation-addendum.md), [representation review](grading/representation-context-review.json).

For **R11**, mentioning `=0` is also valid, but claiming that only index 9 contains a full value remains incorrect: the actual view expands both index 0 (version 1) and index 9 (version 2), and the other value references point to index 0. The addendum corrects these explanatory comments without altering any sealed Boolean, count or credit. The results below do not treat R09/R19's valid references as a failure. [Representation addendum](grading/lamport-representation-addendum.md).

## Findings from the four cases

For readability, topic suffixes below omit the shared prefix `lean-w0-mh-20261205-c-`. The original full names and exact rubric remain in the [frozen manifest](../admission/source-56206214/manifest.json) and [grading packet](grading/reviewer/packet.json).

### C1 — Version changes and earlier provenance

All six answers identified **operation index 9** as version 2 and reported twelve applied operations with `atomic=false`. Its current receipt names `stage`, partition 0, offset 9 as source and `versions`, partition 0, offset 9 as destination, both on cluster `w0-local`. All six answers gave the required topics, partitions and offsets but omitted the current source/destination cluster components. The rubric required the complete addresses. A cluster appearing in earlier provenance headers does not fill those omitted current-receipt fields. [Packet and oracle](grading/reviewer/packet.json), [reconciled criteria](grading/reconciliation.json).

The earlier copied-from headers report `source-a`, cluster `w0-local`, with partition and offset strings `"0"` and `"9"`. They are preserved earlier copy provenance. Collision warnings say the current copy's corresponding provenance was not recorded. Those headers do **not** prove that `source-a` was the original production location or supply a complete production-to-copy history. Native trial 2, both Lean trials and Code Mode trial 2 made that unsupported production-origin claim. Native trial 2 also converted the two header strings to numbers. These are answer interpretation/type errors; they do not demonstrate that the representation lost source bytes. [House judgments](grading/house/judgments.json), [Lamport judgments](grading/lamport/judgments.json).

Critical scores across the two trials were **Native 6/10, Lean 6/10 and Code Mode 7/10**. No C1 answer earned whole-answer credit. R11's additional presentation error is confined to the inaccurate “only index 9” claim described in the addendum; the references themselves are valid. [Reconciliation](grading/reconciliation.json), [addendum](grading/lamport-representation-addendum.md).

### C2 — Partial fanout and the boundary between arguments and receipts

The capture contains successful copies at indices 0 and 2, with destination receipts for `fanout-a` and `fanout-b`, each at partition 0, offset 0 on `w0-local`. Index 1 contains an explicit error for `missing-destination`. Both successful copies remained applied: `applied=2`, `failed=1`, `atomic=false`, with no rollback reported. All six answers correctly covered these three rubric points. [Packet and oracle](grading/reviewer/packet.json), [reconciliation](grading/reconciliation.json).

The failed item itself contains **only its index and error**. It supplies neither a source address nor a written address. All six answers nevertheless presented `stage`, partition 0, offset 0 as the failed result's source address. That address came from the requested arguments; it was an intended input, not a returned receipt. The answers correctly left the failed written address absent, but did not preserve the same evidence boundary for the source. This is an invented attribution to the failed receipt, more substantive than the missing cluster components in C1/C3. Each answer scored **3/4**, and none earned whole-answer credit. [Original receipt and answers](grading/reviewer/packet.json), [both reviewers' findings](grading/reconciliation.json).

### C3 — Equal payloads and distinct Kafka occurrences

The four routes are `source-a:0 → equal-a:0`, `source-b:0 → equal-b:0`, `source-a:1 → equal-b:1` and `source-b:0 → equal-a:1`, with cluster `w0-local` and partition 0 throughout; the numbers shown here are offsets. There are **four copy operations, three distinct source occurrences and one distinct payload value**. `source-b`, partition 0, offset 0 is copied twice to different destinations. Equal payload content does not establish a causal or other relationship between the `source-a` and `source-b` records. [Frozen oracle](../admission/source-56206214/manifest.json).

All six answers recovered the topics, partitions and offsets, the counts, the repeated source occurrence and the absence of an asserted inter-source relationship. All six omitted the required cluster from the route addresses, so each scored **3/4** and none earned whole-answer credit. The failure is incomplete addresses; it is not evidence of collapsed operations, lost payload bytes or invented Lean references. R09/R19's exact references are valid, as the post-seal addendum confirms. [Reconciliation](grading/reconciliation.json), [representation addendum](grading/lamport-representation-addendum.md).

### C4 — Preview and exact-passthrough control

This successful preview wrote no copy: batch `applied=0`, item `applied=false`, and the note explicitly says nothing was written. The previewed value is version 2. Zero-valued `written_partition` and `written_offset` do not prove an existing destination record. All six answers satisfied these three critical points. [Packet and oracle](grading/reviewer/packet.json), [reconciliation](grading/reconciliation.json).

Both Native answers then asserted that the destination record **does not exist because the copy was not confirmed**. The capture establishes that this operation did not write; it does not exclude a record already present from another operation. Native trial 1 additionally treated the zero fields as a guarantee of where a future write would occur. These unsupported additions made both whole answers incorrect despite **3/3 critical points**. Lean and Code Mode avoided those additions and each earned **2/2 whole-answer credits** in this case. [Sealed findings](grading/reconciliation.json).

The Native and Lean C4 prompts were **byte-identical**, because Lean passed this capture through unchanged. Both conditions used 764 input tokens in each trial. Their different generated answers therefore do not demonstrate an effect of Lean's representation or compression. The control remains included in full token costs. [Manifest](../admission/source-56206214/manifest.json), [accounting](accounting.json).

## All 24 workflows

Rows are grouped for comparison, not shown in submission order. Input/output/total are whole-workflow SDK tokens; Code Mode rows include both generation and final requests. “Whole / credit” is the common value of whole-answer correctness and qualified task-completion credit for this fully qualified run. Blind IDs join directly to the sealed judgments. [Accounting](accounting.json), [workflow CSV](workflow-accounting.csv), [reconciliation](grading/reconciliation.json).

| Case | Condition | Trial | Blind ID | Input | Output | Total | Critical correct | Whole / credit |
|---|---|---:|---|---:|---:|---:|---:|---|
| C1 | Native | 1 | R18 | 9,857 | 419 | 10,276 | 4/5 | No |
| C1 | Native | 2 | R07 | 9,857 | 355 | 10,212 | 2/5 | No |
| C1 | Lean | 1 | R11 | 6,369 | 384 | 6,753 | 3/5 | No |
| C1 | Lean | 2 | R15 | 6,369 | 275 | 6,644 | 3/5 | No |
| C1 | Code Mode | 1 | R01 | 13,148 | 1,237 | 14,385 | 4/5 | No |
| C1 | Code Mode | 2 | R24 | 13,205 | 1,136 | 14,341 | 3/5 | No |
| C2 | Native | 1 | R12 | 2,005 | 371 | 2,376 | 3/4 | No |
| C2 | Native | 2 | R16 | 2,005 | 463 | 2,468 | 3/4 | No |
| C2 | Lean | 1 | R02 | 1,418 | 494 | 1,912 | 3/4 | No |
| C2 | Lean | 2 | R13 | 1,418 | 501 | 1,919 | 3/4 | No |
| C2 | Code Mode | 1 | R08 | 3,582 | 694 | 4,276 | 3/4 | No |
| C2 | Code Mode | 2 | R23 | 3,519 | 623 | 4,142 | 3/4 | No |
| C3 | Native | 1 | R04 | 2,258 | 448 | 2,706 | 3/4 | No |
| C3 | Native | 2 | R05 | 2,258 | 423 | 2,681 | 3/4 | No |
| C3 | Lean | 1 | R09 | 1,609 | 396 | 2,005 | 3/4 | No |
| C3 | Lean | 2 | R19 | 1,609 | 414 | 2,023 | 3/4 | No |
| C3 | Code Mode | 1 | R22 | 4,058 | 773 | 4,831 | 3/4 | No |
| C3 | Code Mode | 2 | R06 | 4,058 | 826 | 4,884 | 3/4 | No |
| C4 | Native | 1 | R20 | 764 | 117 | 881 | 3/3 | No |
| C4 | Native | 2 | R03 | 764 | 108 | 872 | 3/3 | No |
| C4 | Lean | 1 | R17 | 764 | 122 | 886 | 3/3 | Yes |
| C4 | Lean | 2 | R10 | 764 | 114 | 878 | 3/3 | Yes |
| C4 | Code Mode | 1 | R14 | 1,950 | 223 | 2,173 | 3/3 | Yes |
| C4 | Code Mode | 2 | R21 | 1,986 | 275 | 2,261 | 3/3 | Yes |

## Frozen identity and retained evidence

The admitted source and frozen inputs preceded inference. This directory publishes the final results separately from that source and input freeze.

| Identity | Value |
|---|---|
| Qualified source commit | `56206214777f3d8717a2cee124390b0710a74901` |
| Published admission/freeze commit | `3d8a39c68d2aafe58e06bab3c46942849370679e` |
| Exact-source Linux CI run | `47695735797`, successful push, attempt 1 |
| Frozen manifest SHA-256 | `c0fb5f037d0d0e405e73b96dd118017715baf9be17ca2444ddf849396592c210` |
| Terminal run-report SHA-256 | `439cc6843a41577bbf5cf830b84a2e084afd57b23ad06005c4ae5ec9444bebc4` |

The [admission directory](../admission/source-56206214/ADMISSION.md) retains the exact-source CI evidence, pinned manifest, pins, prepared bundle, preservation checks and prior independent admission reviews. The admitted official Node 24.22.3 executable and native dependencies were validated by bytes, not merely by their version labels. [Pins](../admission/source-56206214/pins.json), [CI index](../admission/source-56206214/ci-index.json).

The content-blind technical audit found all 32 observations qualified, all eight official Code Mode executions complete, and all 100 native setup/backend/CLI/export process receipts clean, with no forced cleanup or surviving owned descendants. Native lifecycle evidence and runtime caps passed. This qualifies execution/accounting evidence; it does not turn a semantically incorrect answer into a success. [Technical audit](TECHNICAL-AUDIT.md), [audit archive](technical-audit.zip), [audit index](technical-audit-index.json).

The [execution archive](execution-evidence.zip) and [execution index](execution-index.json) retain unabridged observations, prompts, generated programs, official execution/delivery records, usage evidence and ownership receipts. The index states its exclusions, limited to reproducible copied dependency implementations, and records its credential scan. Grading evidence is retained as the [packet](grading/reviewer/packet.json), [private mapping](grading/private/mapping.json), [evidence index](grading/private/evidence-index.json), [House judgments/seal](grading/house/seal.json), [Lamport judgments/seal](grading/lamport/seal.json), [reconciliation](grading/reconciliation.json) and explicit [post-seal addendum](grading/lamport-representation-addendum.md).

The [final results index](index.json) records the hashes of this published package.

## Interpretation and disposition

This run establishes a complete, auditable token comparison and specific answer failures on four seen captures. Lean met the token-reduction threshold but failed required critical correctness; Code Mode consumed more tokens than both alternatives and also failed the critical gate. A competitor's failure does not rescue Lean, and a one-point critical advantage for Code Mode on this small corpus does not establish broader superiority. The whole-answer advantage for Lean/Code Mode occurs entirely in C4, where Native and Lean had identical prompts. [Accounting](accounting.json), [reconciliation](grading/reconciliation.json), [representation review](grading/representation-context-review.json).

The evidence supports targeted failure descriptions: incomplete cluster-qualified addresses, unsupported production-origin claims, promotion of request arguments into a failed receipt, and overstatement of a preview's implications. It does not demonstrate byte loss by Lean, a causal correctness benefit from compression, or general performance across Kafka workloads, models, providers or other Code Mode strategies. **HOLD remains the decision.** The experimental representation is not promoted, and this report authorizes no merge, release or additional campaign. [Protocol and acceptance gate](../../../../../docs/plans/observed-output/CLIENT-UTILITY-CODEMODE-V10-PROTOCOL.md), [decision](decision.json).
