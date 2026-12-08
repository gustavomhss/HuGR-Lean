# b30b0cc: isolated Codex diagnostic rejected an extra shell option

This snapshot belongs only to candidate
`b30b0cc084cea43e04401ec1db3cb5fcfa111d1c`, tree
`d64a32f4669796ee75d2a82751207324cec34f21`, and
[run 47862846197, attempt 1](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47862846197/attempts/1).
The isolated workflow and its only job, `codex-native`, **failed**.
This is a negative diagnostic observation, not a qualified native boundary.

## Observed result

| Check | Recorded outcome |
| --- | --- |
| Exact checkout and unchanged 5fd inputs | Passed the workflow guard |
| Dependencies, typecheck, build and package installation | Passed |
| Real Node 22.17.1 pre-exec pipe preflight | One test passed, zero failures/skips |
| Model/harness process | Exit 0 in 43,520.5 ms; no timeout |
| Strict native transcript | Rejected: `model changed native shell options` |
| Complete native-write, compact and model-consumption proof | Not reached or qualified |

The failure diagnostic identifies ordinal **0**, the first `exec_command`.
Its fixed presence flags report `login: true`: **the key was present**.
They do not expose the option's value, type or effect; this is not a claim
that the model requested the Boolean value `true` or that a login shell ran.
The other six catalogued optional keys were absent, and the unknown-key
count was zero. The diagnostic remains `qualification=false`,
`rawValuesUploaded=false` and `contentHashesUploaded=false`.
The unchanged prompt already explicitly prohibited `login`, shell/workdir,
permissions and other options. The observed key presence violates that protocol.

The retained rollout inventory records one `exec_command`, four
`write_stdin` calls, one command input, two empty polls and one exit input.
These counts are diagnostic inventory, not an accepted native conversation.
The live-event inventory has zero `turn.failed` and `error` events; the
harness completed successfully without a recorded provider quota failure.
Broad authentication/rate-limit/credit keyword classifications do not establish
a provider error. Provider HTTP traffic was not independently captured.

## What this does not resolve

The previous 5fd run rejected `native tool failed or returned an unknown
output frame`. This new run stopped at the first call's shell-option guard.
`nativeToolFrameDiagnostic` is absent because that failure handler was not
reached. This run therefore does **not** identify the offending frame,
ordinal, session state or cause of the earlier 5fd rejection. It also does
not establish that every later frame in this run was valid.

`distributionUnchangedAfter` is absent. The final native-write and
after-execution integrity checks were not reached; a preflight success,
before-execution inventory or zero harness exit cannot substitute for them.
No compact first screen was retained and no compact or model-visible
qualification is claimed. The prompt, model, timeouts, argv and proof guards
were preserved; no acceptance rule was relaxed for this observation.

Only Codex ran. OpenHands, the public named-step capture and the full
acceptance suite were not rerun. Their successful 5fd observations remain
historical evidence for that candidate. This single failed conversation does
not measure model reliability or establish a general provider limitation.

## Package identity and retention

The package-provenance receipt binds this candidate/tree/run/attempt.
It reports the same tarball bytes, digest and integrity as 5fd:
**293,434 bytes**, SHA-256
`4c572d068fc4de221d149e2161e4703cc4d8036d14cbea109962e22943269ce9`.
Product `src` remains `17876edfd554e8ec2481abb44f0de4c5c628799a`.
The tarball itself is not retained here; package equality is CI-reported
provenance, not a local rehash of an absent tarball.

[Artifact 16078338656](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47862846197/artifacts/16078338656)
is 3,501 bytes, ZIP SHA-256
`24e21f9e27b12172d00026da08fdb7166066795d9142e5af17ff20d3e771b62f`.
Its size and hash were checked against GitHub metadata. Both retained members,
the native receipt and package provenance, are copied byte-for-byte.
The metadata and bounded log summary record their source endpoints and lines.

No ZIP archive, complete log, private trace, rollout, RawStore entry or
credential is included. This evidence checkpoint changes no source,
workflow, expectation or proof requirement.
