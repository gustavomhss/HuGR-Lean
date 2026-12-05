# Native-client utility replay — protocol revision 4

This revision runs the existing completed-result experiment through the actual
OpenCode client. Preparation is offline and makes **zero provider requests**.
The historical [protocol](UTILITY-PROTOCOL.md), [pins](evaluation-pins.json),
[rubric](utility-grading.json), captures and original runner remain unchanged.
This is developer test tooling; it adds no product service or dependency.

Revision 4 is declared before any corpus trial. After the user authorized
continuation, it replaces the incomplete CLI-output observation with the pinned
server's official native event stream. The CLI remains the sole prompt submitter.
Revision 2's failed standalone CI and the unsuccessful revision 3 lifecycle
prototype remain preserved in the [House/Lamport checkpoint](HOUSE-LAMPORT-REVIEW.md)
and its linked captures. Neither is reclassified as successful evidence.

## Frozen experiment and explicit changes

The source is the reviewed CI 155 bundle for implementation
`3e9dc5ef99213efc9616e58ea1674d3b85b990d4`. Its manifest SHA-256 is
`e731d61208ec3944474e78747a030dc4d54def7f2d84b722053bd8d9f20b7f0d`.
All 77 archived file hashes and sizes are checked and retained. Every original
request remains archived; its user text is sent unchanged on stdin, and its
common system instruction becomes the primary agent's prompt.

The questions, native arguments, candidate views, oracle, ordering, four cases
per family, no-gain controls and two trials are unchanged: **34 distinct native
sessions and 40 logical cells**. Six Kafka task cells still reuse their identical
native sessions. There are no new queries, writes, repair turns or favorable
subsets. W2 remains HOLD. Code Mode differentiation remains unverified.

The method uses one native CLI submission to an owned temporary OpenCode server,
official session events and SDK-level observation. Native environment/system text counts in
full. OpenCode's existing retries are observed rather than disabled or treated
as free. The user requested Dr. House and Leslie Lamport as agent reviewers; final
semantic grading is therefore explicitly **agent grading, not human grading**.
The original answer criteria and promotion thresholds do not change.

## Native client and session isolation

| Component | Pin |
| --- | --- |
| OpenCode | `1.18.17` |
| Source | `02546dfc2e4515a4f90aaf9ceb3890df2ac2b479` |
| Linux binary SHA-256 | `2fee0aef0b324aee38da52198a39bc344737996a4f0a9fc7926daafe9a0a28c2` |
| Model | `opencode/big-pickle`; hosted alias, immutable weights not exposed |
| AI SDK / compatible adapter | `ai@6.0.168` / `@ai-sdk/openai-compatible@2.0.41` |

The fixed backend and submission invocations are:

```sh
opencode serve --hostname 127.0.0.1 --port 0 --no-mdns
opencode run --format json --thinking --model opencode/big-pickle \
  --agent utility-replay --title 'Utility replay' --dir /absolute/neutral/cwd \
  --attach http://127.0.0.1:OWNED_PORT --session FRESH_SESSION_ID
```

The loopback URL must come from that owned backend's readiness output; a known
port is not evidence of ownership. Before any prompt, the observer opens the
official `/event` stream for the neutral directory and waits for
`server.connected`. The pinned handler registers its listener before this event.
Only then does the observer create one session through the server's official
session API, using the explicit title and the CLI's unchanged noninteractive
permission rules. Its ID, directory, creation event and empty message inventory
must agree. The CLI selects that newly created empty session; there is no
continued history, fork, second prompt submission or replay. Explicit title
avoids a title-generation model call. JSON remains the literal CLI output
format, but empty CLI output is not converted into invented CLI events.
No structured-output tool or response-schema tool is enabled.
The primary agent uses the unchanged common prompt, temperature zero, no MCP,
no tools and no additional/external plugins. Builtin provider/runtime plugins
remain part of the native client. The output cap is 4096 via the pinned runtime's
`OPENCODE_EXPERIMENTAL_OUTPUT_TOKEN_MAX`; the SDK request must confirm both
temperature and cap. Native-LLM experimental routing is disabled so the selected
SDK observation applies. Resolved config and agent/tools are validated before
any corpus invocation; a fallback agent or provider override stops execution.

