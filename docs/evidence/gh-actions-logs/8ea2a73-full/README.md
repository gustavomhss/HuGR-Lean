# 8ea2a73 full matrix: native Codex boundary passed; qualification failed

This historical snapshot belongs only to candidate
`8ea2a7399a886c325c557a09943a8855354c4416`, tree
`be36ed385381cae353a6a42a3a3d444fccd2c3a0`, and
[full matrix run 47880470839, attempt 1](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47880470839/attempts/1).
It is separate from [the isolated Codex run](../8ea2a73/README.md).
The final workflow conclusion is **failure**: acceptance and OpenHands failed;
Codex passed only its declared native-write boundary. This run does not qualify
the candidate for release. The draft remains unmerged.

## Recorded outcomes

| Gate | Observed result |
| --- | --- |
| Full regression | 2,504 passed; zero failed, skipped, cancelled or todo |
| Readiness and handled-signal regressions | Passed, including the malformed-native-exit regression |
| Structure and installed package smoke | Executed and passed; smoke is partial proof, releaseComplete=false |
| Preservation mutations | 14 killed; red exit 1, restored green exit 0, exact source restoration |
| Process, session and handled-signal gates | Passed: 44 process checks, 37 session checks and eight signal cases |
| Public-baseline collection, step 9 | Failed fetching lean-large jobs: HTTP 502 |
| Named public holdout, step 10 | Failed; 4,551 native rows have UNKNOWN STEP |
| Installed Bash/Zsh, step 14 | Failed reading absent cli-mixed.log; zero completed cases recorded |
| OpenCode | passed_native_boundary; ordinary non-PTY compact support remains unqualified |
| Codex real pre-exec pipe preflight | One passed; zero failures, skips or cancellations |
| Codex | passed_native_write_boundary; compact=false, modelVisible=false |
| OpenHands | Failed at model_answer |

The passing regression and mutation results do not override the failed gates.
The mutation receipt records 14 killed mutations, red exit 1, restored green
exit 0, and original/restored SHA-256 equality. Each original digest also matches
the corresponding file in the exact candidate. Structure checked 340 code files
and five modules. The four curl-regression controls also passed.

## Acceptance failures

The public collector stopped at `lean-large` when GitHub's jobs endpoint for
run `47533390872` returned HTTP 502. The capture sequence processes SciPy
first and lean-large before cli-mixed; `cli-mixed.log` was not generated.
The installed Bash/Zsh gate subsequently raised `FileNotFoundError` reading
that file. Its `cases: []` means no completed cases were recorded, not that no
native command was executed. It supplies no 19-case qualification for this run.

The public receipt therefore contains only the earlier SciPy sample. The
separate gh-bench check and OpenCode job-specific capture passed, but neither
fills the interrupted public collector's missing inputs. The Vite named-step
failure below is recorded separately; these logs do not establish its cause.

## Public source availability

