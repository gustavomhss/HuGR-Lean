# Nemotron 3 Ultra: completed first utility round

**Decision: HOLD utility promotion for Kafka and multi-hop.** The first frozen
round completed all 34 physical native-client sessions / 40 logical cells, with
known accounting and token reductions above 20% in each family. Both independent
agent reviewers found critical answer failures. Technical preservation and a
smaller context do not override those failures.

Execution source: `ee8fec5a933ef9da86520079b20ad332b3435e76`, after
[exact-SHA Linux CI](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47564892789).
The production candidate remains `3e9dc5ef99213efc9616e58ea1674d3b85b990d4`,
tree `e5a69c3cbfea67883664e379e33161c044b1f9fd`. The pinned client is OpenCode
1.18.17 with the actual native OpenRouter adapter. Every response reports
`nvidia/nemotron-3-ultra-550b-a55b:free` / `Nvidia`.

## Inclusive measured token cost

Each row covers all four cases and both trials, including the no-gain control.
All native client input and output count; no overhead or failed semantic answer
is subtracted. The comparison is completed-result interpretation, not a complete
engineering investigation or whole operational OpenCode session.

| Family | Native input + output | Candidate input + output | Reduction vs native | Separate task workflow |
| --- | ---: | ---: | ---: | ---: |
| Kafka | 11,013 | 8,029 | 27.10% | 7,608 |
| Multi-hop copy batch | 32,319 | 22,912 | 29.11% | Not available |

Kafka candidate cost is **5.53% higher** than the separate task workflow.
The grouped task result omits `event_id`; it cannot establish the required event
membership, even when a response acknowledges that limitation. This is a
different evidence boundary, not an equivalent lossless baseline. Candidate
semantic failures also prevent a claim of added value at the required quality.
The relevant Code Mode comparison remains unavailable and competitive
differentiation remains unverified.

The 34 physical sessions consumed **65,718 input + 9,956 output = 75,674 tokens**.
There were 34 SDK attempts, 34 unique native session IDs, no native retry, no
follow-up, no unknown usage and no policy violation. Reported monetary cost was
0. Actual provider HTTP request count remains unknown. Six Kafka task cells
reuse native sessions, adding 6,207 only to the logical total of 81,881; they
did not make six additional calls. The neutral availability preflight's separate
244 tokens are outside the corpus conditions.

## Independent semantic review

Dr. House and Leslie Lamport graded every original critical criterion against
the actual answers and frozen evidence. They completed their independent files
before exchanging notes. These are agent reviews, not human endorsements,
model-provider judgments or formal GitHub approvals.

| Logical condition, eight cells each | House: fully correct | Lamport: fully correct |
| --- | ---: | ---: |
| Kafka native | 4/8 | 2/8 |
| Kafka candidate | 2/8 | 0/8 |
| Kafka task workflow | 4/8 | 2/8 |
| Multi-hop native | 3/8 | 2/8 |
| Multi-hop candidate | 3/8 | 2/8 |

The independent counts differ in how concise contextual identities and certain
extra claims satisfy the rubric. Both original files remain immutable. The
[separate peer adjudication](../../../fixtures/observed-output/utility-client/nemotron/corpus-v6/peer-review/PEER-ADJUDICATION.md)
now resolves all critical-criterion differences before revised trials. It
preserves four remaining interpretations of extra Kafka claims as explicit
disagreements. No disputed answer is jointly approved.

| Logical condition | Consensual critical passes | All critical criteria satisfied | Jointly approved whole answers |
| --- | ---: | ---: | ---: |
| Kafka native | 25/30 | 4/8 | 2/8 |
| Kafka candidate | 24/30 | 4/8 | 0/8 |
| Kafka task workflow | 23/30 | 4/8 | 2/8 |
| Multi-hop native | 25/32 | 2/8 | 2/8 |
| Multi-hop candidate | 25/32 | 2/8 | 2/8 |

