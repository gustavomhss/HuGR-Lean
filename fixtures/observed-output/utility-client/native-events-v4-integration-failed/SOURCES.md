# Protocol 4 second native attempt — failed

This archive preserves the second protocol 4 local fixture attempt exactly as
captured. It contains eighteen native files, seven exact source/protocol/test
files, and the two offline mutation receipts available before the attempt.
The local capture directory was named `native-observation-v4-qualified` before
execution; that name is not a qualification verdict. The run failed.

The pinned unmodified OpenCode binary made one deterministic local completion
request, with no real model or corpus question. The CLI exited zero with empty
literal stdout/stderr. The observer saved 72 native events, two SDK spans and
the read-only session export. Event 70 was `integration.updated` with an empty
payload. The strict observer rejected this unknown event, leaving the evidence
barrier incomplete and the primary cost unknown. The per-attempt synthetic
42 input plus 7 output tokens cannot override that outcome.

The earlier owned-shutdown correction behaved as intended: the final complete
SSE frame preceded the recorded `TypeError: terminated` / `UND_ERR_SOCKET` after
cleanup intent, and the owned backend closed normally after requested SIGTERM.
No earlier failure was erased. This attempt remains failed even if a later
parser can interpret its integration registry notification.

The manifest records every original size and SHA-256. The deterministic archive
contains sorted regular files with zero timestamps and owners. The author commit
was local; its exact relevant bytes are included rather than relying on an
unpublished branch. Source files are HuGR-Lean MIT code. No upstream implementation
was copied. Subsequent interpretation must cite the pinned OpenCode schema and
emitter and receive a distinct native proof.

The adjacent `native-events.sse` is a byte-exact readable copy of the archived
`native/native-events.sse`: 14,810 bytes, SHA-256
`044b8bd8dd359cb660aebf7bf28956955150b6050633aabe02d051de8a816556`.
Offline regression tests replay these events without modifying this attempt's
report or substituting a new qualification outcome.
