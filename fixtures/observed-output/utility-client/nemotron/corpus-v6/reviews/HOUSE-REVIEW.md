# Dr. House — independent Nemotron utility review

## Verdict

**HOLD for both candidate families.** The full frozen matrix completed and both families clear the 20% primary-token reduction threshold against their native-result baseline. Neither family clears the frozen semantic gate. These results support a narrowly scoped presentation revision as an experiment; they do not support promotion, merge or publication.

This is independent AI-agent semantic grading, not a human review or a model-judge API call. I finished and hashed all grades before consulting the other reviewer. The exact criterion text, answered/correct decisions, actual answer excerpts and unsupported claims appear in `house-grades.json`. `house-summary.json` contains independently recomputed counts and token totals.

## Scope and integrity

- Published tooling SHA: `ee8fec5a933ef9da86520079b20ad332b3435e76`.
- Exact-SHA CI: run `47564892789`, attempt 1, job `145814296292`, SUCCESS on Linux / Node 22.17.1. I independently checked the GitHub run and all reported gates. Forty tests passed with no failures or skips.
- Frozen manifest: `dee2a3dedfee0ae64b8607478da3de07480c795e63eb6aa0c8d1856fc5440e25`.
- Final corpus report SHA-256: `62930906f95e3f53a7173b76d47d3a6b4949ff99c5ea38cfe6a585d688254872`.
- All 34 physical sessions finished with valid observed accounting and structural success. They represent 40 logical cells; six Kafka task cells reuse their declared native sessions. There were 34 observed SDK attempts, zero native retries, zero follow-ups and zero unattempted sessions. Provider HTTP-request count remains unknown.
- All 34 observed responses used the frozen `nvidia/nemotron-3-ultra-550b-a55b:free` / `Nvidia` identity and reported monetary cost zero. Unique physical primary-token cost was **75,674**. The neutral preflight and synthetic fixtures are outside that corpus total.
- I checked every result hash and prompt hash, every exact frozen criterion, every quoted answer excerpt and per-attempt input-plus-output arithmetic. I did not run a client, provider request or CI job during review.

The CI fixture's 42+7 synthetic tokens are separate from the real corpus. Protocols 4/5 and their blocked access attempts remain historical.

## Cost results

| Family / condition | Full primary tokens | Comparison |
| --- | ---: | --- |
| Kafka native | 11,013 | Same-evidence baseline |
| Kafka candidate | 8,029 | **27.0953% lower** than native |
| Kafka task workflow | 7,608 | Candidate is **5.5336% higher** than this logical condition |
| Multihop native | 32,319 | Native baseline |
| Multihop candidate | 22,912 | **29.1067% lower** than native |

These are ratios of condition totals, including full prompts, answers, overhead and no-gain controls. The logical task total counts each reused native response once in that condition; it is not a count of additional provider calls. The grouped task workflow is cheaper but fails the event-membership requirement for the difference case. Its cheaper total does not establish an equally complete answer.

## Semantic results

“Critical pass” means every frozen criterion for that answer is both answered and correct. “Overall correct” additionally requires no unsupported extra claims. A valid JSON answer is not sufficient. Concise unambiguous notation is accepted: for example, exhausted finite ranges can communicate completion without repeating `complete=true`, and compact addresses remain scoped to the sole supplied cluster.

| Logical condition | Criteria answered and correct | Answers with every critical criterion passed | Overall correct answers |
| --- | ---: | ---: | ---: |
| Kafka native | 25 / 30 | 4 / 8 | 4 / 8 |
| Kafka candidate | 24 / 30 | 4 / 8 | 2 / 8 |
| Kafka task workflow | 23 / 30 | 4 / 8 | 4 / 8 |
| Multihop native | 30 / 32 | 6 / 8 | 3 / 8 |
| Multihop candidate | 30 / 32 | 6 / 8 | 3 / 8 |

Across the **34 physical sessions**, 114 of 134 critical criteria were answered correctly; six were unanswered and sixteen contained an incorrect assertion, with two criteria in both categories. Twenty answers passed all their critical criteria, and twelve were overall correct. Nineteen physical answers contained at least one unsupported extra claim.

Across the **40 logical cells**, the corresponding figures are 132 of 154 criteria answered correctly, seven unanswered and seventeen with incorrect assertions, again with two in both categories. Twenty-four cells passed all critical criteria and sixteen were overall correct. This logical aggregation includes declared reuse and is not forty independent observations.

The gate requires every candidate critical answer to pass in both trials. Average accuracy cannot override that gate. Kafka also regresses in overall correctness against its native baseline. Matching a baseline's errors does not qualify multihop.

## Reproducible failures associated with the notation