The unchanged named expectation still identifies
[Vite run 47846054340, attempt 1](https://github.com/vitejs/vite/actions/runs/47846054340/attempts/1),
head `2015c1c0a7aac756bb3b7f2d7c243bfb3e52b702`.
Its SHA-256 remains
`9069e6be3a29c98b4bd759f5a42b1c39528a77522887b6fa6d6333b70b13dc2a`.

Capture began at 17:35:56.535 UTC on 2026-12-07. Native gh exited zero and
returned 1,244,222 bytes, SHA-256
`b4e7bf9fc030d0ca271e24c106005da1001777ab24027b005c134949a4809101`.
This is below the unchanged 16 MiB source limit, but every one of the 4,551
native rows uses `UNKNOWN STEP`. The strict gate rejected the source with
`capture lacks the expected native named-step failure`.
The retained 11,347-byte Lean first screen is not a passing named-step proof;
the source oracle did not pass and no named recovery qualification followed.

The cache inventory declares 18 ZIP entries: nine job-shaped filenames, zero
step-shaped filenames and nine other entries. This is bounded central-directory
metadata. Payloads were not extracted or CRC-verified by that diagnostic,
API matching was not performed, and the cause of the missing native labels
remains undetermined. Metadata labels were not substituted into native output.
The earlier positive capture in the 5fd checkpoint remains specific to that run.

The public-baseline receipt retains one SciPy sample: 1,379,474 original bytes,
a 5,864-byte view and a byte-exact RawStore recovery. It reports
`pending-native-label` and preserves `UNKNOWN STEP`; the API step name
`Test` does not qualify a native named-step capture. The later HTTP 502 prevented the public collector
from reaching its remaining samples.

## OpenCode scope

OpenCode 1.18.17 with `opencode/big-pickle` passed its ordinary native boundary:
one activation chain and one native execution, with 19,565 byte-exact native
and tool-output bytes. Pipe/redirection controls also matched, and a distinct
subsequent answer reproduced the job, `UNKNOWN STEP` and runner version.
This ordinary non-PTY route stays native; it is not compact-output qualification.

## Codex scope

The matrix Codex job passed `passed_native_write_boundary`.
The transcript contains three exact calls: opening Bash, submitting the native
gh command and closing the shell with `exit\n`. One native gh execution,
zero brokers, zero pre-native output from the installed exec chain, and native
and shell exit status zero passed the checker. The shell outlived gh.

The native accepted stdout buffers total 5,079,086 bytes, SHA-256
`fabeff3083b980433c39cfd3e75f8ba580972d4e53fdd40d0fb9939338e872b9`,
equal to the separate ordinary-pipe and redirection controls. The 168 stderr
bytes are observed native accepted buffers without a separate stderr equality
claim. Per-FD buffers are concatenated in strace syscall-entry record order;
physical merged-PTY ordering and global host FD exclusivity are not proved.

The model process exited zero after 22,770.4 ms without timeout.
`inference.proofStage` remains `native_transcript_verified`.
The final receipt includes a qualified `nativeFallback` and
`distributionUnchangedAfter=true`; the rejection-only
`nativeWriteObservation` is absent.

The tool output was truncated to 48,057 observed bytes. A subsequent 1,099-byte
answer is bound to the transcript, but its source evidence was not validated.
Compact consumption, model-visible full-log delivery, recovery and first-view
measurement remain unproved. Broad keyword counts elsewhere in the transcript
do not establish compact output in the tool result.

The matrix repeated the real ps/libuv preflight, with one passed test and no
skips. It did not repeat the separate topology preflight or the additional
isolated-workflow guard. No topology artifact from the isolated run is copied
or attributed to this matrix.

## OpenHands scope

OpenHands exited zero after 35,000.8 ms, then failed at `model_answer`:
`model result does not match independently verified source evidence`.
Six native events and two successful completions contain one terminal action,
one finish action and no AgentError event. The receipt and original digest
fields exactly matched their expected values, but the complete answer did not.

Before rejection, the independent source oracle verified 38 rendered rows,
26 excerpts and six jobs. Recovery matched all 5,079,423 original bytes,
SHA-256 `c8fa8c40155ecc8a45d6ba11a5c8fcb1c4978048eecb93059999f77c13530c7b`.
The first view measured 8,703 bytes / 116 lines, SHA-256
`4450bc1f9d74a3e57eb4b6c757ca255703995eabd5a64770839a5f403c803768`.

These successful subproofs do not override the answer rejection. The artifact
does not contain the model answer or first-view text, so it does not identify
the wrong field or job. Final distribution and host file-manifest
integrity checks were not reached. There is no completed compact-consumption
qualification for this matrix.

The prompt remains
`d644bdbd56cd70af2b795b1eedc7a991d13264da494151b8a5ffb337fb61c19d`,
the same prompt used by the successful historical 5fd run. That earlier success
is not transferred to this run. The pre-model host inventory also differs;
the receipts do not establish a cause for that difference or for this answer.

## Integrity and retention

All three job package-provenance files are byte-identical and identify this exact
candidate, tree, run and attempt. Their tarball identity matches 5fd:
293,434 bytes, SHA-256
`4c572d068fc4de221d149e2161e4703cc4d8036d14cbea109962e22943269ce9`.
The product src tree remains `17876edfd554e8ec2481abb44f0de4c5c628799a`.

All five artifact ZIP digests and sizes match the GitHub API. All 19 final
acceptance members are retained byte-for-byte. All nine early-holdout members
match their final counterparts. The empty native receipt also matches the
separate native-diagnostic artifact; a single copy is retained with all three
origins recorded. The two Codex and three OpenHands members are byte-exact.
`manifest.json` records file sizes, hashes and artifact-member provenance.

Complete raw logs, private traces, rollouts, ZIP archives, credentials and
RawStore entries are not retained. Bounded public first screens may be included;
none establishes a passing gate by its presence alone.
