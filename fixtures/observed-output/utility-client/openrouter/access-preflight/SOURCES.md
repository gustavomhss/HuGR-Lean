# Gemma real availability preflight — blocked upstream

The one ordinary Gemma preflight used the approved entrypoint, frozen seed
`29ecd08bd38aac8fc98a2d9acdddbbfc0142a2301c78a11c128b94f380393d02`, native
OpenCode and the authorized environment credential. It executed zero corpus
sessions. All 26 emitted files, including the evidence manifest, are retained.

All four read-only setup checks passed. One CLI and one failed SDK attempt were
observed. The native retry status said the model was temporarily rate-limited
upstream at Google AI Studio. The observer stopped before the announced retry
resumed; no second SDK attempt was observed. This is a native error message,
not a captured original HTTP response or an established HTTP request count.

The original stream contains 10,935 bytes / 62 events. CLI and backend received
requested SIGTERM after approximately 14.078 seconds, without timeout or force.
The stream abort preceded cleanup intent, so its original `expected:false`
classification remains intact. There was no completed export/barrier and no
usage or returned model identity. `primaryTokens`, monetary cost and provider
HTTP request count remain null. `response-identity.json` keeps both expected
identities null and cannot qualify the corpus.

Lamport independently verified all 25 indexed file hashes, the literal SSE and
ledger, the 66-byte prompt, SDK/native identities and time ordering, and reproduced
the saved analysis offline. The original evidence manifest itself is the 26th
retained file. His verdict approves the record and stop, with access/utility HOLD.

Report SHA-256:
`4a9fa78c76ad315e825907027bb6f8225894fab815be7951a6eccb8319bf3f78`.
Evidence manifest SHA-256:
`aba25eeecd642b7d09b7eb753acc289b0e0ebf82dac247c2c6fb5f8f1c76b1b2`.
The later user-directed Nemotron arm is separate; it does not revise this result.
