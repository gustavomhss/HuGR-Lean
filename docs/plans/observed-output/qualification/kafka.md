# W0 Kafka qualification

Date: 2026-12-05. Lean base: `4be5942f1283781c70131cb5cc98d11be97e695c`.
Owner: Kafka agent; native host/registry integration: lead integrator. This change
contains capture evidence and decisions only. No reducer, registration, collector
or production API is added.

## Decision

**GO for the partition-based input candidate; HOLD promotion until the native
host, preservation and utility gates pass.** The unmodified producer returned one
bounded `search_messages` result containing real records from three identified
partitions. This qualifies a distributed source unit of **partition within one
topic and configured endpoint**. It does not qualify multiple physical clusters,
replica delivery, all expected consumers, or causal order across partitions.

| Objective | W0 decision | Evidence or exact missing capability |
| --- | --- | --- |
| Producer-grouped multi-partition message observations | Input GO | Four successful native captures; one result has 9 records across partitions 0, 1 and 2, with source identities, displayed payloads and finite scan metadata. |
| Existing MCP host route | Integrator gate | Native producer text exists. Direct current-hook replay is exact. Installed OpenCode hook-to-next-model-request proof and origin admission must still be recorded by the integrator before implementation is promoted. |
| Multi-cluster message-delivery observation | HOLD | This producer's `search_messages` searches one endpoint/topic. `compare_clusters` compares topic metadata, not message occurrences. No native multi-cluster message-search envelope was found. |
| Optional single-source consumer-group CLI pilot | Deferred | It is unnecessary for the selected MCP route. No pilot capture, shell profile or terminal qualification is claimed. |
| Product differentiation and model utility | HOLD | Native `group_by` already answers the anomaly/location/count question in 510 bytes. The frozen task-level comparison must be included; raw replay alone cannot establish additional utility. |

Only the primary producer was investigated. It supplies the needed multi-source
boundary with partition as the explicit source unit, so an alternative producer
and a new collection subsystem are unnecessary.

## Native producer and exact schema

