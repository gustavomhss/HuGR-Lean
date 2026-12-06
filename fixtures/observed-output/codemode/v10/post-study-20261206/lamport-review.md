# Fresh specification review after Protocol 10

Lens: specification and proof obligations associated with Leslie Lamport's work; this is an independent AI review, not a statement by Leslie Lamport. Read the frozen results, rubric, delivered views/prompts, reconstruction oracle and campaign scope. No new inference, credentials, repository edits or historical regrading were performed.

## Disposition

**Keep Protocol 10 at HOLD and close the bounded campaign.** Do not promote the experimental copy reducer or automatically schedule another benchmark. The original observed-output PLAN, utility-gate section, permits the initial matrix and one revision and explicitly says to stop rather than expand the architecture. Protocol 10 itself gives no automatic authorization for an additional campaign. “What next?” warrants a concrete direction and disposition; it does not by itself require another 32 submissions.

The useful next deliverable is a short closure note distinguishing preservation, observed usability and deployment acceptance. An optional new research proposal may specify a common evidence/output contract and a genuinely new evaluation, with its own scope and budget; it is not unfinished Protocol 10 work. The present evidence does not justify a compressor rewrite, extra reads, extra model calls, a generic framework or model/provider substitution.

## What the evidence supports

1. **A real, bounded cost result:** Lean used 23,020 full-workflow model tokens versus Native's 32,472, a 29.108% reduction on these four seen captures and two trials. It cleared the frozen cost gate. Code Mode used 51,293 tokens for its particular two-request strategy. These are observed workflow-token results, not universal savings or causal quality estimates.
2. **A separate preservation property:** the frozen independent decoder expands `=N` at the same allowed field path of an earlier operation, requires an inline target, preserves untouched characters, and asserts equality with the complete original string. Its contract explicitly covers bytes, lexemes, keys, member/occurrence order and whitespace. The admitted reconstruction checks and unchanged passthrough control support losslessness on this corpus. This is stronger than merely saving the original elsewhere; it is still not a universal proof over every future input.
3. **A failed task-acceptance result:** Lean has 24/32 correct critical criteria and 2/8 wholly correct answers. Native has 24/32 and 0/8; Code Mode 25/32 and 2/8. Structural success is not semantic success. Competitors' failures cannot satisfy Lean's absolute all-critical gate.
4. **Specific model errors, not a demonstrated disappearance of evidence:** all arms omitted required current route clusters in C1/C3; all attributed the requested source to C2's failed receipt although the result contains only index/error. Several answers overclaimed original production history from earlier copy headers. These are real task failures. Their source facts remain in the delivered Lean view. R11 additionally misdescribed which values were inline; this is a potential readability issue worth preserving as a hypothesis, not proof of data loss.

## The aggregate tie is insufficient

Descriptive pairing by case/trial/criterion gives:

| Native / Lean correctness | Cells |
|---|---:|
| Both correct | 23 |
| Both wrong | 7 |
| Native only correct | 1 |
| Lean only correct | 1 |

The Native-only cell is C1 trial 1 K04 (R18 versus R11: provenance interpretation). The Lean-only cell is C1 trial 2 K03 (R07 versus R15: header strings versus numbers). Thus “same 24/32” does not establish that Lean preserved every behavior Native got right. Conversely, one discordant cell does not isolate a causal Lean regression. The trial labels do not establish common randomness; the experiment has only four distinct, already inspected cases.

Both Lean whole-answer wins over Native occur in C4. The Native/Lean prompts are byte-identical because the candidate passes that capture through unchanged. This is direct evidence that different generated answers can occur without any representation difference. It rules out attributing those wins to compression. It does not mathematically explain away every difference in other cases.

Do not reinterpret missing clusters as corrupt routes; do not reinterpret valid `=0` evidence as fabrication. Do not delete provenance errors merely because the inputs were reconstructible. The fixed Boolean grades and HOLD all remain intact.

## Three specifications that must stay separate

Let `E` encode a captured receipt `x`, `D` independently decode it, and `M` be a model answering question `q` under contract `C`.

- **Representational preservation:** for every admitted input in the claimed domain, `D(E(x)) = x` at the declared equality level. Passthrough is the identity. Admission/decline behavior, metadata and operation execution are separate preserved obligations.
- **Reader utility:** the propositions in `M(q, E(x), C)` answer the requested questions, retain required types/presence distinctions and are entailed by the permitted evidence. Neither reconstruction nor equal aggregate accuracy implies this predicate.
- **Deployment acceptance:** the candidate must meet its prospective correctness, preservation, native-integration, resource and complete-cost criteria. Under the current gate, all critical questions must pass in both trials. A baseline can be incompetent while the candidate also remains unacceptable.

