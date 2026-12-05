# Explicit multi-hop batch — W0 qualification and W3 candidate

Date: 2026-12-05. Lean base: `4be5942f1283781c70131cb5cc98d11be97e695c`.
Owner: `execute_multihop`; integrator and native OpenCode proof owner: root.
W0 assigned files: this document, `fixtures/observed-output/multihop/**`, and
`scripts/observed-output/multihop*`. W3 additionally owns
`src/profiles/auto-kafka-copy.ts`, `tests/auto-kafka-copy.test.ts` and
`tests/helpers/kafka-copy-oracle.ts`. Root owns registry/renderer seams.

## Decision

**GO for the existing producer/schema candidate:** unmodified `kafka-mcp` 0.2.8
`copy_message` produced four real, bounded batches with explicit operation indices,
source addresses, copy receipts, message fields, and provenance warnings. Each
batch is one native MCP text block, with matching `structuredContent` alongside.
The records qualify as explicitly related copy results. This is not a claim that
the producer supports arbitrary transaction graphs or read/write/read batches.

**W0 is complete and W3 candidate work is authorized** by the common freeze at
`6b50f61`. The real OpenCode 1.18.17 preflight subsequently recorded one completed
host `kafka_copy_message` result with unchanged observed arguments and delivered 31,118 bytes to
the actual next model request; fresh destination offsets explain the difference
from the frozen case. See [native preflight](../../../../fixtures/observed-output/native-host/preflight.json).
This establishes the host method/schema boundary, not native execution counting,
binary or physical-cluster attestation. W3's candidate and deterministic byte results are recorded below.
**Promotion remains held:** real-model utility is blocked by the provider's
reported free-usage limit; installed-candidate proof and common resource/CI gates
remain integrator-owned. Byte savings do not establish model utility.

| Gate | Evidence | Current outcome |
| --- | --- | --- |
| Real producer with explicit identities and relations | Four native `copy_message` calls, source/destination receipts and existing provenance | GO |
| Single mutable text boundary | Each native result has one `content` text block plus `structuredContent` | GO for packet shape |
| Current conservative MCP admission | Existing hook admits all four blocks offline, including the successful outer result with one nested failure | GO for offline eligibility |
| Native OpenCode boundary | Real OpenCode 1.18.17, one completed host tool result, unchanged observed arguments, 31,118 bytes in the next request | GO for the existing boundary; native execution counting and candidate-installed proof are separate |
| Production W3 candidate | Source-span factoring, full-byte independent reconstruction and four meaningful mutation probes | Implemented; unpromoted candidate |
| Utility and promotion | No frozen-corpus model session has run; real provider returned its usage-limit error | HOLD; no quota workarounds or competitive claim |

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
observed OpenCode registration. The subsequent root-owned native preflight
records actual `kafka_copy_message` and the unchanged next-request text.
Installed-candidate proof must repeat the original/reduced/next-model accounting
with lossless mode and no unrecorded output processors.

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
Root froze the model, evaluation method and separately labeled diagnostic token
proxy in [evaluation-pins.json](../evaluation-pins.json) before reducer work.
All critical questions must be correct in both proposed-view
trials; full-corpus model-visible tokens, including this no-gain control and all
notation/follow-ups, must fall at least 20%, with accuracy and follow-ups no worse
than the comparable baseline. No frozen-corpus model sessions have run; only
deterministic byte savings are reported below.

After W0 freeze, the integrator assigned the format-local reducer and focused
tests listed above. The candidate uses the existing structured renderer, whose
source spans may be reordered, plus one fixed notation literal supplied by root.
The original monotonic profile contract is unchanged. Independent full-byte
reconstruction, negative/boundary checks and preservation mutations are complete
for this local candidate. Paired resource measurements and installed-candidate
proof remain common integration gates. No universal graph/helper was added.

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
W0 added no reducer or preservation mutation. W3 verification follows.

## W3 candidate and exact notation

`reduceAutomaticKafkaCopy` accepts MCP `copy_message` or an alphanumeric-leading
host namespace of ASCII letters, digits, underscores or hyphens followed by the
exact suffix `_copy_message` (at most 256 characters). This follows the tested
host namespace convention and does not claim runtime producer authentication.
Other names and shell observations decline.

