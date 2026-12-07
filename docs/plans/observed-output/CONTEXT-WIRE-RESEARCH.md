# Complete-request compression boundary — research only

Follow-up to #209. The existing after-hook sees one tool result. The pinned
OpenCode 1.18.17 source declares experimental.chat.messages.transform and invokes
it before MessageV2.toModelMessagesEffect (upstream commit
02546dfc2e4515a4f90aaf9ceb3890df2ac2b479, packages/opencode/src/session/prompt.ts,
lines 1255–1263). This is not a final serialized-body guarantee.

This experiment acts on the complete OpenAI-compatible JSON request at an owned
loopback gateway, AFTER host serialization, and forwards the actual transformed
bytes to a second owned loopback endpoint. It is not an SDK hook installation or a
production provider proxy. The second endpoint independently restores the bytes,
checks the original request identity, and produces a deterministic scripted next
tool call. Real pinned OpenCode executes six native local bash reads. Fixtures
are controlled repeated snapshots, not a natural or held-out workload.
No external inference or paid service, and no production files are changed.

Codec admission: canonical JSON only; matching earlier assistant tool call IDs
and unique tool-result occurrences; host-observed exact successful, untruncated
text only; bounded request, rows and comparison count; references only to earlier
unchanged raw anchors IN THE SAME request. No cross-request dictionary, no
references to a compressed source, no changed role, call ID, command, user
instruction or tool schema. Recompute after every host snapshot. Missing evidence,
unsupported framing, malformed input, resource exhaustion or no net byte saving
retain the original. Exact reconstruction is checked before transformation.
Marker collisions fail closed to the original. Decoder independently expands
inclusive line spans and literal strings without calling the encoder.

Gate: CI must demonstrate the actual host wire boundary and exact restoration
on every request; negative controls must reject broken references. Wire bytes
are not model tokens; real inference correctness, real complete token savings,
host production integration and the 40% minimum / 70–90% target remain unproven.
The next measurement must include all full request tokens and actual output,
with fresh matched Native baseline, independent semantic review, and no silent
exclusion of failures. No activation or release from this research.
