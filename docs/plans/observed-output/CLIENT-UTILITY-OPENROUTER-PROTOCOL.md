# Native-client utility replay — OpenRouter arm, revision 5

The user explicitly authorized using a temporary OpenRouter credential after the
ordinary Big Pickle preflight encountered its service limit. This is a separate
evaluation arm, declared before any OpenRouter corpus trial. It does not replace
the historical Big Pickle result or turn that failed availability check into a
success. The [revision 4 protocol](CLIENT-UTILITY-PROTOCOL.md), its frozen bundle,
original captures, [rubric](utility-grading.json) and [historical pins](evaluation-pins.json)
remain byte-exact. Production source remains candidate
`3e9dc5ef99213efc9616e58ea1674d3b85b990d4`, tree
`e5a69c3cbfea67883664e379e33161c044b1f9fd`.

## Unchanged experiment

Use the reviewed CI155 source manifest
`e731d61208ec3944474e78747a030dc4d54def7f2d84b722053bd8d9f20b7f0d`.
Preserve all 77 historical files, all 34 exact user texts, the common instruction,
native arguments, result views, order, four cases per family, no-gain controls and
two trials. There are **34 physical sessions and 40 logical cells**; six Kafka
task cells reuse their identical native sessions. No oracle enters a prompt.
No query, copy/write, repair turn or favorable subset is introduced.

The observation lifecycle, isolated neutral cwd, disabled tools/instructions,
owned native server, sole attached CLI submission, official event stream,
independent SDK inventory, read-only export reconciliation and bounded cleanup
remain as specified in revision 4. This measures interpretation of completed
results through OpenCode. It does not measure full operational sessions or
establish global shell interception of Kafka. W2 event/CDP streaming stays HOLD.

## Selection and fixed request contract

Dr. House selected this model before any corpus answer was observed: one explicit
free model with sufficient context and support for temperature zero, a bounded
output and disabled reasoning. This is operational suitability, not a prediction
of semantic success. The [public snapshot](client-openrouter-public.json) and
[native model entry](client-model-openrouter.json) record the selection.

| Component | Pin |
| --- | --- |
| Native client | OpenCode `1.18.17` |
| OpenCode source | `02546dfc2e4515a4f90aaf9ceb3890df2ac2b479` |
| Linux binary SHA-256 | `2fee0aef0b324aee38da52198a39bc344737996a4f0a9fc7926daafe9a0a28c2` |
| Native model | `openrouter/google/gemma-4-31b-it:free` |
| API model | `google/gemma-4-31b-it:free` |
| Public canonical slug | `google/gemma-4-31b-it-20260402` |
| Provider | Google AI Studio; requested tag `google-ai-studio` |
| Native model metadata SHA-256 | `33be6b48479c02517db8a11e317f7a5d6e2e83662020c53e07fb0b3c5af3a228` |
| AI SDK / OpenRouter adapter | `ai@6.0.168` / `@openrouter/ai-sdk-provider@2.9.0` |
| Adapter source | `5cef3c562b12c89c7ddbf1c88565e1219af6a302` |

The native builtin OpenRouter provider retains its ordinary endpoint,
authentication and client headers. The authorized credential is supplied only
through `OPENROUTER_API_KEY` in the process environment. No key is committed,
placed in config/argv, sent to reviewers or uploaded to CI. Metadata/authentication
checks are not inference or evidence of model quality.

The effective request must contain:

```json
{
  "model": "google/gemma-4-31b-it:free",
  "temperature": 0,
  "max_tokens": 4096,
  "reasoning": { "enabled": false },
  "provider": {
    "only": ["google-ai-studio"],
    "allow_fallbacks": false,
    "require_parameters": true,
    "max_price": { "prompt": 0, "completion": 0, "request": 0 }
  }
}
```

These options pass through the pinned native provider. The deterministic local
qualification must exercise the actual OpenRouter adapter and inspect its
serialized request, including those fields, the exact prompt and absence of tools.
Its endpoint substitution exists only in that explicitly named fixture. The real
arm uses the native official endpoint, with no proxy, fallback model, random free
router, login, changed account identity or custom provider transport.

The requested ID, the public canonical slug and the returned response model are
distinct evidence. One neutral preflight records the literal `ai.response.model`.
The discovered spelling must be nonempty and correspond to the already selected
Gemma 4 31B: the selected API ID or canonical slug, with the explicit `:free`
suffix present or absent. Another model or an unverified alias blocks this arm;
the preflight discovers a spelling and does not authorize a new selection.
That observed value is frozen as `expectedResponseModel` before the corpus and
checked on every attempt. The SDK-delivered provider name must also correspond to
the selected Google AI Studio endpoint and is retained literally. The preflight is allowed to discover the identity, but
the corpus runner must reject an unset identity. A different later identity stops
the matrix; known token cost is retained. No value is relabeled to add `:free` or
to imply immutable hosted weights. A stable returned ID cannot attest weights.

The active manifest declares this arm and model explicitly and retains the
historical Big Pickle model separately. Config, native metadata, argv and every
requested SDK identity must agree. The native metadata entry is checked in full
before inference; automatic metadata refresh stays disabled during the campaign.

