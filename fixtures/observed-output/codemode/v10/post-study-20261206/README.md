# After Protocol 10: close the campaign, diagnose the reader contract

Date: 2026-12-06. **Protocol 10 remains completed, HOLD and unpromoted.** This is a post-study diagnosis and a concrete prospective direction, not an additional admitted campaign. It changes no source, delivered prompt, prior artifact, grade, acceptance threshold or result. No provider calls were made for this assessment.

## Decision

The present evidence supports keeping the experimental Kafka copy representation out of promotion and closing the bounded comparison. It supports a separate, narrow study of the evidence/output contract if further research is warranted. It does not justify rewriting the reducer or changing the model now.

Lean met the 20% full-token reduction threshold with 29.108% versus Native, but failed all-critical correctness: 24/32. Native also scored 24/32. Code Mode scored 25/32 and used more full-workflow tokens than either alternative. Those are results for the frozen workflow and four seen captures. [Final decision](../results-20261206/decision.json), [complete results](../results-20261206/README.md).

The original [observed-output plan](../../../../../docs/plans/observed-output/PLAN.md) bounds revision and calls for stopping after it; [Protocol 10](../../../../../docs/plans/observed-output/CLIENT-UTILITY-CODEMODE-V10-PROTOCOL.md) separately excludes an automatic additional campaign. The completed run must not become an indefinite sequence of retries until a favorable outcome appears. Any later hypothesis needs its own scope, fixed budget and prospective admission.

This decision concerns the experimental copy/multi-hop slice. It is not a re-evaluation of every released Lean profile or a claim that all Lean use is unsafe.

## What the paired answers actually show

The following table joins the existing critical booleans by case, trial label and criterion ID. It is additional arithmetic over immutable judgments, not a rescore.

| Native and Lean outcome | Critical cells |
|---|---:|
| Both correct | 23 |
| Both wrong | 7 |
| Native correct, Lean wrong | 1 |
| Lean correct, Native wrong | 1 |

The Native-only success is C1 trial 1 K04: interpreting earlier provenance without asserting an unsupported production origin (R18 versus R11). The Lean-only success is C1 trial 2 K03: preserving the header coordinate strings (R07 versus R15). Seven of Lean's eight critical misses are shared with Native in the same case/trial pairing. [Machine-readable derivation](paired-critical.json), [original reconciliation](../results-20261206/grading/reconciliation.json).

This pairing does not establish equal reader behavior or noninferiority. The trials do not share controlled randomness, the criteria within an answer are related, and only four distinct cases were evaluated. The two Lean whole-answer wins occur in the no-gain control, whose Native/Lean prompts are byte-identical. Their different generated answers cannot establish a compression effect.

The independent reconstruction checks support exact preservation of the admitted views. In particular, the current cluster fields remain literally present. Lean's eight failed critical judgments comprise four incomplete-address judgments, two unsupported source attributions to a failed receipt and two unsupported production-origin inferences. The results do not identify a missing-byte defect. Readability remains a possible influence, including R11's mistaken description of inline values, but its causal role is unestablished. [House review](house-review.md), [Lamport review](lamport-review.md), [representation correction](../results-20261206/grading/representation-context-review.json).

## Offline audit of the question and answer requirements

| Requirement | Already public in the frozen task | Finding and prospective consequence |
|---|---|---|
| Complete current addresses | C1/C3 ask for addresses; the result supplies cluster, topic, partition and offset. | The question does not enumerate the tuple. Make its components explicit in a future common contract. Keep P10's original omissions and grades unchanged. |
| Original header value types | C1 asks what the provenance headers report. | A future output contract can explicitly require preserving observed types, including strings. It must not provide the expected values. |
| Arguments versus returned receipts | The system instruction explicitly distinguishes requested arguments from reported facts; C2 asks about the failed result itself. | The instruction already existed. Repeating a warning is not a demonstrated remedy; a concrete evidence-origin format is a hypothesis to evaluate. |
| Unsupported production history | The system instruction limits answers to supplied evidence and treats unsupported conclusions as unknown. | The production-origin assertions exceed the evidence. A future contract should expose evidence origin without supplying a missing historical link. |
| Preview and record existence | C4 asks whether the zero fields prove existence; unsupported conclusions must remain unknown. | A claim about this operation's write is separate from a claim about the destination's external state. The latter cannot be inferred from missing evidence. |
| Review of representation-specific claims | The original blind packet contains expanded receipts and unredacted answers. | Future reviewers must also see the actual delivered notation and legend. Administrative condition labels and costs can stay hidden, but notation may reveal the condition; declare that limit. |

