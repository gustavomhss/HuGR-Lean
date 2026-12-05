# Kafka qualification and W1 candidate

Date: 2026-12-05. Lean base: `4be5942f1283781c70131cb5cc98d11be97e695c`.
Owner: Kafka agent; native host/registry integration: lead integrator. W0 input
qualification is frozen. The lead released W1 after the real native host preflight
and origin review; the candidate below adds one pure format-local reducer and its
independent tests. No collector, adapter or public API is added.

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
| Existing MCP host route | Preflight GO; candidate proof remains an integrator gate | Real OpenCode 1.18.17 recorded one completed host tool result with unchanged observed arguments and sent 5,684 bytes to the next model request. Native execution counting and installed-tarball reduction proof remain separate gates. |
| Multi-cluster message-delivery observation | HOLD | This producer's `search_messages` searches one endpoint/topic. `compare_clusters` compares topic metadata, not message occurrences. No native multi-cluster message-search envelope was found. |
| Optional single-source consumer-group CLI pilot | Deferred | It is unnecessary for the selected MCP route. No pilot capture, shell profile or terminal qualification is claimed. |
| Product differentiation and model utility | HOLD | Native `group_by` returns status counts and example addresses in 510 bytes, but omits event membership required by the full question. The frozen task-level comparison must be included; raw replay alone cannot establish additional utility. |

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
host configuration establish the captured producer. The lead's origin review
approved recognizing the exact method within the tested host namespace convention
plus the entire known schema and parameter/result consistency. This recognizes the
host tool-name/schema contract tested with kafka-mcp 0.2.8; it does not attest the
runtime binary or physical cluster identity. No new identity API is introduced.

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
Independent review also established that this result omits `event_id` and the
request has no event-ID predicate. Its counts therefore do not establish the
event-specific membership required by the full frozen question; that limitation
is graded explicitly in the [utility protocol](../UTILITY-PROTOCOL.md).

Use it for the difference question. The other three questions use the direct
native search because exact occurrence enumeration or the original limited
result's scope is relevant. This baseline is fixed before implementation; it
must not be replaced by a verbose custom wrapper. If extra fields need recovery,
the native workflow can use existing `get_message` follow-ups, counted against
the same cap. No new query engine is proposed.

The plan permits at most 24 sessions for Kafka: four cases, up to three conditions,
two fresh sessions each, varied order; at most two follow-up calls and five minutes
per session. Identical conditions need not be duplicated if the integrator freezes
that choice before trials. The lead froze the actual model, host and token-accounting
method in the common evaluation pins before implementation. The real model
connectivity preflight hit the provider's free-usage quota; no frozen-corpus model
trials ran. Every critical identity/completeness answer must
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

The lead froze ownership of `src/profiles/auto-kafka-search.ts`,
`tests/auto-kafka-search.test.ts` and `tests/helpers/kafka-search-oracle.ts` to the
Kafka owner. The lead owns the existing registry, fixed renderer token and host
binding. No shared parsing helper was extracted. Multi-cluster and CLI claims
remain held/deferred independently.

## W1 candidate representation and admission

The original outer object is retained as source spans. Only the `matches` array
becomes a table with source-backed `columns`, ordered `rows`, and the fixed
instruction `cellEncoding: "[] repeats previous row same column"`. Every row is
retained. An empty array cell refers to the preceding row's value in that column;
the first row has only literal values. No array-valued message field is admitted,
so the marker cannot collide with a literal. Strings such as `"[]"`, empty
strings, empty header objects and field absence remain distinct.

Partition, offset and timestamp are always explicit in every row. Other values
may share only when their complete original source substring is identical,
including string escapes and header member order. This handles repeated payloads
and headers, while the one differing payload remains inline. A return to an older
value after a different value is emitted literally. References never cross a
result, text block or call. All message rows must have the same exact ordered key
lexemes; sparse or reordered fieldsets decline instead of inventing missing cells.

