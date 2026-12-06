# Native-client utility replay — Nemotron 3 Ultra, revision 6

The user explicitly selected **Nemotron 3 Ultra** after the Gemma availability
preflight reported an upstream rate limit. This new arm is declared before any
corpus answer has been observed. It uses the same authorized OpenRouter identity.
The earlier Gemma arm remains blocked with zero corpus sessions; its result is
neither retried nor reclassified.

## Inherited method and preserved history

The full [protocol 5](CLIENT-UTILITY-OPENROUTER-PROTOCOL.md), SHA-256
`b39c85aa91187680fbf893f06a523507f287adb5e3c2eb896cc08c448cafe1be`, defines the
unchanged observation, accounting, stopping, grading and promotion rules. Its
exact bytes are also copied into this arm's frozen bundle. Only the selection
and pins listed below supersede its Gemma-specific fields. This is a user-directed
new arm, not a fallback selected by the runner.

Preserve the historical source manifest
`e731d61208ec3944474e78747a030dc4d54def7f2d84b722053bd8d9f20b7f0d`, all 77 source
files, all **34 physical sessions / 40 logical cells**, exact prompts, common
instruction, native arguments, case order, four cases per family, no-gain
controls and two trials. The candidate remains
`3e9dc5ef99213efc9616e58ea1674d3b85b990d4`, production source tree
`e5a69c3cbfea67883664e379e33161c044b1f9fd`. No producer query or write is repeated.

Gemma seed manifest
`29ecd08bd38aac8fc98a2d9acdddbbfc0142a2301c78a11c128b94f380393d02` and preflight
report `4a9fa78c76ad315e825907027bb6f8225894fab815be7951a6eccb8319bf3f78` remain
unchanged. That report observed one failed SDK attempt and an announced retry;
the backend stopped before resumption. Its usage and response identity remain
unknown. The older Big Pickle arm and protocol 4 also remain historical.

## New selection and unchanged controls

| Component | Frozen value |
| --- | --- |
| Native model | `openrouter/nvidia/nemotron-3-ultra-550b-a55b:free` |
| API model | `nvidia/nemotron-3-ultra-550b-a55b:free` |
| Public canonical slug | `nvidia/nemotron-3-ultra-550b-a55b-20260604` |
| Requested provider tag | `nvidia` |
| Expected SDK-delivered provider name | `Nvidia` — exact case from the endpoint catalog |
| Native model metadata SHA-256 | `d06218b492ad6f775d0919fc9c0944490f3161a485eaab3580d3b4b7626e4431` |
| OpenCode | `1.18.17`; source `02546dfc2e4515a4f90aaf9ceb3890df2ac2b479` |
| Linux binary SHA-256 | `2fee0aef0b324aee38da52198a39bc344737996a4f0a9fc7926daafe9a0a28c2` |
| SDK | `ai@6.0.168`, `@openrouter/ai-sdk-provider@2.9.0` |
| Adapter source | `5cef3c562b12c89c7ddbf1c88565e1219af6a302` |
| SDK telemetry provider | `openrouter`, exact equality |

The [native entry](client-model-nemotron.json) comes from the pinned client's
read-only `models openrouter --verbose` command, using the existing environment
credential. The [public snapshot](client-nemotron-public.json) records one free
Nvidia endpoint, support for the parameters below and configurable reasoning.
Neither lookup executes inference or establishes availability.

The effective native request must contain:

```json
{
  "model": "nvidia/nemotron-3-ultra-550b-a55b:free",
  "temperature": 0,
  "max_tokens": 4096,
  "reasoning": { "enabled": false },
  "provider": {
    "only": ["nvidia"],
    "allow_fallbacks": false,
    "require_parameters": true,
    "max_price": { "prompt": 0, "completion": 0, "request": 0 }
  }
}
```

There is no model fallback, provider fallback, random router or paid route.
The selected endpoint does not advertise `response_format`; the experiment
already requests JSON in its unchanged prompt and uses no response-schema tool.
The native metadata has reasoning variants, but none is selected: the explicit
disabled setting above governs the request. Any actually reported reasoning
still counts within inclusive output tokens.

The four permissible response-model spellings are the API ID and public canonical
slug, each with `:free` present or absent. A neutral preflight may discover which
literal spelling is returned; it must not accept another model, an unknown alias
or a different provider. Only a fully qualified preflight may populate the
`expectedResponseModel` / `expectedResponseProvider` fields. Freeze those literal
values before the first corpus session, then require exact equality throughout.

## Execution and decision

Use the already reviewed native observer and accounting helper without a new
transport, ledger or adapter. One deterministic local fixture exercises this
model's native configuration and verifies the serialized body above. Its
synthetic response remains explicitly labeled; it cannot establish real access.
Then run one neutral availability preflight with the same 66-byte prompt used in
protocol 5, outside the corpus. Preserve every emitted file and known/unknown cost.

If that preflight qualifies, freeze the executable 34-session bundle, commit it
and verify Linux tooling CI on its exact source SHA before running the corpus.
If it fails, preserve a non-executable seed with null response identities and
zero corpus trials. CI verifies tooling and frozen inputs; it cannot turn a
blocked preflight into a successful real evaluation. Do not silently retry,
change the selection or resume a favorable subset after a block.

All native attempts, input, output and reported reasoning count. Monetary price
is separate from token cost. Positive reported monetary cost violates the free
contract and stops the matrix while retaining known tokens; missing usage stays
unknown. Nominal starts remain at least four seconds apart, and all inherited
quota/access/instrumentation stops remain active. The account allowance observed
before Gemma does not guarantee present endpoint capacity or a fixed remaining
balance. The new nominal workload is one neutral preflight plus 34 corpus sessions.

Dr. House and Leslie Lamport remain the independent agent reviewers. Every
candidate critical answer must be correct in both trials; each family separately
needs at least 20% lower full primary token cost, no accuracy/follow-up regression
and its existing preservation, native and resource gates. Report the separate
strongest-task comparison and all failures. No model answer has been used to tune
these questions or thresholds. W2 stays HOLD, and competitive differentiation
remains unverified. Stop before merge or publication.

Sources: [OpenRouter endpoint](https://openrouter.ai/api/v1/models/nvidia/nemotron-3-ultra-550b-a55b:free/endpoints),
[NVIDIA model card](https://build.nvidia.com/nvidia/nemotron-3-ultra-550b-a55b/modelcard),
and the pinned client/adapter sources cited in protocol 5. No upstream
implementation is copied. The hosted ID and catalog are observable identities,
not an independently verified immutable weights deployment.