Producer: [`denizgursoy/kafka-mcp`](https://github.com/denizgursoy/kafka-mcp/tree/0988c0c220d909d40643632ef875c4a568a0f089),
release v0.2.8 at commit `0988c0c220d909d40643632ef875c4a568a0f089`, MIT. The release
archive and binary were checksum-pinned. The actual initialization reports
`serverInfo: {name: "kafka-mcp-w0", version: "0.2.8"}`; stderr also reports commit
`0988c0c`. Apache Kafka 4.1.2 (`c82fd9b934b4c1e6`) ran as a disposable local KRaft
broker on Java 21.0.13.1. See the [pins and capture sources](../../../../fixtures/observed-output/kafka/SOURCES.md)
and [environment](../../../../fixtures/observed-output/kafka/environment.json).

The source was inspected, not inferred from the README:

- [`searchmessages.go`](https://github.com/denizgursoy/kafka-mcp/blob/0988c0c220d909d40643632ef875c4a568a0f089/internal/tools/searchmessages/searchmessages.go)
  registers `search_messages` using the MCP Go SDK and returns its own `Output`.
  It reads a finite resolved offset window, carries `complete`, `stopped_reason`,
  `scanned_messages`, `scanned_ranges` and `matches_by_partition`, and returns
  every selected displayed occurrence in `matches`. The native result contains
  one JSON text block and an equivalent `structuredContent` object.
- [`records.go`](https://github.com/denizgursoy/kafka-mcp/blob/0988c0c220d909d40643632ef875c4a568a0f089/internal/domain/records/records.go)
  defines each displayed message: partition, offset, timestamp, key, value,
  encoding, format, value byte count, truncation flag, optional key/schema/decode
  fields and headers. Values remain strings. The producer may decode schema
  formats, truncate values and collapse duplicate header keys into its map;
  Lean's obligation begins with the native returned fields, not unavailable
  original broker bytes. The four admitted corpus inputs have no truncated values.
- [`compareclusters.go`](https://github.com/denizgursoy/kafka-mcp/blob/0988c0c220d909d40643632ef875c4a568a0f089/internal/tools/compareclusters/compareclusters.go)
  returns a genuine batch with named `here`/`there` clusters, missing topics,
  configuration differences and counts. Identical topics are counted rather than
  listed. It never returns message-delivery observations and is not substituted
  for the distributed message objective.
- [`batch.go`](https://github.com/denizgursoy/kafka-mcp/blob/0988c0c220d909d40643632ef875c4a568a0f089/internal/domain/batch/batch.go)
  retains each batch result by input index. Its nested errors are data, and can
  occur with no outer `isError`; the saved failed setup demonstrates this. No
  reducer may convert a nested failure into successful source coverage.

The live `tools/list` schema is saved as
[`search_messages.tool.json`](../../../../fixtures/observed-output/kafka/native/search_messages.tool.json).
No source envelope or missing coverage field was invented for Lean.

## Boundary and host feasibility

Each selected result is one completed stdio MCP `tools/call` response. The native
process exited 0 after stdin closed; stdout, stderr, outgoing requests and exact
individual response lines are saved separately. Setup uses `create_topic` and
19 sequential confirmed `produce_message` calls on disposable data. The four
corpus searches and one competitive grouped search each execute exactly once.
This is a qualification client, not a new shipping collector.

The existing writable route is OpenCode's `tool.execute.after` MCP `content[]`
text boundary, with **`mode: "lossless", automatic: true, raw: false`**. Replay
through the existing hook leaves the complete native packet unchanged for all
four inputs. Native JSON is already compact, so existing `auto-json` provides no
additional byte reduction. There are no other processors in the replay.
The lead owns the distinct installed-host proof and records any host processors,
clipping, tool arguments and actual next-model-request bytes there.

`search_messages` does **not** put cluster identity, producer version, requested
partitions or expected membership into the result. The initialization and pinned
host configuration establish the captured producer. The integrator must decide
whether the native hook exposes enough origin information for narrow production
admission; an arbitrary similarly named tool must not establish producer/version
identity by assertion. Do not add a new public identity API to rescue this route.

`hugr-lean on` does not activate an MCP server or configure this plugin. The
existing `src/cli/global.ts` program inventory has no Kafka binding. Captured
shell and ordinary foreground terminal routes are both **unqualified** here.
A standalone shell profile would not change that fact. No CLI registration is
needed for the selected MCP candidate.

The execution environment isolates loopback between exec calls. Starting Kafka
in one call and connecting in another produced connection-refused responses;
those are retained as failed evidence. Running the broker and native producer
as children of the same exec call succeeded. The qualification script does not
weaken any host isolation or introduce a proxy.

## Frozen corpus and independent answers

The [corpus](../../../../fixtures/observed-output/kafka/corpus.json) fixes the four
questions and setup-derived answers before reducer development. Its SHA-256 is
`ff7d078a7fa190dad0532690414a48e841ae40440094fd73098d753dfe479c1f`.
Every native data file is pinned by [SHA256SUMS](../../../../fixtures/observed-output/kafka/SHA256SUMS).

| Case | Native text UTF-8 bytes | Independent critical answer |
| --- | ---: | --- |
| Difference | 5,684 | One rejected status at `lean-w0-kafka-difference`, partition 1, offset 2; eight accepted statuses; 9 matches, 3 per partition; ranges `[0,3)` on partitions 0/1/2; complete, range exhausted. |
| Equal values, distinct identities | 1,976 | Four occurrences remain: `(0,0), (1,0), (0,1), (1,1)` in returned order. Equal bodies do not merge occurrences. Expected partition membership is not supplied. |
| Limited search | 1,542 | Returned bodies are `(2,1), (1,1)`, in that order. `match_count=2`, `scanned_messages=6`, per-partition matches 2/2/2; `complete=false`, `max_matches`. Missing partition-0 bodies do not mean absence; its matches are explicitly counted. |
| No gain | 154 | Zero returned and scanned; empty ranges; complete with range exhausted. Empty ranges do not enumerate expected sources or prove external event loss. |
| **Total** | **9,356** | No token reduction or task-accuracy claim is made at W0. |

The independent oracle uses the controlled write schedule and asserted native
write offsets, plus the producer's declared scope semantics. It is not derived
from a future reducer's required spans or output parser. Exact timestamps,
lexical values and all extra fields remain in the native fixtures for complete
reconstruction tests even when a model question does not ask to recite them.

## Baselines and bounded evaluation

Freeze two same-evidence conditions: proposed Lean, and native/current Lean
lossless, which are identical at this base for these results. The strongest native
task workflow is a third condition where materially different. The captured
`group_by: "return value.status;"` query returns **510 bytes**, preserving the
counts and an example address per status. It already identifies eight accepted
and one rejected occurrence and the rejected address `(1,2)`, with the same finite
range facts. Its smaller output omits the full list of occurrence bodies. That is
an existing workflow with changed operations/evidence, not a lossless replay.

Use it for the difference question. The other three questions use the direct
native search because exact occurrence enumeration or the original limited
result's scope is relevant. This baseline is fixed before implementation; it
must not be replaced by a verbose custom wrapper. If extra fields need recovery,
the native workflow can use existing `get_message` follow-ups, counted against
the same cap. No new query engine is proposed.

The plan permits at most 24 sessions for Kafka: four cases, up to three conditions,
two fresh sessions each, varied order; at most two follow-up calls and five minutes
per session. Identical conditions need not be duplicated if the integrator freezes
that choice before trials. The lead must pin the actual model, host and tokenizer
before any trial; none ran here. Every critical identity/completeness answer must
be correct twice, overall accuracy/follow-ups must be no worse than the strongest
baseline, and the proposed view must meet the family's 20% total token gate,
including notation, prompts and follow-ups. The task-level native workflow still
governs promotion: a replay gain alone is insufficient if the existing workflow
answers the task better with no demonstrated additional benefit.

Resource measurements remain the plan's paired enabled/disabled runner protocol:
30 warmed runs at repetitive and high-cardinality 4 MiB/16 MiB shapes, separate
cold start, incremental p95 time and peak RSS. No W0 resource result is claimed.

## Preservation and bounded follow-on work

Any admitted reduction must reconstruct the complete displayed result, with
member/array order, numeric/string lexemes, absent/null/empty distinctions,
timestamps, key/value encodings, Unicode, headers, producer provenance, every
partition/offset occurrence, scope fields and optional fields intact. Preserve
the producer's returned order; timestamp sorting is its presentation rule, not
proof of global or causal Kafka order. Do not equate `match_count`, per-partition
counts and scanned-message count in limited searches.

Native `structuredContent`, non-text blocks, annotations, metadata and original
tool arguments stay intact. The existing aggregate text limit, live-packet
revalidation, failure/truncation refusal and generic lossless fallback remain.
The narrow initial grammar may decline grouped/count-only/download/schema or
truncated-value variants without changing existing fallback behavior. W0 does
not authorize ignoring extra fields or treating an inner `complete:false` as
outer transport truncation.

Suggested implementation allocation, subject to the lead's W0 freeze:
Kafka owner gets one format-local profile and independent tests; the lead owns
the existing registry/host binding. No shared helper until another admitted
format actually needs it. The current owned capture paths are this document,
`fixtures/observed-output/kafka/**` and `scripts/observed-output/kafka*`.

Implementation and promotion remain blocked until the lead freezes the native
origin/host decision and assigns those format/test paths. Then reconstruction,
mutation, no-gain, malformed/unknown/failure/limit controls and the fixed utility
matrix decide whether the slice earns promotion. Multi-cluster and CLI claims
remain held/deferred independently.
