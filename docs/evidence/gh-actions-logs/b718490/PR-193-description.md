## Isolated Codex diagnosis: b30b0cc — failure retained

The delivery head of this draft remains **5fd4876f2c1ebc279f1711f288cb74696d9dd135**. The isolated diagnostic branch is **codex/lean-codex-transcript-diagnostic**, commit **b30b0cc084cea43e04401ec1db3cb5fcfa111d1c**, tree **d64a32f4669796ee75d2a82751207324cec34f21**. Its single [Actions run 47862846197, attempt 1](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47862846197) finished **failure** on 2026-12-07 at 16:10 UTC. This is not a new full-matrix qualification.

The diagnostic adds a bounded, traceback-bound record for the previously observed unknown native-output frame. The product, package inputs, jq case, prompt, model, parser and acceptance checks remain unchanged from 5fd; the CI guard passed. The package remains **293,434 bytes**, SHA-256 **4c572d068fc4de221d149e2161e4703cc4d8036d14cbea109962e22943269ce9**. The real Linux pre-exec pipe preflight passed **1/1, zero skips**; typecheck and build passed.

This invocation stopped at a **different, earlier transcript rejection**: `model changed native shell options`. The existing bounded structure diagnostic attributes it to **call ordinal 0 / exec_command**: the optional **login key is present**, the other six known optional keys are absent, and the unknown-key count is zero. The published diagnostic does not retain the value of login; presence does not establish login=true or login=false. The initial output frame passed the parser before this key check, but the subsequent frames did not receive transcript validation. The new `nativeToolFrameDiagnostic` is therefore absent and **does not explain the earlier 5fd frame failure**.

The native CLI/model invocation completed with exit code **0** in **43,520.5 ms**, without timeout; the smoke and job still correctly failed. The configured provider was **OpenRouter / nvidia/nemotron-3.5-super-vl:free**, not a ChatGPT/Codex-subscription model. Regex class matches such as authentication/rate_limit/credit remain diagnostics and are not provider-failure findings. Pipe and redirection controls remained byte-exact; diagnostic admission observed foreground_group_mismatch. **Complete native-write proof and post-execution distribution integrity were not reached. Codex remains unqualified.** No additional model retry was made after this result.

Local focused validation of the diagnostic: **43 passed, 0 failed, 1 known local ptrace skip**; all **8 new tests** passed, and **8/8 mutants** were detected by assertions, followed by byte-exact restoration. Independent review approved the diagnostic and isolated workflow. The **2,479-test acceptance pass and OpenHands pass below belong to 5fd**, and were not rerun in this isolated job.

