# Bounded MCP response transport preparation

The current prototype's two candidate-versus-native medians passed on
`774ea01c72c90e3f495926a49c2a8480c5996cad`. The genuine LeanCTX arm is still
missing, so K3 and activation remain blocked. This change prepares and tests a
communication path for a future real human elicitation. It does not call LeanCTX,
kubectl, a model or a policy-setting command.

## Supported human route

LeanCTX 3.12.13, source
[`d47f9783f1c214b81bd0e2111d6db7edccdbb1ce`](https://github.com/yvgude/lean-ctx/blob/d47f9783f1c214b81bd0e2111d6db7edccdbb1ce/rust/crates/lean-ctx-server/src/server/shell_approval.rs),
supports genuine MCP form elicitation for an otherwise unlisted shell command.
Its timeout is 110 seconds. A response needs an explicit decision; an automatic
review response is not accepted as a human grant. No earlier chat continuation
is substituted for the actual pending form.

The official MCP Inspector 2.18.0, source
[`20660ba5501e9a2637f46301782fdb4c595cad7e`](https://github.com/modelcontextprotocol/inspector/blob/20660ba5501e9a2637f46301782fdb4c595cad7e/clients/mcpdo/README.md#elicitation-support),
documents parked form elicitations in `mcpdo`, including an agent relaying the
request to a human. `elicitation/respond` completes the same pending call. The
Inspector's ten-minute parking timeout does not extend LeanCTX's 110 seconds.
Source inspection found a shorter effective limit in the published Inspector
2.18.0 bundle: `mcpdo` stores `serverSettings.requestTimeout`, but
`createConnectionClient` does not pass it as the `InspectorClient` timeout.
For a legacy `tools/call`, SDK 2.4.0 therefore uses its 60,000 ms default.
An inbound elicitation does not pause that timer, and `mcpdo` disables progress
callbacks that could reset it. A configured 130,000 ms is not an effective
130-second request budget. This is a source finding, not a delayed runtime
measurement. Any controller for this unmodified client must leave execution
time inside that 60-second budget; the prepared client uses 55 seconds as a
conservative maximum for returning a decision.
The [MCP specification](https://modelcontextprotocol.io/specification/2025-11-25/client/elicitation)
permits different user interfaces, while requiring clear server identity,
reviewable answers, decline and cancel choices.

These are source-audited capabilities, not an observed LeanCTX authorization or
comparator execution. No client identity or reviewer metadata is manufactured.

## Transport probe

`scripts/kubectl-pods-mcp-mailbox.py` creates a synthetic request and checks a
response envelope. The CLI accepts only `ack`, which is a communication-test
acknowledgement with no authorization meaning. The assistant may acknowledge
this synthetic probe automatically. It must never be relabelled as a human
decision or supplied to an actual MCP server.

The envelope binds the run, attempt, candidate, session, request, random nonce
and hash of the complete request. The 110-second deadline starts when the
request is prepared, including artifact upload and human/client transport time.
The reader resolves an authenticated GitHub ref to a commit, reads the response
at that exact commit and retains commit/blob/content identities. Missing
responses are polled until the original deadline; an invalid, late or duplicate
response cannot complete the probe. Repository commits prove transport only,
not human origin.

Responses live on `codex/lean-kubectl-mcp-mailbox`, separate from the product
branch and the Actions feature branch. Offline and MCP client jobs retain
`contents: read`. Only the synthetic transport job has `contents: write`.
Its token is exposed only to the request publisher and the GET-only mailbox
waiter, never to the MCP client job.
The publisher is restricted to this repository/ref and to the exact synthetic
ack fixture. It performs one create-only PUT, never updates an existing file,
and does not retry an uncertain write. It publishes the complete request,
envelope and their hashes at `requests/<runId>-<runAttempt>/transport.json`.
No GitHub token is forwarded to an MCP child.
No cluster credential, token, environment dump or raw capture belongs in that
mailbox. It does not expose a runner port or create a public tunnel.

The `kubectl-pods-mcp-relay.yml` workflow runs offline checks on relevant pushes.
A push whose commit message contains `[k3-transport]`, or a manual dispatch,
starts one bounded synthetic probe. The request is printed, published to the
isolated mailbox ref and uploaded before the wait step. The same connector
that writes a response can read the request without waiting for GitHub logs.
The workflow preserves the outcome even after expiry. A successful probe proves
only that this transport completed within its deadline; it is not K3 or K6.

The separate client smoke uses the official Inspector package with a pinned
tarball digest and Node 24.22.3. Its authored stdio fixture asks only for a
synthetic `ack`; the client must park that request and complete the same call
after the test response. It does not initialize LeanCTX or execute a shell tool.
The local executor refused the client's Unix daemon socket (`EPERM`) before MCP
initialization, so the supported-client smoke runs in the already authorized
Linux CI environment. The local refusal is retained, not reported as a passing
client test. Client tokens stay outside artifacts and are not GitHub credentials.

On `993cea4d3f6c9021fbdfbbce11bc12d59c4465bc`, the first transport completed in
108,491 ms of the 110,000 ms deadline. [CI run 47684940577](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47684940577)
also passed all seventeen offline controls, typecheck, structure and build.
That leaves insufficient practical time for a human response. The live request
was readable through the normal GitHub job UI; the log-download connector
returned 404 until job completion. The second probe on `1c845880` could not be
read in time because browser navigation timed out; no response was submitted.
Its waiter stopped with `GitHub GET failed; transport errors are not retried`.
[Run 47685664232](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47685664232)
did independently pass the official client's three synthetic form exchanges:
acknowledge, decline and cancel. That result proves neither a real approval nor
a LeanCTX comparison. Direct mailbox publication subsequently passed on
`2131d3a3cb0af984d1f57c454359055a9cb122fe`.
[Run 47687857443](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47687857443)
completed in **29,276 ms** from request preparation to response consumption.
The publisher's sixteen offline controls, the mailbox's seventeen controls,
the official client's three synthetic exchanges, typecheck, structure and build
all passed on that SHA. The synthetic reply commit is
`503711e3581d758b3bf938ac4ae0b9e7837aa103`; response SHA-256 is
`a98ddc76889e0e27bb8fd80333621bf23b78b85aff4e15d1dc318d7c49500b11`.
This timing includes the assistant reading and verifying the request, but no
human response time. It proves a usable transport attempt, not authorization.

The earlier workflow-only attempt on `73a2bf1` failed GitHub's
validation before any job because `runner.temp` was used in job-level `env`;
the path now comes from a runner step.

## Requirements before a real comparator call

The real MCP request must reach the user in full, including its server, command,
working directory and choice schema. Only the response actually selected by
that person for that still-pending request can be relayed. Decline, cancel,
expiry or a transport error ends that call without an automatic retry. The
request displayed, actual user response, transport commit and consumption
receipt must be retained as separate evidence.

The current capture hook can keep a disposable kind cluster alive, but waiting
does not freeze its state. Any real comparator experiment requires fresh
corresponding native/candidate/Warning observations, a binding to the comparator's
actual output and material-state checks. The earlier thirty trials cannot be
combined with ten new LeanCTX trials. A complete new four-arm plan must be frozen
before inference. No activation or process integration is enabled by this work.

## Actual-form collection preparation

`kubectl-pods-mcp-client.py` preserves the official client's full JSON and
permits exactly one explicit answer for its actual pending request. Its child
environment excludes GitHub/OpenRouter credentials. A second elicitation is
retained and refused without renewing the original request budget.

`kubectl-pods-mcp-human-relay.py` is a separate CI companion. It publishes the
actual form unchanged, with a run/candidate/request/nonce binding and the
collector's original deadline, then transports an explicit `once`, `decline`
or `cancel`. Its template has no default decision. It cannot authenticate a
human origin: the interactive client must show the actual form and retain the
person's new answer separately before writing that answer to the mailbox.
Expiry, denial, cancellation or delivery error ends the attempt without retry.

The comparator collection workflow gives its job `contents: write` for this
companion. Only the companion step receives that credential; the background
capture and the MCP child use selected environments without it. No policy,
allowlist, trust setting, client identity or reviewer metadata is changed.
This is benchmark transport, not the product's native-harness integration.

The proposed fresh cohort uses one explicit-events `ctx_shell` call per case,
with the literal `kubectl describe pods -n <case> -l app=<case>
--show-events=true` command. An observational `strace` records the executable,
argv, stdout, stderr and exit of that same native invocation. No kubectl shim,
extra describe invocation or output rewrite supplies the comparator's source.
The existing strict Go-process decoder must establish one matching successful
execution with empty stderr. Unsupported traces or changed material state
block the cohort. Full traces stay private; the artifact retains verified
streams, process identities and trace hashes.

Before any inference, the native arm is those original stdout bytes, the
candidate arm is the prototype's view of those same bytes, and the LeanCTX arm
is the **complete literal JSON stdout of the official `mcpdo --format json`
interface**. Its content, structured content, annotations and recovery hints
are all counted. No invented content-only renderer removes fields. This
comparison measures diagnosis from fixed observations, not live process speed
or a different client's UI. Pod truth and Warning-events observations are
captured alongside the call, with material-state validation around it.

Only a complete admitted cohort can prepare a new forty-trial schedule:
two cases × four arms × five repetitions, seed 69819. It retains the existing
fixed R4 question/rubric and Nemotron 3 Ultra request settings. Correct-answer
medians use the existing 60,000 ms penalty for incorrect, failed or incomplete
answers. Warning-only answers are judged separately for correct abstention.
Provider/model/request identities and all failures must be retained; no
replacement trials are added after observing results. Both token gates and
both comparator speed/correctness gates must pass before any activation work.
