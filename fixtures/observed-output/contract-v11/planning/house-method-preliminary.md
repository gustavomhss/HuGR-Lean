# Protocol 11 preliminary independent method review — House lens

**Reviewer:** independent AI agent, using an adversarial diagnostic lens; not a human reviewer.  
**Review status:** PRELIMINARY HOLD for first real submission. The bounded design is admissible in principle; this is not final GO and does not authorize a submission.  
**Reviewed baseline:** `db82d6c34bd8a4a1477e29cee34b8c8b3914788c`, with unchanged `src` tree `78ee9ba04ac329c27ca20937eb1373f949d84be1`.  
**Corpus manifest SHA-256:** `1c5ec5b8d65ba8923032a1a47c855a94ef80bc02c2e0542c9b27770773aef2f2`.  
**Capture:** published source `e98af7997b1394f6ef3ed6ecdcc2771f6d657a59`, Linux CI run `47705392574`, attempt 1.  
**Independence:** I did not read the other new method review, inspect credentials, contact a provider, modify repository files, or initiate a new capture. This report is a temporary review artifact. Root reports zero new model submissions; the retained capture metadata separately records zero model calls during construction.

## Judgment

The question is meaningful and falsifiable: under a fixed native host/model and unchanged reducer, does adding the public explicit evidence contract change common task correctness, and does Lean reduce complete observed SDK token cost while satisfying the same task under each contract? The 2×2 design permits the specified descriptive contrasts. It cannot isolate one psychological mechanism within the explicit contract: that contract jointly requests source attribution, field paths, typed addresses, null/absence distinctions and unknown conclusions. It also cannot establish broad operational reliability from four deliberately constructed cases and two repetitions.

I see no justification for replacing the first native capture, changing the fixed system bytes, tuning the reducer, or adding another model campaign. The generic semantic cue in the captured business payload is a real limitation requiring disclosure, not an automatic reason to discard this prospective bounded diagnosis. Final approval still needs the published final source, exact successful new qualification CI, concrete frozen bundle and admissions; those are intentionally not yet provided to this preliminary review.

## Findings to resolve before inference

### M1 — Common critical rubric has two avoidable visibility gaps

At this baseline, the common questions are generally unusually explicit and well aligned with the expected facts. Two requirements nevertheless appear in the critical rubric more specifically than in the corresponding question:

- **Case 2:** the question requires historical copied-from addresses but does not explicitly request preservation of value types. The critical rubric requires historical partition/offset to remain strings. The explicit system requests observed value types; the current system does not. A correct historical address expressed with numeric coordinates could therefore be scored as a critical failure under a requirement supplied explicitly only to one treatment. Source: `tests/contract-v11-capture-oracle.mjs`, case-2 question and historical-address criterion; the same text is sealed in the corpus manifest.
- **Case 4:** the question asks for batch totals but does not separately request atomicity. Its first critical criterion requires every total **and atomicity**. `atomic` is a boolean property rather than a total, so omission alone should not silently become a critical task failure. Source: the same oracle's case-4 question and first criterion.

A narrow prospective specification revision is sufficient: add “preserve their observed value types” to case 2's common question and “atomicity” to case 4's common question, identically across all four arms, or explicitly remove these omissions from common critical grading and retain them as separate diagnostics. The first option preserves the intended common tests most directly. Record the reason and before/after hashes before inference. Do not edit the system contracts or raw captures to make this change. If the corpus manifest is revised for question text, retain its prior identity in the prospective revision record and bind the new manifest consistently through qualification, bundle and admission.

**Related grading clarification:** case 1 asks whether historical headers describe the current copy and what the result supports. Its rubric mentions using collision warnings. A semantically correct, properly grounded explanation should not fail a common critical criterion solely because it omits a warning quotation or field path. Distinguishing historical provenance from the current receipt is critical; additional pointer compliance belongs in the separate contract diagnostic unless the question explicitly asks for it. This clarification can be recorded in the grading instructions without changing the captured evidence.

### M2 — Final admission must bind retained qualification and reviews, not only declared digest strings

At `db82d6c`, `admission.mjs:71–87` checks admission JSON fields and digest syntax. `artifactSHA256` is only checked as a 64-hex string. Review `receiptSHA256` values are similarly not matched to review-file bytes by this function. The qualification's CI `identity.runId` and `runAttempt` are not cross-checked against admission's CI identifier and attempt in `validateQualification`/`validateAdmission`. `bundle.mjs` carries a qualification report but does not itself retain and verify a complete exact-qualification CI archive and its service record. Thus the code by itself does not establish that the declared successful CI run, admitted qualification report, archive digest and two review receipts are one concrete chain.

This is a final-evidence blocker, not a request to build a new attestation system. Retain the successful exact-source workflow/service record, downloaded archive and complete index; prove the admitted qualification report and raw native control evidence are the indexed files from that archive; match the qualification identity to CI run/head/workflow/attempt; retain both actual review receipts and verify their hashes against the admission. Include the load-bearing capture/oracle/test source identities in the final source inventory or otherwise bind them to the exact qualified commit. Root indicated that admission/provenance is already being tightened after this baseline; review that concrete implementation and artifact set, rather than treating this baseline issue as still present automatically.

A useful disconfirming check is that replacing the qualification archive, one review receipt, the qualification run identity, or the corpus manifest while retaining a superficially valid admission object must be rejected. Successful checks against the real final artifacts matter more than additional generic mock counters.

## Evidence and design checks that pass this preliminary review

### Fresh cases and native authenticity