Bounded evidence is committed in the [b30b0cc checkpoint](https://github.com/gustavomhss/HuGR-Lean/tree/740d61995ca0316b74ba4dc5800967ac31bccb9c/docs/evidence/gh-actions-logs/b30b0cc) on the evidence-only branch `codex/lean-codex-diagnostic-evidence`. Its six files retain the two exact artifact members and a five-entry manifest (22,314 bytes excluding the manifest), SHA-256 **fc0510f6e6be6307d7060a435626248a6ec855b15a85e3fa538fa85c6c6f972f**. The [5fd checkpoint](https://github.com/gustavomhss/HuGR-Lean/tree/740d61995ca0316b74ba4dc5800967ac31bccb9c/docs/evidence/gh-actions-logs/5fd4876) is also retained. No raw traces, model rollouts or full logs are published.

Draft status is preserved; no merge, tag or release.

---

## Current recovered candidate: 5fd4876 — acceptance and OpenHands passed; Codex remains unqualified

**Draft only. No merge, tag, or release.** Current head: `5fd4876f2c1ebc279f1711f288cb74696d9dd135`, tree `3e013d8301af06e72a6e527fcbe70d7a42cd04de`.

[Run 47854253166, attempt 1](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47854253166) is complete. **Overall CI is failed because the Codex job failed.** Acceptance and OpenHands passed at this exact head; successful subproofs do not override the Codex rejection.

| Gate | Observed result at this head |
| --- | --- |
| Full regression, structure and installed package smoke | **Passed: 2,479 tests, zero failures/skips/cancellations**; structure checked 337 code files / five modules; package smoke completed successfully |
| Readiness regression and existing handled-signal group | **Passed on the hosted runner**, including the previously failing malformed-native-exit subtest |
| Evidence-preservation mutations | **14/14 killed**; each original hash restored byte-exactly, all restored checks green |
| Genuine public named-step holdout | **Passed**, both pure-view and installed Bash gates |
| Installed Bash/Zsh suite | **19/19 cases passed**, byte-exact: 11 compact recovery cases, four pipe/redirect controls and four passthrough controls |
| Controlled process/session/signal steps | **Passed**; their scope remains separate from native-gh/model compatibility |
| Existing OpenCode native route | **Passed native boundary** with `opencode/big-pickle`; ordinary non-PTY route stays native, compact support remains unqualified |
| Real Linux pre-exec pipe preflight | **Passed: one test, zero failures/skips**, Node 22.17.1/libuv 1.51.0 and real strace |
| OpenHands native harness | **passed_compact_native_harness**, `proofStage=complete`; strict six-job answer, exact recovery and final integrity checks passed |
| Codex native harness | **Failed at native_transcript**: `native tool failed or returned an unknown output frame`; complete native-write proof was not reached |

The package-smoke result is its declared partial installed-package proof, not a completed release qualification.

### Correction and preserved history

The controlled signal producer previously made `ready.json` visible before its direct write was complete. Its observer could read an empty file, as captured in the failed d875 run. It now writes an exclusive temporary file in the same directory, closes the complete JSON record, and publishes it by atomic replacement. The observer keeps its strict parse and all signal/status/byte assertions.

A test using the real producer and pipe barriers reproduced the old empty-file window deterministically. It now passes while verifying a real SIGTERM, unchanged argv, ordered readiness/handler/exit observations and exit zero. Independent reviews also exercised failure cleanup. The old direct-publication mutant was rejected and restored.

Bounded diagnostics were added only after the two existing extra-options / command-array errors. They publish fixed key-presence flags or JSON types/counts/equality, without private names, values, command text or content hashes, and then rethrow the same failure. The proof modules, prompts, model, timeouts and acceptance criteria remain unchanged from d875. All seven diagnostic mutants were detected and restored. Local integrated checks passed 73 tests with two explicit environment skips; the hosted suite above completed without skips.

The [d8754ae checkpoint](https://github.com/gustavomhss/HuGR-Lean/tree/5fd4876f2c1ebc279f1711f288cb74696d9dd135/docs/evidence/gh-actions-logs/d8754ae) preserves all three failed jobs, the 2,469/2,471 regression result, readiness exception, both model rejections and bounded positive subproofs. Its 21 copied artifact members and 24 manifest entries were verified byte-for-byte. No failed observation was converted into a pass.

### Public named-step and installed evidence

The selected source remains [Vite run 47846054340, attempt 1](https://github.com/vitejs/vite/actions/runs/47846054340/attempts/1), head `2015c1c0a7aac756bb3b7f2d7c243bfb3e52b702`, pinned before rendering. Windows Node 26 job `146722171993` and Ubuntu Node 26 job `146722172104` both use native step **Test serve (bundled dev)** and `pnpm run test-serve-bundled`.

| Boundary | Original bytes → view bytes | Original/recovered SHA-256 |
| --- | ---: | --- |
| Separate native stdout / pure view | 1,259,000 → 11,281 | `c5ec2b188c9b3d4710d12aa193d70b3cf80aa31f86bc576f1287164824544216` |
| Installed Bash, same-invocation PTY reads | 1,259,235 → 11,523 | `f8ab0adf5b98862b1d47db422405ca742d6b7f37e057c3af870f53c8257c5ac9` |

The pure view is 5,005 tokens versus 744,405 original tokens using `@dqbd/tiktoken@1.0.22 o200k_base`, not provider billing counts. The Windows timeout at **L1279** and Ubuntu aggregate at **L1914** are outside the first native 16 KiB and inside the compact first view. These are global original coordinates; this does not prove that the individual failed Windows test passed on Ubuntu or measure human reading speed.

The new capture began at 15:28:37.584 UTC, 2,172,584 ms after source completion. Native step availability has no guaranteed lifetime. The installed original includes its 235-byte native progress prefix and is recovered exactly. All 19 installed cases have observable command status zero; the PTY-read observer explicitly leaves native wait status unattributed. These cases do not establish live picker selection, nonzero-exit coverage or 19 model-consumption proofs.

### OpenHands: completed proof and scope

The qualified route is **OpenHands CLI 1.16.0 / SDK 1.21.0, Linux LocalWorkspace, native TerminalTool with its normal tmux backend**, using `nvidia/nemotron-3.5-super-vl:free`. One literal command and one activation produced a view consumed by a later actual inference. The response returned both complete script commands and all six exact job labels, original lines and PASS/FAIL bodies. It preserved **UNKNOWN STEP**; this common-script comparison is separate from the native named-step holdout.

- Original and byte-exact recovery: **5,079,389 bytes**, SHA-256 `b6b59bd18dc4b26387e755a906adb41119d05612d2639ad06b0384c74a1f3d7c`.
- First view: **8,703 bytes / 116 lines**, SHA-256 `7a19b4e8215fa7489904b1f4b6275df2550c209c01944a9ecb65db1e15daf6bd`. Removing only its final LF reproduces the native tool's 8,702-byte observation.
- Six native events, two completions, one TerminalAction and one FinishAction; no AgentError.
- The installed 223-file distribution and 28,857-file harness installation manifest remained unchanged after the run. Raw directory/file modes were 0700/0600.
- Prompt SHA-256: `d644bdbd56cd70af2b795b1eedc7a991d13264da494151b8a5ffb337fb61c19d`, identical to d875.

This is one observed success on a known case with a previously revised prompt. The same prompt failed on d875; the added diagnostics did not alter acceptance or demonstrate a causal improvement in model reliability. No untouched-holdout or general reliability claim follows. Consumption is bound through native SDK logs, not independently captured provider HTTP traffic. Three native skills are hashed but not source-pinned, and dependencies were inventoried without a repository-wide lock. This artifact does not audit every possible source of native model context.

### Codex: remaining blocker

The harness exited zero in approximately 44.3 seconds, and the real pipe preflight passed. The strict transcript nevertheless rejected a tool result because its expected `Output:` separator and/or `Wall time` header was absent. The receipt does not identify the failing result's ordinal or raw frame. A zero harness exit does not substitute for the rejected transcript or complete native-write proof.

The inventory contains one `exec_command`, five `write_stdin` calls, one command input, two empty polls and **two exit inputs**. The two closes violate the single-close protocol, but do not identify which output caused this rejection. Parsing the result frame occurs before command/options/session guards in each iteration; absence of the new extra-options diagnostic does not prove that the first call's options were valid.

Neither compact support nor the complete native-write boundary is qualified for Codex. A valid native conversation followed by the complete independent write/exit/integrity proof is still required. The retained receipt does not justify guessing a replacement output grammar, relaxing the parser or inferring a completed native boundary.

### Package and current artifacts

Product `src` remains `17876edfd554e8ec2481abb44f0de4c5c628799a`, unchanged from d875/c87/a562. All three current package-provenance files are byte-identical: **293,434 bytes**, tarball SHA-256 `4c572d068fc4de221d149e2161e4703cc4d8036d14cbea109962e22943269ce9`. The current source/tree/run/attempt identities are recorded in those receipts.

All four ZIP sizes and hashes were verified. The final acceptance archive's 51 extracted members match its ZIP; all 21 early-holdout members match their final counterparts.

- [Acceptance](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47854253166/artifacts/16075902728): 122,461 bytes; `bfe963292e1b0cb18e64c90e4a9b3b2bf0a6aeea1f3937a70e1e3e144f908299`.
- [Early public holdout](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47854253166/artifacts/16074113639): 52,572 bytes; `36659d0362b493a41a65cceb857bc282ebcf593480c3d62613e0b59eb1b9ddfb`.
- [OpenHands complete proof](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47854253166/artifacts/16075685898): 11,888 bytes; `5720d9a2a0c4b1d469596ba2a01e3f032e9473a7f8623a5e2527ea69fcf2e019`.
- [Codex rejection](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47854253166/artifacts/16075526828): 3,340 bytes; `9310a669205bc1cd41d3ea15428717cabb57910c1d08439e29cee05584f60186`.

Only bounded receipts/views are published. Complete captures, RawStore entries, private traces, model rollouts and credentials remain excluded.

<details>
<summary>Historical record through d8754ae; not the current head</summary>

## Current recovered candidate: d8754ae — qualification incomplete

**Draft only. No merge, tag, or release.** Current head: `d8754ae452f54aa29b1a4db4570fa9d71c596d1c`, tree `1e1ef32b2cfa460f8df7eb52a99563b1bd40423f`.

[Run 47848849332, attempt 1](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47848849332) is complete. All three jobs are failed; the successful subproofs below do not override those failures. Earlier results are retained separately as history.

| Gate | Observed result at this head |
| --- | --- |
| Typecheck, build and exact package installation | **Passed** in all three jobs |
| Full regression | **Failed**: 2,471 tests, 2,469 passes, 2 failed TAP records (one subtest and its parent), zero skips/cancellations. The failed subtest read an incomplete `ready.json` from the controlled signal producer. Structure/package-smoke commands after the failed test command were not reached. |
| Evidence-preservation mutations | **14/14 killed**, original source restored byte-exactly, all restored checks green |
| Genuine public named-step holdout | **Passed** from native `gh` rows, with independently pinned job/step provenance |
| Installed Bash/Zsh suite | **19/19 cases passed**, byte-exact: 11 compact cases, 4 pipe/redirect controls, 4 passthrough controls |
| Controlled process/session/signal steps | **Passed** as separate installed checks; the later full-suite readiness failure remains recorded |
| Existing OpenCode native route | **Passed native boundary** with Big Pickle; ordinary non-PTY route remains native, compact coverage unqualified |
| Real Linux pre-exec pipe preflight | **Passed: 1 test, zero failures/skips**, using Node 22.17.1/libuv 1.51.0 and real strace |
| Codex native harness | **Failed at native_transcript**: `model changed native shell options`; the complete native-write proof was not reached |
| OpenHands native harness | **Failed at model_answer**: `model changed the common command anchor`; job-label grading and final-integrity qualification were not reached |

### What changed

The product `src` tree remains `17876edfd554e8ec2481abb44f0de4c5c628799a`, identical to `c87c89f` and `a56247e`; package metadata and build script are unchanged. This candidate adds a narrowly scoped Node/libuv pre-exec pipe proof, bounded failure diagnostics, prompt protocol/heading clarification, focused tests, preserved historical evidence and a freshly pinned public named-step source.

The pre-exec proof verifies one fresh CLOEXEC pipe, its exact public libuv seed byte, descriptor lifecycle and observed references before `ps` exec. It rejects aliases, replacement destinations, unknown descriptor results, other I/O and observed external references. The hosted real-process preflight passed. This does **not** qualify the Codex run: transcript verification stopped before the complete write-boundary verifier.

The packaged `SOURCES.md` changed, so the new tarball is **293,434 bytes**, SHA-256 `4c572d068fc4de221d149e2161e4703cc4d8036d14cbea109962e22943269ce9`. Acceptance, Codex and OpenHands package-provenance receipts match byte-for-byte. The unchanged installed runtime manifest observed before both model executions has 223 files and SHA-256 `2e31ef3d854b8b8a1d7a1e72c67335a371ff8ec7ef134342bc38834c84264f6a`; no successful after-run integrity claim is inferred from the failed model jobs.

### Public named-step evidence

The source was pinned before rendering: [Vite run 47846054340, attempt 1](https://github.com/vitejs/vite/actions/runs/47846054340/attempts/1), head `2015c1c0a7aac756bb3b7f2d7c243bfb3e52b702`. Both selected jobs use native step **Test serve (bundled dev)** and the same command `pnpm run test-serve-bundled`.

| Boundary | Original bytes → view bytes | Original/recovered SHA-256 |
| --- | ---: | --- |
| Separate native stdout / pure view | 1,259,000 → 11,281 | `c5ec2b188c9b3d4710d12aa193d70b3cf80aa31f86bc576f1287164824544216` |
| Installed Bash, same-invocation PTY reads | 1,259,235 → 11,523 | `f8ab0adf5b98862b1d47db422405ca742d6b7f37e057c3af870f53c8257c5ac9` |

The pure view is 5,005 tokens versus 744,405 original tokens using `@dqbd/tiktoken@1.0.22 o200k_base`; these are not provider billing counts. The Windows Node 26 timeout is at **L1279**, and the Ubuntu Node 26 test aggregate is at **L1914**. Both lie outside the first native 16 KiB and are displayed inside the compact first view. This proves source visibility, not human reading-time gains or that the individual failed Windows test passed on Ubuntu.

Capture began at 15:02:29.993 UTC, 604,993 ms after source completion. No fixed lifetime of native named-step availability is claimed. The installed source includes 235 bytes of original PTY progress controls with no additional LF; original/recovered bytes match exactly. All 19 installed cases have observable command status zero. Native wait status remains explicitly unattributed by that read-boundary observer; nonzero-exit behavior and live picker selection are not established by these 19 cases.

### Remaining failures and next work

1. **Regression readiness race:** the producer publishes `ready.json` with a direct write while the observer uses existence as readiness. The captured failure is JSONDecodeError at the first character. A correction is being prepared with a deterministic reproduction of the publication window, while preserving the signal/status/byte assertions.
2. **Codex transcript:** the first call passed the exact Bash command and `tty=true` checks but included one or more keys outside `cmd, tty, yield_time_ms, max_output_tokens`. The receipt does not identify those keys or values; no specific extra option is inferred. The guard stays mandatory, and neither compact support nor native-write qualification is claimed.
3. **OpenHands answer:** native transcript, provider consumption, independent six-job oracle, 5,079,406-byte exact recovery, and receipt/digest equality passed. The returned `commands` field differed from the exact expected array. Its unpublished contents cannot distinguish type, order, missing/extra items or changed values. Label comparison was not reached, so this run does not establish that the fictional heading example corrected the earlier label issue.

The OpenHands prompt SHA is `d644bdbd56cd70af2b795b1eedc7a991d13264da494151b8a5ffb337fb61c19d`. Prompt revisions concern this known qualification case; they do not establish untouched-holdout model reliability. No answer normalization, supplied gold labels, model replacement or relaxed grader is used. Follow-up diagnostics will expose only bounded structural categories, not raw model arguments or answers.

### Current artifacts

All four ZIP sizes, SHA-256 values and extracted members were independently verified.

- [Acceptance](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47848849332/artifacts/16073264780): 122,560 bytes; `a17b43a6ed1881f94ef3b7bbdc67705d168f33e05fb6ed1365308aa315639b24`.
- [Early named holdout](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47848849332/artifacts/16073173100): 52,657 bytes; `abe2ab088f149cf6ee111c2df58717f7166f891a60de6919c8e11c873c03c6b0`.
- [Codex rejection](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47848849332/artifacts/16073615419): 3,327 bytes; `17873d0e6d38e021272c58e38199e6795a5a7a63de144ff692af5aaa2ea86772`.
- [OpenHands rejection](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47848849332/artifacts/16073140895): 8,221 bytes; `54e7ad0ac114bd9c7a53645480f9c4377b2d7297badac4fb3f8d94c3d34931e3`.

Only bounded receipts/views are published. Complete captures, RawStore entries, private traces and credentials remain excluded.

<details>
<summary>Historical record through c87c89f; not the current head</summary>

## Current recovered candidate: c87c89f — acceptance passed; native-model gates remain blocked

**Draft only. No merge, tag, or release.** Current head: `c87c89ffb16d915337653575becadae1c1be6187`, tree `3ca2aca80869ff928fe9125df2c1af5a1c7b989c`.

[Run 47834449336, attempt 1](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47834449336) completed with the following results. The earlier candidate results below are historical and are not substituted for this head.

| Gate | Current result |
| --- | --- |
| Acceptance | **Passed**: 2,445 tests, zero failures/skips/cancellations; structure, package checks, all 14 preservation mutants killed and exact restoration |
| Genuine public named-step holdout | **Passed** from native `gh` rows, independently of API labels |
| Installed Bash/Zsh suite | **19/19 cases passed**, byte-exact; 11 compact cases, 4 pipe/redirect controls, 4 passthrough controls |
| Existing OpenCode native route | **Passed native boundary** with Big Pickle; ordinary non-PTY route remains native and compact coverage is unqualified |
| Codex native harness | **Failed**: `foreground probe write has no supported bound descriptor`; no accepted native-boundary or compact qualification |
| OpenHands native harness | **Failed**: `model did not reproduce the fresh observed receipt and digest`; strict model-answer gate remains mandatory |

### What changed and what the live evidence establishes

The product source, package metadata and build inputs remain unchanged from `a56247e`. The package receipt is still 293,142 bytes, SHA-256 `bf4ac4f0931d59650321c9f1f4da882371904e4e28010f82e5d8fbf4938eb93f`. Only evidence selection, proof instrumentation/verifiers, tests and documentation changed.

The independently pinned Vite source is run `47825827263`, attempt 1, head `2b88f0c5c82699e8d600a6b39d5cd8bebe49d2d8`. Native `Test serve (bundled dev)` accompanies the Windows Node 26 timeout at **L1265** and Ubuntu Node 26 aggregate at **L4364**. The 1,248,217-byte separate stdout became an 11,239-byte/4,902-token pure view; the original has 740,221 tokens with the pinned tokenizer. Exact recovery SHA is `bf865ea21917b0346704df66ac7e1695395b800899ce29741dcffb6a7c6fbe6f`. Both required rows are outside the first native 16 KiB and inside the compact view.

The installed Bash case preserved 1,248,435 bytes from the same invocation, SHA `f3ca4420e966b4175781c0d886648056a9320fe8a8525b6f6aa09731fe303caa`, in an 11,519-byte view with exact recovery. All 19 installed cases return observable status zero; this set does not prove nonzero-exit paths, a live picker, or the named sample in Zsh. The separate controlled process/signal suites remain required and passed.

The prior Codex unknown executable was identified by exact path/argv hashes as `/usr/bin/infocmp -1 dumb`. Pinned tview/tcell initialization explains the call; Go 1.24.6 explains the distinct silent vfork shape. The verifier now separates native threads from narrow independently checked auxiliary processes, binds the helper's file hash **before model execution**, verifies its private pipe buffers/EOF and own exit, and preserves external PTY/pipe writers. It still rejects arbitrary helpers, missing native exits, credential leakage and altered bytes. [Provenance and claim limits](https://github.com/gustavomhss/HuGR-Lean/blob/c87c89ffb16d915337653575becadae1c1be6187/docs/benchmark/gh-actions-codex-native-helpers.md).

Local integration passed 30 focused tests without skips and typecheck. Independent review passed the auxiliary verifier and 27 focused native/auxiliary tests. These local results do not override either hosted rejection.

### Remaining investigation

Codex's current failure occurs at the `ps` foreground-probe write validator. The current receipt lacks the rejected descriptor details; a bounded diagnostic is being added without relaxing acceptance. OpenHands reached its independently checked compact view and exact recovery, but at least one returned receipt/digest field differs. The currently retained artifact does not identify which mismatch; bounded pre-grading diagnostics are being added without changing the oracle or supplying answers. Neither model failure is treated as a pass.

Native named-step availability is time dependent upstream. This head captured the selected source 2,591,582 ms after completion; no fixed availability lifetime is claimed. Historical unsuccessful captures remain evidence, not qualified named-step inputs.

### Current artifacts

- [Acceptance artifact](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47834449336/artifacts/16067587077): 122,803 bytes; downloaded ZIP SHA-256 `fa879681d2ecc9cfec147b348c02b2063579ec54b7fd889c3cd73b8b5f08b036`.
- [Codex rejection](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47834449336/artifacts/16067105163): 3,737 bytes; downloaded ZIP SHA-256 `2146c3a0b24b5e9eb9e3babacdc154184b6489fec1c24c060aad2a1921574eeb`.
- [OpenHands rejection](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47834449336/artifacts/16067121003): 7,883 bytes; downloaded ZIP SHA-256 `554d47449cfe9f6f7dc28f7a2f5144feedcf824777b7d3e16c4142e4a862953a`.

Only bounded receipts/views are published. Complete captures, RawStore entries, private traces and credentials remain excluded.

<details>
<summary>Historical record through a56247e; not the current head</summary>

## Resumed qualification — verified results and two open blockers

**Draft; qualification is incomplete. The complete regression suite and OpenHands proof pass. Overall CI remains failed because genuine named-step evidence is unavailable and the Codex native-write proof rejects an unidentified descendant. No merge, tag or release.**

- **Current head:** `a56247e1d105063e1610dc0c579f16b6267206c0`
- **Reviewed and published tree:** `a7809b6a870d62dc059477edb334b4920f0cdad5`
- **Exact-head CI:** [47823384988, attempt 1](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47823384988/attempts/1)
- **Recovered context and qualification contracts:** [record at this head](https://github.com/gustavomhss/HuGR-Lean/blob/a56247e1d105063e1610dc0c579f16b6267206c0/docs/benchmark/gh-actions-qualification.md)

### What this continuation changed

The `queijominas` continuation recovered the content of five unpublished local commits after `1be5c90`. It incorporated the genuine native named-step gate and independent Codex native-write contract, corrected first-view diagnostic selection, and reserved sibling comparison space before secondary diagnostics. It also rejected unbound foreground-probe writes and repaired a demonstrated test-readiness race using observable barriers.

Later follow-ups preserve bounded failure evidence before qualification and clarify the generic `#N JOB | STEP | L...` heading syntax in the benchmark prompts. The six answer labels and source results are not supplied in those prompts. The answer grader remains unchanged; label normalization is diagnostic only and never changes acceptance. No product admission, sandbox, command argv or harness adapter was added.

### Current exact-head results

| Gate | Observed result |
| --- | --- |
| Regression, structure and installed package | **2,431 tests passed; 0 failures, 0 skipped, 0 cancelled.** Structure and package smoke passed. |
| Preservation mutations | **14/14 killed**; every changed source file restored byte-exactly, with green checks after restoration. |
| Process regressions | 44 controlled process checks passed; session ownership/descendant handling, 8 handled-signal cases and the curl regression passed. Controlled producers are not native-gh compatibility evidence. |
| Public pure views | Eight captures recovered exactly and their displayed source ranges were verified. Native named-step qualification is separate. |
| Installed Bash/Zsh compact route | First ten cases verified with exact same-invocation recovery. The eleventh, `public-named`, failed; later controls in that script were not reached. |
| OpenHands native terminal | **`passed_compact_native_harness`**, `proofStage=complete`; exact recall, source oracle, actual subsequent model answer, installed distribution and host-integrity checks passed. |
| OpenCode existing native tool | **`passed_native_boundary`** with exact tool bytes and distinct subsequent model consumption. Its ordinary non-PTY route remains native; compact support is unqualified. |
| Public and installed named-step gates | **Failed**: current native Vite output contains only `UNKNOWN STEP`. API names are never substituted. |
| Codex | **Failed**: transcript verified and session closed normally, but one unidentified executable in the native-gh family prevents complete native-write qualification. No compact or native-write pass is claimed. |

Independent model-assisted House-style and Lamport-style reviews approved the implemented corrections and conservative diagnostics. A separate artifact audit accepted only the completed OpenHands scope. Local focused validation passed 254 tests with one explicit ptrace skip; hosted regression above ran without skips.

### OpenHands proof and scope

The qualified route is **OpenHands CLI 1.16.0 / SDK 1.21.0, Linux LocalWorkspace, native TerminalTool with its normal tmux backend**, using `nvidia/nemotron-3.5-super-vl:free` through OpenRouter.

One literal native command produced a complete compact observation. A later actual model response correctly returned all six literal job labels, `UNKNOWN STEP`, physical source lines and PASS/FAIL bodies for the common script. The command remained `gh run view 46908238911 --log --attempt 1 --repo jqlang/jq`. This is a common-script comparison, not native named-step correspondence or a claim about final job conclusions.

- Original same-invocation terminal source: **5,079,406 bytes**.
- Display view: **8,703 bytes / 116 lines**, a **99.8287% byte reduction** for this capture. The native tool observation is 8,702 bytes because it trims the final LF; restoring only that framing LF reproduces the published view.
- Original and recovered SHA-256: `fbc4b0de323d137b091e3b5d4f0d80fb0787239f4bed3807ed80a8f9612cc1a2`.
- Published view SHA-256: `ab490f4c3268f88ab10715da4e0d0e01724c80d7c26c67412a7d8b5a506f20ce`.
- Native inference elapsed: **20,658.3 ms**. This is one observed qualification run, not a reading-time or statistical speedup estimate.
- Raw directory/file permissions were 0700/0600; raw logs were not uploaded.
- Host manifests before/after matched across 28,857 entries; installed distribution before/after matched.
- Benchmark prompt SHA-256: `ecec59d39ccde172df30a6a6e7f8443fd29b658824c0994faf66f9ec7ebe39ff`.

The model-consumption evidence is the official SDK's native request/completion logging; provider HTTP traffic was not independently captured. Additional native skills/context have hashes but are not fully source-pinned or published. The explicit benchmark prompt supplies no answer; this does not establish that every native skill lacked prior knowledge. Dependencies were inventoried and unchanged during this run, without claiming a repository-wide dependency lock. Compatibility is limited to the observed route and versions.

### Remaining blocker 1: source no longer supplies native named steps

The earlier Vite capture was 1,251,046 bytes with genuine named steps and SHA-256 `90c11dc96708e7d369463b308c0e13ca76532e887116c630acaac4ee8910aa87`. The current capture from the same pinned run/attempt is **1,236,246 bytes**, SHA-256 `708faf47c530f398e1881cece60c2ad5a1c5e1ffa1554318b4eb55a41ddd068e`, and all **4,485 native records** are `UNKNOWN STEP`.

The current cached ZIP has 18 entries: 9 job-shaped, 0 step-shaped and 9 other entries. Its SHA-256 is `92c76a43477d048486442b7f7c4be327f28accef91625758546f060362d19cfe`. The archive inventory is now retained even on rejection. It describes the supplied archive and does not establish why the external source changed.

A separate [bounded discovery run 47822478315](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47822478315), probe `b3154bd52e78d7ebf9503f5b3b251dfd3b424124`, reproduced those Vite bytes on unchanged product `1be5c90`. Additional jq, Vitest and Rollup runs also emitted only unknown steps and had zero step-shaped ZIP entries. No labels were fabricated and no source was shortened to pass.

The pinned expectation SHA-256 remains `51a012b98e579e611d7fc12ac2a6b1db8130f72d837fc25bf412124c3eceec6e`. Closing this gate needs a genuine native source containing the failed and comparison steps, followed by the same public and installed oracles.

### Remaining blocker 2: Codex descendant is not attributed

Codex 0.118.0 completed in **19,914.1 ms**, with one `exec_command` and two `write_stdin` inputs: command and shell exit. The transcript passed. The installed chain observed one correct native-gh exec, no broker and the foreground mismatch.

The new bounded rejection identifies **one successful extra exec inside the gh family, after gh's own exec**, classified as `other`. It is not an independent shell-only child. The diagnostic does not identify that executable or prove its data path. `afterSoleNativeZeroExitRecord=unverified` does not prove a nonzero native exit.

The oracle stops before complete accepted-write, native-exit and final-integrity qualification. Permitting `other` would weaken the proof. Advancing this result needs private identification of that exec, thread/process-group separation, complete descriptor/write attribution and final native status. The current bounded receipt cannot reconstruct the discarded private trace. Ordinary pipe/redirection controls passed separately; they do not establish this PTY result.

### Current public measurements

Pure native stdout and generated views; token counts use `@dqbd/tiktoken@1.0.22 o200k_base`, not Nemotron billing. All eight original/recovered SHA-256 pairs match in `public-measurements.json`. This excludes the rejected named-step source.

| Sample | UTF-8 bytes: original → view | Tokens: original → view | Median render ms |
| --- | ---: | ---: | ---: |
| scipy-fresh | 1,379,474 → 5,864 | 494,715 → 2,264 | 45.21 |
| lean-large | 6,143,797 → 6,579 | 2,326,189 → 2,687 | 230.97 |
| lean-large-attempt1 | 6,143,797 → 6,579 | 2,326,189 → 2,687 | 236.09 |
| cli-pass | 464,232 → 4,523 | 186,994 → 1,669 | 12.90 |
| cli-mixed | 434,849 → 10,498 | 175,322 → 3,848 | 15.26 |
| cli-failed-only | 79,377 → 5,841 | 31,072 → 1,986 | 2.65 |
| jq-holdout | 4,302,668 → 5,563 | 1,687,237 → 1,994 | 145.05 |
| jq-mixed | 5,079,086 → 8,423 | 2,034,193 → 3,202 | 167.91 |

### Package and artifacts

All three CI jobs' package-provenance records agree on this source/tree/run/attempt and `hugr-lean-0.7.0.tgz`: **293,142 bytes**, SHA-256 `bf4ac4f0931d59650321c9f1f4da882371904e4e28010f82e5d8fbf4938eb93f`. This is the hash recorded during CI packaging; the tarball itself is not inside these bounded evidence ZIPs. Every ZIP below was downloaded and its complete digest independently checked.

| Artifact | ZIP bytes | ZIP SHA-256 |
| --- | ---: | --- |
| [acceptance](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47823384988/artifacts/16062910793) | 117,787 | `812af6a72ecd7b9548e209ac5d5cbbb60ed159f0f4ad4d0883f4e20710e7cc52` |
| [openhands](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47823384988/artifacts/16061701421) | 11,544 | `f011b8743290c576eec150f461a92c8884cd816f7f5aac806a30ff81b2b700a8` |
| [holdout](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47823384988/artifacts/16061667967) | 47,888 | `daeb9af7bb17e40a2119ee823574ef3f9cb88e1f68ae68710487e78192abdefb` |
| [codex](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47823384988/artifacts/16061201359) | 3,657 | `04195c346b2aab0c110954b1b60e0e337dba614f9db6a470b70c5abecc795130` |
| [native-diagnostic](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47823384988/artifacts/16060613227) | 6,766 | `0bb48f1480439fe8e98950f27740954b947a6b7db8d4456efa12714ed98e0427` |

Earlier negative results remain attributed to their own candidates: [b5a39345 / 47817789525](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47817789525/attempts/1) and [325dbfbb / 47820876444](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47820876444/attempts/1). They are documented in the recovered-state record and are not overwritten by the later OpenHands pass.

<details>
<summary>Historical checkpoint: 1be5c90, retained verbatim for provenance; all statements below apply only to that older candidate</summary>

GitHub Actions matrix logs bury useful failures among repeated output. This PR adds a compact comparison of original job evidence and a verified receipt for complete byte-exact recovery after one activation.

## Review state

**Draft, ready for lead review. The acceptance job and complete native OpenHands proof passed on this exact head, on their first attempt. The overall workflow remains failed because the separate Codex compact proof fails. No merge, tag or release.**

- **Head:** `1be5c90a3b8b429482e3ad7e6f82c19ce2fac7b6`
- **Compiled and published tree:** `7f700939b4ca321fc09b74335aeb164b82a94967`
- **Base:** `delivery/github-ready`
- **Exact-head CI:** [run 47731753486, attempt 1](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47731753486/attempts/1).
- **Full regression:** **2,390/2,390 passed**, zero failures/cancellations/skips/todo, **340,558.173706 ms**. Typecheck, build, structure, installed-package smoke and all eight preservation mutations passed, with exact restoration.
- **Native harness:** official OpenHands CLI 1.16.0 / SDK-tools 1.21.0 / OpenRouter Nemotron, through the existing tmux terminal. Compact output reached a distinct subsequent model inference and enabled the correct six-job source answer.
- **Codex:** the tested sandbox route failed foreground admission, created no broker and truncated original tool output. Compact support is unqualified on that route; the failing job remains visible.

The work began at requested handoff `7a8ece164d370befee6d12c0e4ed74e6fd440185`. The first compiling implementation was pushed as `54c9ea5ea2176ddf0c493c83b9cc4d5c8509fee8`.

## What the adversarial review fixed

The two independent review styles exposed three P2 defects after the previous bb8 checkpoint. Details, controlled observations, red tests and local mutation receipts are in [the review report](https://github.com/gustavomhss/HuGR-Lean/blob/1be5c90a3b8b429482e3ad7e6f82c19ce2fac7b6/docs/benchmark/gh-actions-matrix-review.md).

| Finding | Change and observed result |
| --- | --- |
| **R1 · Run-script literals looked like executed failures** | Complete verified Run headers are indexed before selecting execution evidence, including unsupported first commands. A controlled case changed from 40 false Linux failures hiding the Windows assertion to zero false Linux failures and the exact Windows body at L132–L134. Its view changed from 2,308 to 1,400 bytes. Unverified input retains its evidence; all original bytes remain recoverable. |
| **R2 · Nested TAP omitted the child assertion** | Indented child markers retain their own diagnostic body, actual/expected values, location, stack and bounded continuation. A real Node-generated case changed from the parent-only excerpt at L99–L107 to the child at L68–L97. These are one capture's locations, not fixed limits. CRLF, deeper nesting and job/step/command boundaries are covered. |
| **R3 · A handled native signal was converted into interruption** | An explicit native-exit acknowledgement separates native handling from later output processing. Native handlers that return zero keep that result. Signals after acknowledged exit can interrupt readback. Document processing waits for the acknowledgement; waiting and reduction share one deadline. Missing/malformed/non-success acknowledgements and control loss cannot authorize replacement. `done`/`late` still governs final delivery. |

The separate [red probe on unchanged bb8](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47728343079) showed four native controls returning 0 while activated calls returned −15/−2. All 43,741 original bytes were preserved. **The new installed proof passes all eight native/activated comparisons**: document/line collectors × targeted/group delivery × SIGINT/SIGTERM. Actual Ruby broker mode, unchanged argv, one execution, native-handler ordering, exact bytes and status zero are checked.

The always-runnable protocol regression passes **21 cases**, including independently ordered stdout/fd3 delivery, timeout/disconnect, cancellation, and an earlier handled signal followed by a distinct post-exit signal. Removing the acknowledgement barrier in an isolated compiled copy caused 13 failures; byte-exact restoration returned 21/21 to green. Hosted integration also rejects the original status mutant in all eight controls.

The phase rule uses the acknowledgement **observed by Node**; it does not claim synchronized physical signal/exit timestamps across processes. No foreground/session admission guard was weakened.

Local integrated verification passed 108 focused profile tests, plus 30 runtime/protocol/recovery tests. One Ruby-dependent integration test was explicitly skipped locally; the hosted full suite above executed it with **zero skips**. Typecheck, build, structure and diff checks passed.

## Product behavior and A1–A6 coverage

After one `hugr-lean on`, supported unchanged `gh run view --log` / `--log-failed` calls receive a bounded view with original failure bodies, job labels, native step labels, timestamps and physical source locations. Exact shared payloads and complete observed Run scripts support comparisons; different later commands cannot borrow sibling results. `UNKNOWN STEP` remains literal. Emitted test/package results are not promoted to final job conclusions.

Before replacement, the complete original is saved, read back and compared byte for byte. The printed `hugr-lean recall gh-actions:ID` restores exact order, endings and control bytes. The independent collector reused from [#191](https://github.com/gustavomhss/HuGR-Lean/pull/191) owns the original through Node SIGKILL and accepts only a complete replacement frame.

| Gate | Verified coverage and material limit |
| --- | --- |
| **A1 · Invocation** | **18 real-gh cases: 10 compact calls + 8 native controls/forms.** Numeric run/job-only forms, both log flags, attempt 1, `-a`, `-j`, `-R`, `--repo`, equals/separate values and tested ordering. Unchanged argv and one native execution per call. Run-plus-job preserves gh's ignored-run warning and output natively; help, summary and JSON remain native. |
| **A2 · Evidence** | Public mixed/successful matrices and fixtures cover exact bodies, shared/unique/repeated text, retry/label ambiguity, full scripts, Unicode/BOM/tabs/endings/control-byte safety and source ranges. Current installed captures validate **405 displayed source-row occurrences in 68 excerpts**. Six jq results are independently checked against the common script. |
| **A3 · Readability/scale** | Public mixed/large views and a separate controlled 7.209 MB log stay below 16 KiB. Current native OpenHands reading succeeds from one tool result, without a model recall. Fresh comparative pilots are retained historical observations, not current timed comparisons. Current named-step recaptures remain **pending-native-label**; historical named-step evidence does not qualify this changed production package. |
| **A4 · Exact recovery** | All **10 installed compact receipts** recover their independently observed same-invocation merged PTY bytes exactly. All eight ordinary captures also round-trip. Save/readback failure, capacity, TTL expiry, invalid encoding, unknown boundaries, stalls and oversize preserve native output. Raw entries use 0700/0600 and configured retention up to seven days; raw logs are excluded from artifacts/telemetry. |
| **A5 · Process boundary** | **44 process checks + 37 session checks + 8 new handled-signal comparisons.** Bash/Zsh PTYs, byte-equal pipes/files, pipefail/status, fatal and handled signals, post-exit readback interruption, startup faults, three Node SIGKILL stages and at-most-once execution. Native session ownership/descendant SIGHUP and existing curl/shared terminal regressions pass. |
| **A6 · Native tool/package** | Exact installed package and complete **OpenHands native compact consumption** pass. OpenCode's native non-PTY tool consumes unchanged original bytes; compact support remains pending there. Codex's tested route is unqualified. No harness/provider adapter or session-owner workaround was introduced. |

Baseline red/green was replayed retrospectively; the requested before-implementation chronology was not achieved. The live no-ID picker was not automated; strict native passthrough is covered by admission and controlled process checks. The ordinary installed-capture oracle does not attribute native child wait status for its ten compact calls; controlled status tests and the separate OpenHands wait-status proof cover the recorded routes.

## Current measurements

All values in this section are from **1be5c90, attempt 1**. Token counts use **@dqbd/tiktoken 1.0.22 / o200k_base**; they are not Nemotron billing. Render is the median of three pure-view calls. Network fetch and save/readback are reported separately.

| Public capture | Original → pure-view bytes | Original → view tokens | Token reduction | Median render ms | Fetch / save+read ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| SciPy holdout | 1,379,474 → 5,864 | 494,715 → 2,264 | 99.542% | 40.928 | 2,201.635 / 41.906 |
| Lean large | 6,143,797 → 6,579 | 2,326,189 → 2,687 | 99.884% | 224.461 | 2,063.743 / 105.471 |
| Lean attempt 1 | 6,143,797 → 6,579 | 2,326,189 → 2,687 | 99.884% | 232.935 | 1,033.95 / 101.906 |
| CLI successful | 464,232 → 4,523 | 186,994 → 1,669 | 99.107% | 12.463 | 2,146.855 / 8.983 |
| CLI mixed | 434,849 → 8,836 | 175,322 → 3,159 | 98.198% | 14.763 | 2,008.934 / 9.453 |
| CLI failed only | 79,377 → 5,990 | 31,072 → 2,038 | 93.441% | 2.447 | 1,035.566 / 6.112 |
| jq holdout | 4,302,668 → 5,563 | 1,687,237 → 1,994 | 99.882% | 132.332 | 4,505.354 / 76.385 |
| jq mixed | 5,079,086 → 8,175 | 2,034,193 → 3,098 | 99.848% | 179.522 | 3,784.932 / 82.609 |

All eight ordinary source hashes and pure-view hashes are unchanged from the bb8 capture, verified by direct comparison. Timings were measured again. Median render spans **2.447–232.935 ms**; the observed peak process RSS was **471,912 KiB**.

### Installed terminal

| Installed case | Same-invocation original → view bytes | Activated / separate native ms |
| --- | ---: | ---: |
| jq mixed · zsh | 5,079,423 → 8,455 | 5,206.88 / 4,194.056 |
| Lean large · zsh | 6,143,998 → 6,859 | 5,400.001 / 4,577.949 |
| SciPy holdout · bash | 1,379,675 → 6,144 | 2,580.198 / 1,950.616 |

The original column is the actual activated invocation's PTY stream, including progress bytes. A separate native baseline may contain different progress bytes and is not used as its recovery oracle. These are single elapsed observations, not a latency speedup claim.

**Controlled large case:** 7,209,048 → **12,460 bytes**, **99.8272% byte reduction**, **804.993 ms** activated elapsed. Recovery is byte-exact. It uses repeated valid controlled gh frames; it is **not** the historical public 7,198,130-byte capture. That historical hash was not reproduced. Tokens for this controlled case were not measured.

### Original and recovered hashes

| Observed stream | Original = recovered SHA-256 |
| --- | --- |
| Installed jq mixed / zsh | `c61419d1ad8364902fc48e6ed6e53c3059b6f63cd506ff3ec62bc99960698acf` |
| Installed Lean large / zsh | `2f6538207e31e612bc171ef04198184b7630d1346c83ca4be9f7dc8661f7591c` |
| Installed SciPy holdout / bash | `8b87058ec1a8a7d930867dffc6348795b30fabdb77733b5f15576486d2a35bda` |
| OpenHands native jq | `fbc4b0de323d137b091e3b5d4f0d80fb0787239f4bed3807ed80a8f9612cc1a2` |
| Controlled 7.209 MB | `500f32523c4c89ad887ea1dcc547cd90263b18f58692def47282a72bad7cef89` |

The ordinary-source digests and all remaining installed hashes are in the verified artifacts below. Installed and ordinary-stream hashes are deliberately kept separate.

## Does the first view help?

The current native OpenHands run used one literal command:

```sh
gh run view 46908238911 --log --attempt 1 --repo jqlang/jq
```

Its ordinary terminal tool supplied **8,454 bytes** to the subsequent model call; the retained display view is **8,455 bytes / 112 lines**, restoring only the final LF removed by the native screen renderer. The model made one terminal call, no continuation or additional evidence command, then produced a distinct `FinishAction` answer in **32,473 ms** total observed harness elapsed:

| Observed job | Original emitted evidence | Exact source line |
| --- | --- | ---: |
| windows (arm64) | `FAIL: tests/shtest` | L2597 |
| windows (i386) | `FAIL: tests/shtest` | L6844 |
| windows (amd64) | `FAIL: tests/shtest` | L27734 |
| macos (arm64) | `PASS: tests/shtest` | L1014 |
| linux (amd64) | `PASS: tests/shtest` | L17310 |
| macos (amd64) | `PASS: tests/shtest` | L33900 |

All six retain **`UNKNOWN STEP`** and share the complete observed script `make check VERBOSE=yes` followed by `git diff --exit-code`. The independent oracle checks 36 displayed rows in 24 excerpts. This establishes the six selected emitted results, not every test in all 24 observed blocks or final job conclusions.

The fresh conversation also copied the actual receipt and original SHA-256, and the proof recovered all **5,079,406 bytes** exactly. View SHA-256: `884c33d4bace06447492f8f764ea5233ab81c8275fba9e811ca8492c998504be`; actual tool-output SHA-256: `74f3942eb10acccf1cfaed73930c9593cf0e4d03533c10e9526e4d5267f289dc`.

The [retained e5d2a47 reading pilot](https://github.com/gustavomhss/HuGR-Lean/blob/1be5c90a3b8b429482e3ad7e6f82c19ce2fac7b6/docs/benchmark/gh-actions-matrix-readability.md#complete-observed-run-script-six-job-comparison) used one evidence read per isolated reader without recall: Lean's 8,455-byte view enabled a correct six-job answer in 29,670.990 ms; native's first 16 KiB produced an incomplete answer in 23,539.411 ms, which is not time-to-correct. That pilot and the CLI native/failed-only/gh-bench task comparison remain historical. They are single observations, not a measured human or statistical speedup. The current OpenHands proof above is a fresh native observation of the changed package.

**Current gh-bench v0.1.14:** 452 bytes / 147 tokens in 1,869.854 ms, status 0; hash `caf8a8e90cd33a2769b4696b617060f6d89eef6c282f238acae43c806f467410`. The retained task comparison found its response insufficient for job/source-location/sibling attribution. There is no equivalent six-job jq reading pilot for gh-bench.

Current SciPy and jq captures emit `UNKNOWN STEP`, so native named-step qualification remains pending. [Historical SciPy named-step evidence on 492](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47565537400/artifacts/15952565860) retained native `Test` failure at L4565 and JAX aggregate at L7613. **Its package differs from this candidate** and it is not exact-head qualification. API metadata never supplies a missing native label, and the JAX aggregate is not proof that a torch-specific failure passed under JAX.

## Native harness identity and support limits

OpenHands CLI **1.16.0**, SDK/tools **1.21.0**, Python **3.12.16**, uv **0.11.6**, native LocalWorkspace/tmux, model **`nvidia/nemotron-3.5-super-vl:free` through OpenRouter**. The observed path is official CLI → tmux → persistent configured Bash → installed activation shim/CLI → independent broker → one native gh invocation. Original argv, native exit 0, broker EOF, **10,616 PTY reads**, foreground admission and surviving shell are verified. Pipe/redirection controls remain byte/status exact.

The official host manifest is unchanged before version probing and after model execution: **28,857 files**, digest `979ee05cd6f63758145c9f87228c3951b64d3dbfbe11be2cfacb779882373f66`. The standard `PYTHONDONTWRITEBYTECODE=1` environment setting prevents cache writes; no file exclusion or post-run rebaseline is used. This is a normally configured official host, not a claim about its untouched default environment. Product installation also remains unchanged after the complete proof.

The two successful model completions report **40,958 input / 590 output tokens in total**, including native context/tools, not just the compact log or a measured cost saving. Provider-wire bytes are not captured. Three primary official wheels are verified; transitive dependencies are inventoried but not all identities separately pinned, base Python/shared libraries are outside the host manifest, and three native activated skills are observed with unpinned source.

| Native route | Observed coverage |
| --- | --- |
| OpenHands native tmux | **Qualified compact consumption**, first attempt, complete proof and correct later answer. |
| OpenCode 1.18.17 / big-pickle | Native original output consumed by a later model response: 19,565 bytes, byte-identical to the tool result; 10,429.893 ms. One native execution, matched pipe/redirection controls. Compact support remains pending for this non-PTY route. |
| Codex 0.118.0 / Nemotron | **Unqualified compact route.** One `exec_command` plus 11 `write_stdin` calls; one installed/native gh execution, zero brokers, no compact heading/footer. Foreground diagnostic is PGID 1 / TPGID −1 / tty 0. The proof stops at `native harness truncated its tool output`. |

Codex's process completed with exit 0 in **127,436.1 ms**, without timeout; this is not a qualified native-gh PTY wait-status measurement. Generic auth/rate/credit keyword flags do not establish provider failure. Its installed source/package comparison passed before execution; after-execution identity, compact view, subsequent answer and recall were not reached. No guard or sandbox was weakened, and no retry hides this negative result.

Qualified host execution is **Linux x86_64**, gh **2.79.0**, Node **22.17.1**, ordinary acceptance Bash **5.3.9**, Zsh **5.9**, Ruby **3.3.8**, strace **6.19**; the separate OpenHands job uses Ubuntu 24.04, Ruby **3.2.3**, tmux **3.4**. Windows/macOS job labels are not Windows/macOS host-execution coverage.

## Artifacts and hashes

| Artifact / identity | SHA-256 |
| --- | --- |
| [Acceptance, attempt 1; 105,330 bytes / 46 files](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47731753486/artifacts/16022218028) | `e00b5cb94df1d853796dbb5d18821db2ae8629b408f73ccd79b7ff6033a5fa9f` |
| [OpenHands complete native compact proof, attempt 1; 11,441 bytes / 4 files](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47731753486/artifacts/16021464585) | `658708eaceeec0306401c3af8bac1e483294c35527552aeb6d51a5f8987cd107` |
| [Codex negative proof, attempt 1; 3,195 bytes / 2 files](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47731753486/artifacts/16021717830) | `723311716f245620ae0fb8e0a9860d70b7ceaa0e47840ad333f16550e8831395` |
| [Early public holdout, attempt 1; 37,410 bytes / 16 files](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47731753486/artifacts/16022526007) | `19a967fb120e0d14fbce09bf0aef11fe0b439c8beb458df4bdd151c618b788c2` |
| CI-packed `hugr-lean-0.7.0.tgz`, 291,869 bytes; same digest in all three jobs | `a277d3228ffde4c5a3890c42ad35ccadc05bbd5da8ab1ec1b73f77ec0c9b931e` |
| Native-harness distribution manifest, 223 dist/package files; receipt serialization | `ec56e2f57ff2d858c729dc740e09a3899159b1361a26cb9e5dc43de21b7f581c` |

All current artifacts are bound to source/tree/run/attempt above. ZIP sizes/digests, safe extraction and bounded receipt consistency were checked independently. Artifacts contain bounded views and proof receipts, not complete raw logs, credentials, raw model traces/conversations, the installed tree or the tarball itself. The package hash is CI-reported provenance; it is not described as a rehash of a tarball absent from the ZIP. Checks on retained receipts are not independent replay of omitted raw traces.

The previous [bb8 checkpoint](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47724798938/attempts/2), its failed first OpenHands answer-copy attempt, successful same-SHA second attempt and Codex negative proof remain historical. The new production changes are qualified by this candidate's own artifacts, not those old package receipts.

[Acceptance contract](https://github.com/gustavomhss/HuGR-Lean/blob/1be5c90a3b8b429482e3ad7e6f82c19ce2fac7b6/docs/GH-ACTIONS-LOGS-BRIEF.md) · [Capture reproduction and pinned hashes](https://github.com/gustavomhss/HuGR-Lean/blob/1be5c90a3b8b429482e3ad7e6f82c19ce2fac7b6/docs/benchmark/gh-actions-matrix-logs.md) · [Retained acceptance snapshots](https://github.com/gustavomhss/HuGR-Lean/blob/1be5c90a3b8b429482e3ad7e6f82c19ce2fac7b6/docs/GH-ACTIONS-LOGS-ACCEPTANCE.md)

**Stopped for lead review with PR #193 still draft. No merge, tag, version bump or release.**


</details>


</details>


</details>


</details>
