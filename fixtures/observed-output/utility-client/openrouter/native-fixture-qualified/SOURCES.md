# Qualified OpenRouter adapter fixture

This second local fixture passed using the unmodified OpenCode 1.18.17 binary,
the actual bundled OpenRouter 2.9.0 adapter and the reviewed native observer.
`manifest.json` indexes all 18 original emitted capture files and source hashes.

- Exactly one local request, with all pinned routing, free-price, parameter and
  reasoning controls present in its serialized body.
- 14,955 original SSE bytes / 72 events; one doStream and its parent; native
  transcript and read-only export agree on two messages and four final parts.
- 42 input + 7 output = 49 **synthetic** tokens. Cache 12 and reasoning 2 are
  included within those totals. The reported fixture monetary cost is zero.
- CLI exit 0, literal stdout/stderr each 0 bytes; complete observation and normal
  requested cleanup after the barrier, without timeout or forced termination.
- Response model/provider are explicitly synthetic. No real inference occurred.

House independently checked the request, literal SSE, ledger, export, SDK usage,
identity and cleanup. The successful report SHA-256 is
`7dac13a3f7d0966ef82323f8bcd70edecafba4c22538a8e331eb873f3a35680f`.
The preceding provider-pin failure remains separately preserved.