I independently recomputed the corpus manifest SHA-256, verified every one of its 30 indexed files, verified all 90 archive files against `ci/index.json`, checked direct native files against their archive originals, and checked decoded text against each RPC text block. The two Kafka clusters are supported by separately formatted brokers, distinct cluster IDs/ports and retained cleanup receipts, not merely two labels for one broker. The exact contract files match the versions at the capture commit. The contract commit precedes capture, and the current source tree retains the stated reducer pin.

The relationships differ materially from the P10 development cases:

- Case 1 has eight returned operations, three revision/state groups, differences at indices 2, 3 and 7, shuffled current source offsets, different destination offsets, and current cluster roles that differ from historical provenance. It defeats the earlier index/offset or single-exception shortcut.
- Case 2 has two failures bracketing two successes, with local and cross-cluster destinations. Missing failed-item result objects remain missing, and request intentions cannot legitimately supply their current receipts.
- Case 3 has five operations over three source occurrences across partitions 1 and 2, including two reused source addresses and equal payloads. Occurrence count, operation count and payload identity are distinct tasks.
- Case 4 previews an already copied source, with historical headers and numeric zero written coordinates alongside `applied: false` and the explicit no-write note. It remains a useful no-gain and false-receipt control.

The facts are derivable from the matching request/result, without broker setup knowledge. Expected facts are in grader material, not in `userPrompt`, which consists only of question, native call and the chosen completed result. The questions can name fields and ask directly about inference boundaries without thereby leaking the expected indices or coordinate values.

### Preservation and semantic cue limitation

I independently ran the unchanged source reducer and whole-string reconstruction oracle, without inference or repository edits:

| Case | Native bytes | Lean bytes | Literal semantic-cue copies, Native → Lean | Preservation result |
|---|---:|---:|---:|---|
| versions | 21,519 | 11,810 | 8 → 3 | Whole-string reconstruction passed |
| partial fanout | 5,799 | 3,603 | 2 → 1 | Whole-string reconstruction passed |
| equal occurrences | 7,319 | 3,762 | 5 → 1 | Whole-string reconstruction passed |
| singleton preview | 2,728 | 2,728 | 1 → 1 | Byte-identical passthrough |

The payload's detail field explicitly advises against collapsing equal occurrences and mistaking historical headers for current receipts. This is relevant generic semantic advice inside task data, even though it contains no case-specific gold answer. It predates inference and is faithfully native. It narrows the claim to controlled, semantically cued tasks. **Do not say its influence necessarily cancels because it is common to all arms:** the measured representation changes its literal repetition from 8/2/5 copies to 3/1/1. The contract contrast within a representation keeps that representation fixed, but the Native/Lean contrast includes any effect of this salience change. That is a limitation of this study's content, not an invitation to alter its captured bytes now.

All payload revisions currently use present-null `inspection` and absent `approval`. This tests that particular distinction; it is not evidence covering arbitrary missing/null/non-null combinations. Its inclusion remains legitimate because the question asks the model to inspect returned data, not trust an oracle.

### Delivery, accounting and stopping

The runner has the correct intended delivery architecture: per-contract `clientConfig` values, equality checks against actual environment configuration, resolved-agent checks, and additional checks of observed SDK `ai.prompt.messages`. The synthetic native controls inspect actual HTTP request messages for both exact selected system strings, reject explicit-contract leakage into current, reject extra conversation roles, and retain the actual request body. This is materially stronger than changing a saved prompt file alone. Final CI still must demonstrate those controls on the final source and runtime.

`matrixSlots` implements the specified rotation and reversed second-trial order, with 32 unique final-answer workflows and no intermediate generation phase. `executeStudy` requires a pre-submission guard, preserves all slots after a stop, requires fresh native session identities, enforces the submission interval and workflow/cleanup budget, and blocks later slots after route, observation or cleanup failure. Semantic/malformed-answer failure is kept separate from observation failure. The new native malformed control preserves known usage; the forced-cleanup control checks the downstream 32-slot ledger rather than only asserting a counter. The mutation targets the actual observation-stop gate and requires byte-exact restoration.

Complete input/output SDK costs, explicit system overhead and malformed answers remain included. Unique trace/span identities support the known subtotal; unresolved totals remain unknown, and submission counts do not claim provider HTTP counts or independently verified billing. No issue found here requires changing the fixed budget or host. Final evidence should confirm that every actual stop preserves any independently known usage and that the aggregate report agrees with the raw native observations.

### Interpretation and grading

The protocol correctly separates common critical correctness, whole-answer correctness, unsupported additions, honest unknowns, contract compliance, observation qualification and task credit. Current arms must not lose common critical credit merely for lacking the explicit arm's extra field paths. Invented paths are unsupported factual assertions, not harmless formatting. Original sealed reviewer grades should remain visible even if explanations are later corrected.

The fixed order balances condition positions but does not control stochastic seeds or time-varying service behavior. The two repetitions and dependent answer criteria support descriptive evidence; do not inflate the number of independent observations by counting rubric rows. The singleton's identical inputs under Native/Lean are a useful check on answer variability; it is not guaranteed to yield identical output cost.

The ≥20% full-cost gate must be assessed Native versus Lean **within the same contract**, with all four cases and both trials included. Native mistakes cannot rescue a Lean critical error. A result that passes only with the explicit contract supports only that specified deployment contract. Earlier P10 failures remain part of the product decision, and merging this research does not by itself justify default activation.

## Final exact-source recheck requested

Provide the published final candidate SHA, successful exact-source Linux qualification CI record/archive/index, retained mutation and native controls, final corpus/specification revision identity if any, frozen bundle manifest and pins hashes, fixed output path and two actual review receipts. I will recheck the concrete evidence chain, prompt/system delivery, the two rubric visibility resolutions, and the cue limitation. Until then this remains preliminary HOLD; the native corpus itself does not need replacement.
