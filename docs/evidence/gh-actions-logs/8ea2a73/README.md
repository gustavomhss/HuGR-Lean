# 8ea2a73: isolated Codex native accepted-write boundary passed

This snapshot belongs only to candidate
`8ea2a7399a886c325c557a09943a8855354c4416`, tree
`be36ed385381cae353a6a42a3a3d444fccd2c3a0`, and
[isolated run 47879614402, attempt 1](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47879614402/attempts/1).
The workflow and its sole `codex-native` job **succeeded**.
The qualified scope is **native accepted-write boundary only**:
`compact=false`, `modelVisible=false`, and compact support remains
`unqualified_foreground_group_mismatch`.

## Recorded outcomes

| Check | Observed result |
| --- | --- |
| Exact candidate/protocol guard, typecheck, build and package installation | Passed |
| Nonqualifying rejection-observer regression | Nine tests passed; zero failures/skips |
| Real Node 22.17.1 pre-exec pipe preflight | One test passed; zero failures/skips |
| Separate default-sandbox terminal-topology observation | Passed its checks; qualification=false |
| Model/harness process | Exit 0 in 21,457 ms; no timeout |
| Native transcript | Accepted; proofStage=native_transcript_verified |
| Complete native accepted-write checker | passed_native_write_boundary |
| Installed product manifest after execution | Unchanged, 223 dist/package files |

The run used official Codex 0.118.0 and
`nvidia/nemotron-3.5-super-vl:free`. Its recorded prompt SHA-256 is
`4fbd114a5374ce6a3689a96eeaa41694b94dd2c1cfb4557bb1d96c38643f90bd`.
This is one observed conversation after a known-case prompt revision.
It does not measure reliability or establish a causal effect of that revision.

## Accepted conversation and native execution

The verified conversation contains exactly three tool calls: one
`exec_command` opening the prescribed interactive Bash, one `write_stdin`
with the literal gh command plus LF, and one `write_stdin` with exit plus LF.
There were no extra tool calls or empty polls. The normal transcript path
passed; the rejection-only `nativeWriteObservation` field is absent.

After one ordinary activation, the unchanged native argv was:

```sh
gh run view 46908238911 --log --attempt 1 --repo jqlang/jq
```

The installed chain executed native gh once and started no broker. The
foreground admission observation records `foreground_group_mismatch`;
the guard retained the native path. The checker verified zero output from
the installed chain before native exec, native exit zero, interactive-shell
exit zero and a shell that outlived native gh. The installed shim and product
distribution remained unchanged after execution.

Ordinary pipe and redirect controls preserve stdout, stderr and exit status
before/after activation. Successful native exec environments verify that
the provider credential was excluded from tool processes and the GitHub
read credential was preserved; environment values are not uploaded.

## Byte boundary and limits

| Stream in the activated native execution | Accepted-write observation |
| --- | --- |
| stdout | 5,079,086 bytes in 42,670 accepted calls; exact match to separate ordinary controls |
| stderr | 168 bytes in 39 accepted calls; no separate stderr-equality claim |

The stdout SHA-256 is
`fabeff3083b980433c39cfd3e75f8ba580972d4e53fdd40d0fb9939338e872b9`.
These are per-descriptor accepted buffers concatenated in strace
syscall-entry record order. `physicalMergedPTYStreamProved=false`:
this does not establish physical cross-descriptor terminal arrival order,
a merged PTY read stream, global descriptor exclusivity or every PIDFD
protocol detail.

The native tool returned 48,057 bytes of command output with truncation.
A distinct subsequent model response exists, but
`answerEvidenceValidated=false`. Full-log visibility, a measured compact
first view, compact consumption and recovery remain unproved. Tool-bound
records contain no compact heading or recovery footer; broad keyword
counts elsewhere in the transcript are not compact-output evidence.

## Separate topology and separate runs

The official sandbox CLI probe again observed inherited TTY descriptors
without a controlling terminal inside the default bubblewrap sandbox.
Its receipt is byte-identical to b718's topology receipt and retains
`qualification=false`, `unifiedExecExercised=false`, `modelCalled=false`
and `githubCalled=false`. This separate CLI observation does not extend
the qualified native-write scope.

This directory records only the isolated run above. Full regression,
OpenHands and the public named-step holdout were not jobs in this run;
any separate full-workflow results must be recorded independently.
Earlier failed conversations remain in the adjacent checkpoints and are
not reclassified by this success.

## Provenance and retention

All three JSON members are copied byte-for-byte from
[artifact 16087925708](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47879614402/artifacts/16087925708).
The ZIP was 6,773 bytes, SHA-256
`380c1ab60b2bdab26d19788c562c1ae163d982e5a3a9fa3f644f5c1442bd4b5b`,
verified against GitHub metadata. Source endpoints, job/step outcomes and
bounded TAP rows are retained with their provenance.

The package receipt binds this exact candidate/tree/run/attempt and reports
the same 293,434-byte tarball as 5fd/b718, SHA-256
`4c572d068fc4de221d149e2161e4703cc4d8036d14cbea109962e22943269ce9`.
Product src remains `17876edfd554e8ec2481abb44f0de4c5c628799a`.
The tarball is not retained; package equality is CI-reported provenance.
No complete workflow/native log, private trace, model rollout, ZIP archive,
RawStore entry or credential is copied. The checkpoint changes no code,
prompt, workflow, expectation or historical record.
