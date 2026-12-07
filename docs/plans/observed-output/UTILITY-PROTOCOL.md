# Frozen completed-result utility replay

This is test tooling for the bounded diagnostic experiment in [PLAN.md](PLAN.md). Preparation makes **no provider request**. Real utility remains blocked until legitimately available access exists. Deterministic preservation tests and native OpenCode hook proofs do not satisfy this gate.

The initial pins are [evaluation-pins.json](evaluation-pins.json), published in checkpoint `c997933bb1546866adb3e86b8047e3f2e7c49552` before the reducers. The preparer checks their SHA-256 and the frozen Kafka corpus, copy oracle, and native host preflight hashes. It copies those sources, every consumed capture, the protocol, rubric, script, candidate views, and complete model request bodies into a new bundle. The script hash and manifest hash must still match when execution starts. Each output file is created exclusively and read-only; changed files fail verification. This is tamper detection, not an operating-system security boundary.

## Scope and limitation

Each trial asks one real model to interpret **one completed native result**, using its actual native arguments. This controlled replay has a small common prompt and no tool definitions, tool calls, follow-ups, retrieval, repair turn, model judge, or harness adapter. Its entire request and answer count. It does not measure tool selection, multi-step investigation, or total OpenCode-session savings.

The integration pin remains OpenCode `1.18.17`, source `02546dfc2e4515a4f90aaf9ceb3890df2ac2b479`, binary SHA-256 `2fee0aef0b324aee38da52198a39bc344737996a4f0a9fc7926daafe9a0a28c2`. Native preflight establishes registered names `kafka_search_messages` and `kafka_copy_message`. Replay uses those names and the original captured argument values. It includes the single native text block once. Matching `structuredContent` is checked and archived, not duplicated into a prompt when that duplicate was not exposed by the qualified host route.

The model is `opencode/big-pickle`. The service exposes a mutable hosted alias, not an immutable weights revision. Its catalog hash is pinned, but this cannot guarantee unchanged weights or backend routing. Preparation does not probe the service. A changed model or usage convention needs an explicit protocol revision before trials; it must not be silently substituted after inspecting outcomes.

## Exact prompt and parameters

Every request uses this system message:

```text
Answer the question using only the supplied native call and completed result. Distinguish requested arguments from facts reported by the result. Preserve occurrence identities and returned order. Treat unsupported conclusions as unknown. Return a concise JSON object with `answer` and `limitations`.
```

Its sole user message is:

```text
Question:
<exact frozen question>

Native call:
<compact JSON object with actual registered name and original arguments>

Completed result:
<exact native text or frozen candidate text>
```

There is no case name, condition label, expected answer, setup inventory, or extra notation lesson in a request. Any candidate notation and instructions are part of the candidate text and count in full. The wrapper and question are identical across comparable conditions. Only the grouped-native task condition changes the native call itself, using its separately captured grouped arguments.

Parameters are `model: "big-pickle"`, `temperature: 0`, `max_tokens: 4096`, and `stream: false`. A fresh two-message request starts each trial; no conversation history is reused. The request deadline is five minutes, including the response body. A length stop, missing answer, invalid JSON, error, or exhausted deadline is unsuccessful. There are **zero follow-ups and zero retries**, within the plan's upper bound of two follow-ups. Provider defaults not represented by the API remain a limitation of the hosted alias.

## Fixed matrix and execution order

| Family | Conditions | Distinct sessions | Logical cells |
| --- | --- | ---: | ---: |
| Kafka | Native/current Lean lossless; candidate; strongest native task workflow | 18 | 24 |
| Copy receipts | Native/current Lean lossless; candidate | 16 | 16 |
| Events | W0 HOLD; no utility cases admitted | 0 | 0 |

Each family retains its four frozen cases, including its no-gain control, and two trials per condition. Kafka's task condition uses the actual 510-byte `native-grouped-status.response.json` for `difference`, with the captured `group_by` argument. For its other three cases, task and native inputs are identical: those six cells reuse the corresponding native sessions, explicitly in the manifest before execution. They are not six independent samples. Total execution is **34 distinct sessions**, representing 40 logical cells. The pins' 24 Kafka sessions are the maximum logical matrix; this declared reuse avoids six redundant requests.

