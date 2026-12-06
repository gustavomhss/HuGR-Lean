# Protocol 8 results: named Kafka records remain HOLD

Date: 2026-12-06. **Decision: HOLD.** The separately authorized, fixed synthetic
interpretation study completed all 16 planned sessions with qualified native
observation and complete accounting. The candidate used 7,888 input/output tokens
against 8,964 for original JSON: **12.00357% fewer**, below the required 20%.
Critical reference-interpretation failures remained in both candidate trials.

This phase is closed. There was no result-driven formatter change, operator retry,
selective resume, model substitution or added campaign. The draft PR remains for
lead review without merge or release. Historical protocol-6/7 results, multi-hop
and W2 HOLDs, and the unmeasured competitive comparison remain intact.

## What was qualified

The production correction replaces positional Kafka rows and empty-array
inheritance with named records. Exact repeated values/headers use a typed,
same-field `sameAs` reference to a named partition/offset of an earlier inline
record. Identity fields remain literal, lexical source bytes reconstruct exactly,
and the complete result must be smaller before replacement.

The observation correction gives the owned native backend a bounded 5,000 ms
termination grace; other children retain 1,500 ms. Forced cleanup, incomplete
native evidence and unknown accounting still fail qualification. This narrows a
demonstrated lifecycle risk; it does not establish the cause of the historical
protocol-7 hang or reclassify its unknown cost.

| Qualification | Exact identity and result |
| --- | --- |
| Production candidate | `0b9b75ca40c1b21a5acabf2ffd1e6996ccfe08f7` |
| Production source tree | `78ee9ba04ac329c27ca20937eb1373f949d84be1` |
| Initial Linux CI | [47609788795, attempt 1](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47609788795), successful |
| Native engineering proof | All eight cases passed: four independently reconstructable reductions and four exact no-gain/disabled controls |
| Resources | All ten paired 30-sample cases and the exact over-limit fallback passed |
| Execution tooling and bundle | `8627c9f62308f87fb5d0dc38645896766b84031c` |
| Execution Linux CI | [47611037961, attempt 1](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47611037961), successful before inference |

House and Lamport agents independently approved the engineering method and final
frozen bundle before execution. Review closed a runner defect that could have
qualified a condition total despite a known-cost structural failure in the last
cell. Every selected observation must now qualify; inclusive known costs remain
available diagnostically. Six focused tests and destructive trust/accounting
probes passed after exact restoration. See [the independent review](READABLE-KAFKA-REVIEW.md).

## Fixed method and complete execution

The [protocol](CLIENT-UTILITY-READABLE-KAFKA-PROTOCOL.md) uses four synthetic,
schema-constrained cases, original JSON and named-record candidate conditions,
and two fresh trials per condition. The `native` condition is a format label;
these 16 sessions are interpretation replays, not new Kafka producer calls.
The actual installed MCP route was independently qualified in native CI.

The runtime remained OpenCode 1.18.17, the native OpenRouter SDK and
`nvidia/nemotron-3-ultra-550b-a55b:free`, with the pinned allowed Nemotron response
identity and Nvidia provider. Temperature was zero, output cap 4,096, provider
fallback disabled, maximum prices zero, and tools/follow-ups disabled. Expected
answers and critical grading criteria never entered model prompts.

| Observed execution measure | Result |
| --- | ---: |
| Planned / attempted sessions | 16 / 16 |
| Distinct native session identities | 16 |
| Structurally qualified observations | 16 |
| Observed SDK attempts | 16 |
| Native retries / operator retries | 0 / 0 |
| Unknown primary-cost observations | 0 |
| Forced backend cleanups | 0 |
| Provider HTTP request count | Unknown |
| Complete input/output tokens across both conditions | 16,852 |

Lamport independently replayed the raw audit: SDK inputs match the frozen
prompts, exported user/assistant messages agree, raw SSE and parsed NDJSON agree,
all native sessions are distinct, configuration and response identity are exact,
and the completed CI gate preceded execution. Minimum session-start separation
was 10,185 ms, above the required 4,000 ms. The longest observed backend shutdown
after termination intent was approximately 54.25 ms; the historical forced
cleanup remains a separate observation.

## Full token cost

Primary cost includes every observed SDK input and output, instructions, native
overhead, incorrect answers and both no-gain controls. Cache/reasoning details
are not added again. No incomplete observation was assigned zero.

| Condition | Input tokens | Output tokens | Complete cost |
| --- | ---: | ---: | ---: |
| Original JSON | 5,896 | 3,068 | **8,964** |
| Named-record candidate | 5,216 | 2,672 | **7,888** |
| Both conditions | 11,112 | 5,740 | **16,852** |

| Case, both trials | Original cost | Candidate cost | Observed reduction |
| --- | ---: | ---: | ---: |
| `named-addresses` | 3,391 | 2,666 | 21.38% |
| `limited-empty` | 3,334 | 3,035 | 8.97% |
| `literal-no-gain` | 1,445 | 1,389 | 3.88% |
| `empty-no-gain` | 794 | 798 | -0.50% |
| **All four cases** | **8,964** | **7,888** | **12.00%** |

The no-gain controls had identical input prompts across conditions. Their actual
output lengths differed, and those observed costs remain included. The isolated
21.38% result for one case does not replace the frozen aggregate criterion.
The frozen views' 17.27% UTF-8 byte reduction is a separate measurement.

## Independent semantic review

The agents graded all 16 responses and 60 critical criteria independently, with
`answered` and `correct` kept separate. Their sealed original artifacts retain
complete answers, exact evidence and source hashes. Agent reviews are not human
grading or formal GitHub approvals. The original generated report retains its
ungraded fields; the combined decision is a separate derived record.

