# Native harness investigation and scoped execution evidence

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

## Hosted public named-step qualification

The [bounded audit receipt](public-named-native-receipt.json) records the public
named-step and installed outcome of [run 47828391669, attempt 1](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47828391669),
job [146660547879](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47828391669/job/146660547879),
on candidate `94006fab20a33f620f154ac6c985fcf94015cb2e`. The downloaded artifact
contains 43 files; its 102,619-byte ZIP hashes to
`0883f0e91a421046c835d3bf610f8bd5da1d934833f65eefadabff982e1a4c9f`.
Every extracted file was compared with its ZIP member. This is an audit of those
bounded receipts and first views, not a replay of the private complete logs.

The [source-selection record](public-named-fresh-source.json) pins
[Vite run 47825827263, attempt 1](https://github.com/vitejs/vite/actions/runs/47825827263)
before viewing compact output. Native `gh 2.79.0` subsequently emitted the actual
step `Test serve (bundled dev)` with both the Windows Node 26 failure and Ubuntu
Node 26 sibling aggregate. The gate checked exact native rows and displayed
attribution; API step names were provenance only. The historical expectation for
Vite run `47810029436` remains in the fixtures directory.

| Observation | Native input | Compact first view | Failure / sibling source lines |
| --- | --- | --- | --- |
| Separate stdout and pure renderer | 1,248,217 bytes; 740,221 tokens | 11,239 bytes; 4,902 tokens | L1265 / L4364 |
| Installed Bash, same invocation | 1,248,418 bytes | 11,519 bytes including recovery footer | L1265 / L4364 |

Both literal results were beyond the native 16 KiB first window. In the installed
view, the failure appears on display line 73 and the sibling on line 47, with
their original job, step and source-line attribution. The sibling reports
`899 passed`, `515 skipped`, and `57 todo`; it does not establish that the
individual test failing on Windows passed on Ubuntu. The first views retain
49 independently checked source rows in 25 excerpts. Tokens use the pinned
`@dqbd/tiktoken@1.0.22` `o200k_base` tokenizer. The pure view reduces bytes by
99.099596% and tokens by 99.337765%; these are size and visibility measurements,
not reading-time or execution-speed measurements.

The installed capture adds 201 bytes of native progress controls and zero LF
before the same stdout suffix. Recovery preserves those controls and all native
bytes, with SHA-256
`77c14fbf2aa5fa2006e91ce012ff137334331dfa4fa96dd3572f6affe49dc2a5`.
The separate-stdout recovery hashes to
`bf865ea21917b0346704df66ac7e1695395b800899ce29741dcffb6a7c6fbe6f`.
Both receipts report exact recovery and modes `0700`/`0600` for the raw directory
and file. Full logs and RawStore contents are excluded from the artifact.

The suite completed 19 installed cases: 11 compact cases (six Bash and five
Zsh), four pipe/redirect controls across both shells, and four passthrough
controls for the run/job warning, help, summary and JSON output. All 11 compact
cases passed independent displayed-evidence checks and byte-exact recovery from
the same invocation. The named public case specifically qualifies Bash. All
19 cases returned status zero: this artifact does **not** qualify nonzero-exit
paths or a live interactive picker, despite the workflow step's broader title.
The syscall receipt also explicitly leaves the native process's wait status
unknown; it identifies the native byte producer and the document PTY read
boundary, while the observable command status is checked separately.

The candidate's package receipt matches `a56247e1d105063e1610dc0c579f16b6267206c0`
from hosted run `47823384988`: 293,142 bytes, SHA-256
`bf4ac4f0931d59650321c9f1f4da882371904e4e28010f82e5d8fbf4938eb93f`, and the same
SHA-512 integrity value. Local Git comparison also confirmed unchanged product,
scripts, TypeScript build configuration and packaged documentation inputs. The
tarball itself is not in this artifact, so this audit verifies the matching
recorded digests rather than recomputing an unavailable tarball.

Capture began 567,270 ms after the source run completed. Its native cache
inventory contained nine job entries, 108 step entries and nine other entries;
the inventory inspects ZIP declarations without extracting payloads or verifying
their CRCs. Subsequent native invocations may reuse that unmodified cache. This
one observation establishes neither a fixed step-log availability lifetime nor
a fresh server download for every installed command. It adds no model-consumption
result and does not change the separate Codex or OpenHands qualification status.