Trial one visits the frozen Kafka case order and then the frozen copy case order. Native/candidate order alternates by case. For Kafka difference, the task condition follows that pair. Trial two repeats case order and reverses each case's complete condition order. The manifest fixes the entire sequence. No case is excluded because it compresses poorly or because a trial fails. Do not interpret two trials as a statistical adoption study.

Grouping changes evidence and operation. Its status counts, example addresses, per-partition counts, and finite scan scope are real native observations. Its bodies omit `event_id`, and its captured arguments do not filter by event ID. Consequently it cannot establish membership in `evt-w0-1042` from setup or the question alone. Grade claims against each supplied result and record the event-specific factual criterion as unanswered even when the model correctly reports that limitation. A truthful partial answer is not a full answer to the frozen question. This corrects the qualification's earlier claim that grouping already answers the entire difference question; it changes neither the frozen question nor captured baseline. The same-evidence cost comparison and task-workflow comparison are reported separately.

For copy receipts, the real native `copy_message` batching workflow is already the baseline. An adjacent Code Mode/code-execution workflow is not available and pinned here. Competitive differentiation remains unverified; a replay win cannot establish superiority to that unexecuted workflow.

## Prepare offline

Build the candidate using the repository's normal build command, then run:

```sh
node scripts/observed-output/utility.mjs \
  --root /absolute/path/to/integrated/repository \
  --out /absolute/path/to/new-prepared-bundle \
  --candidate-module /absolute/path/to/integrated/repository/dist/core/automatic.js
```

`--root` defaults to the repository containing this script. `--out` must not already exist. The built module defaults to that root's `dist/core/automatic.js`. `filterAutomatic` receives the untouched captured arguments, native registered name, text, successful/complete MCP boundary facts, and empty metadata because these particular captures have no metadata. The result's own `complete=false` is query evidence, not transport truncation. The script checks arguments after invocation and archives input and candidate text. It records the candidate build's JavaScript hashes and repository revision; hashes, rather than a clean-tree assumption, identify the exact build used. Independent preservation/native-route review remains required.

Alternatively supply `--candidate-dir /absolute/path/to/views`. This directory must contain `kafka/<case-name>.txt` and `multihop/<case-id>.txt` for all eight cases. These files must already include every notation/instruction visible to the model. The request still uses untouched captured arguments; the script cannot verify how supplied views were generated. Their exact bytes are frozen and explicitly labeled operator supplied. Independent provenance and preservation review are required before execution. Neither preparation mode treats a shorter view as a utility result.

An optional `--tokenizer /absolute/path/to/js-tiktoken` enables the separately reported diagnostic. It must be `js-tiktoken@1.0.21`; the script pins the loaded entry, JavaScript tree hash, and `cl100k_base`. It adds no product dependency. Use the same package on execution. Omitting it leaves diagnostic counts unknown and does not affect the primary metric.

Review `manifest.json`, `requests/`, `views/`, `rubric.json`, and `report.json` before executing. Questions and oracle data are in the archived sources; only questions enter model requests. Bundle hashes identify the exact script and requests even when the containing branch changes later. Commit or otherwise preserve that reviewed bundle before any corpus trial. Preparation from an old build can intentionally yield unchanged candidate views; this is a tooling check, not a result for the later candidate.

## Explicit execution with legitimate access

Only after access is legitimately available, provide the full HTTPS Chat Completions URL and the **name** of an environment variable containing its access token:

```sh
node scripts/observed-output/utility.mjs --run \
  --bundle /absolute/path/to/reviewed-prepared-bundle \
  --out /absolute/path/to/new-run-directory \
  --endpoint "$UTILITY_CHAT_COMPLETIONS_URL" \
  --access-env UTILITY_API_KEY
```

