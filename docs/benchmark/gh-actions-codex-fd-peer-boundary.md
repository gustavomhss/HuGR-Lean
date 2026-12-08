# Descriptor-bound host peer contract (research candidate)

Prior feasibility established direct and nested direct host-reader matches.
This follow-up binds each request to two actual retained write handles,
transferred with SCM_RIGHTS on a private single-use AF_UNIX SOCK_SEQPACKET
connection. SO_PEERCRED must match per-message SCM_CREDENTIALS; the receiver
opens pidfds for the peer and registered host and verifies both remain live.
Received descriptor identity and access mode must match peer fd 1 and 2 in
order; both must be distinct write pipes. Recheck the original host witness
and those identities before replying. Close all received descriptors before
reply, including failed/malformed/truncated requests; no host reader is opened
or duplicated. No service executes commands or changes sandbox permission.

CI requires positive direct/nested direct observations, explicit negative
pipeline, redirect, ordinary, aliased, substituted, swapped and malformed
requests, plus rejection of a second request on an admitted connection.
The installed package and official binary remain pinned. Only the fixed
marker and metadata are observed, without external inference.

## Remaining production gates

This proof deliberately does not grant a generic descendant an output-rewrite
capability. The witness must still be tied to an opt-in registered host and
an eligible *literal* invocation; holding a host read descriptor alone does
not prove exclusive readership or absence of an explicit shell transformation.
The descriptor duplicates must be retained by the actual independent broker
that delivers the output, not transferred to a different process after approval.
A pidfd opened after peer credentials is not an atomic peer pidfd; PID reuse
between those operations is not eliminated by this diagnostic. SCM credentials,
pidfd liveness, and process generations are evidence, not a sandbox trust grant.
A future production implementation must validate that lifetime or reject it,
and prove native stdout/stderr/argv/status/signals, exact independent recovery,
collector-death fallback, invalid encoding, storage failure and timeout paths.

The smallest product shape under consideration is an explicit local launcher
opt-in, not a global daemon or remote exec-server, and a separate pipe-document
broker reusing the existing ghActionsTerminalReport reducer. Keep original
PTY behavior and other profiles untouched. No new auto-enabled installation
behavior, host configuration edit or production interception follows from
this diagnostic; the original acceptance and user-visible command contract
remain intact. No compact support is claimed and no gate waived.
