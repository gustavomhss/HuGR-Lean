# Failed OpenRouter adapter fixture — retained verdict

This first local fixture used the unmodified OpenCode 1.18.17 Linux binary and
the reviewed OpenRouter-arm source bytes indexed in `manifest.json`. The original
18 emitted capture files and four exact harness modules are retained. No real
provider, model or corpus session was called.

The fixture received exactly one request. Its body had the selected Gemma model,
temperature 0, output cap 4096, reasoning disabled, Google AI Studio only,
fallback disabled, required parameters and all three maximum prices zero.
The original native event stream contains 14,924 bytes / 72 events. One SDK
doStream attempt and its outer aggregate reconcile with the real native export.
CLI stdout/stderr are each 0 bytes. Cleanup was requested, normal and bounded.

Accounting was complete: 42 input + 7 output = 49 **synthetic** tokens, with cache
12 and reasoning 2 treated as inclusive details. Nevertheless the fixture
**failed**: `requested model/provider differs`. The observer preserved the known
cost and set `policyViolation:true`.

The literal SDK provider was `openrouter`. The initial guard expected
`openrouter.chat`, confusing a factory config field with the exposed model
property. The pinned adapter's
[`src/chat/index.ts`](https://github.com/OpenRouterTeam/ai-sdk-provider/blob/5cef3c562b12c89c7ddbf1c88565e1219af6a302/src/chat/index.ts)
declares the latter as `openrouter`. The subsequent correction requires exact
equality with that source-backed value; it does not accept arbitrary prefixes.

Original report SHA-256:
`81c01ff3ecebf2fa2a4bd287bf0636a9ba24ece5f83843ea2936508a7b53da17`.
This report remains failed. A later replay or new qualification cannot rewrite it.
