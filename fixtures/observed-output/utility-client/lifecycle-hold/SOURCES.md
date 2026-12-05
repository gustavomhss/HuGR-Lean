# Native lifecycle experiment — HOLD

This archive preserves an unsuccessful investigation. **It is not the active
utility runner, a qualified protocol revision, or a real-model utility result.**
It contains twelve byte-exact files: seven records of one native local fixture
attempt, four proposed harness/test sources, and the offline mutation receipt.
The adjacent manifest records every size and SHA-256; the archive uses sorted
paths, zero timestamps/owners and regular files only.

The base is `712bfc90e50aa4e5fac54e12f572898ce356feef`. The author committed the
isolated prototype locally as `c33b3d1470e2a38facd82ccb8a4da58d1ac7f5dc`;
the relevant source bytes are preserved inside this archive, without requiring
that local branch. The smoke source is the root's exact source for this attempt.
These are original HuGR-Lean MIT sources, not copied OpenCode implementation.

The attempt used the unmodified pinned OpenCode 1.18.17 Linux binary. A fresh
owned `serve` process announced its loopback URL; one `run --attach` submitted
a synthetic prompt to the deterministic local completion fixture. There was
one fixture request and no real provider request. The CLI exited zero but its
stdout and stderr were both empty. No session ID was available, so the run
stopped before export or the observation barrier. The backend was closed by
requested SIGTERM, without timeout or forced kill.

The zero AI spans in this attempt do not independently prove another exporter
flush failure: the process was stopped before waiting for that barrier. No CLI
event was invented from an export. The proposed lifecycle's 26 passing offline
tests and two detected mutations do not change the failed native qualification.

Both Dr. House and Leslie Lamport approved preserving this as **HOLD evidence**,
not adopting it. The proposed protocol 3 in the archived source is not selected
by the active frozen matrix. Do not rerun it to replace this failed attempt,
change a model/pin, or implement another frontend within this review's scope.

The earlier standalone CI failure is preserved separately in
[`failed-ci-712bfc`](../failed-ci-712bfc/SOURCES.md). No merge or publication was
performed, and no utility corpus question has been sent to a real model.
