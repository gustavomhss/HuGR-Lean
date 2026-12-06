# Nemotron configuration — native local fixture

One request traversed the unmodified OpenCode 1.18.17 binary and bundled
OpenRouter adapter with the selected Nemotron model/configuration. Only the
completion endpoint/key and returned identities are explicitly synthetic.
All 18 emitted capture files and source hashes are indexed in `manifest.json`.

The serialized request verified the model, Nvidia-only route, no fallback,
required parameters, zero maximum prices, temperature 0, cap 4096 and disabled
reasoning. The capture has 15,004 SSE bytes / 72 events, a real session export,
one SDK doStream plus its parent and 49 synthetic inclusive tokens (42 + 7).
CLI stdout/stderr are each 0 bytes; exit 0 and bounded normal cleanup followed
the completion barrier. No observation/accounting problem was reported.

House independently decoded the SSE, matched its ledger/export, checked the
request and SDK counters and reproduced the saved analysis. Report SHA-256:
`985499a1625afeff88459e034e8c279faaf137dbe9929c18e56765b13d3faf99`.
This proves the local observation path; it is not a real-model utility result.
