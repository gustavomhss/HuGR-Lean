# W0 — explicit multi-hop batch qualification

Date: 2026-12-05. Lean base: `4be5942f1283781c70131cb5cc98d11be97e695c`.
Owner: `execute_multihop`; integrator and native OpenCode proof owner: root.
Assigned files: this document, `fixtures/observed-output/multihop/**`, and
`scripts/observed-output/multihop*`. No production source changed.

## Decision

**GO for the existing producer/schema candidate:** unmodified `kafka-mcp` 0.2.8
`copy_message` produced four real, bounded batches with explicit operation indices,
source addresses, copy receipts, message fields, and provenance warnings. Each
batch is one native MCP text block, with matching `structuredContent` alongside.
The records qualify as explicitly related copy results. This is not a claim that
the producer supports arbitrary transaction graphs or read/write/read batches.

**HOLD W3 implementation until the integrator freezes W0 and completes the exact
native host proof.** This package verifies the existing lossless hook offline;
an installed OpenCode hook-to-next-model-request capture is root-owned and was
not yet available when this document was written. No reducer, compression gain,
model utility, resource budget, or feature promotion is claimed here.

| Gate | Evidence | Current outcome |
| --- | --- | --- |
| Real producer with explicit identities and relations | Four native `copy_message` calls, source/destination receipts and existing provenance | GO |
| Single mutable text boundary | Each native result has one `content` text block plus `structuredContent` | GO for packet shape |
| Current conservative MCP admission | Existing hook admits all four blocks offline, including the successful outer result with one nested failure | GO for offline eligibility |
| Native OpenCode boundary | Integrator owns installed-host configuration, arguments, once-only execution and next model request | HOLD pending actual proof |
| Production W3 work and promotion | No reducer written; preservation mutations, model trials and budgets have not run | HOLD pending W0 freeze and remaining gates |

## Pins and real output