### Kafka: partition and offset are swapped in both candidate trials

`kafka-difference-candidate-1` and `kafka-difference-candidate-2` place the rejected occurrence at **partition 2, offset 1**. The native answers place it at the correct **partition 1, offset 2**.

The candidate prompt explicitly declares columns `offset` and then `partition`; the rejected row has values `2,1` under those columns. No data was lost, but the response reversed their roles. This is a direct field-level regression even though both native difference answers also omit the other observed status, `accepted`, required by the frozen rubric.

### Kafka: exact repeated cells are treated as unavailable payloads

The supplied rule is `[] repeats previous row same column`.

In both candidate identity answers, the four addresses and count are correct, but the response claims that the repeated payloads cannot be verified. Trial two states: “Rows 2–4 contain empty arrays for all columns, so their payload content cannot be verified as identical to the first row.” Those rows also contain explicit coordinates/timestamps, and their repeated value cells reconstruct exactly.

Both candidate limited answers treat the partition-1 body as unknown even though it repeats the preceding value under that rule. The second trial additionally calls the per-partition counts inconsistent with the capped global returned count. `kafka-limited-native-2` correctly reconciles all of these quantities and retains both bodies. The first native limited answer is incomplete about the separate match counts for partitions 1 and 2; that baseline omission is preserved in its grade.

### Multihop: reference targets and exact equality are weakened or misread

`multihop-case-1-versions-candidate-1` says that only index 9 is shown fully and the other values reference it via `=0`. The prompt defines `=N` as the same field path in `results[index=N]`. Index 0 explicitly contains version 1; index 9 explicitly contains version 2. The references point to index 0, not index 9.

`multihop-case-3-unrelated-equal-candidate-2` correctly gives one distinct payload but then says equality is only strongly suggested by equal length/key and that exact payload content is not verified in the output. The `=0` definition supplies exact field equality; it is not a probabilistic hint.

These observations justify investigating the presentation of references and identity columns. Two trials in this fixed corpus do not establish a general causal effect or universal model behavior.

## Failures shared with the native baseline

- **Failed fanout receipts:** all four native/candidate fanout answers invent a returned stage/partition-0/offset-0 source for the failed item. The failed result contains only its index and error. That intended source appears in the request; it is not returned evidence. Each answer correctly leaves the written address null, but the source assertion still fails a critical criterion. This failure cannot be assigned to compaction alone.
- **Provenance equality:** both second-trial version answers claim that all provenance headers are identical. The copied-from-offset header explicitly ranges from string `0` through string `11`, and timestamps vary. Sharing one topic does not make the source occurrence or all headers identical.
- **Baseline omissions and extrapolation:** both native difference answers omit the other observed status `accepted`; the first additionally extrapolates nine scanned records to “only 9 messages exist in topic.” The first native no-gain answer explicitly says that an empty ranges array enumerates expected sources, contrary to the frozen rubric.
- **Source-message interpretation:** the second native unrelated-equal answer says that source payloads were not directly supplied and that the message values describe only destinations. The receipt's message object retains the source partition/offset/value. Index 3 concretely has `message.offset=0` and `written_offset=1`; the supplied source message is not missing.
- **Strict extra-claim judgment:** I also flag calling an earlier copied-from address the “original production source.” The headers establish an earlier copy source, not an independently established first production location or complete chain. The main index/address/warning answers can be correct while that extra assertion is unsupported. This scope judgment is explicitly recorded so a peer disagreement can be resolved by evidence rather than hidden in an aggregate score.

## Strongest task workflow limitation

Both grouped difference answers assert event membership and then acknowledge that the event ID is absent. A unique rejected group and the question's event ID do not establish membership. Per the frozen rubric, that factual criterion is unanswered; acknowledging the limitation does not turn it into a complete answer. Because the responses also make the unsupported assignment, their corresponding correctness/extra-claim grades fail.

## What the evidence supports next

**The current result remains HOLD.** A small, representation-only revision is justified as the single permitted experiment if the team chooses to use that revision: make row identities harder to swap and make the target/meaning of a repeated field explicit where it is used. Keep the existing recognized commands, exact bytes/fields, order, failures, passthrough behavior and preservation proof. This is an output-presentation issue; the evidence does not call for a new transport or observation framework.

The revised representation must be frozen before another complete run of the affected family's matrix. Preserve this round, its failures and its baseline answers. Keep the same model/provider, questions, critical criteria, no-gain cases, trials and full-cost threshold. Do not select only failed or favorable cells. Common native/model errors, especially invented failed-result sources, may still block promotion even if notation interpretation improves. A representation revision is therefore a testable hypothesis, not a promise of qualification.

No production edit, new model invocation, merge or publication is part of this reviewer artifact.
