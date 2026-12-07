# Complete-request boundary: prospective native proof

The preceding nominal comparison did not establish the 40% complete-cost minimum
with integrity. Its STOP and observed answer failures remain immutable. This
study addresses a prerequisite for exploring a larger context: whether the
pinned OpenCode host exposes the complete serialized request immediately before
transport, and whether an admitted tool-result span can be changed while every
other byte remains intact.

## Fixed scope

- Initial design baseline: `5b09c0340704356616da38c48964f86119db10bc`, tree
  `606ad3a72798440187116b0a14bbabe48e20cd36` (4,918 files).
- Publication baseline after incorporating parallel PR #210:
  `d601013bb60d91df4c55fa443cfea22566b458e5`, tree
  `aba97f0f20321cf45f019d3ecf7af80af66a8d05` (4,925 files). All baseline
  files, including the seven new context-wire research files, remain unchanged.
- Host: OpenCode **1.18.17**, Linux x64, official binary SHA-256
  `2fee0aef0b324aee38da52198a39bc344737996a4f0a9fc7926daafe9a0a28c2`.
- Route exercised: an explicitly configured `@ai-sdk/openai-compatible` provider
  whose endpoint is an owned loopback HTTP server. No external model, credential
  or provider request is part of the proof.
- One real host session per control, with a scripted local model requesting
  `glob` followed by `read` on an owned source file. The host itself accumulates
  the history; the server never constructs or concatenates request messages.
- Identity, expansive marker and plugin-disabled controls. Each successful
  session must yield three transmitted requests with zero, one and two tool
  results, preserving issued call IDs, arguments and native result order.

The fixture controller is synthetic. Real host accumulation establishes the
integration path, not natural production-workload economics, model comprehension
or a fresh Native denominator for any previous campaign.

## What is changed in the marker control

The research plugin installs a custom fetch in the controlled provider's
`config` hook, before the SDK is cached. It refuses an existing custom fetch.
Only exact loopback `POST /v1/chat/completions` requests with a JSON string body
are eligible. Unknown/encoded/signed/framed requests pass through unchanged.

The fixed ASCII prefix `~hugr-boundary/1~` is inserted immediately inside every
admitted tool-result `content` string token. The original token interiors,
including their exact escaping, remain intact. System/user text, tool schemas,
call IDs, arguments and every outside byte are unchanged. This is deliberately
**expansive: 17 bytes per result**, and is not a compressor or an exception to a
production gain gate. There is no compression acceptance claim in this study.

The independently written Python reader removes exactly that one prefix layer
and must reproduce the original complete body byte for byte. Already present
prefixes remain literal evidence after removing the new layer. All selected
slots are transformed together, or the original entire body is retained.

The disabled control has no boundary recorder. Its received bodies and native
result bindings are checked, but original-body and independent-reversal fields
are null. Only the identity and probe controls supply independently captured B0.

## Evidence and falsification

For each request, retain the immutable body captured at the custom-fetch boundary,
the declared forwarded string and the separately received HTTP bytes. The
receiver's body must equal the declared forward exactly; independent reversal
must equal the boundary original. Check native completion records and history
bindings separately. Request bodies are buffered as bytes, not decoded one
network chunk at a time. Responses and transport errors pass through once;
the wrapper does not consume response bodies or retry requests.

The controls cover malformed/duplicate-key JSON, unsupported tool content,
missing or duplicated calls/results, Unicode and escape lexemes, body/node/depth
bounds, caller mutation during observation, concurrency, existing fetches and
recording failures. A disposable-copy mutation probe must reject corruption of
outside bytes, lost earlier occurrences, duplicate results and use of a mutable
caller body after capture. The complete frozen contract is retained separately.

A network namespace containing only loopback prevents external model egress
during host execution. Dependencies are installed before entering it; the child
executes with the runner's nonroot UID and a fresh explicit environment. Evidence
inventory excludes SDK trees, host databases/caches and full HTTP headers.

## Interpretation and next boundary

Passing proves only this pinned host, route, new process/provider instance and
admitted request form. It does not prove other providers, the OpenCode V2 runtime,
OAuth wrappers, custom delegates, compaction schedules, later plugin overrides or
production installation. A captured full request can still contain a tool result
that the host previously truncated; the marker preserves that observed text and
does not recover unavailable evidence.

Parallel [context-wire research](CONTEXT-WIRE-RESEARCH.md) now demonstrates a
separate dictionary candidate at an owned two-endpoint gateway, with controlled
repeated snapshots. This study complements it by qualifying installation inside
the pinned provider, exact transport observation, identity/disabled controls and
physical network isolation. Neither fixture establishes a natural workload's
complete input-plus-output savings or model comprehension. This study does not
activate or modify that candidate.

Cross-message dictionaries remain a separate candidate. They need every
definition present in each actual transmitted request and a self-contained
reconstruction proof after clipping/compaction. Minifying the outer HTTP JSON
does not establish model-token savings. A useful compression candidate and a
natural multi-result corpus must be qualified before a new matched model study.
The 40% minimum and 70–90% target remain unchanged and unproven by this proof.