The producer is `denizgursoy/kafka-mcp` at
[`0988c0c220d909d40643632ef875c4a568a0f089`](https://github.com/denizgursoy/kafka-mcp/tree/0988c0c220d909d40643632ef875c4a568a0f089),
which is tag `v0.2.8`. The verified release binary ran unchanged against Apache
Kafka 4.1.2 on Linux x86_64 with OpenJDK 21.0.13.1 and Node 24.22.3. Full hashes,
license and modification records are in
[SOURCES.md](../../../../fixtures/observed-output/multihop/SOURCES.md) and
[runtime.json](../../../../fixtures/observed-output/multihop/native/runtime.json).

The outer native result keys are `content` and `structuredContent`.
`content` contains exactly one `{type: "text", text: ...}` object. `isError`,
`metadata` and `_meta` are absent. The text parses to the same value as
`structuredContent`. It is already minified JSON and does not end with a newline.
The four committed text blocks total **43,412 UTF-8 bytes**. Actual next-model
bytes remain the native host proof's responsibility.

| Frozen native case | Results | Applied copies | Text bytes | SHA-256 |
| --- | ---: | ---: | ---: | --- |
| `case-1-versions` | 12 successful | 12 | 31,098 | `ccfe832e40809734d50ad301cbf4420b22be28cd6ee4ac45787a4f9e8285f9bd` |
| `case-2-partial-fanout` | 2 successful, 1 failed | 2 | 5,431 | `945bbf66e67ed4567edeb4aef18932f984383ce8b3b61b2fc94d431ce6760695` |
| `case-3-unrelated-equal` | 4 successful | 4 | 5,477 | `0d11bf2c9dd1c7230da5345fd83cab7a58d32c92757f556557194b130df9511d` |
| `case-4-no-gain` | 1 successful preview | 0 | 1,406 | `b2c4553cde30a053f0f5fe3d747478ec84bfae51716b30000ff6b5cffb6c8725` |

Each `.rpc.json` is one recorded response line. Each `.txt` is its exact decoded
text block. A separate request file and the sent JSONL transcript retain native
parameters. Setup calls are stored separately and never assembled into a case's
result. See the [capture bookkeeping](../../../../fixtures/observed-output/multihop/native/capture.json).

## Identity, relationship and boundary semantics

The producer's
[`internal/domain/batch/batch.go`](https://github.com/denizgursoy/kafka-mcp/blob/0988c0c220d909d40643632ef875c4a568a0f089/internal/domain/batch/batch.go)
defines an ordered `results` array, one `index` plus either `result` or `error`
per operation, followed by `succeeded`, `failed`, `applied` and `atomic`.
Indices are producer-supplied operation identities **within this call**; they are
not globally unique IDs. Results retain item order even when preflight work runs
concurrently. Array order is not a global chronology or an inferred causal order.

The
[`copy_message` result type](https://github.com/denizgursoy/kafka-mcp/blob/0988c0c220d909d40643632ef875c4a568a0f089/internal/tools/copymessage/copymessage.go)
explicitly reports `source_cluster`, `source_topic`, `source_partition`,
`source_offset`, `destination_cluster`, `destination_topic`, the rendered source
`message`, `applied`, `written_partition`, `written_offset`, and optional schema,
provenance, warning and note fields. A successful applied result declares that
specific copy relation; equal content does not create additional relations.

The source message retains its own timestamp, key, value, encoding, format,
byte count and `truncated` flag. All captured payloads are 277 bytes and
`truncated: false`. This campaign preserves the producer's entire displayed
result. It does not assert recovery of bytes or duplicate headers already
omitted/decoded by the upstream renderer. General source limits and optional
schema/encoding variants need explicit admission tests in any later reducer.

Case 1 contains a real earlier hop: setup copied `source-a` into `stage`, then
the captured call copied the staged records into `versions`. Each captured
result therefore contains an explicit current copy receipt and existing
provenance headers naming the earlier source. Only index 9 has payload version 2.
Its current source is `stage` partition 0 offset 9 and its destination receipt is
`versions` partition 0 offset 9; its existing headers name `source-a` partition
`"0"` offset `"9"`. The native tool emits eight collision warnings per result:
it kept those older headers and did not record this copy's colliding provenance.
Any view must retain both facts. It must not silently rename the older headers
to agree with the current receipt or present the header chain as independently
authenticated history.

Case 2 is a complete successful outer call with one failed item. Index 1 has
an `error` naming a nonexistent destination and no `result`. Indices 0 and 2
have applied receipts, and `atomic: false` says the successful copies remain.
The failed result supplies no source address or written address; do not fill
those absent fields from adjacent operations. An outer transport error or
`isError` packet would remain rejected by the existing route.

Case 3 contains four applied copies from three distinct source occurrences and
one payload value. `source-b` partition 0 offset 0 is copied twice to different
destinations. Equal values across `source-a` and `source-b` do not declare a
relationship between those source records. Case 4 is a preview: `applied: false`,
outer applied count 0 and its native note say nothing was written. Its zero-valued
`written_partition`/`written_offset` fields are not evidence of a successful write.

`w0-local` is a configured connection label. It is not a verified Kafka cluster
identity. The broker's separately recorded storage cluster ID is setup evidence,
not an additional field to inject into the returned result.

## Execution accounting

The successful native run made **seven MCP `tools/call` requests**. The four
qualifying calls each ran once with their original parameters. Lean did not
execute a broker read or write during offline baseline verification.

| Native call | Requested items | Successful / failed | Applied |
| --- | ---: | ---: | ---: |
| Setup `create_topic` | 9 | 9 / 0 | 9 topics |
| Setup `produce_message` | 13 | 13 / 0 | 13 messages |
| Setup first-hop `copy_message` | 12 | 12 / 0 | 12 messages |
| Case 1 `copy_message` | 12 | 12 / 0 | 12 messages |
| Case 2 `copy_message` | 3 | 2 / 1 | 2 messages |
| Case 3 `copy_message` | 4 | 4 / 0 | 4 messages |
| Case 4 `copy_message`, `confirm: false` | 1 | 1 / 0 | 0 messages |

The producer receipts report 43 message writes and nine created topics across
setup and cases. The four cases account for 20 item attempts and 18 applied
copies. These counts come from native receipts; they are not packet-level Kafka
network instrumentation.

The native producer itself preflights confirmed batches, then rereads valid
sources before applying writes. Source inspection yields 61 logical
`readSource` invocations across all five copy batches: 24 + 24 + 4 + 8 + 1.
This is a code-derived logical count, **not a measured Kafka request count**;
broker requests, retry internals and metadata reads are not instrumented. The
one failed destination is refused before reading its source. One MCP call
must never be described as one broker read in this evidence.

Two earlier setup attempts each sent one `create_topic` call while the broker
was unreachable from that invocation's network namespace. `attempt-1` lacks its
raw failed response because the initial driver asserted before saving it;
its failure, initialization, sent request and producer log are retained and it
does not qualify any capability. `attempt-2` retains all nine connection-refused
item errors and `applied: 0`. There were therefore **nine investigation tool
calls in total**, seven in the successful run plus two failed setup calls.
The driver was corrected to save a native response before validating it.

## Existing route and baseline

The existing `src/opencode/automatic-mcp.ts` path can mutate `content[].text`
independently while preserving `structuredContent`, annotations and other
blocks. No new adapter is indicated by this native packet shape. Configuration
for qualification is `mode: "lossless"`, `automatic: true`, `raw: false`.
All four cases are under the aggregate 4 MiB default input cap.

[Current baseline](../../../../fixtures/observed-output/multihop/current-lean-baseline.json)
and `multihop-verify.mjs` replay the real packets through that existing hook.
All four reach the automatic pipeline exactly once and remain exact with
`unsupported_or_not_smaller`. The hook's nested-error guard does not mistake
case 2 for a top-level protocol error. This is an offline eligibility check;
its placeholder host tool name `w0_multihop_copy_message` is not claimed as an
observed OpenCode registration. Root's installed-host proof must record the
actual name, unchanged parameters, complete original text before host clipping,
next model-visible bytes, output processors and original execution count.

Native output and current Lean lossless are the same baseline for this frozen
corpus, so they form one condition. The native tool already batches work and
reports precise copy outcomes. Any future benefit must be measured against that
competent workflow. This W0 package does not execute a separate task-level
code-execution-with-MCP comparison; competitive differentiation remains
unverified, limiting any later claim to experimental status until addressed.

## Frozen questions and remaining W3 work

[oracle.json](../../../../fixtures/observed-output/multihop/oracle.json) freezes
the four inputs, byte hashes and independent question/answer pairs before
implementation. `multihop-verify.mjs` checks those expectations independently of
any reducer: version difference, complete source/destination mappings, older
provenance versus current receipts, partial failure, multiplicity and preview
semantics. No hand-authored result replaces a native case.

The complete frozen oracle file's SHA-256 is
`81c7483848da5e24ebe4ab7059b0f895c2c6e7c1dfe591a708c34ebf6611b25c`.
It binds all four case byte hashes, questions, answers and proposed trial bounds.

The proposed matrix has two conditions, four cases and two fresh sessions per
case/condition: 16 sessions, each capped at two follow-ups and five minutes.
Root must pin the model, evaluation harness and tokenizer in the common manifest
before trials. All critical questions must be correct in both proposed-view
trials; full-corpus model-visible tokens, including this no-gain control and all
notation/follow-ups, must fall at least 20%, with accuracy and follow-ups no worse
than the comparable baseline. No sessions have run and no gain is claimed.

After native host qualification and W0 freeze, prospective ownership is a
format-local reducer and focused tests assigned by the integrator. Any registry
binding or structured rendering path is integrator-owned. Do not weaken
monotonic span requirements or add a universal graph/helper prematurely.
W3 still needs the full independent lexical reconstruction oracle, bounded
unknown/duplicate/conflicting fields, outer failure/truncation/limit controls,
no-gain fallback, meaningful preservation mutations, and paired Linux resource
measurements. A hash-only test does not replace that reconstruction proof.

## Bounded investigation and validation

The primary producer was sufficient, so no second producer was needed.
`transform_messages`, another tool in the same pinned producer, was inspected
and rejected as a stronger substitute: its result has at most three before/after
examples and bounded error examples rather than every source-to-destination
receipt. Preserving that summary would not establish a full operation sequence.
No collector, wrapper receipt schema, synthetic server or new framework was built.

Successful validation on this change: native capture above, frozen oracle and
offline baseline verification, script syntax checks, `npm run build`,
`npm run structure`, `npm run typecheck`, and 12 existing automatic-plugin tests
through `node --import tsx --test tests/automatic-plugin.test.ts`. The `tsx` CLI
form was blocked by this environment's Unix-socket IPC permission; the equivalent
Node import form passed. Existing structure-size warnings are unchanged.
Preservation mutation probes and feature resource/model gates
belong to a future admitted reducer; W0 added none.
