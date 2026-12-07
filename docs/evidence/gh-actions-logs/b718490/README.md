# b718490: later tool-result frame rejected after an accepted close

This snapshot belongs only to candidate
`b718490d00e92f4bf757d31318a0938e81ec1a80`, tree
`8a23972066b44bae93f8f13bd0b6b90adeebe6d7`, and
[run 47872858929, attempt 1](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47872858929/attempts/1).
Its isolated `codex-native` job and workflow **failed**.
No complete native-write, compact or model-consumption qualification follows.

## Observed result

| Check | Recorded outcome |
| --- | --- |
| Exact reviewed inputs, dependencies, typecheck, build and installation | Passed |
| Real Node 22.17.1 pre-exec pipe preflight | One test passed; zero failures/skips |
| Separate default-sandbox terminal-topology step | Passed its observation checks; qualification=false |
| Model/harness process | Exit 0 in 53,734.8 ms; no timeout |
| Strict native transcript | Rejected: `native tool failed or returned an unknown output frame` |

This run used the reviewed JSON-protocol prompt whose recorded SHA-256 is
`dda7479d5ae7ee75141af922f3d950992329f8b51b1925d3fb6f8f3df9cc353a`.
This is one observation on the known qualification case, not a model-reliability
measurement. No new hypothesis or later adjustment is evidence from this run.

## Actual rejected frame

The diagnostic is bound to the caught parser invocation at zero-based ordinal
**5**, with fixed tool class **other** and input kind **not_applicable**.
The previous accepted call is ordinal **4**, `write_stdin`, input `exit_lf`;
its tool-result frame reports an exited process with code zero.
The command and close input were previously accepted by the transcript guard.

The rejected frame contains 49 characters, no required Output delimiter or
Wall time header, and no recognized running/exited state. Its fixed error
class is `unrecognized`. `other` does not disclose the actual tool name,
namespace, arguments, output text or runtime cause. None is inferred here.
All of this diagnostic remains `qualification=false`; raw values and
content hashes are not uploaded.

The previous accepted exit frame is not the independent native-gh wait-status
or write-boundary proof. `nativeFallback`, `distributionUnchangedAfter`,
`firstView` and `recovery` are absent. The complete proof and final integrity
checks were not reached. This observation does not identify or explain the
rejected frame from the earlier 5fd run.

## Separate terminal-topology observation

The pinned official Codex 0.118.0 sandbox CLI was run under a real inherited
PTY, without a model or GitHub call. Before entering the sandbox, all standard
descriptors were TTYs, a controlling terminal was present and the process
group was foreground. Inside the default bubblewrap sandbox, the inherited
descriptors remained TTYs, but the probe observed no controlling terminal:
opening /dev/tty returned ENXIO and tcgetpgrp returned ENOTTY.
Dimensions were preserved and the sandbox CLI exited zero.

The receipt records `observed_default_sandbox_detachment`,
`unifiedExecExercised=false` and `qualification=false`. It verifies the
pinned binary before/after. The initial child environment excludes
provider/GitHub credential keys; this is not an audit of every descendant
environment or configuration file.
This separate CLI observation neither exercises the model's unified_exec
route nor establishes the cause of its rejected transcript frame.

## Package and retained history

The package receipt reports 293,434 bytes, SHA-256
`4c572d068fc4de221d149e2161e4703cc4d8036d14cbea109962e22943269ce9`,
the same bytes/digest/integrity as 5fd. Product src remains
`17876edfd554e8ec2481abb44f0de4c5c628799a`.
The tarball itself is not included; this is CI-reported package provenance.
OpenHands, the named-step holdout and the full acceptance suite were not run.

`PR-193-description.md` preserves the **entire, unmodified** PR #193 body
retrieved at 2026-12-07 17:05:13 UTC, before its planned replacement.
At retrieval, the PR was open/draft/unmerged, head 5fd, and its API
updated_at was 2026-12-07T16:19:09Z. The copy includes its historical sections
and is not rewritten as a description of b718. Its exact UTF-8 byte count,
SHA-256, source endpoint and PR identity are in the metadata and manifest.

[Artifact 16084765226](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47872858929/artifacts/16084765226)
is 4,488 bytes, ZIP SHA-256
`2d9d8a5b2b2e4fc49ce5a341ba8eb808dd1310d4ccc3b26638a241dd6c01416e`.
Its metadata, digest and all three retained JSON members were verified;
the members are copied byte-for-byte. The log summary preserves only bounded
preflight and failed-job rows with original coordinates.

No ZIP, complete workflow log, raw native log, private trace, rollout,
RawStore entry or credential is retained. This checkpoint changes no product,
prompt, workflow, expectation or proof requirement.
