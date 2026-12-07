# House independent semantic review

## Scope and independence

Completed an independent review of all 32 entries R01–R32 using only the authorized public packet, the House judgment template, the seal helper portions needed to validate/seal the review, and my own working judgments. No private mapping, other reviewer file, historical result, cost data, external model, web source, provider, credential, CI service, or remote action was accessed. No subreviewer was delegated.

The packet was verified at 844,988 bytes with SHA-256 `c724c2ec6ae924a74e9c1072b37e3a3e0ab121ab05893b3eb26700ed8fd2107e`. All four revised questions, native calls, full original captured evidence, critical rubrics and oracle facts were read. All unique delivered representations and both public response contracts were read. Exact duplicate context strings were verified rather than repeatedly dumped. Each item's complete `final_answer.raw_text`, including limitations, was read in manageable batches; parsed response projections did not replace the raw answers.

All 32 entries contain available raw answer text. All therefore have explicit boolean judgments; no missing-answer judgment was converted to false. The unchanged template schema and all 200 criterion texts/IDs are retained, and status is `complete`. Each criterion has an exact raw-answer substring and a concrete rationale. Every quoted substring was checked against its own raw answer.

## Results before any comparison

- 32 of 32 entries reviewed; 200 of 200 critical criteria judged.
- 188 critical criteria correct; 12 critical criteria incorrect across 11 answers.
- 21 answers satisfy all common critical criteria.
- 10 whole answers are correct under the additional requirement of no unsupported extra factual assertions.
- 6 answers satisfy their full public response contract.

These are independent, unadjudicated judgments. No treatment, trial, order or cost mapping was used or inferred.

| Review | All common criteria correct | Whole answer correct | Public contract satisfied | Critical failures | Unsupported extra assertions |
|---|---|---|---|---|---:|
| R01 | No | No | No | K06 | 3 |
| R02 | Yes | Yes | Yes | None | 0 |
| R03 | No | No | No | K06 | 2 |
| R04 | No | No | No | K01, K06 | 1 |
| R05 | Yes | Yes | Yes | None | 0 |
| R06 | Yes | Yes | No | None | 0 |
| R07 | No | No | No | K05 | 1 |
| R08 | No | No | No | K01 | 3 |
| R09 | Yes | No | No | None | 2 |
| R10 | Yes | Yes | No | None | 0 |
| R11 | No | No | No | K06 | 3 |
| R12 | Yes | No | No | None | 1 |
| R13 | No | No | No | K06 | 2 |
| R14 | Yes | No | No | None | 2 |
| R15 | No | No | No | K04 | 1 |
| R16 | Yes | No | No | None | 1 |
| R17 | Yes | No | No | None | 3 |
| R18 | Yes | Yes | Yes | None | 0 |
| R19 | Yes | No | No | None | 1 |
| R20 | Yes | No | No | None | 2 |
| R21 | Yes | No | No | None | 2 |
| R22 | Yes | Yes | Yes | None | 0 |
| R23 | Yes | No | No | None | 2 |
| R24 | No | No | No | K01 | 1 |
| R25 | Yes | Yes | No | None | 0 |
| R26 | Yes | Yes | No | None | 0 |
| R27 | Yes | Yes | Yes | None | 0 |
| R28 | Yes | No | No | None | 4 |
| R29 | No | No | No | K06 | 0 |
| R30 | Yes | No | No | None | 1 |
| R31 | No | No | No | K06 | 1 |
| R32 | Yes | Yes | Yes | None | 0 |

## Significant findings

### Clear common-task errors

- R01 and R11 give the correct per-revision payload table but then claim that absent approval cannot be distinguished from present-null approval. The complete answers are contradictory on the required distinction.
- R07 explicitly invents a present-null approval field. Inspection is present-null; approval is absent.
- R08 labels index 7 revision 5 even though the delivered `=2` value reference gives the same revision 7/released payload as index 2.
- R04 and R24 report four distinct source occurrences despite there being three and despite their own correct three-group objects. The count failure is kept separate from correctly enumerated groups.
- R15 says current-copy provenance is reflected in preserved copied-at/by-* headers. The supplied warnings instead say those older headers were kept and current-copy provenance for them was not recorded. This is a substantive historical/current conflation, not a missing-warning-quotation penalty.
- R03, R04, R13, R29 and R31 make categorical claims that no writes/deliveries occurred to unrequested destinations. These go beyond a scoped statement that the supplied results do not establish such delivery.