The reducer validates the complete observed plain UTF-8 batch/message schema,
native `items`/`confirm` arguments, contiguous producer indices, totals,
`atomic: false`, per-item source/destination agreement, source-message addresses,
preview flags and value byte limits. It accepts safe nonnegative decimal integer
addresses and calendar-consistent UTC timestamps, including Gregorian leap-year
rules. Declared JSON bodies must pass the existing complete, tree-free scanner
within 64 levels and 25,000 syntax nodes; their fields remain uninterpreted payload
data, including any JSON-RPC-shaped error object. Declared text remains opaque.
Unsafe/alternate numeric spellings, schema-decoded/binary messages,
truncated messages, unknown fields, duplicates and inconsistent results decline
locally. Optional-field presence is retained; unsupported null variants decline
to the existing generic pipeline. Duplicate keys, nesting and node limits use
the existing bounded JSON parser: 64 levels and 25,000 syntax nodes. Global
4 MiB/default and 16 MiB/configured byte limits remain unchanged.

The complete reduced block begins with this fixed explanation:

```text
copy_message: =N repeats the exact same field path from results[index=N] in this block.
```

The remaining text preserves the original JSON characters, replacing exact
repeated values only at `result.message`, `result.message.value`,
`result.message.headers`, `result.warnings` or `result.provenance_headers` with
`=N`. Each N is a producer-supplied earlier operation index emitted from its
source span. The earlier target remains fully inline at the same field path;
whole messages containing child references cannot become targets. There are no
reference chains, generated identifiers or cross-call state. A quoted `"=0"`
inside user data remains a normal JSON string.

All current source/destination addresses, indices, errors, applied facts and
outer receipt/occurrence fields remain inline. Keys inside a referenced whole
message resolve locally with that message; all key lexemes, member/occurrence
order and whitespace reconstruct exactly. Matching uses
entire raw lexemes, including internal whitespace and escapes. Source-span
factoring shares representation; it does not merge equal-payload operations or
resolve conflicting observations. The complete notation must be smaller; the
singleton and high-entropy controls decline without changing fallback behavior.

| Frozen case | Original bytes | Candidate bytes, including explanation |
| --- | ---: | ---: |
| Versions and earlier provenance | 31,098 | 15,800 |
| Partial fan-out | 5,431 | 3,332 |
| Equal values on unrelated sources | 5,477 | 3,255 |
| No-gain preview | 1,406 | 1,406 |
| **Total** | **43,412** | **23,793** |

This is **19,619 fewer bytes (45.19%)**, measured by deterministic replay of the
unchanged frozen corpus. It is not a token or real-model utility result.
[reduction-results.json](../../../../fixtures/observed-output/multihop/w3/reduction-results.json)
records source/input/output hashes and per-case outcomes.

## W3 preservation evidence

The test-only `kafka-copy-oracle.ts` imports no production parser, spans or
factoring logic. Its own lexer locates reference nodes, checks that each points
to an earlier fully inline field at the same path, expands the original lexemes,
and compares the **entire reconstructed string** with the original. This retains
all whitespace as well as field names, lexical values, member order, array order,
occurrences and explicit relationships. `assertCopyEquivalent(original, compact)`
is exported only for test/native evidence scripts, not as a packaged API.

Twelve focused tests cover the native corpus and its independent expectations,
older provenance collisions, per-item failure, preview semantics, equal and
conflicting observations, reference-shaped strings, Unicode and escaped keys,
missing/empty/null handling, exact method/argument admission, malformed and
unknown grammar, duplicate keys/indices, count/address consistency, conservative
fallback, 4 MiB equality versus one-byte overflow, and preservation of native MCP
arguments, non-text blocks, annotations and `structuredContent`.
Valid leap-year/nanosecond timestamps and inner-JSON node/depth boundaries have
positive controls; invalid dates/times and malformed, duplicate-key, over-depth
or over-node-limit JSON bodies decline without changing generic fallback.

`multihop-mutations.mjs` ran four source mutations sequentially with restoration
in `finally`: shortening long emitted **and required** spans together made the
independent reconstruction test fail after the renderer had accepted the view;
removing source-message offset agreement, UTC calendar consistency and bounded
JSON-body validation each made its admission test fail. All four were
green before, red with exit 1 under mutation, and green after exact-byte source
restoration. [Mutation receipts](../../../../fixtures/observed-output/multihop/w3/mutation-results.json)
record the edits, test names and restored source hash. No expected fixture or
snapshot was mutated.

The candidate passes those twelve tests and the 12 existing automatic-plugin tests,
plus typecheck, build and structure. No frozen W0 fixture, oracle or checksum
manifest changed. The common manifest governs remaining native, resource,
utility and final-candidate CI decisions; this remains an unpromoted draft.
