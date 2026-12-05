# W0 events qualification

**Decision: HOLD W2's bounded event/lifecycle objective.** This is a completed W0
investigation, not an implemented feature. Two existing producers were executed
unmodified against a disposable local page and service. Both returned real,
bounded MCP text results while their processes remained live. Neither supplies
the required event and lifecycle evidence together in the returned message
window. No reducer, registry, core, host adapter or package dependency changed.

Qualification base: `4be5942f1283781c70131cb5cc98d11be97e695c`.
Captured 2026-12-05 on Linux x86_64 with Node 24.22.3 and the local Chromium
158.0.8127.0 binary. Exact binary hashes, argv, request parameters, process IDs
and call timestamps are in the [capture manifest](../../../../fixtures/observed-output/events/manifest.json)
and its referenced metadata. Chromium is the tested binary, not a claim of
official Chrome support or compatibility with other browser versions.

## Outcome by scope

| Scope | W0 outcome | Evidence and limitation |
| --- | --- | --- |
| Complete CDP event/lifecycle window | **HOLD** | Neither inspected producer returns a complete protocol-event window with lifecycle/interruption facts. Request snapshots are not a transition history. |
| HTTP request-state snapshots | **Captured; no implementation selected** | Released Chrome DevTools MCP lists request IDs, URLs, current states and pagination. This narrower view does not meet the campaign's event goal; native output is already concise and added utility is unmeasured. |
| WebSocket message/lifecycle window | **HOLD** | The fork returns retained data-message previews with local IDs, direction, displayed time and counts. Connection closure appears in a separate call; before/after message windows are byte-identical. Payload newlines are normalized, long previews are shortened, and frame errors/control frames are not collected. |
| SSE message window | **HOLD** | A real live EventSource request is visible as an HTTP request with status 200. The native result does not expose SSE message IDs/data or an event-window boundary. |
| Formatting the fork's observed previews | **Possible future narrower product; not admitted** | Exact preservation of the displayed preview records could be evaluated separately. It must not be described as full payload, lifecycle or stream coverage. No model trials or reducer were authorized for this narrower product. |

## Producers and native entry point

