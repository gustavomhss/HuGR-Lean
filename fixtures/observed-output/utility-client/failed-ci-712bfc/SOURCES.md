# Failed native observer CI capture

These eight files are copied byte-for-byte from the artifact of Linux
[run 47546692149, attempt 1](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47546692149),
commit `712bfc90e50aa4e5fac54e12f572898ce356feef`.
Artifact ID: `15943428474`; ZIP SHA-256:
`02aa965a804021de31c6abb2b2da88db80ccc73c338786db776fbaaff16b7363`.
The adjacent manifest records every original size and hash.

The run passed its 21 offline tests and bundle checks. The native local smoke
then made one request to its deterministic loopback completion fixture. The CLI
returned the expected JSON and exited zero, but the collector received zero
model spans among its 438 spans. The smoke correctly failed before reaching the
session export or transcript reconciliation; those two files do not exist for
this attempt and are not synthesized here.

The fixture's configured 42 input and 7 output tokens are synthetic. Its report
does not recover those counters from missing model spans, and this attempt is
not a successful native qualification. No Big Pickle or other real model was
called. No question from the utility corpus was submitted.

No original captured byte was changed. The subsequent official server lifecycle
experiment also failed native qualification and is preserved separately in the
[`lifecycle-hold` archive](../lifecycle-hold/SOURCES.md). Both attempts remain
HOLD; the active runner and workflow are unchanged.
