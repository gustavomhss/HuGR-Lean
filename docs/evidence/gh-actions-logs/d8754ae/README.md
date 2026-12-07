# d8754ae: all three jobs failed; named and installed subproofs preserved

This historical snapshot belongs only to candidate
`d8754ae452f54aa29b1a4db4570fa9d71c596d1c`, tree
`1e1ef32b2cfa460f8df7eb52a99563b1bd40423f`, and
[Actions run 47848849332, attempt 1](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47848849332/attempts/1).
The workflow and **all three jobs are failed**: acceptance, Codex and OpenHands.
No Codex or OpenHands pass is recorded by this snapshot. Completed subproofs
below do not establish a complete qualification or qualify a later candidate.

## Recorded outcomes

| Gate | Observed result | Evidence |
| --- | --- | --- |
| Typecheck, build, exact-candidate pack/install | Passed in all three jobs | `github-actions-metadata.json`, three package receipts |
| Full regression suite | **Failed:** 2,471 tests; 2,469 passed; 2 failed; 0 skipped | `regression-log-summary.json` |
| Failure accounting | One failing nested subtest plus its failed parent | Bounded TAP failure rows |
| Structure and installed npm smoke commands after the suite | **Not executed:** the same shell stopped at the test command's exit 1 | Step transition rows and pinned workflow |
| Evidence-preservation mutations | 14 killed; original hashes restored; all green after restoration | `acceptance/mutation-preservation.json` |
| Installed native cases | 19 cases, each status 0 and byte exact: 11 compact recovery cases and 8 passthrough cases | `acceptance/native-terminal-measurements.json` |
| Public native named-step holdout | Passed in pure-view and installed Bash gates | Named measurements and three bounded first screens |
| Standalone process, session and handled-signal smoke steps | Passed before the later regression failure | Corresponding bounded proof receipts |
| Real Node 22.17.1 pre-exec pipe preflight | Codex step 9 passed; this is a runtime preflight, not a model qualification | Job step metadata |
| OpenCode ordinary native route | `passed_native_boundary`; compact harness support remains pending | `acceptance/opencode-native-receipt.json` |
| Codex native harness | **Failed:** `model changed native shell options` | `codex/codex-native-receipt.json` |
| OpenHands native harness | **Failed:** `model changed the common command anchor` | `openhands/openhands-native-receipt.json` |

## Preserve the acceptance failure

The failed nested test is `early and malformed native-exit messages do not advance
completion or signal phase`; its parent is `foreground collectors preserve
successful native signal handlers and reject the status mutant`.
The recorded exception is `json.decoder.JSONDecodeError: Expecting value: line 1
column 1 (char 0)` at the read of `ready.json` in
`scripts/gh-actions-handled-signal-smoke.py:78`.
This snapshot records that readiness parse failure; it does not certify a later
publication-race fix.

The final TAP summary is followed immediately by exit code 1 and the mutation
step. In the pinned workflow, `npm run structure` and `npm run smoke` followed
`node --test` in the same `bash -e` step, so they did not run. The separate
earlier handled-signal step passed; that result does not erase the later failure.

## Public named-step result

The source is [Vite run 47846054340, attempt 1](https://github.com/vitejs/vite/actions/runs/47846054340/attempts/1),
head `2015c1c0a7aac756bb3b7f2d7c243bfb3e52b702`.
The pinned pair is Windows Node 26 job `146722171993` and Ubuntu Node 26 job
`146722172104`, both under native `Test serve (bundled dev)`, step 13.
The source selection preceded any compact view. The pure capture started at
`2026-12-07T15:02:29.993Z`, 604,993 ms after source completion.

The pure capture is 1,259,000 bytes and its view is 11,281 bytes. The exact failure
at global original L1279 appears on compact display line 6; the sibling aggregate
at global original L1914 appears on display line 25. Their native byte starts are
250,550 and 416,775, both outside the first 16,384 native bytes. Recovery matches
original SHA256 `c5ec2b188c9b3d4710d12aa193d70b3cf80aa31f86bc576f1287164824544216`.

The installed Bash stream is 1,259,235 bytes, including its observed 235-byte
PTY progress prefix without LF, and its first view is 11,523 bytes. The same
source rows appear on display lines 7 and 26; native byte starts are 250,785 and
417,010. Same-invocation recovery matches
`f8ab0adf5b98862b1d47db422405ca742d6b7f37e057c3af870f53c8257c5ac9`.
Both views fit the unchanged 16 KiB budget. The early holdout artifact was saved
at 15:04:46Z, before the full suite started at 15:05:07Z; the selected overlapping
members are byte-identical in the final acceptance archive.

The two captures retain separate identities. Global original coordinates above
are not the source selection's job-local lines 575 and 598. The Ubuntu aggregate
does not establish that the individually failing Windows test passed. The
installed proof uses PTY-master reads and explicitly leaves the native process
wait status unattributed. The 19 cases are not 19 model-consumption proofs;
live no-ID interactive picker selection was not automated. Visibility and source
offsets do not measure human reading speed or guarantee a label-availability lifetime.

## Preserve both model failures

Codex's runtime preflight passed, and the bounded execution observations include
one installed CLI and one native gh with the expected argv. The strict transcript
still rejected `model changed native shell options`. Its receipt contains no
qualified compact, native-write-boundary, model-visibility or recovery result.

OpenHands failed at `model_answer` with `model changed the common command anchor`.
Before rejection, its receipt records an 8,703-byte first view, the independent
six-job command-scope oracle, and byte-exact recovery of 5,079,406 bytes.
The bounded receipt/digest diagnostic reports exact matches for those two fields.
That does not validate the command list or the remaining answer fields. The
original failed receipt is preserved without rewriting or normalization.

## Package and artifact provenance

All three jobs report the same 293,434-byte `hugr-lean-0.7.0.tgz`,
SHA256 `4c572d068fc4de221d149e2161e4703cc4d8036d14cbea109962e22943269ce9`.
The product `src` tree is `17876edfd554e8ec2481abb44f0de4c5c628799a`, identical
to product base `a56247e1d105063e1610dc0c579f16b6267206c0`; the packed
`fixtures/gh-actions/SOURCES.md` changed with the selected public source.

All four downloaded archive sizes and SHA256 values were checked against GitHub
metadata. Selected members are copied byte for byte. `manifest.json` hashes this
bounded subset; `github-actions-metadata.json` preserves the four artifact IDs,
digests, timestamps, run/head and all job/step conclusions.
`regression-log-summary.json` retains eight final TAP rows, four bounded failure
rows and three step-transition rows, with job-local coordinates.
Archive ZIPs, full workflow/native logs, private traces, model rollouts,
credentials and raw recovery-store entries are not copied here.