The primary producer is [`chrome-devtools-mcp@1.15.0`](https://github.com/ChromeDevTools/chrome-devtools-mcp/tree/73a2583e5c78860e73e3ec23f30a75463643a307),
source commit `73a2583e5c78860e73e3ec23f30a75463643a307`, executed from the pinned
npm tarball. The one alternative is the existing
[`johan-gorter/chrome-devtools-mcp` WebSocket fork](https://github.com/johan-gorter/chrome-devtools-mcp/tree/78148ee9603ece58103653fd4e39a3e95e748203),
commit `78148ee9603ece58103653fd4e39a3e95e748203`, package/server version 1.6.0.
It is the implementation referenced in [upstream issue #1172](https://github.com/ChromeDevTools/chrome-devtools-mcp/issues/1172).
The fork was built with its unchanged lockfile and build script. It was not
substituted for a released upstream capability. Both projects use Apache-2.0;
provenance and modifications are recorded in [SOURCES.md](../../../../fixtures/observed-output/events/SOURCES.md).

The capture client sends ordinary JSON-RPC MCP requests over stdio. It records
raw request/response bytes and does not collect CDP events, create a fake MCP
server or wrap several tool results into a new eligible block. The test service
only serves a page and sends disposable HTTP/WS/SSE traffic. The real producers
own collection, retention, framing and result formatting.

Both producers use headless, isolated browser profiles, telemetry disabled, and
the explicit local browser path. The fork additionally uses its existing
`--experimental-page-id-routing` option. All observed page-scoped calls pass
`pageId: 2`; WS calls also pass the native `wsId`. A page ID plus connection ID
is local to that producer instance. Neither is a globally unique browser,
target or session ID. Absent identity fields remain unknown.

The existing Lean entry point is the OpenCode MCP `content[]` text-result hook
with `mode: "lossless"`, `automatic: true`, `raw: false`. Successful native
captures contain one text block and no `structuredContent`. They are eligible
at this existing carrier boundary. The [in-process replay](../../../../fixtures/observed-output/events/hook-replay.json)
passed 13 successful native packets to the current automatic pipeline, which
left them unchanged, and rejected both native `isError` controls before parsing.
This is carrier/replay evidence only. No installed OpenCode-to-next-model proof,
fresh native consumer between windows, utility evaluation or resource benchmark
is claimed. One stdio client captured each producer run.

## What the real results establish

### Released producer: request states

The [first HTTP result](../../../../fixtures/observed-output/events/upstream-1.15.0/window-1-network.text-0.txt)
contains seven different request occurrences, `reqid=2` through `reqid=8`.
`reqid=5` reports 503; later displayed occurrences report 200. Those are distinct
requests. The result declares neither a retry relationship nor recovery of the
same failed request.

The [second result](../../../../fixtures/observed-output/events/upstream-1.15.0/window-2-network.text-0.txt)
retains those rows and adds `reqid=9` with `[pending]` before `reqid=10` with
`[200]`. Successful completion of the listing does not mean request 9 completed.
The [third result](../../../../fixtures/observed-output/events/upstream-1.15.0/window-3-network-interrupted.text-0.txt)
shows `[net::ERR_ABORTED]` for request 9 after the fixture abort. Observed row
order is preserved; it must not be advertised as completion or causal order.
These snapshots cannot establish which unreturned intermediate transitions
occurred between calls.

The [one-row result](../../../../fixtures/observed-output/events/upstream-1.15.0/window-4-network-one-row.text-0.txt)
explicitly shows 1 of 9 with `Next page: 1`. A closed query response is not full
query coverage. The scope is the native `resourceTypes: ["fetch"]` argument,
the selected page and the producer's navigation retention policy.

The disposable page also opened a real EventSource and received message ID 1.
The [native EventSource result](../../../../fixtures/observed-output/events/upstream-1.15.0/network-eventsource-scope.text-0.txt)
only lists the `/sse` request with status 200. The setup script's separately
returned JavaScript value is not an SSE producer result and is not combined
with the network listing to manufacture coverage.

### Alternative: retained WebSocket message previews

The [first WS window](../../../../fixtures/observed-output/events/fork-78148ee/window-1-ws-recovery.text-0.txt)
has seven distinct received-message IDs on `wsId=1`. Message 4 contains an
application payload with `status: "retry"` and `code: "E_TRANSIENT"`; messages
5–7 again contain the ready payload. This is application data, not a captured
WebSocket protocol error. The native collector does not subscribe to
`Network.webSocketFrameError`.

The [second window](../../../../fixtures/observed-output/events/fork-78148ee/window-2-ws-order.text-0.txt)
has ten messages after a same-document navigation. Its message 8 has payload
sequence 12, followed by message 9 with payload sequence 11. Sorting by the
payload sequence would change observed order. Timestamps are the collector's
local receipt time, printed to millisecond precision without a date, not CDP
timestamps or a causal clock. A second socket has its own message 1 with the
same payload; equality does not merge these occurrences.

After the fixture closes socket 1, the
[connection result](../../../../fixtures/observed-output/events/fork-78148ee/connections-3-interrupted.text-0.txt)
reports `wsId=1 [closed]` and socket 2 still open. However, the
[third message window](../../../../fixtures/observed-output/events/fork-78148ee/window-3-ws-interrupted.text-0.txt)
is **byte-identical to the second message window**. That message result cannot
say whether its connection is open, closed or interrupted, why observation
stopped, or whether more traffic may arrive. Combining the connection call
with it would violate this campaign's one-native-result boundary.

The negative controls expose producer limitations directly:

- [Retention](../../../../fixtures/observed-output/events/fork-78148ee/control-ws-retention.text-0.txt)
  declares 500 retained messages, shows 3 and states that the 6 oldest messages
  were dropped. Those are producer facts, not transport loss inferred from IDs.
- [Long preview](../../../../fixtures/observed-output/events/fork-78148ee/control-ws-previews.text-0.txt)
  declares a 225-character payload and returns a 160-character prefix plus an
  ellipsis. It does not contain the full payload.
- [Newline normalization](../../../../fixtures/observed-output/events/fork-78148ee/control-ws-newlines.text-0.txt)
  declares 19 characters but displays `line one line two` after the producer
  replaces the original newline and adjacent spaces. The pinned formatter
  applies `/\s*\n\s*/g` replacement before preview clipping. Even a short
  preview and matching displayed length cannot generally prove exact payload
  bytes: replacing one newline with one space can preserve length.
- Both native invalid-page controls are `isError: true`; their complete packets
  remain exact under the current conservative hook. The successful windows do
  not borrow eligibility from these controls or suppress them.

The fork's source retention limits are 500 data messages, 100,000 UTF-16 code
units per stored payload and 2,000,000 code units across retained payloads per
connection. Despite the tool description's “2MB” wording, the implementation
counts JavaScript string length. Ping, pong and close frames are not stored.
These are limitations of this pinned producer; Lean neither causes nor repairs
them. See the pinned [collector](https://github.com/johan-gorter/chrome-devtools-mcp/blob/78148ee9603ece58103653fd4e39a3e95e748203/src/WebSocketCollector.ts)
and [formatter/tools](https://github.com/johan-gorter/chrome-devtools-mcp/blob/78148ee9603ece58103653fd4e39a3e95e748203/src/tools/websockets.ts).

## Corpus disposition and exit condition

The four captured WS shapes are retained as a **proposed, not admitted** corpus.
No fresh-model sessions were run and no token-saving or competitive claim was
measured. HTTP captures are qualification evidence, not a substitute model
matrix. A later narrower proposal would have to approve and freeze its exact
scope, baseline, prompts/model/tokenizer and cases before implementing it.

| Captured shape | Proposed question | Answer supported by that one message result plus native call arguments |
| --- | --- | --- |
| Repetition with transient application payload | Which occurrence differs, and what follows it? | On page 2 / wsId 1, message 4 has the retry payload; messages 5–7 have ready payloads. Seven occurrences remain distinct. This does not establish a protocol error/retry relationship. |
| Unexpected observed order | Which comes first: payload sequence 12 or 11? | Message 8 / sequence 12 precedes message 9 / sequence 11 in the returned order. No global or causal order is established. |
| Socket closed between calls | Is the connection now closed and the observation complete? | Unknown from this message result. The closed socket produces the same message text as before closure. The query returned ten retained records; that is not a lifecycle conclusion. |
| One-message control on another socket | Is this message the same occurrence as message 1 on socket 1? | No. Native args/result identify wsId 2; the same payload on another socket does not make it the same occurrence. It is a one-row/no-gain control for a future formatter. |

Reopening W2 requires an existing producer's eligible native result to carry
the bounded ordered observations, local identity and its observation/lifecycle
scope together, with explicit unknown/interrupted/limited states where relevant.
Any full-payload claim needs an unnormalized message field or explicit producer
facts distinguishing a complete payload from a preview. It also needs the
campaign's fresh-consumer/native-host, preservation, utility and resource gates.
The current evidence does not justify adding a collector, merging independent
calls, inferring closure from EOF, or narrowing admission to artificial no-space
fixture payloads to force a feature through the gate.

## Verification

Both final native capture runs exited successfully: 14 request/response pairs
for upstream and 19 for the fork, each with four windows and a successful final
ping from the same producer process. Capture integrity checks verified every
selected text file against the exact native response, unique response IDs,
unchanged request arguments, script hashes, npm tarball integrity, and all 24
artifact checksums. The WS before/after-close texts compare byte-for-byte equal.

`npm run build`, `npm run typecheck` and `npm run structure` passed. The structure
check reported only existing file-size warnings. The 19 focused tests passed
with `node --import tsx --test tests/automatic-plugin.test.ts tests/structured-events.test.ts`.
The `tsx` CLI launcher itself could not create its local IPC socket in this
environment, so the same test files ran through Node's import loader. No new
production preservation claim or mutation probe is associated with this W0-only
change.

Owner/files: events investigator owns this document,
`fixtures/observed-output/events/**` and `scripts/observed-output/events*`.
The integrator owns any future shared/routing decisions. None are requested by
this HOLD decision. Reproduction and integrity commands are in `SOURCES.md`.