| Independent reviewer | Original critical criteria both answered and correct | Candidate critical criteria both answered and correct | Original all-critical answers | Candidate all-critical answers | Original whole answers correct | Candidate whole answers correct |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| House | 26/30 | 19/30 | 5/8 | 2/8 | 4/8 | 2/8 |
| Lamport | 26/30 | 20/30 | 5/8 | 2/8 | 4/8 | 2/8 |

Both reviewers reach the same session-level decisions. The candidate's only
whole-answer passes are the two empty-result controls. Complete candidate
critical correctness and candidate whole-answer accuracy no worse than original
both fail, independently of the failed cost gate.

One criterion disagreement is preserved: for `limited-empty` candidate trial 1,
House marks the completion component unanswered because `complete=false` or an
unambiguous incomplete-result statement is omitted. Lamport accepts the semantic
combination of three returned out of six counted matches and the `max_matches`
stop. Both mark its stated facts correct. The original sealed artifacts remain
unchanged; neither judgment is selected to replace the other.

Both reviewers reject the extra event-ID filtering-policy statement in original
`named-addresses` trial 2. Lamport also records a possible extensional reading
describing only the returned records. That alternative would raise original
whole-answer accuracy from 4/8 to 5/8; candidate accuracy stays 2/8 and HOLD is
unchanged. No interpretation boundary rescues a candidate gate.

| Independent artifact | SHA-256 |
| --- | --- |
| [House grades](../../../fixtures/observed-output/readable-kafka/review/house-grades.json) | `fff9a51338e559f1fff650579d1a0ca4302b4a6cc96befa4a932b04cfb82aa67` |
| [Lamport grades](../../../fixtures/observed-output/readable-kafka/review/lamport-grades.json) | `696e86ac379d69aaabc5a66c3b8d538253f4e194dd50876501a2485b10e7d6a0` |
| [Lamport raw accounting audit](../../../fixtures/observed-output/readable-kafka/review/lamport-accounting.json) | `7502e13958048f78566d8f866fed118869f665348ebcefa910370707a4ca75ec` |

The [derived decision](../../../fixtures/observed-output/readable-kafka/review/decision.json)
recomputes these counts from the sealed criterion-level judgments and retains
the disagreement explicitly. It does not modify the raw native report.

### Decisive answer failures

1. **Wrong reference target in both `named-addresses` candidate trials.** The
   fourth record is partition 7, offset 2. Its value points to partition 2,
   offset 6, whose state is `queued`. Both candidate answers say `paused`.
   The second answer explicitly describes the source as partition 2, offset 7,
   which is not the serialized reference. Named occurrence addresses are
   preserved, but the value is associated with the wrong occurrence.

2. **Asymmetric header equality in both `limited-empty` candidate trials.**
   The first two records have equal nonempty headers. Both answers say the first
   is not equal to another listed record, while the second is equal. The question
   asks about equality of values across the listed records; the reference being
   serialized only on the second record does not make equality asymmetric.
   The repeated bodies and the actual empty string were otherwise copied exactly,
   including Unicode, quotes and literal backslash sequences.

3. **Literal-content confusion shared by original and candidate.** All four
   `literal-no-gain` responses treat the literal JSON-looking string containing
   `sameAs` as an output reference. The first candidate trial additionally calls
   the present string `[]` absent. These prompts are identical across conditions,
   so the shared error is not evidence of an effect of compaction.

4. **Original-condition errors remain visible.** The second `limited-empty`
   original trial invents an internal partition visit order and says partition 5
   returned two records, while the listed result contains one. House also marks
   the second `named-addresses` original answer's additional filtering-policy
   claim unsupported: the declared call contains topic and direction, with no
   event-ID filter.

## Evidence and handoff

All original model captures are retained in
[`fixtures/observed-output/readable-kafka/observed`](../../../fixtures/observed-output/readable-kafka/observed).
The archive contains 303 original evidence files; the complete 304-file inventory
marks only one excluded operational `.gitignore`. Raw CLI streams, native SSE,
exports, SDK spans, process receipts, the original report and execution-CI
receipts remain exact. Nineteen outer copies expose the report, manifest, blank
template and all 16 result rows. See [retention details](../../../fixtures/observed-output/readable-kafka/OBSERVATION.md).

| Evidence | SHA-256 |
| --- | --- |
| Prepared manifest | `9081d7fdcbbd24576509cc0570c80bc4948bf971b968af2d08120a8389a0f646` |
| Prepared archive | `590133d85b8189b238bb768d778daea55e8a51f474ec6c1936b9af0bf585764e` |
| Observation archive | `dbf9ad42c55c296d95a11b60516246be2f94812566f681030e3b2e3c2ac5e646` |
| Observation inventory | `9982b5af3b7e0b2fd0a7a6835a3127e9f4ced0310922db8dee1474b3fe9b57f1` |
| Original observation report | `84b13bb8c346f749a6d1eede2c6da508044b43e2337c5179e908718b77fd25d3` |

The workflow verifies the original frozen bundle, all production build hashes,
the original engineering archive and complete new observation retention without
calling a model. Earlier results and their unknown costs remain unchanged.

These four constructed cases and two trials per condition provide a bounded
interpretation result for the selected model/configuration. They do not measure
end-to-end investigation, multiple physical Kafka clusters or competitive value.
Engineering qualification does not override the failed utility gates. The
continuation is [draft PR #197](https://github.com/gustavomhss/HuGR-Lean/pull/197).