The native model entry in [client-model.json](client-model.json), SHA-256
`2b16a69f18f6dc54b793f64ba4dc9ede1f55187ae3712ccf5b88deba3c76e929`,
comes from the pinned client's read-only `models opencode --verbose` command.
It fixes the compatible adapter, temperature capability and remaining client
metadata. Setup compares the entire resolved Big Pickle entry to this pin before
any corpus call. `OPENCODE_DISABLE_MODELS_FETCH=true` disables automatic catalog
refresh during the campaign without replacing the native cache or access identity.
Missing or changed metadata stops setup; this does not pin hosted model weights.

All sessions use the same empty neutral cwd and isolated config directory.
Both `--dir` and child `PWD` identify that cwd, and the exported session directory
must match. Project instructions, Claude instructions and external skill loading
are disabled; the archived SDK prompt is checked for the exact sole user text,
the common instruction and absence of external instruction markers/history.
The native data directory, HOME and existing access identity are retained for
the entire campaign. Fresh sessions do not rotate credentials or account state.
The observer's HTTP calls only manage/read the owned native server. The runner
does not implement login, a provider proxy, custom provider authentication,
provider headers, endpoint substitution or client impersonation. An official
free-model route may work without browser login; that does not prove available
quota or authenticated access.

## Observation boundary and completeness

OpenCode's pinned `experimental.openTelemetry` path uses its official OTLP HTTP
JSON exporter. A temporary loopback receiver accepts `/v1/traces` and
`/v1/logs`; it never handles provider traffic. Each session archives selected
SDK spans, the actual official server events in received order, literal CLI
stdout/stderr, read-only session export and process/collector status.
Trace/span IDs, `session.id`, response ID/model and native session/message/part
identities link the records. Only SDK model spans and an allowlist of model/prompt/response/usage
attributes are retained. Request-header values and unrelated telemetry are
excluded. Logs are inspected for access/quota classification then discarded;
credentials, environment snapshots and resolved credential values are not saved.

Sampling is `always_on`; attribute count and length limits are fixed at 512 and
1 MiB. Batch size 512, queue 65536, schedule delay 1 ms and export timeout 3000 ms
are explicit. They do not establish an export barrier. The standalone run on
`712bfc` received no model spans, despite a successful CLI exit and earlier local
controls. Revision 4 keeps the SDK-owning server alive until the observed native
session has completed and its entire SDK attempt inventory can be reconciled.
CLI exit zero, an idle event or a quiet interval alone is insufficient.
The shared observation helper must qualify against a deterministic local fixture
before real trials; that fixture verifies collection, not Big Pickle access,
usage truthfulness or corpus utility. Missing spans, dropped attributes/events,
conflicting duplicate IDs, malformed telemetry or an incomplete process make
accounting unknown. Identical repeated exports count once by trace/span ID.

The native stream is subscribed before session creation and is never silently
reconnected. Its real message/part updates build an observation ledger in
received order. This is explicitly server-event evidence, not reconstructed CLI
output or raw provider SSE. Unknown mutation/removal events, conflicting
identities, missing readiness/lifecycle, truncation or unexpected stream closure
make observation incomplete. The completed assistant and its finished steps,
together with the session lifecycle, must precede acceptance. A session error
or access block stops the invocation and remaining matrix.

Four known registration/invalidation notifications are retained as metadata:
`plugin.added` with exactly one `id` from the 45 builtin IDs verified in the
pinned registries, and `catalog.updated` / `reference.updated` / `integration.updated` with empty
payloads. They cannot carry session, message or part fields. Their emitters do
not represent model attempts or message changes. They may arrive at any phase
after stream readiness because native plugin boot is asynchronous; inventing a
before-step ordering rule would add a timing-dependent rejection. Unknown IDs,
extra fields, other event types and malformed records remain unsupported.
`integration.updated` can also accompany credential bookkeeping; it is not
exclusively a bootstrap event. The distinct `integration.connection.updated`
notification remains unsupported and invalidates observation. Recognizing an
empty registry notification does not authorize a login or credential change.

