# 5fd4876: acceptance and OpenHands passed; Codex transcript rejected

This historical snapshot belongs only to candidate
`5fd4876f2c1ebc279f1711f288cb74696d9dd135`, tree
`3e013d8301af06e72a6e527fcbe70d7a42cd04de`, and
[run 47854253166, attempt 1](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47854253166/attempts/1).
Overall workflow conclusion is **failure**: acceptance and OpenHands passed;
Codex failed. This snapshot does not qualify a later candidate.

## Recorded outcomes

| Gate | Observed result |
| --- | --- |
| Full regression | 2,479 passed; zero failed, skipped or cancelled |
| Readiness and handled-signal regressions | Passed, including the previously failing malformed-native-exit subtest |
| Structure and installed package smoke | Executed and passed; smoke remains partial proof, releaseComplete=false |
| Preservation mutations | 14 killed, red exit 1, restored green exit 0, exact source restoration |
| Public named-step qualification | Pure and installed Bash gates passed |
| Installed Bash/Zsh | 19 passed: 11 compact recovery cases and eight passthrough controls |
| OpenCode | passed_native_boundary; ordinary non-PTY compact support unqualified |
| Codex real pre-exec pipe preflight | One test passed, zero failures/skips; not the complete Codex proof |
| OpenHands | passed_compact_native_harness, proofStage=complete |
| Codex | Failed at native_transcript; complete native-write proof not reached |

The readiness fixture now closes its complete temporary JSON before atomic
publication. The deterministic real-producer regression and its existing PTY
group both passed on the hosted runner. The earlier d875 failure remains in
the adjacent historical checkpoint.

## Public named pair

The source remains [Vite run 47846054340, attempt 1](https://github.com/vitejs/vite/actions/runs/47846054340/attempts/1),
head `2015c1c0a7aac756bb3b7f2d7c243bfb3e52b702`, selected before rendering.
Windows Node 26 job `146722171993` and Ubuntu Node 26 job `146722172104`
share the native step `Test serve (bundled dev)` and command
`pnpm run test-serve-bundled`. Capture began at 15:28:37.584 UTC,
2,172,584 ms after source completion.

| Boundary | Original bytes | View bytes | Original/recovered SHA-256 |
| --- | ---: | ---: | --- |
| Pure stdout | 1,259,000 | 11,281 | `c5ec2b188c9b3d4710d12aa193d70b3cf80aa31f86bc576f1287164824544216` |
| Installed Bash, same-invocation PTY reads | 1,259,235 | 11,523 | `f8ab0adf5b98862b1d47db422405ca742d6b7f37e057c3af870f53c8257c5ac9` |

The failure at global original L1279 and comparison aggregate at L1914 are
outside the first native 16 KiB and inside both compact first views. The
installed stream includes 235 bytes of native progress controls. These are
distinct captured boundaries, not job-local source-selection coordinates.

The Ubuntu aggregate does not prove that the individual Windows failure passed
on Ubuntu. Visibility does not measure human reading speed or guarantee a
native-label availability lifetime. All 19 installed cases have observable
command status zero; the PTY-read observer leaves native wait status
unattributed. These are not 19 model-consumption proofs or live picker coverage.

## OpenHands scope

OpenHands CLI 1.16.0 / SDK 1.21.0 passed on Linux LocalWorkspace with the native
tmux TerminalTool, using `nvidia/nemotron-3.5-super-vl:free`. One literal command,
one activation, six native events and two completions bind the observed view
to the later model answer. All six exact labels, source lines, PASS/FAIL bodies,
both script commands and fresh receipt/digest passed the strict checks.

Original and recovered bytes: 5,079,389, SHA-256
`b6b59bd18dc4b26387e755a906adb41119d05612d2639ad06b0384c74a1f3d7c`.
The published view is 8,703 bytes / 116 lines, SHA-256
`7a19b4e8215fa7489904b1f4b6275df2550c209c01944a9ecb65db1e15daf6bd`.
Removing only its last LF reproduces the native 8,702-byte tool observation.
The 223-file distribution and 28,857-file harness-installation manifest
remained unchanged. Raw directory/file modes were 0700/0600.

The answer preserves `UNKNOWN STEP`; this common-script comparison does not
replace the separate genuine named-step gate. Prompt SHA-256
`d644bdbd56cd70af2b795b1eedc7a991d13264da494151b8a5ffb337fb61c19d`
is unchanged from d875, where the answer failed. This is one observed success
on a known case, not general reliability or a new holdout. Provider consumption
is bound through native SDK logs, not independently captured HTTP traffic.
Three native skills are hashed but not source-pinned; dependency inventory
does not constitute a repository-wide lock or an audit of all model context.

## Codex rejection remains open

The real pre-exec pipe preflight passed. The model/harness exited zero after
about 44.3 seconds, but the strict transcript failed with
`native tool failed or returned an unknown output frame`.

At least one textual tool result lacked the required Output separator and/or
Wall time header. The receipt does not identify its ordinal or raw frame.
The inventory contains one exec_command, five write_stdin calls, one command
input, two empty polls and two exit inputs. Those two inputs do not prove two
executed writes or identify which output failed. The parser checks each result
frame before that iteration's command/options/session guards; absent
extra-options diagnostics do not establish that the first call's options passed.

Complete native-write, compact and model-visible qualification remain absent.
The zero harness exit and positive preflight do not override the rejection.
The retained receipt does not support guessing a replacement output grammar.

## Integrity and retention

All three package-provenance files are byte-identical and identify this exact
candidate/tree/run/attempt. The tarball is 293,434 bytes, SHA-256
`4c572d068fc4de221d149e2161e4703cc4d8036d14cbea109962e22943269ce9`.
The product src tree remains `17876edfd554e8ec2481abb44f0de4c5c628799a`.

All four artifact ZIP hashes and sizes were verified against GitHub metadata.
The final acceptance archive has 51 byte-verified members; all 21 early-holdout
members match their final counterparts. Selected members here are copied
byte-for-byte; manifest.json records their provenance and digest.
Complete raw logs, private traces, rollouts, ZIP archives, credentials and
RawStore entries are not copied. Only bounded first screens are included.