## Usage, pacing and stopping

The native SDK boundary remains the primary observation. Keep every actual
`ai.streamText.doStream` attempt and its inclusive input/output usage; retain but
do not add the enclosing `ai.streamText` aggregate. Provider HTTP request counts
remain unavailable and therefore `null`. Native overhead is included in full.

The OpenRouter adapter also exposes its parsed provider usage in
`ai.response.providerMetadata`. Crosscheck `openrouter.usage.promptTokens`,
`completionTokens` and `totalTokens` against the SDK input, output and sum.
Missing, zero, unsafe, contradictory or unsupported primary counters remain
unknown. This is SDK-delivered provider metadata, not original HTTP bytes.
Cache and reasoning counts are inclusive subcounts, not extra primary tokens.
Monetary cost is a separate diagnostic: a free response still consumes tokens.
Never infer zero usage or successful accounting from zero price. A positive
reported monetary cost contradicts the free request contract and stops the
matrix while preserving known token cost. Missing monetary cost stays unknown.

The existing native usage request option need not be replaced: current OpenRouter
documentation says usage is returned automatically. No extra inference request
is made to enable or recover accounting. Disabled reasoning is checked in the
fixture request; any actual reported reasoning is retained, not subtracted.

Use the same authorized identity for the whole arm. Start successive physical
sessions at least four seconds apart. That caps nominal session starts at fifteen
per minute; it does not bound hidden provider requests or native retries. Native
retry policy is unchanged and observed. The runner adds no retries. The single
five-minute session deadline and all incomplete-observation stops remain in force.

Authentication, quota and rate-limit errors stop the active session and remaining
matrix. In addition to revision 4's codes, recognize OpenRouter's native
`Rate limit exceeded` and `temporarily rate-limited upstream` forms only in the
existing error/retry/exception channels. Ordinary prompt/answer text containing
those words is not an access failure. Do not rotate models, keys, providers,
accounts, IPs or runners after a block or selectively resume favorable sessions.
Preserve unattempted sessions with unknown cost, every failed attempt and every
incomplete preflight.

The initial authenticated, read-only quota receipt reported
`free_model_daily_requests = {used:0, limit:1000, remaining:1000}`. It reports
request allowance, not monetary balance or payment history. Nominal inference
budget is one neutral preflight plus 34 corpus sessions. Account-side changes or
native retries can change actual use; the error stop applies regardless of the
initial allowance.

## Freeze, execute and review

First qualify the new adapter against a deterministic local fixture, using the
same observer as the real arm. Fixture counters are synthetic and never evidence
of real utility. Run one ordinary availability preflight outside the corpus with
the unchanged common instruction and the neutral prompt:

```text
Return exactly {"answer":"OK","limitations":[]} as a JSON object.
```

Retain the exact preflight entrypoint, config, prompt, model metadata, native
events, literal CLI output, export, SDK spans, lifecycle and final receipt.
Only a complete, correctly accounted preflight establishes access for this arm.
Freeze its actual returned model identity with the prepared corpus manifest before
any corpus session. Preserve hashes of every harness, protocol and input file.
Preparation itself remains offline, with no client or provider invocation.

Commit the frozen arm and verify its exact-SHA Linux tooling CI before the first
corpus session. Execute the frozen matrix once in its original order. The report starts ungraded
and unpromoted. Dr. House and Leslie Lamport independently grade every critical
criterion against the frozen observations, recording answer excerpts, unsupported
claims and whether each criterion was answered and correct. These are agent
reviews, not human grading or formal GitHub approvals.

Every candidate critical answer must be correct in both trials. Each family
separately needs at least 20% lower full input-plus-output cost across all four
cases and both trials, including no-gain controls, and no accuracy/follow-up
regression. Missing accounting or trials blocks the token gate. Report native and
strongest-task comparisons separately. The grouped Kafka task result still lacks
`event_id`: acknowledging that limitation does not answer the membership criterion.
Preservation, native integration and resource gates also remain required.
Competitive differentiation remains unverified. No merge or publication is authorized.

## Source basis and limits

The pinned [OpenCode source](https://github.com/anomalyco/opencode/tree/02546dfc2e4515a4f90aaf9ceb3890df2ac2b479),
its provider/transform/session modules and lockfile fix the client path. The
[OpenRouter adapter source](https://github.com/OpenRouterTeam/ai-sdk-provider/tree/5cef3c562b12c89c7ddbf1c88565e1219af6a302)
defines request options and SDK usage conversion. OpenCode is MIT licensed; the
OpenRouter adapter at this pin is Apache-2.0. No implementation code was copied
into Lean.

Official OpenRouter references: [selected endpoint](https://openrouter.ai/api/v1/models/google/gemma-4-31b-it:free/endpoints),
[provider routing](https://openrouter.ai/docs/guides/routing/provider-selection),
[usage accounting](https://openrouter.ai/docs/cookbook/administration/usage-accounting)
and [limits](https://openrouter.ai/docs/api_reference/limits).
Public service metadata is a dated observation and does not pin a hosted binary.
Native fixture proof, exact-SHA tooling CI and real semantic/cost results must
remain separate claims with their own receipts.