The full native transcript is reconciled. Session, message and part IDs, part
sequence, final content/metadata and finished steps must agree between the
server-event ledger and the separately obtained read-only export. These two views share
the native session origin and are not independent cost evidence: the SDK
attempt inventory and lifetimes must also agree using the existing P2 checks.
The stream's JSON event IDs identify records; they are not a contiguous sequence
or a transport replay cursor. No gap-free delivery claim follows from those IDs.
This experiment admits one fresh user message and one assistant without tools
or history; native retries may occur inside that assistant. An unmatched,
missing or ambiguously correlated cost-bearing record makes primary cost unknown. A text-only
disagreement invalidates the answer while retaining an otherwise complete SDK
cost. The SDK does not expose a native message ID; provider response IDs must
not be treated as native message IDs. The same helper, lifecycle and analyzer
are used by the local fixture, availability preflight and corpus runner; fixture
model identities are explicitly passed and never relabeled as Big Pickle.

One monotonic deadline covers backend startup, stream readiness, session
creation, CLI submission, export and SDK observation. On completion or failure,
the owned backend is shut down within a bounded cleanup interval while the
collector remains alive. The final evidence is analyzed again after closure so
late records cannot disappear from accounting. Operator abort, quota, stream
failure or exceeded limits cannot leave a backend running or advance the matrix.
An owned backend shutdown can terminate the HTTP stream with a transport EOF or
socket-close error. Such an end is planned only after explicit cleanup, a normal
owner process receipt and a complete final SSE frame. Its literal cause and
phase remain recorded. Earlier transport errors, parser errors and deadlines
cannot be reclassified as successful cleanup.

This evidence is the **AI SDK boundary after the compatible adapter and before
OpenCode usage normalization**. Prompts are SDK messages, before provider
middleware/wire serialization. Responses are SDK observations, not raw HTTP,
SSE, TLS bytes or the original provider usage object. Do not relabel these
artifacts as raw requests or raw provider counters. Preserve native overhead
and actual observed response model identifiers; the requested alias does not
establish an immutable backend. The historical service catalog hash does not
freeze the client's separate model metadata cache.

## Attempts, usage and stopping

Each actual `ai.streamText.doStream` attempt counts once. Its outer
`ai.streamText` aggregate is retained for inventory, never added a second time.
`observedModelCalls` means SDK doStream attempts; `nativeRetries` counts observed
extra outer streamText invocations by the host. The provider's HTTP request count
is unavailable at this boundary and remains `providerRequestCount: null`.
Every native attempt/retry, input, generated reasoning and output counts; no
common overhead is subtracted. Pinned native retry policy can allow five retries;
the runner adds none. The deadline is five minutes per session, including native
retries. Operator interruption or observed 401/403/429/FreeUsageLimitError stops
the current invocation and remaining matrix. Missing accounting also stops the
matrix. Unattempted sessions remain unknown, never zero-cost successes. Do not
reroute endpoints, accounts, IPs or runners to evade a limit or selectively resume.

The adapter maps absent provider `prompt_tokens` or `completion_tokens` to zero
when a usage object exists. Therefore both SDK primary counters must be **safe
positive integers** for this nonempty-prompt/nonempty-answer experiment. Missing,
zero, invalid, contradictory or unsupported counters yield `null`. Even a real
failed attempt with zero output remains unknown here. SDK synthetic totalTokens
cannot repair missing data, and raw provider total_tokens cannot be validated at
this boundary. Reasoning/cache details are inclusive subcounts; they are checked
but never added twice. A fully observed failed, capped or invalid-JSON answer
still contributes its known positive attempt cost. It remains unsuccessful.

Report a ratio of full condition totals across all four cases and both trials,
including the no-gain control. Kafka task reuse contributes to its declared
logical cells without counting extra physical calls. Unknown usage keeps the
condition total and reduction unknown. The separate native and strongest-task
comparisons remain visible; no claim about complete OpenCode-session savings
follows from this completed-result replay.

## Prepare, freeze and execute

```sh
node scripts/observed-output/utility-client.mjs \
  --bundle /absolute/path/to/reviewed-CI155-bundle \
  --out /absolute/path/to/new-client-bundle
```

Preparation checks the source manifest, copies the historical bundle, extracts
the exact 34 user texts, and freezes this protocol, every runner/observer file, client
config, argv, environment controls and matrix. Review and preserve the new
manifest hash before any corpus trial. Exclusive read-only output files and
revalidation catch modifications; this is tamper detection, not a security
boundary. Preparation never launches a client or requests credentials.

Only with legitimately available native access and a reviewed frozen bundle:

```sh
node scripts/observed-output/utility-client.mjs --run \
  --bundle /absolute/path/to/reviewed-client-bundle \
  --out /absolute/path/to/new-run \
  --opencode /absolute/path/to/pinned/opencode
```

