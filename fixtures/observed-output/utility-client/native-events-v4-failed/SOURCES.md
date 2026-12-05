# Protocol 4 first native attempt — failed

This archive retains the first protocol 4 local fixture attempt, without changing
any captured byte. It contains sixteen native capture files, the seven exact
source/protocol/test files used by the attempt, and its offline mutation receipt.
The author source commit was local; all relevant source bytes are included here
so the evidence does not depend on that unpublished branch.

The pinned unmodified OpenCode binary made one deterministic local completion
request. No real model or corpus question was used. The CLI exited zero with
empty stdout/stderr. The observer received 68 native events and two SDK spans,
but rejected 45 `plugin.added` events, `catalog.updated` and `reference.updated`
as unsupported. It stopped before the read-only export and evidence barrier.
The intentional backend shutdown also produced the recorded transport error
`terminated`. The backend received requested SIGTERM without timeout or force.

This attempt remains a **failed qualification with unknown primary cost**.
The fixture's configured 42 input plus 7 output tokens do not override that
result. A later compatibility correction must preserve this archive and have
its own source identity and fresh evidence. Unknown events must not be silently
ignored, and premature transport failure must not become intentional cleanup.

The manifest indexes every original size and SHA-256. The archive contains only
sorted regular files with zero timestamps and owners. Source files are original
HuGR-Lean MIT code; no upstream implementation was copied. The current protocol
and joint review identify the pinned primary sources and subsequent outcome.

The adjacent `native-events.sse` is a byte-exact readable copy of the archive's
`native/native-events.sse` (13,528 bytes; SHA-256
`afa7f0d46ed5e90f553361cfa2042934e9b9665e263f3bd22f193138e95d07f8`).
Offline regression tests replay its original events and verify that hash.
Recognizing its pinned registration metadata does not supply the missing export
or turn this failed attempt into a qualified end-to-end observation.
