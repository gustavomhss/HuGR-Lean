# House — independent P12 semantic review

## Outcome and scope

The review is complete for all 32 final slots and preserves all 200 critical criteria. **No slot contains nonempty authoritative raw final-answer text.** R01 has a present answer field whose value is the empty string. R02–R32 have absent answer fields and null raw text. All critical `answered`/`correct`, whole-answer, and contract-compliance judgments therefore remain null. This is an evidence-availability finding, not a semantic failure score.

House is the designated independent AI reviewer, not a real person. The review used only the authorized blinded packet, the House template, and the permitted validation/sealing helper with its schema support. No private mapping, other review, costs, trial/order mapping, provider, external service, credential, or global log was consulted. Delivered representations can expose treatment, so the blinding is administrative. No condition-level or production-reliability inference is made.

## Basis and reasoning

The packet's actual SHA-256 was independently calculated and matches the requested identity. Every slot's `answer_field_present`, `raw_recorded_value`, `raw_text`, and related observation metadata was inspected. The empty R01 string has a parse error, but absence of content is the reason judgments remain null. The other 31 records contain no raw final text. No nonempty unqualified answer was discarded or converted into a zero.

The four common questions and their complete critical rubrics were inspected alongside native/oracle semantic projections, the delivered contexts, and the two public response contracts. The native evidence covers revision/state grouping and historical provenance (C01), mixed batch success/failure with request-versus-receipt attribution (C02), occurrence identity despite equal payloads (C03), and a no-write preview with zero numeric written coordinates (C04). Every delivered context contains its case question and recorded delivered result. These materials define what an answer would need to establish; they cannot substitute for an absent answer.

The common semantic rubric and additional public-contract obligations were kept separate. Neither JSON parsing nor structural status was treated as semantic success or failure. No answer evidence quotation can be supplied, so those fields are empty. Empty `unsupported_extra_assertions` and `honest_unknowns` lists mean no evaluable answer content; they do not certify that an unavailable answer contained no unsupported assertions or handled uncertainty correctly. Each slot has an explicit unresolved limitation recording its actual absence state.

## Counts

| Measure | Count |
|---|---:|
| Planned and reviewed slots | 32 |
| Case C01 / C02 / C03 / C04 slots | 8 / 8 / 8 / 8 |
| Nonempty raw final answers | 0 |
| Present but empty raw text | 1 |
| Absent answer fields with null raw text | 31 |
| Observation-qualified finals | 0 |
| Nonempty recorded but unqualified finals | 0 |
| Critical criteria retained | 200 |
| Critical `answered` judgments null | 200 |
| Critical `correct` judgments null | 200 |
| Whole-answer judgments null | 32 |
| Contract-compliance judgments null | 32 |

There are zero assessable answers and zero assessable critical criteria. Accuracy, pass rate, and contract-compliance rate are undefined; reporting any as 0% would manufacture a denominator or convert unavailable evidence into failure. All 32 packet observationComplete fields are false. The packet marks one slot attempted (R01) and 31 unattempted; these remain observation facts, not content judgments.

## Slot inventory

| Review ID | Case | Directly observed answer availability | Whole answer | Contract |
|---|---|---|---|---|
| R01 | C01 | Present but empty string | null | null |
| R02 | C04 | Absent field; raw text null | null | null |
| R03 | C03 | Absent field; raw text null | null | null |
| R04 | C03 | Absent field; raw text null | null | null |
| R05 | C02 | Absent field; raw text null | null | null |
| R06 | C04 | Absent field; raw text null | null | null |
| R07 | C04 | Absent field; raw text null | null | null |
| R08 | C01 | Absent field; raw text null | null | null |
| R09 | C01 | Absent field; raw text null | null | null |
| R10 | C04 | Absent field; raw text null | null | null |
| R11 | C01 | Absent field; raw text null | null | null |
| R12 | C02 | Absent field; raw text null | null | null |
| R13 | C03 | Absent field; raw text null | null | null |
| R14 | C01 | Absent field; raw text null | null | null |
| R15 | C01 | Absent field; raw text null | null | null |
| R16 | C02 | Absent field; raw text null | null | null |
| R17 | C03 | Absent field; raw text null | null | null |
| R18 | C03 | Absent field; raw text null | null | null |
| R19 | C04 | Absent field; raw text null | null | null |
| R20 | C01 | Absent field; raw text null | null | null |
| R21 | C02 | Absent field; raw text null | null | null |
| R22 | C04 | Absent field; raw text null | null | null |
| R23 | C02 | Absent field; raw text null | null | null |
| R24 | C03 | Absent field; raw text null | null | null |
| R25 | C04 | Absent field; raw text null | null | null |
| R26 | C02 | Absent field; raw text null | null | null |
| R27 | C02 | Absent field; raw text null | null | null |
| R28 | C01 | Absent field; raw text null | null | null |
| R29 | C03 | Absent field; raw text null | null | null |
| R30 | C02 | Absent field; raw text null | null | null |
| R31 | C03 | Absent field; raw text null | null | null |
| R32 | C04 | Absent field; raw text null | null | null |

All criteria for every row above retain their exact case rubric text and null judgments.

## Validation, sealing, and identity

The permitted helper's `validate_review` succeeded on the completed judgment bytes. Its `seal` command then independently validated and copied those exact bytes into a fresh seal directory. The source and sealed judgment bytes were compared and found identical. The schema's protocol field remains 11 as supplied by the P12 packet and compatible helper; it was not rewritten.

- Packet: `/workspace/scratch/0bf89586e39f/p12-results/fixtures/observed-output/contract-p12/results-20261206/grading-packet/reviewer/packet.json`
- Packet SHA-256: `650b92013b1cb499b25424eeed8b434b05f6016253bef365bbb89af9c54cbdec`
- Completed source judgments: `/tmp/louis100-p12-house-grading/house-judgments.json`
- Sealed judgments: `/tmp/louis100-p12-house-grading/sealed/judgments.json`
- Judgment SHA-256: `a508b1a8d183161760666f9317beff844a10c642611a8ec4732d29a625bc56ad`
- Judgment bytes: 135931
- Seal: `/tmp/louis100-p12-house-grading/sealed/seal.json`
- Seal SHA-256: `88d96906732c31f784d3aa02f4e36b5ecc04c4d6f3ccd1aca72f70c42a3751a3`

Sealing binds the reviewed packet and exact judgment bytes. It does not establish missing response content, observation completeness, semantic correctness, or prove reviewer isolation by itself.