No provider fallback or manual repair is permitted. Keep incomplete runs and
preflights with their observed costs/unknowns. The native no-login preflight in
this continuation encountered `FreeUsageLimitError`; **no corpus trial has run**.
Its timeout and absent usage do not become a successful zero-token measurement.

## Agent grading and unchanged decision

The output template starts ungraded. Record named agent reviewers, answer
excerpts and oracle evidence for every original critical criterion, separating
`answered` from `correct`. Dr. House and Leslie Lamport review claims and
accounting; they are not human graders or formal GitHub approvals. Grading
does not feed oracle material into the evaluated session or repair its answer.
The native grouped Kafka result's missing event ID still leaves that factual
criterion unanswered even if the model correctly acknowledges the limitation.

All candidate critical answers must be answered correctly in both trials.
Missing trials, capped sessions, unsupported identities/relationships or
completeness claims fail that condition. Each family independently needs at
least 20% lower full primary cost, no accuracy/follow-up regression, and its
existing preservation, native integration and resource gates. The generated
report always remains unpromoted pending recorded semantic and evidence review.
The plan's one permitted revision requires a complete affected-family rerun with
both rounds retained. No merge or publication follows from preparing this tool.

## Source basis

- Pinned OpenCode [run command](https://github.com/anomalyco/opencode/blob/02546dfc2e4515a4f90aaf9ceb3890df2ac2b479/packages/opencode/src/cli/cmd/run.ts),
  [official event stream](https://github.com/anomalyco/opencode/blob/02546dfc2e4515a4f90aaf9ceb3890df2ac2b479/packages/opencode/src/server/routes/instance/httpapi/handlers/event.ts),
  [session API](https://github.com/anomalyco/opencode/blob/02546dfc2e4515a4f90aaf9ceb3890df2ac2b479/packages/opencode/src/server/routes/instance/httpapi/handlers/session.ts),
  [LLM integration](https://github.com/anomalyco/opencode/blob/02546dfc2e4515a4f90aaf9ceb3890df2ac2b479/packages/opencode/src/session/llm.ts),
  and [OTLP exporter](https://github.com/anomalyco/opencode/blob/02546dfc2e4515a4f90aaf9ceb3890df2ac2b479/packages/core/src/observability/otlp.ts).
- AI SDK [streaming telemetry](https://github.com/vercel/ai/blob/ai%406.0.168/packages/ai/src/generate-text/stream-text.ts)
  and compatible adapter [usage conversion](https://github.com/vercel/ai/blob/%40ai-sdk%2Fopenai-compatible%402.0.41/packages/openai-compatible/src/chat/convert-openai-compatible-chat-usage.ts).
- OpenCode metadata schemas: [plugin](https://github.com/anomalyco/opencode/blob/02546dfc2e4515a4f90aaf9ceb3890df2ac2b479/packages/schema/src/plugin.ts),
  [catalog](https://github.com/anomalyco/opencode/blob/02546dfc2e4515a4f90aaf9ceb3890df2ac2b479/packages/schema/src/catalog.ts),
  [reference](https://github.com/anomalyco/opencode/blob/02546dfc2e4515a4f90aaf9ceb3890df2ac2b479/packages/schema/src/reference.ts),
  [integration](https://github.com/anomalyco/opencode/blob/02546dfc2e4515a4f90aaf9ceb3890df2ac2b479/packages/schema/src/integration.ts).
  The finite identifiers come from the [internal registry](https://github.com/anomalyco/opencode/blob/02546dfc2e4515a4f90aaf9ceb3890df2ac2b479/packages/core/src/plugin/internal.ts)
  and [provider registry](https://github.com/anomalyco/opencode/blob/02546dfc2e4515a4f90aaf9ceb3890df2ac2b479/packages/core/src/plugin/provider.ts)
  and their pinned imports; notification emitters are `packages/core/src/plugin.ts`,
  `catalog.ts`, `reference.ts` and `integration.ts`. This format/identifier reference is under
  OpenCode's [MIT license](https://github.com/anomalyco/opencode/blob/02546dfc2e4515a4f90aaf9ceb3890df2ac2b479/LICENSE).

No upstream implementation was copied into Lean; these pinned sources define
the observation method and its limits.
