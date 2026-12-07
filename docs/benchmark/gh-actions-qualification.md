# Matrix-log qualification contracts

The [acceptance brief](../GH-ACTIONS-LOGS-BRIEF.md) is the product contract.
The [draft PR](https://github.com/gustavomhss/HuGR-Lean/pull/193) records the
current candidate, exact-head Actions run, package hashes and measured outcomes.
Scripts or controlled protocol tests alone do not establish public native
coverage. Each published result must retain its own source SHA and package
provenance.

## Native harness results have different scopes

| Receipt result | What must be proved | What it does not establish |
| --- | --- | --- |
| `passed_compact_native_harness` | One activation; the literal native tool command; the installed process chain; independent same-invocation broker bytes; byte-exact recall; the bounded compact view in a later actual inference; correct six-job evidence answer; unchanged installed package. | Other harness versions, operating systems or execution routes. |
| `passed_native_write_boundary` | The same installed command executes once in place after the verified foreground-group rejection; no document broker; no added Lean terminal writes; complete accepted native stdout/stderr write buffers; attributable native exit zero; the shell survives; ordinary pipe/redirection controls remain exact; the installed package is unchanged. | Compact support, recall, physical ordering of the merged PTY stream, complete model-visible text, or a correct model answer. |
| `failed` | One or more required facts are missing, ambiguous or contradictory. | Any qualified compatibility result. |

The Codex fallback result must explicitly retain `compact=false`,
`modelVisible=false` and
`compactHarnessSupport=unqualified_foreground_group_mismatch`. Native stdout
is compared with an independently executed ordinary control. That comparison
does not turn separate invocations into a same-invocation recovery proof.
The write-buffer digest uses syscall entry order within each descriptor. It is
not a physical interleaving measurement of stdout and stderr on the terminal.

The observer must retain all native Go threads and descendants, including
explicit PID-namespace birth mappings. It binds the installed shim, CLI,
native Bash dispatcher and `gh` to the actual model-opened shell. Missing
writers, undecodable buffers, incomplete IO, altered argv, an extra launch,
unknown exit status, a dead shell or ambiguous admission cannot pass this gate.
The trace and environment values remain private; only checked counts, hashes,
fixed categories, Boolean results and verified command/identity metadata enter
the receipt.

This adds no product admission exception, harness adapter, provider adapter,
sandbox change or rewritten command. A truncated native tool result remains
unqualified for compact/model-visible support. OpenHands continues to require
the complete compact proof, including subsequent inference and recall. Neither
workflow job uses `continue-on-error` to turn a missing proof into success.

After a completed, zero-exit model process fails strict transcript validation,
the test may record a separate `nativeWriteObservation`. This observation uses
the original private trace, complete shell-family scope and unchanged native
write oracle. It also checks distribution integrity independently, even when
the write check fails. It emits only fixed categories, Boolean facts and bounded
counts, with `qualification=false` and `transcriptAccepted=false`. It cannot populate the
qualified `nativeFallback`, approve the transcript or change the original
failure, proof stage or nonzero test exit. A positive physical observation
alone does not establish that the model obeyed the tool protocol. Timeouts,
nonzero model exits and failures outside transcript validation are ineligible.

The final-response instruction follows the same two existing transcript
branches. With no compact heading, recovery marker or retention footer in any
tool result, the model can finish with a brief limitation report. A complete
compact view still requires the original JSON evidence answer and all compact
checks. Any partial compact marker remains on the compact path and cannot
qualify as ordinary native output. Both final-response instructions prohibit
another tool after the session's exit has been observed.

The earlier [1be5c90 run](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47731753486)
is historical evidence: acceptance and OpenHands passed, while Codex failed
compact qualification. Its diagnostic alone does not satisfy the new native
write-boundary contract. A fresh exact-head receipt is required.

## Genuine named steps are mandatory in the public holdout

Vite run `47810029436`, attempt 1, exposed a real first-view failure in the
unchanged `1be5c90` product. Its native named-step capture was 1,251,046 bytes;
the 11,601-byte old view listed the Windows timeout only as another marker at
L3167. The Ubuntu Node 26 comparison displayed a blank L4390 instead of its
literal test aggregate at L4387. The independent expectation was pinned from
the original jobs before either reviewer read that view. It was kept intact.
The [controlled red regression](../evidence/gh-actions-logs/native-harness-followup/first-view-selection-red.json)
records four failures before the selection fix, with source/test hashes.

The selection change gives an original diagnostic in the same command scope
the priority of its emitted nonzero-exit annotation. It also prefers a literal
named-step test aggregate over trailing timing/blank rows, using a nonblank
source row when no such aggregate is present. These are selection rules only:
source bodies, spans, script identity, unknown labels and unknown conclusions
remain unchanged. The public and installed gates must still prove the pinned
Windows diagnostic and Ubuntu aggregate on the candidate being qualified.

`scripts/gh-actions-named-holdout.mjs` reads an independently pinned expectation
for a completed public run: repository, workflow, source head, attempt, job IDs,
job labels, step numbers, a literal failure body and a literal sibling aggregate.
Run/job API metadata establishes provenance. Only native tab-framed `gh`
output establishes the step labels and source locations used by the view.

The gate requires both selected jobs' exact original evidence in the compact
view and checks their displayed source lines independently. It rejects native
`UNKNOWN STEP` even when the API calls the step `Test`. It never fills a native
label from API metadata. A sibling aggregate proves that observed sibling step's
reported result; it does not prove the same individual test or command passed
when the scripts differ. The expectation records that limit.

The whole native capture must fit the product's 16 MiB input bound. The original
and compact view are measured separately, and exact RawStore round-trip hashes
are required. An additional installed Bash invocation must independently
prove the actual collector stream, recovery receipt and rendered named pair.
The existing native cases separately cover Zsh; this additional named case
does not by itself qualify named-step correspondence in both shells.
Full logs and private recovery entries stay outside uploaded artifacts.

First-view measurements report the original failure/sibling line and byte
offset, whether each fits in the first 16 KiB of native output, and its displayed
line in the compact view. These are availability measurements. They do not
claim a human reading-time improvement. The earlier
[fresh-session readability experiment](gh-actions-matrix-readability.md)
remains separately attributed to its measured candidate.

Reproduce in the workflow's pinned native environment:

```sh
TOKENIZER_ROOT="$RUNNER_TEMP/gh-tokenizer" node scripts/gh-actions-named-holdout.mjs
python3 scripts/gh-actions-native-smoke.py "$(command -v node)" \
  "$INSTALLED_PACKAGE/dist/cli/index.js"
```

## Discovery negatives remain negative

The discovery probes used unchanged product source `1be5c90` and did not run
an installed harness qualification. Their bounded artifacts retain native
label counts and ZIP filename inventories, without raw log uploads:

| Public run | Observation | Discovery evidence |
| --- | --- | --- |
| SciPy Windows `47798023266`, attempt 1 | All 13,645 native rows were `UNKNOWN STEP`. The archive contained 27 step-shaped entries, including `fast, py3.12_npAny, spin/5_Test.txt`. | [Discovery run 1](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47809243820), artifact `16054338054`. |
| SciPy Array API `47781358842`, attempt 1 | All 7,295 native rows were `UNKNOWN STEP`; its archive had no step-shaped entries. | Same discovery run/artifact. |
| SciPy BLAS `47792217850`, attempt 2 | All 18,509 native rows were `UNKNOWN STEP`; its archive had no step-shaped entries. | [Discovery run 2](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47810476817), artifact `16055297020`. |
| curl non-native `47806995801`, attempt 1 | Native named steps were present, but the 35,895,508-byte whole log exceeded the 16 MiB product input bound. It was not shortened to qualify. | [Discovery run 3](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47812178692), artifact `16056251426`. |
| curl Windows `47806995843`, attempt 1 | Native capture exited 1, so no successful capture or compact claim was made. This bounded discovery did not establish the cause. | Same discovery run/artifact. |

For the Windows sample, the pinned
[gh 2.79.0 filename matcher](https://github.com/cli/cli/blob/6b19a854710ff2c81070f109f35434cd20e40115/pkg/cmd/run/view/logs.go)
removes `/` and `:` from job names; the observed ZIP instead uses `_` where the
selected names contain `/`. Those names therefore do not match that step-file
pattern. The absence of step-shaped entries in the other archives is a separate
observation and is not evidence of the same cause. No labels or captures were
rewritten to make these samples pass.

## Resumed qualification review — 2026-12-07

The `queijominas` continuation recovered five unpublished local commits after
the last published candidate `1be5c90a3b8b429482e3ad7e6f82c19ce2fac7b6`:

| Local commit | Recovered work |
| --- | --- |
| `4038c843d75bae5c97a176d1525fe465f5b7d151` | Independent Codex native-write qualification. |
| `79e23710a31c012a6b2a61baeb3d02550ad1c273` | Red regression for omitted first-view evidence. |
| `d4009a9b35089db4a17227a011882caddd4f5301` | Command-scoped failure priority and literal named-step aggregates. |
| `b94c784c10ba1aa7fe2588d13f2f6b77a7381958` | Genuine public native named-step holdout. |
| `bedfd51471ec14c922e3a892b270e91ef65209d1` | Required hosted named-step and explicit harness qualification gates. |

The recovered tree was `c67bf5bb5174826081ec138dfa8b93a63c6f4c16`.
Fresh local checks of that checkpoint passed typecheck, build and structure;
261 focused tests passed and one real-strace test explicitly skipped because
local ptrace was unavailable. All 12 preservation mutants were rejected, with
byte-exact restoration. Those results identify the recovered checkpoint, not
an unexecuted hosted candidate.

Two independent model-assisted reviews used House-style diagnostic scrutiny
and Lamport-style invariants. The House review approved the named-step and
selection delta after 59 focused tests and three independently rejected
mutants. The Lamport review found an additional proof-oracle gap: the `ps`
observer could omit a write whose destination was absent from the trace.
The follow-up correction rejects unproved output destinations, incomplete write
buffers, changed destinations and terminal writes. The observer accepts only
fully decoded writes to the identified native `spawnSync` pipe/socket channels.
Its 40 focused tests passed, with the existing one-test local ptrace skip. The
new proof-oracle mutation failed as required, and exact restoration passed.
The Lamport-style review approved that correction subject to fresh hosted proof.
This review concerns the proof scripts; it does not relax product admission.

The current PR must identify the published source tree, hosted run and attempt,
actual artifact hashes and each harness result separately. The local commits
above remain recovery provenance when publication assigns a different commit
identity. The authorized endpoint is a verified draft for final review;
merge, tagging and release remain outside this continuation.

## First hosted continuation: retained negative results

Candidate `b5a39345b94684b6c43a99085bd9a75eceb82cfb`, tree
`d7732617e3aa96bf20eb7502be84e1e466ea55de`, ran in
[47817789525, attempt 1](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47817789525/attempts/1).
Its required public and installed named-step gates rejected the result. The
original Vite stdout still measured 1,251,046 bytes with SHA-256
`90c11dc96708e7d369463b308c0e13ca76532e887116c630acaac4ee8910aa87`.
The first view now quoted the Windows failure at L3167–L3185, but large
secondary diagnostic excerpts consumed the comparison budget before the
Ubuntu Node 26 aggregate at L4387 was reached. Comparisons for earlier Node
24, 20 and 22 jobs were present. The pinned expectation remained unchanged.
The installed capture recovered its complete original exactly and then failed
the same display oracle; recovery alone did not qualify this named pair.

The OpenHands job reached its model-answer gate after independently verifying
the same-invocation original, exact recall and all six jq source results. It
then failed with `model job attribution differs`. Its bounded artifact does
not contain the raw answer, so the exact label mistake cannot be reconstructed.
Final post-execution host/package integrity gates were not reached. This
attempt is not a complete compact-harness pass, and later passing evidence
must retain its own candidate and attempt rather than replacing this result.

The same run's full regression finished with 2,420 passes, one failure and zero
skips. `real-capture-boundary.test.ts` failed because its instant-exit producer
could close both pipes before the queued `running.json` write permitted either
mocked append to start. A controlled startup-write barrier reproduced that
exact failure. The test now uses the existing authenticated ownership channel
to keep the producer alive until both append calls start. Its original timing,
drain, decode and pending-at-close assertions remain in force.

Codex reached its 720-second deadline with one `exec_command`, one command-LF
write and 62 empty polls, without sending the shell exit input. The diagnostic
observed one native `gh` launch, no broker and foreground-group mismatch; the
independent native-write qualification was not reached. This timeout remains a
failed observation with no inferred successful native exit or final usage.
The follow-up prompt explicitly distinguishes a persistent shell from its
child command, closes after original output without compact markers, and
bounds empty polling before sending exit. The complete transcript, attributable
native exit, independent write buffers and package-integrity gates remain
mandatory; prompt completion by itself cannot qualify the route.

## Second hosted continuation: regression green, live gates still rejected

Candidate `325dbfbb93fea9cbf4cf849b3a2ea351e5f318c7`, tree
`24fe7851356b27877f43639b4053ed57bfcb66fa`, ran in
[47820876444, attempt 1](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47820876444/attempts/1).
All 2,425 regression tests passed with zero skips, including the repaired
capture-readiness fixture. Structure and installed-package smoke checks passed.
All 14 preservation mutants were rejected and their source files restored
exactly. Process, session ownership, handled-signal, curl and native OpenCode
boundary checks passed. These results do not override the failed live gates.

The native Vite source changed before rendering. This capture was 1,236,246
bytes with SHA-256
`708faf47c530f398e1881cece60c2ad5a1c5e1ffa1554318b4eb55a41ddd068e`;
all 4,485 native records were `UNKNOWN STEP`. The public and installed gates
correctly rejected it with `capture lacks the expected native named-step
failure`. The installed script verified its first ten cases, then stopped at
the named case; its later ordinary controls were not executed by this attempt.
The view now reaches all five sibling command anchors, but command anchors
cannot establish native named-step correspondence.

A bounded independent discovery on unchanged product `1be5c90` reproduced
the same Vite bytes in [47822478315](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47822478315),
probe commit `b3154bd52e78d7ebf9503f5b3b251dfd3b424124`. The current Vite ZIP
contained nine job-shaped entries and zero step-shaped entries. Additional
completed public runs from jq (`47721922703`), Vitest (`47787152490`) and Rollup
(`47754620087`) also emitted only `UNKNOWN STEP`; their ZIP inventories likewise
contained no step-shaped entries. The inventory describes the observed archives
and does not establish why the external source changed. No API labels were
substituted, and the pinned named-step expectation remains unchanged. The
inventory helper now runs before qualification so failed captures retain this
bounded diagnosis too. Native raw logs remain outside uploaded artifacts.

OpenHands verified the same-invocation source, six-job oracle and exact recovery
of 5,079,406 bytes before its answer failed. It returned three distinct textual
Windows labels, none equal to the three expected literal labels. This does not
identify the transformation or prove that their remaining evidence fields were
correct. The follow-up instruction explains the generic `#N JOB | STEP | L...`
heading syntax without supplying answers. Normalized labels remain rejected.

Codex completed in 35,288.3 ms with one native command, one empty poll and one
shell-exit input. Transcript verification passed, then the native-write oracle
rejected an unexpected program in the shell family. The failed receipt does not
identify that program; no successful write-boundary result is inferred. The
follow-up preserves the same rejection predicate and adds only finite
executable-role categories and lifecycle counts. It does not permit another
executable, alter the product, or relax the foreground guard.