A stronger baseline is useful for diagnosis: if an explicit fair contract still produces shared Native/Lean failures, the limiting problem may be task specification or reader competence. But “Native also failed” is not an exemption from deployment quality, and making Native pass is not itself proof Lean passes. Future research could examine relative noninferiority, with a prespecified margin and adequate independent cases; that would answer a different question and cannot retroactively replace this absolute gate.

## Smallest defensible prospective hypothesis

If a separately authorized project is worthwhile, first test **whether one common, generic evidence/output contract improves complete evidence reading without changing the reducer**. Keep the pinned model and existing candidate initially; compare Native and Lean. Code Mode is unnecessary for this first narrow diagnosis and can remain a separately scoped competitor study. Freeze every intended change before inference and count the full instruction/output overhead.

A minimal contract should require:

- Complete addresses with `cluster`, `topic`, `partition`, `offset`, plus evidence origin (`request`, `current_receipt`, `earlier_header`). Request intent never becomes a returned receipt.
- Explicit evidence availability. Use a tagged representation such as `{state:"absent"}` versus `{state:"present", value:null}`; task-level `unknown` is distinct from a JSON field's absence. Do not invent values to fill required schema slots.
- Separate operation outcome, destination-record existence, and claims about historical provenance. Missing evidence supports an unknown answer, not the negation of a proposition. Preserve strings such as header `"0"` without numeric coercion.
- A short evidence pointer for each requested factual claim; an independent checker verifies the pointer's location, value/type and evidence class. Merely attaching a pointer does not prove the claim. Narrative additions remain gradeable assertions.

This is a **prospective interface experiment**, not permission to insert the four known answers into prompts. A single generic contract must apply equally to all arms. Existing cases are development examples only. A new contract, schema or validator changes the workflow and requires new evidence and complete cost accounting; it cannot improve Protocol 10's published score.

## Anti-overfitting and proof obligations before any future run

1. Freeze supported-domain grammar and an independent reconstruction specification. Check exact reconstruction, unambiguous references, full operation multiplicity/order, typed values, arbitrary supported whitespace/escapes, genuine literal `=0` strings, failures, and safe decline/passthrough. Do not claim totality outside the admitted domain.
2. Write and mechanically exercise the common contract with locally constructed positive and negative examples, without model calls. Deterministic checks can validate schema and evidence entailment where decidable; they do not supply missing semantic judgment.
3. Reserve new case families before tuning. Include different clusters with equal topics, nonzero partitions, reordered/noncontiguous indices, repeated content with distinct occurrences, present/null/absent variants, failure/request conflicts, colliding earlier provenance, and preview states compatible with a pre-existing destination record. Cross such dimensions instead of merely renaming the four familiar fixtures. Synthetic cases qualify semantics; they do not establish a native capture route.
4. Separate development from final holdout. Freeze questions, expected facts, candidate, prompts, sample size, repetitions, scoring, complete costs and stopping rules. Report all planned slots and raw failures. Do not select a passing Native subset after seeing outcomes or retry a failed holdout until it passes.
5. Keep reconstruction evidence, reader competence and deployment gates separately reported. A complete model-utility claim requires fresh held-out evidence, not further prose about the already verified representation. A finite all-pass result is a bounded result, not a guarantee for all production inputs.

**Recommendation to the user:** stop investing in rerunning this same comparison. Retain the demonstrated compression result and the explicit semantic failures, keep the slice experimental, and choose whether a small, separate contract/reader study is valuable enough to reopen research. Nothing presently warrants release or a claim that lossless representation alone guarantees useful answers.

## Primary local evidence

Repository root: `/workspace/scratch/774e6fc7127d/lean-l99-codemode-followup`.

- `fixtures/observed-output/codemode/v10/results-20261206/README.md`
- `fixtures/observed-output/codemode/v10/results-20261206/decision.json`
- `fixtures/observed-output/codemode/v10/results-20261206/grading/reconciliation.json`
- `fixtures/observed-output/codemode/v10/results-20261206/grading/reviewer/packet.json`
- `fixtures/observed-output/codemode/v10/admission/source-56206214/prepared.zip`: delivered views/prompts and `harness/kafka-copy-oracle.ts`.
- `docs/plans/observed-output/CLIENT-UTILITY-CODEMODE-V10-PROTOCOL.md`: accounting, grading, decision and no automatic campaign.
- `docs/plans/observed-output/PLAN.md`: utility gate, bounded revision and stop rule.