The initial grammar admits only the captured argument family: `topic`,
`direction`, `max_matches`, `max_messages_scanned`, `max_value_bytes` and
`timeout_seconds`, including documented omission/zero defaults. Unknown arguments,
predicates, explicit partition/offset filters, grouping, count-only, parallelism,
downloads and schema-decoding variants decline. Admitted records have string keys
and values, `encoding:"utf8"`, `format:"text"` or `"json"`, `truncated:false`, and
optional string-map headers. JSON-formatted bodies must be valid JSON, but their
original string lexemes are emitted without reserialization. Embedded JSON uses
the existing non-tree scanner's depth-64 and 25,000-node admission bounds; duplicate
inner object keys also conservatively decline. Unsupported bodies retain the
existing generic fallback without parsing their contents into an object graph.

Closed schema checks bind topic and limits to the original parameters, preserve
the distinction between returned bodies and per-partition counts, and validate
scope/stop consistency, range membership and the producer's timestamp/partition/
offset presentation order. Offset and range comparisons use exact source integer
lexemes through `BigInt`, including addresses above JavaScript's precise-number
range. No expected partition membership or causal/physical cluster fact is inferred.
Unknown inputs retain the existing automatic fallback, including generic lexical
JSON compaction when it was already eligible.

## Candidate results and verification

| Frozen case | Native bytes | Candidate bytes | Native question workflow bytes |
| --- | ---: | ---: | ---: |
| Difference | 5,684 | 2,103 | 510, existing grouped query |
| Equal values, distinct identities | 1,976 | 958 | 1,976 |
| Limited search | 1,542 | 1,079 | 1,542 |
| No gain | 154 | 154, unchanged | 154 |
| **Total** | **9,356** | **4,294** | **4,182** |

The candidate saves **54.1% of the frozen native text bytes**. It is **2.7% larger
in total bytes** than the selected existing task workflow. These are byte counts,
not provider-token, correctness, end-to-end investigation-cost or promotion
results. The frozen model quota blocker remains; this candidate does not claim
to satisfy the utility gate or outperform the native workflow.

The independent test oracle imports no production parser or reducer. It validates
JSON independently, retains raw key/string/number lexemes and order, expands the
documented table, and compares the complete reconstructed token sequence with the
original. All three reduced native cases reconstruct exactly; the fourth stays
unchanged. Focused controls cover unknown schemas/arguments, absent/null/empty,
Unicode and escaped key lexemes, int64 addresses, malformed/duplicate-key input,
scope/count inconsistencies, limits, failed/truncated packets, unchanged arguments,
non-text blocks, annotations, metadata, `structuredContent` and generic fallback.

Three production mutation probes were observed red, restored byte-for-byte, then
rerun green: comparing only the first 24 source characters falsely merged unequal
payload/provenance values; separately, removing the first payload character from
both emitted and required spans retained valid JSON and satisfied renderer span
coverage but failed independent lexical reconstruction. The committed tests also
exercise this latter corruption directly, so a reducer's own required list cannot
serve as its sole proof. Restoring the earlier unbounded `JSON.parse(body)` check
also failed both the embedded-depth and embedded-node admission regressions.

Independent review found that the initial embedded-body `JSON.parse` check could
build a large object graph despite the outer JSON's limits. Four values, each
containing 500,000 nested arrays around one scalar, fit inside the 4 MiB input
budget and exceeded the resource target. The fix reuses `scanJson` without
emission, so it rejects those contents at the existing depth bound without
building the embedded arrays. Boundary controls admit depth 64 and exactly
25,000 nodes, reject depth 65 and 25,001 nodes, and retain the complete four-row
adversarial observation unchanged. The lead owns the independent paired resource
remeasurement; a successful preservation test alone is not a resource-budget claim.

Verification at the owned candidate: 14 focused Kafka tests, typecheck and build;
the lead runs integrated registry/native/resource/package/CI gates. The frozen W0
fixtures and oracle are unchanged. `kafka-capture.mjs` now accepts the explicit
qualification-only environment setting `HUGR_W0_SKIP_HOOK_BASELINE=1` for fresh
native setup after a new reducer is registered. It skips only the old-baseline
replay assertion and marks that measurement `not measured; native capture only`;
producer operations and parameters are identical. The default retains the
historical W0 assertion.
