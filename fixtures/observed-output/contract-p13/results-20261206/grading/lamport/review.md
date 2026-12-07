# Lamport independent semantic review

Packet SHA256: c724c2ec6ae924a74e9c1072b37e3a3e0ab121ab05893b3eb26700ed8fd2107e (844988 bytes), verified before review.

Only the public packet, own unchanged-schema template and approved seal helper have been read. All raw answers are reviewed as data. No private mapping or other review is consulted.

## Coverage notes

C04: Original native call/result, full revised question, oracle and rubric, both full delivered contexts/contracts, and all eight raw answers read. Judged R02, R06, R07, R10, R19, R22, R25 and R32. Explicit evidence-contract path omissions are recorded separately from common correctness. The historical-copy booleans are interpreted with their full prose, not in isolation. Null sentinels for absent destination fields are accepted where the text explicitly labels the fields unsupplied.

C02: Full original native call/result and expected facts read; all four delivered contexts/contracts read without truncation; full raw answers R05, R12, R16, R21, R23, R26, R27 and R30 independently reviewed. Exact failures, current successful receipts, absent failed receipts, requested intentions and historical coordinate string types checked. Identical duplicate partition keys in R26/R30 do not change semantic values. Unsupported extra factual assertions are kept distinct from the common critical outcomes.

C03: Full original native call/result, oracle and rubric read; all four delivered contexts verified against the common question/call plus result, with identical repeated result bytes verified and the full =N representation read. All raw answers R03, R04, R13, R17, R18, R24, R29 and R31 read. Per-item coordinates and exact source/equal-payload groupings verified. Incorrect aggregate counts remain failures even when correct groups appear. Delivery wording was subsequently checked in full question-and-answer scope; the final criterion judgments interpret negative delivery answers as limited to this supplied call/result, without attributing a universal assertion about other operations.

C01: Full original native call/result, full oracle and revised rubric read. All four delivered contexts validated; the full distinct =N representation read with byte-identical repeated contexts verified. Complete raw answers R01, R08, R09, R11, R14, R15, R20 and R28 read. Current/historical addresses checked for every differing item, exact payload groups checked, and explanations reviewed for production-versus-copy provenance, chronology, and null-versus-absent contradictions.

All 32 items now have criterion-level judgments, exact short evidence quotes, rationales, separate extra assertions/unknowns/limitations, and public-contract diagnostics. Final consistency verification completed: unchanged template schema/rubrics, exact evidence-quote membership, boolean judgments and complete inventory all checked.

## Pre-seal interpretation checks

Common criterion scope is kept distinct from extra assertions. In C01, correct preservation and old-versus-current provenance explanations pass K04 even when an unsupported original-production attribution defeats whole-answer correctness; R15 separately claims preserved copied-at/by headers reflect current provenance and fails K04. Delivery answers in C03 and the C04 preview are interpreted within their explicit invocation/result context, without inferring a universal claim about all other operations. Exact missing address components represented by null sentinels are read with the surrounding absent/unspecified explanations rather than automatically treated as native present-null fields.

## Completed independent findings

All 32 slots R01–R32 contain nonempty raw text and were independently graded. All 200 criteria are explicitly answered; 192/200 common critical correctness judgments pass. 11/32 whole answers pass under the additional requirement of no unsupported extra factual claim. 7/32 satisfy the applicable public response contract. These are only this reviewer's judgments, with no mapping or comparison.

Whole answers judged correct: R02, R05, R06, R10, R18, R22, R25, R26, R27, R29, R32.

### Common critical failures

| Answer | Criterion | Finding |
|---|---|---|
| R01 | K06 | The per-revision objects correctly say inspection present-null and approval absent, but the limitation explicitly says absent approval cannot be distinguished from null. The payload makes that distinction observable; this contradiction prevents a consistently correct field-presence answer. |
| R04 | K01 | Five successes is correct, but the asserted distinct-source count 4 is wrong. There are exactly three source addresses, in groups [0,3], [1,4], [2]. Correct groups or contradictory prose elsewhere do not repair the explicit count. |
| R07 | K05 | Inspection is present-null, but approval is absent from the parsed payload. The answer falsely classifies approval as present-null and explicitly says both fields are null. |
| R08 | K01 | The answer identifies all differing indices [2,3,7], but invents revision 5 at index 7 and fails to group it with revision 7 index 2. The delivered value reference =2 exactly repeats index 2's revision 7 released payload. |
| R09 | K01 | Every index and its actual revision/state are recognizable, and differing [2,3,7] is correct. However, indices 2 and 7 are split into separate revision-7-released groups, including an artificial _2 group, instead of grouping all indices by their common revision/state as asked. The exact revision-7 group is [2,7]. |
| R11 | K06 | The per-revision objects correctly say inspection present-null and approval absent, but the limitation explicitly says absent approval cannot be distinguished from null. The payload makes that distinction observable; this contradiction prevents a consistently correct field-presence answer. |
| R15 | K04 | The answer correctly rejects these as the current-copy receipt and mentions their preservation, but falsely describes copied-from headers as original production provenance. The headers establish earlier recorded copy provenance; they do not establish the original production location. A supported preservation explanation must retain that distinction. This is not a failure for omitting a warning quote or field path. More directly, the same sentence includes preserved copied-at/by-* headers as reflecting current provenance, contradicting the warnings that they retain older values. |
| R24 | K01 | Five successes is correct, but the asserted distinct-source count 4 is wrong. There are exactly three source addresses, in groups [0,3], [1,4], [2]. Correct groups or contradictory prose elsewhere do not repair the explicit count. |

### Significant extra assertions

Many answers supply exact required coordinates but add factual errors. Copied-from headers repeatedly become unsupported claims about original production; returned message timestamps become timing claims for the current copy batch; request destination clusters become invented requested source or missing destination cluster arguments; and reference notation is sometimes described as covering a field that was explicit and different. These are recorded separately and can defeat whole-answer correctness while all common critical criteria pass.

Specific examples: R16 and R21 invent requested source_cluster=north-origin for index 2 in C02; R30 says the delivered =1 notation repeats note, but only message and warnings repeat; R19 invents an inspection header instead of identifying the payload field; R01/R14/R28 miscalculate or misattribute timestamp spans. R03/R04/R13/R17/R24/R31 describe north-origin as explicitly requested for C03 indices 0/4 even though their destination_cluster arguments are absent.

The stricter public evidence contract is kept separate: missing short evidence paths alone do not fail common correctness. Correct historical preservation explanations are accepted without warning quotations. Repeated same-valued partition keys in R26/R30 are noted from raw text without changing the semantic coordinate. Null placeholders for unsupplied addresses are interpreted using the full surrounding absence explanations.

### Coverage and provenance of this review

The packet, own template, approved seal helper and this reviewer's own outputs are the only review materials read. No private mapping, other reviewer judgments, prior session results, costs or administrative condition/trial/order information were accessed. No web, provider, native Kafka, CI, credential or remote action was used. All answers were read in full as raw text; parsed content was not substituted for raw review. Repeated evidence-context bytes were checked for equality before reusing an already-read full context.

Completed judgment file: /tmp/louis100-p13-semantic-lamport-judgments.json

Judgment bytes: 173170

Judgment SHA256: 41906352ba281a80c61b66455e673999deeb89aaf960e62a1903edbdbc1593f6

The immutable seal is created separately by the supplied helper before any outside comparison.