The agreed rule separates complete answers from the truth of partial assertions:
`answered AND correct` is required. An omitted requested cluster is incomplete;
correct facts alone do not supply the missing identity. Blanket equality of
different provenance headers is a contradiction. **Both original judgments and
the adjudication block promotion on unambiguous failures**; none selects a
favorable grade to rescue the candidate.

Concrete failures include:

- In both Kafka candidate `difference` trials, the model puts `rejected` at
  partition 2 / offset 1; the returned occurrence is partition 1 / offset 2.
  The compact columns list `offset` before `partition`. Values and names are
  preserved, but the model associates them incorrectly.
- Candidate answers describe Kafka `[]` repetition cells as empty placeholders
  or missing payloads. In `limited`, this omits the complete second returned
  body. The notation explicitly supplies that previous same-column value.
- In partial copy fan-out, native and candidate answers both use intended
  source arguments as if the failed result supplied a source receipt. The
  failed result reports neither source nor written address. This shared
  failure is not evidence that compaction introduced the false receipt.
- Some copy answers misread `=0` or provenance equality. Other omissions also
  occur in native output. Equal content does not establish a cross-source
  causal relation, and preserving older provenance does not identify the
  immediate source of this copy.

The no-gain prompts are byte-identical between native and candidate, yet some
answers differ. Those differences cannot be attributed to a reduction that did
not occur. Two fresh trials are a bounded diagnostic experiment, not a broad
model-quality or reliability estimate.

## Native capture and preservation remain separate evidence

All 584 emitted capture files are retained in the
[corpus archive and manifest](../../../fixtures/observed-output/utility-client/nemotron/corpus-v6/SOURCES.md),
including 1,355,933 literal SSE bytes / 4,761 events, original CLI streams,
exports, SDK spans and process receipts. All 34 sessions were independently
reconciled. No query or copy/write was repeated by this model replay.

The [retained installed MCP proof](../../../fixtures/observed-output/native-host/ci155/SOURCES.md)
from CI155 separately establishes one original `tools/call`, unchanged arguments,
preserved packet metadata and byte-exact `after == next-model` in eight cases.
Examples are search 5,684 → 2,103 bytes and copy versions 31,212 → 15,914 bytes.
The no-gain and disabled controls remain exact. The entire 155-file proof subtree
is now retained in Git with readable before/after copies.

This existing OpenCode MCP plugin route does not prove global terminal activation
for Kafka or multiple clusters. Source units are observed partitions within a
topic/endpoint. Multi-hop means explicit relations within one returned batch;
it does not infer relations across independent calls. W2 bounded CDP, WebSocket
and SSE product coverage stays HOLD. The native SSE evaluation observer is
instrumentation, not an admitted product reducer.

## Recorded artifacts and bounded next decision

| Artifact | SHA-256 |
| --- | --- |
| Executed bundle manifest | `dee2a3dedfee0ae64b8607478da3de07480c795e63eb6aa0c8d1856fc5440e25` |
| Original generated corpus report | `62930906f95e3f53a7173b76d47d3a6b4949ff99c5ea38cfe6a585d688254872` |
| Original corpus archive | `163d056bd9cea0b54c7d66178869cd1adf84dfccdde8b9b14e0dfff34213fa5d` |
| House independent grades | `d4cea3e3ace023de61330f1b74aaae3155bdaa036b9fb05c071ceb321b1a3b9f` |
| Lamport independent grades | `e0144a0fcfa6d4a9708ef8537bf25fccdf2c8f297f0bf1e4d4d248328a016818` |

The plan permits one complete failed-family revision. A small Kafka presentation
correction is being prepared: put a generic explanation before the table,
explicitly describing column order, distinct rows and full-value repetition.
No question, original result, rubric, threshold, model or route changes. It must
pass independent preservation/native review and exact-SHA CI, then freeze the
entire 18-session / 24-cell Kafka matrix before any revised trial. It may still
fail; the first round will remain intact. No revised result is claimed here.

The shared native/candidate copy failures do not justify teaching corpus answers
to the reducer or spending a copy revision merely to obtain more favorable
responses. Multi-hop stays held on the evidence above. No merge or publication
has occurred or is authorized by these results.