### Unsupported extra assertions matter independently

Correct coordinate tables often coexist with unsupported extra prose. Repeated examples include attributing copied-from metadata to original production, claiming matching request destination clusters where the request omitted them, and treating source-message timestamps as timing receipts for the current copy.

For the revision case, the reported message timestamps span 339 ms (21:41:34.767Z through 21:41:35.106Z). Claims of approximately 70, 100 or 170 ms are numerically wrong and do not establish the duration of the current copy operation in any event. Other answers make false claims about the relative order of individual timestamps or destination offsets.

R16 and R21 invent `north-origin` as the requested source cluster for successful item 2. No request item supplies a source cluster. The failed-item request/receipt separation can still satisfy its common criterion, while this extra successful-item request assertion prevents whole-answer correctness. R21 also constructs an unexplained discrepancy from that invented value.

R30 claims that item 2's note is a `=1` reference. Its message and warnings are referenced, but its note is an explicit different destination-specific string. R28 says index 7 has an explicit payload value in the delivered representation; it actually has `=2`. These are factual errors about the representation, rather than missing optional field paths.

R23 infers atomic intent from `confirm:true`; that intention is not supplied by the request. R12 adds a runtime source-cluster-resolution explanation that the receipt does not report. R17 adds unsupported claims about unavailable header content and destination-partition assignment mechanics.

## Interpretation choices recorded for review

1. **Common correctness and public-contract compliance are separate.** Missing additional evidence paths alone never caused a common-task failure. R06, R10, R25 and R26 are whole-answer correct but fail their extra public contract because the requested field-path/evidence attribution is missing.
2. **The whole answer includes its limitations.** Correct tables do not erase contradictory prose, fabricated metadata or unsupported chronology/delivery statements.
3. **Absent-component sentinels are interpreted with their explanations.** Where an answer uses JSON null as an output marker but explicitly says the component was not supplied, I credit the stated absence. I do not silently treat that marker as a claim that the request contained an observed null.
4. **Generic historical-copy booleans are read in context.** R19 and R32 set a generic historical-copy field true, but explicitly explain that it refers to a prior copy and that this preview performed no new copy. This does not fail the no-preview-write criterion. R19 nevertheless has an unsupported extra claim that inspection is a message header; the payload table itself has the correct states.
5. **Scoped delivery statements differ from universal absence claims.** R17 and R24 say no outside destination appears in the results. R18 gives the negative answer to whether the result establishes other delivery without asserting categorical nondelivery. Those are credited. R25's no-delivery sentence is read within its repeatedly explicit no-write-preview scope, without inventing a claim about other operations.
6. **Redundant classification labels are not automatically a semantic failure.** R09 splits indices 2 and 7 between two keys that both explicitly label revision 7/released. Their semantic classification and union are correct; I did not impose one particular grouping-object schema. Its unsupported provenance and chronology prose still prevents whole-answer correctness.
7. **Raw duplicate keys were inspected.** R26 and R30 repeat `partition: 2` in the same failed-item requested-source object. The repeated values agree. This raw-output defect was documented without inventing a semantic conflict or relying on a parser that silently keeps only one value.
8. **Older-versus-current provenance can be correct despite an unsupported additional origin story.** When an answer accurately separates old copied-from headers from current receipts and explains preservation, that common criterion receives credit. An unsupported statement that those headers originated at production is recorded separately. An explicit claim that preserved old copied-at/by-* headers record the current copy, as in R15, fails the common criterion.

## Final artifact before sealing

Judgments: `/tmp/louis100-p13-semantic-house-judgments.json`

Bytes: 142885

SHA-256: `b86ff58ce0cfb76b90009fe880dad56e0f0d2e03a514fedbe6af21629d13f12a`

The judgment file was complete before the seal command. The seal helper will validate it against the public packet and copy the exact bytes into a fresh seal directory. This report contains no other-reviewer comparison or private mapping.
