# c87c89f: acceptance passed; Codex and OpenHands remained failed

This historical snapshot belongs only to candidate
`c87c89ffb16d915337653575becadae1c1be6187`, tree
`3ca2aca80869ff928fe9125df2c1af5a1c7b989c`, and
[Actions run 47834449336, attempt 1](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47834449336/attempts/1).
The workflow conclusion is **failure**. Its acceptance job passed; its two
model-harness jobs failed. This is not a complete green qualification.

## Recorded outcomes

| Gate | Observed result | Evidence |
| --- | --- | --- |
| Typecheck, build, exact-candidate pack/install | Passed | `github-actions-metadata.json`, `acceptance/package-provenance.json` |
| Full regression and installed package checks | 2,445 passed; 0 failed; 0 skipped | `regression-log-summary.json`, acceptance step 19 |
| Evidence-preservation mutations | 14 killed; original file hashes restored; green reruns | `acceptance/mutation-preservation.json` |
| Installed native cases | 19 cases, each status 0 and byte exact | `acceptance/native-terminal-measurements.json` |
| Public native named-step holdout | Passed in pure-view and installed Bash gates | `acceptance/named-holdout-measurements.json`, installed receipt |
| Process, session, descendant and handled-signal preservation | Acceptance steps 11–14 passed | Corresponding bounded proof JSON files |
| OpenCode ordinary native route | `passed_native_boundary`; compact support remains pending | `acceptance/opencode-native-receipt.json` |
| Codex native harness | **Failed** at the existing foreground probe write guard | `codex/codex-native-receipt.json` |
| OpenHands native harness | **Failed** at model-answer receipt/digest validation | `openhands/openhands-native-receipt.json` |

## Public named-step result

The source is [Vite run 47825827263, attempt 1](https://github.com/vitejs/vite/actions/runs/47825827263/attempts/1),
head `2b88f0c5c82699e8d600a6b39d5cd8bebe49d2d8`.
The independently verified pair is Windows Node 26 failure and Ubuntu Node 26
success under native `Test serve (bundled dev)`, step 13. The pure-view capture
started at `2026-12-07T13:48:58.582Z`, 2,591,582 ms after source completion.

The pure capture is 1,248,217 bytes; its 11,239-byte view displays the exact
failure at original L1265 and the sibling aggregate at original L4364.
Neither source row is inside the first 16,384 native bytes. Both are displayed
in the compact first view. Recovery is byte exact.

The separate installed Bash observation is 1,248,435 bytes, including its
observed PTY boundary, and produces an 11,519-byte first view. It independently
verifies the same named pair and byte-exact recovery. These two captures retain
their own hashes; their original streams are not asserted identical.

The Ubuntu aggregate does not establish whether the individually failing Windows
test passed or was skipped. Visibility and source offsets are measured; human
reading speed is not. A later source selection or candidate requires its own gate.

## Preserve the two model failures

Codex reports exactly `foreground probe write has no supported bound descriptor`.
Its native transcript reached `native_transcript_verified`, but the write proof
did not qualify. The receipt retains the pre-model infocmp filesystem anchor and
bounded admission/progress observations. It does not qualify compact delivery,
native accepted writes, full model-visible output or recovery for this run.

OpenHands reports exactly `model did not reproduce the fresh observed receipt and digest`
at `model_answer`. Before that rejection, its receipt records an 8,703-byte first
view, the independent six-job command-scope oracle, and byte-exact recovery of
5,079,406 bytes. Those completed observations do not turn the failed final
model answer into a qualified run. The original receipt remains unchanged.

## Package and artifact provenance

All three jobs report the same 293,142-byte `hugr-lean-0.7.0.tgz`,
SHA256 `bf4ac4f0931d59650321c9f1f4da882371904e4e28010f82e5d8fbf4938eb93f`.
The copies retained here are byte-identical to members of the downloaded
acceptance, Codex and OpenHands archives; each archive's size and SHA256 were
checked against GitHub artifact metadata. The earlier holdout artifact is
listed as metadata only, not independently re-downloaded for this snapshot.

`manifest.json` hashes this selected bounded subset and its generated provenance.
`github-actions-metadata.json` preserves job conclusions, step conclusions,
artifact IDs, digests and timestamps. `regression-log-summary.json` retains only
the eight final test-runner summary rows, with job-local log coordinates.
Archive ZIPs, full workflow/native logs, private traces, model rollouts,
credentials and raw recovery-store entries are not copied into this directory.