These findings come from the frozen [packet](../results-20261206/grading/reviewer/packet.json) and [prepared bundle](../admission/source-56206214/prepared.zip). The frozen `harness/utility.mjs` system instruction already says to distinguish requested arguments from facts reported by the result and to treat unsupported conclusions as unknown. Those instructions must not be described as absent.

## Concrete candidate contract for a separate study

Retain the existing outer `answer` / `limitations` JSON envelope. Apply the following same instruction to Native and unchanged Lean, without case-specific values or conclusions:

> For each requested address, report its cluster, topic, partition and offset from the requested evidence source, preserving the observed value types. Mark components that the source does not provide. For each requested factual claim, identify whether its evidence comes from request arguments, the current returned receipt or historical metadata, and give a short field path. Keep a present null value distinct from an absent field. If the supplied evidence does not establish a proposition, record that conclusion as unknown. Do not fill missing returned facts from intended arguments or historical metadata.

This specifies a prospective interface, not a validated improvement or a Lean product feature. An evidence pointer must be checked against the actual source, value, type and evidence class; a pointer alone does not prove the assertion. Unknown propositions and absent JSON fields are different states. No answer-repair model, extra producer call, semantic decoder or generic framework is part of this direction.

The meaningful change is an explicit requirement for tuple completeness, preserved types and traceable evidence origin. The old instruction against unsupported claims remains necessary. Adding redundant admonitions alone is not the proposed experiment.

## What a new experiment would have to establish

The two reviewers agree on closure and on considering a common contract before a representation rewrite. Their suggested designs differ in the question they isolate. Lamport describes Native versus Lean under one new common contract; House recommends crossing current/candidate contract with Native/Lean when the claim is that the contract improves reading. Both descriptions are retained unchanged in their reviews.

For the proposed contract-effect hypothesis, the appropriate candidate design is the **2 × 2 comparison**: Native/current contract, Native/candidate contract, Lean/current contract and Lean/candidate contract. It keeps the model, reducer and runtime fixed. A simpler two-condition comparison could evaluate Lean under the new contract, but could not establish an improvement caused by the contract relative to P10. Code Mode is unnecessary for this narrow diagnosis; its completed P10 result remains part of the record.

Before admission, a separate protocol would need to fix the sample and physical-call budget, order, exact prompts/parser, fresh corpus, oracle, grading, whole-workflow accounting and stop rules. This note deliberately admits no calls and assigns no automatic run. The old four cases are development evidence only. A future holdout must vary the relationships that determine answers, not merely rename the known topics and offsets, and must be frozen independently before candidate tuning. Synthetic contrastive cases can qualify a schema or preservation invariant; model utility and native-route claims need the corresponding real evidence.

The unchanged acceptance obligations remain full preservation, all critical correctness and at least 20% complete-cost reduction for a proposed Lean deployment. The full common-contract and answer overhead must be counted. The observed 29.108% is not a prediction after adding instructions or changing outputs. No passing Native subset may be selected after outcomes, and an unsuccessful holdout must not be repeatedly tuned and rerun as validation.

If Native continues to make the same evidence errors under the explicit contract, the next diagnosis is reader/task competence; compression is not a demonstrated remedy. If a reproducible difference with traceable notation-related evidence specifically implicates Lean, a later view change can be considered. An infrastructure problem, unknown usage, preservation loss or frozen budget exhaustion closes that prospective experiment. A remaining critical error prevents promotion.

## Assessment provenance

The two fresh AI reviewers used separate contexts and did not read each other's new reviews before finishing. They are agents using diagnostic/specification lenses, not the named human experts. The operator computed the paired table independently and reconciled the recommendations above; the original review files are retained. This was a read-only evidence assessment followed by publication of these documents, with no new benchmark inference.

The source result commit is `76dc9345825975750c00f70ca11c6c66bb8d7c7c`. All files in `results-20261206` and all older protocols remain byte-identical. [Package hashes and source bindings](index.json).
