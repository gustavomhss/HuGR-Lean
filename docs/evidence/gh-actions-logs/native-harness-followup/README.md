# Native harness route investigation and session-boundary proof

The [manifest](manifest.json) records the SHA-256 and length of every retained
JSON receipt. These files contain process metadata, package hashes and bounded
observations. No credentials, full logs, raw-store records or raw harness traces
are included.

## Qualified local installed boundary

The [aggregate receipt](session-boundary-receipt.json) binds test commit
`ac2953198a40ee8d61f04044007a07a96f34f2ce` to the production package from
`492294706b5bde7ec7f031d4bf1a41c4c03a09c0`. Its 37 checks prove native
passthrough in a one-shot terminal session, including descendant SIGHUP. This
controlled Python driver does not establish compact output or native harness
compatibility.

The [complete proof](session-boundary-proof.json) includes a manifest of 223
`dist`/`package.json` files. The [package identity receipt](session-boundary-package-identity.json)
also verifies all 295 packaged files against the installed tarball. The package
remained unchanged throughout the proof. Ruby 3.3.8 was mounted at the standard
runtime path in an isolated Linux mount namespace; no product bytes were
substituted. Node 24.22.3, Bash 5.2.37 and Zsh 5.9 were observed locally.

| Identity | SHA-256 |
| --- | --- |
| Installed tarball, 291,227 bytes | `028dc12a3f5495ed270069d06127cb5268e66aafa05619fc54082ae705981080` |
| Manifest of 223 runtime files | `67687e75d85f6de825f59f3e5f9e0ee43e59104fa1ec8365e35eace2ec6e85d8` |
| Manifest of all 295 packaged files | `57a971a93325f74f13af24a54be014db530ffccd3fe7cd4fc3f5884d84ec23de` |

The [mutation receipt](session-boundary-mutation.json) records rejection of an
isolated change that removed the session-leader exclusion and confirms complete
restoration. The exact-head hosted workflow runs the same permanent boundary
smoke against its newly installed candidate and produces its own receipt.

## Rejected experiment and local harness limitation

The [session-leader counterexample](session-leader-rejected.json) concerns an
unpublished experiment, not the production package above. It changed descendant
SIGHUP in four cases and changed bytes in two. The earlier 56 mechanical checks
therefore did not qualify that experiment. It was excluded from the candidate.

The [official-source comparison](local-runtime-compatibility.json) records the
pinned Codex 0.108–0.117 sources relevant to the local proxy-bridge limitation.
A successful inference response from Nemotron does not prove that a native
terminal command executed. Hosted interactive-PTY/model consumption is a
separate gate described in the [follow-up procedure](../../../benchmark/gh-actions-native-harness.md).

The earlier native Codex verifier had 12 independent negative tests. They reject replay,
incorrect session/call linkage, pre-supplied answers, missing model consumption,
surrounding raw logs, incorrect original locations and a Bash process replaced
by its collector. Three isolated mutations were rejected; their
[receipt](codex-proof-negative-mutations.json) records temporary-copy restoration.
These checks validate the proof machinery. They do not stand in for an actual
hosted model/tool execution.

## First-view selection regression

The [red receipt](first-view-selection-red.json) records four controlled failures
before the renderer fix, plus the native Vite counterexample that motivated them.
The production file is pinned by its SHA-256 and published `1be5c90` base; the
local worktree head is separately identified. The unchanged test snapshot then
passed after the fix. This receipt proves a local regression reproduction, not
the new public/installed outcome. That outcome must be established by the
exact-head [qualification gates](../../../benchmark/gh-actions-qualification.md).