No endpoint, credential, alternate identity, or provider fallback is supplied by default. Authorization uses a bearer token; the secret is not recorded. The exact prepared HTTP JSON body is sent once. Redirects are refused. A 401, 403, or 429 stops the remaining sequence and records all remaining sessions as unattempted; they do not become zero-cost successes. Do not rotate endpoints, identities, IPs, or runners to evade the observed quota block. Other errors are recorded without retry. Operator interruption aborts the current request and marks remaining sessions unattempted. A terminated or partially written run must remain an incomplete run; the script does not resume or overwrite it.

The run saves each exact request body, response application-body bytes, status/headers, start/elapsed time, usage object, response model identifier, and failure. It requests identity encoding; these are the application body bytes delivered by the HTTP client, not TLS packets. A partial body is retained and marked incomplete if the request aborts. Responses are not reduced or edited. A body that fails JSON or answer validation still remains in the artifacts. `grading-template.json` has one entry per distinct session and is intended to be copied into a separate reviewed grading artifact.

## Cost and grading

The **primary** cost is the sum of provider `prompt_tokens + completion_tokens` over every request in each fixed condition's corpus. Cached input remains included. Reasoning and cache detail fields are treated as subcounts already included in the standard totals and are never added twice. The runner retains the full usage object. Missing totals, contradictory totals, or nonstandard/ambiguous usage produce `null`, not zero. A service that reports additional reasoning outside completion totals requires a documented usage-convention update before trials; this runner does not guess. Missing or ambiguous actual usage blocks the token gate.

The optional `cl100k_base` proxy is not Big Pickle's actual tokenizer. For input, it tokenizes decoded message content with explicit `<message role=...>` framing and an assistant-opening marker. It does not tokenize the HTTP JSON's transport escaping. Output diagnostics tokenize decoded returned assistant fields with explicit `<field name=...>` framing, including returned reasoning fields when present; non-string fields use JSON rendering and inaccessible reasoning is unknown. Those framing choices are diagnostics, not native token counts. Never add proxy counts to actual counts or use the proxy to pass promotion.

For each family and comparison, compute:

```text
reduction = 1 - sum(candidate primary tokens over four cases × two trials)
                / sum(comparison primary tokens over four cases × two trials)
```

This is a ratio of totals, not an average of percentages. Include the full system/user prompts, native call arguments, result notation, answer and reasoning costs as reported, and the no-gain case. Failed attempts stay in totals when usage exists; unknown costs keep the total unknown. Reused Kafka task cells contribute their native session cost to that logical condition exactly once, without pretending the service was called twice. Report both native/current Lean and strongest-native-task comparisons. Do not subtract common overhead or infer whole OpenCode-session savings from this smaller replay.

Automated sanity checks only validate source hashes, call/result correspondence, complete single-text native envelopes, unchanged candidate arguments, matrix size, request immutability, standard usage arithmetic, and a completed single JSON answer with `answer`/`limitations`. They are not semantic grades. A human grades every critical item in [utility-grading.json](utility-grading.json) against the frozen oracle and the supplied evidence, records answer excerpts, and also checks extra unsupported claims. The checklist separates `answered` from `correct`: a truthful acknowledgment of missing evidence can be correct but leave a requested factual criterion unanswered. Questions explicitly asking whether evidence supports a conclusion are answered by a justified unknown when that is the oracle's answer. All proposed-view critical questions must be answered correctly in **both** trials. Unanswered criteria, invented identities/relationships/completeness, invalid structure, capped sessions, or missing trials block promotion. Facts not asked in a question are not silently added as required answer fields solely because the setup oracle contains them.

The human review also compares overall accuracy and follow-up counts with the best applicable baseline. Each promoted family independently needs at least 20% lower full primary cost, no worse accuracy/follow-ups, and its separate preservation, native-host, and resource gates. The generated report always remains unpromoted pending those reviews. A frozen matrix that misses a gate stays held; do not tune payloads, remove cases, or rerun favorable subsets. Any one permitted revision follows the plan and reruns the affected family's complete frozen matrix once, with both rounds retained.
