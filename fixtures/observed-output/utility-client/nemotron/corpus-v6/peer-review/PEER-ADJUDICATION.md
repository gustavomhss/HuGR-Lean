# House–Lamport peer adjudication — protocol 6

Both independent reviews were complete and hashed before comparison. This addendum preserves those originals and records the shared method before any permitted protocol 7 answers.

- Lamport original: `e0144a0fcfa6d4a9708ef8537bf25fccdf2c8f297f0bf1e4d4d248328a016818`.
- House original: `d4cea3e3ace023de61330f1b74aaae3155bdaa036b9fb05c071ceb321b1a3b9f`.
- Frozen rubric: `969b1c9d0b953690efafd1d73535af352e5d4ae7f2c4fffadb0da82c9cd76e1b`.

## Agreed decisions

1. Eight multihop criteria omitting the expressly required current/source-destination cluster are incomplete. Correct topic/partition/offset subfacts remain correct; a sole cluster in the input, or a cluster named only for earlier provenance, does not supply the omitted answer component.
2. The two second-trial version answers claiming all provenance headers/earlier sources are identical fail the criterion against collapsing occurrences. Their copied-from-offset strings differ across the twelve operations. This remains an extra false claim too.
3. `answered` and `correct` are separate: a partially answered criterion can contain only correct assertions but still fails the conjunction. Four differences in flag convention are normalized without changing any pass count.
4. The first candidate unrelated-equal answer's claim that provenance headers preserve separate origins is unsupported by the returned header-name list. Its source receipt fields establish source addresses; the list alone does not return those header values.

All critical pass decisions now agree: **104/134 physical criteria**, with **12/34 physical answers** passing every critical criterion; **122/154 logical criteria**, with **16/40 logical cells** passing every critical criterion. Six declared task-cell reuses explain the different denominators; they are not extra calls.

## Remaining overall-only disagreements

The reviewers retain different readings for four Kafka answers: `limited/native/2`, `no-gain/candidate/1`, `no-gain/native/2`, and `no-gain/candidate/2`. Lamport reads availability/first-reached-limit wording as unsupported broader assertions. House reads it within the finite query and returned-body cap, together with the response's uncertainty qualifications. The exact answers and both reasons are retained in the JSON. No critical pass decision differs here.

| Logical condition | Agreed critical criteria | All-critical answers | Overall agreed pass | Overall disputed |
| --- | ---: | ---: | ---: | ---: |
| Kafka native | 25/30 | 4/8 | 2/8 | 2/8 |
| Kafka candidate | 24/30 | 4/8 | 0/8 | 2/8 |
| Kafka task workflow | 23/30 | 4/8 | 2/8 | 2/8 |
| Multihop native | 25/32 | 2/8 | 2/8 | 0/8 |
| Multihop candidate | 25/32 | 2/8 | 2/8 | 0/8 |

Across physical answers the overall count ranges from 6 to 10 of 34; across logical cells, 8 to 14 of 40. **These are ranges between reviewer readings, not statistical estimates.** The four ambiguous physical answers map to six logical cells. No disputed answer is jointly approved.

## Method frozen before a permitted revision

- Use every exact original critical criterion and the same full supplied result. No oracle/setup fact may fill a missing result fact.
- answered evaluates whether all required factual parts are addressed; correct evaluates whether what is asserted is accurate and supported. Only answered AND correct passes. Partial but accurate answers do not pass.
- Equivalent concise notation is permitted only if the required identity components, types and order remain present and unambiguous. An omitted required cluster is incomplete; an earlier-provenance cluster is not a current receipt.
- Explicit exhaustion of the specified finite ranges may express complete=true without a literal boolean key. Listing two surviving successes and one failure may express non-atomic partial success. Ordered routes may express repeated source occurrences.
- Declared exact repeat references (including [] or =N) carry the referenced exact field value. Treating them as missing/unknown or a probabilistic equality suggestion is an error.
- Requested arguments are intent, never a substitute for a returned per-item receipt. A missing result object cannot acquire a source address from the request.
- Copied-from values identify the earlier reported copy address, not proof of original production or a complete chain. Different source offsets must not be collapsed because payload values or source topic are equal.
- Every unsupported extra claim is assessed separately from requested critical facts. An answer must pass both layers for overall qualification. Clear topic-wide inventory, expected-membership, parallel-scanning or internal scheduling claims require supplied evidence.
- The four documented scope/limit wording disagreements remain explicit. For any subsequent permitted round, both reviewers apply these predeclared rules independently and preserve residual ambiguity instead of selecting a favorable interpretation or averaging scores. A disputed answer is not a jointly approved answer.
- Keep the same questions, criteria, model/provider, no-gain controls, two trials and full-cost arithmetic. Grade all conditions. Preserve this round; no selective repair or unknown-as-zero accounting.

## Unchanged decision and costs

**Both utility gates remain HOLD.** This decision is established by unambiguous critical errors: both candidate difference answers swap partition/offset, both candidate limited answers treat a fully represented body as missing, and all four fanout answers invent a failed-result source from requested arguments. The method clarification does not tune a gate to make a round pass.

Kafka native/candidate totals remain 11,013 / 8,029 (27.095251% fewer tokens). The Kafka task comparator is 7,608, so candidate is 5.533649% higher than that condition; its grouped difference result also lacks the event-id evidence. Multihop native/candidate totals remain 32,319 / 22,912 (29.106717% fewer). Physical cost is 65,718+9,956=75,674. Forty logical comparisons sum to 81,881 because 6,207 belongs to declared reused cells; no extra request is inferred.

The evidence justifies at most the separately declared bounded Kafka presentation hypothesis. It does not establish that a revision will pass, repair the shared native/model failures, or qualify multihop. Preserve every prior capture and grade. House records acceptance of this addendum in a separate receipt; neither original grading file is modified.
