# Protocol 9 outcome: stopped comparison, HOLD

Date: 2026-12-06. Decision: **HOLD; the planned comparison is incomplete.**
The admitted run attempted sixteen of thirty-two planned native submissions.
A forced shutdown of the owned OpenCode backend made the sixteenth observation
unqualified and triggered the prespecified global stop. The remaining sixteen
submissions were retained as unattempted. No matrix resumption, operator retry,
repair, fallback or replacement trial was performed.

This run also exposed a material ambiguity in the benchmark's generation
prompt. All four observed Code Mode generations were rejected by the declared
response parser before official execution. The prompt did not unambiguously
state the nested envelope required by that parser. These observations cannot
support a claim that the official Code Mode executor failed, or that Lean is
superior to a correctly specified Code Mode integration.

## What was admitted and observed

The frozen design uses four previously captured, completed Kafka copy results,
three conditions (original/native text, unchanged Lean view, and official Code
Mode orchestration), and two trials: twenty-four workflows, thirty-two fresh
native no-tools submissions and twenty-four final-answer slots. Code Mode
requires generation plus a fresh final-answer submission; both stages and all
native SDK attempts count. This is benchmark orchestration, not native Code
Mode tool integration inside one OpenCode conversation.

The actual run used OpenCode 1.18.17 and the fixed
`nvidia/nemotron-3-ultra-550b-a55b:free` route, NVIDIA only, no fallback,
temperature zero, 4096 maximum output tokens and reasoning disabled. All
sixteen observed SDK responses matched the required model/provider identities.
Each reported zero monetary cost. This describes the retained responses, not a
complete provider billing statement or an observed provider HTTP-request count.

| Observation | Retained result |
| --- | ---: |
| Planned workflows / fresh submissions / final slots | 24 / 32 / 24 |
| Attempted submissions / observed SDK calls | 16 / 16 |
| Unattempted submissions after mandatory stop | 16 |
| Distinct native sessions / observed native retries | 16 / 0 |
| Workflows with complete observation | 11 |
| Structurally successful workflows | 8 |
| Available raw final answers / qualified final observations | 12 / 11 |
| Code Mode generations admitted / official executions | 0 / 0 |
| Known physical SDK-token subtotal | 38,307 |
| Complete condition totals and all three comparison ratios | Unknown |

The original machine report is preserved byte for byte, alongside a separate
mechanical accounting audit. The raw observation archive contains 341 indexed
files, including all native events, SDK spans, session exports, prompts,
generation failures, process receipts and explicit failed/unattempted slots.
Only seventy disposable native-runtime installation/cache/config/state files
are excluded from the public archive; the original observation files are not
abridged. The temporary key file was removed, its orchestration copy was cleared,
and a post-run check found none of the thirty-two receipt-recorded native PIDs
still present and no credential-token pattern among the 407 run files checked.

Sources: [original report](../../../fixtures/observed-output/codemode/study/results-20261206/report.json),
[accounting audit](../../../fixtures/observed-output/codemode/study/results-20261206/accounting-audit.json)
and [observation archive index](../../../fixtures/observed-output/codemode/study/results-20261206/observations.json).

## Mandatory stop: native backend shutdown

The final attempted phase was `multihop-case-4-no-gain-codemode-1-final`.
Its attached CLI exited normally. The SDK recorded a stopped response and a
known usage record of 627 input plus 97 output tokens. At 17:28:16.383 UTC the
observer requested backend termination. At 17:28:21.384 UTC, after the fixed
5000 ms grace interval, force was requested; the backend ended with SIGKILL
and `forced: true`.

The SSE record has a complete frame. Its termination is still unqualified
because the owned backend did not close normally. The observer therefore
correctly withheld full accounting/observation qualification and stopped the
rest of the matrix. A complete frame, a final SDK response and a shell exit
code of zero do not override this gate. The launcher itself exits zero after
the harness retains the incomplete result; the study's status is determined
by its receipts and report.

The known 724 tokens remain in the diagnostic subtotal. They do not turn that
phase or its workflow into a fully qualified observation. The available
receipts do not establish why the backend failed to shut down, nor do they
establish actual loss of a span or token record. There is no basis to relabel
this event as a Code Mode executor failure or a provider access block.

The protocol explicitly prohibits resuming an interrupted matrix and requires
remaining slots to be left unattempted after forced cleanup. The stop was
triggered by this independent lifecycle event, not by an operator deciding to
stop after the generation-format failures.

Sources: original phase receipts inside
[observations.zip](../../../fixtures/observed-output/codemode/study/results-20261206/observations.zip),
[independent shutdown review](../../../fixtures/observed-output/codemode/study/results-20261206/reviews/cleanup-stop-lamport.md)
and [frozen protocol](CLIENT-UTILITY-CODEMODE-PROTOCOL.md).

## Generation contract: a benchmark defect that escaped review

The actual frozen generator instruction says:

> Return exactly a JSON object with answer containing only a nonempty code
> string and limitations equal to [].

The parser requires this envelope:

```json
{"answer":{"code":"..."},"limitations":[]}
```

The four observed responses instead used this syntactically valid JSON shape:

```json
{"answer":"...code...","limitations":[]}
```

The prompt does not explicitly say that `answer` is an object with a property
named `code`. Its wording reasonably permits a string-valued `answer`. The
official descriptor specifies the tool's code argument but does not resolve
that external answer-envelope nesting. The exact nested grammar appears in
the written protocol and parser, not unambiguously in the prompt delivered to
the model.

The parser behaved according to the frozen specification, and the harness
followed its declared invalid-generation path: retain the raw response, omit
execution and make the fixed final-answer submission with the explicit failure.
That procedural compliance does not remove the prompt defect. The pre-execution
review did not detect this interface gap; both independent reviewers recognized
it after the observed mismatch. The first three response shapes and delivered
prompt bytes were independently checked by Lamport, and the mechanical audit
verifies the same shape for all four attempted generations.

No generated program reached the official executor. No program was extracted,
rewrapped, manually run, repaired or retried. The nineteen earlier manual
qualification controls established the executor/reader/delivery implementation;
they are separate from model utility and cannot substitute for a successfully
admitted model-generated program.

The defensible conclusion is that this particular orchestration did not
complete its Code Mode tasks. These results do not demonstrate inability of
the model to produce useful code, inability of the official executor to run it,
or an advantage of Lean over a properly specified Code Mode comparison.

Sources: [House finding](../../../fixtures/observed-output/codemode/study/results-20261206/reviews/generation-contract-house.md),
[Lamport finding](../../../fixtures/observed-output/codemode/study/results-20261206/reviews/generation-contract-lamport.md)
and the generation receipts indexed in the observation archive.

## Accounting: partial observations, no complete comparison

The audit sums each distinct observed SDK attempt by trace/span identity.
Input and output totals include generation, repeated code, final interpretation,
errors and normal native overhead. Cache details are not added a second time.
No cost is imputed for an unattempted submission. The final known usage survives
the unqualified cleanup as a diagnostic observation.

| Condition | Planned workflows | Complete observations | Submissions attempted | Known input | Known output | Known subtotal |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Original/native text | 8 | 4 | 4 | 14,880 | 1,265 | 16,145 |
| Lean view | 8 | 4 | 4 | 10,156 | 1,338 | 11,494 |
| Code Mode orchestration | 8 | 3 | 8 | 8,569 | 2,099 | 10,668 |
| Total observed | 24 | 11 | 16 | 33,605 | 4,702 | 38,307 |

These are known partial subtotals, not whole-condition totals or a completed
leaderboard. The planned second trial was not attempted. Code Mode's subtotal
also includes the last unqualified final phase. Lean/original, Code
Mode/original and Lean/Code Mode remain explicitly unknown under the frozen
accounting rule. No percentage reduction or cost-gate success is inferred from
the partial matrix. The generation-contract defect separately limits the
interpretation of the Code Mode arm.

## Independent final-answer grading

The packet contains all twenty-four final-answer slots. Review IDs were fixed
by sorting SHA-256 hashes of workflow identifiers before extracting answers;
the reviewer packet omits condition, trial, usage and workflow identifiers.
House and Lamport graded independently and sealed their item-level files before
comparison. Twelve available raw answers were content-graded, including the
last recorded but observation-unqualified answer. The other twelve slots retain
null judgments; they were not assigned invented answers or zero-cost trials.

The reviewers agreed on all twelve whole-answer verdicts and forty-six of
forty-eight observed critical-criterion verdicts. The two critical disagreements
concern the same explicit header-type requirement in the native and Lean
version-provenance answers. House required the earlier partition header string
`"0"`; Lamport accepted numeric `0` as a normalized coordinate. Root retained
the literal frozen criterion symmetrically: the coordinate is right, but the
required header string type is omitted. Both original judgments and reasons
remain unchanged and available. Accepting normalization would add one critical
point to each of native and Lean; it changes no whole-answer verdict, successful
task credit or HOLD decision.

| Available-answer diagnostic | Original/native | Lean | Code Mode orchestration |
| --- | ---: | ---: | ---: |
| Raw final answers graded | 4 | 4 | 4 |
| Observation-qualified final answers | 4 | 4 | 3 |
| Correct critical criteria, literal reconciliation | 12 / 16 | 11 / 16 | 1 / 16 |
| Wholly correct available answers | 1 / 4 | 1 / 4 | 0 / 4 |
| Qualified successful-task credits | 1 | 1 | 0 |
| Unobserved final slots retained as null | 4 | 4 | 4 |

Code Mode's raw-content denominator includes the unqualified final answer.
Among its three qualified final observations the critical content count is
1/13. None earns successful-workflow credit: every attempted generated program
was rejected before execution. The table diagnoses the observed text and this
underspecified orchestration; it is not a qualified comparison with a working
Code Mode competitor or a full two-trial result.

Several shortcomings are independent of the header-type disagreement. Both
native and Lean answers promote a requested source address into the failed
fan-out result even though that returned error item contains no source address.
Both omit the cluster component in some complete-route identities. The Lean
version-provenance answer does not fully explain why colliding earlier headers
were retained instead of recording the current copy's provenance. Their wholly
correct answer is the no-write preview control.

The Code Mode final answers repeatedly confuse failure of the later analysis
program with non-execution of the already completed original copy call. A failed
analysis does not negate the historical receipts. These unsupported causal
claims remain separate from honest unresolved limitations and from the
generator-contract defect that denied those final stages receipt access.

Sources: [sealed House judgments](../../../fixtures/observed-output/codemode/study/results-20261206/grading/sealed/house.json),
[sealed Lamport judgments](../../../fixtures/observed-output/codemode/study/results-20261206/grading/sealed/lamport.json),
[reconciliation and sensitivity](../../../fixtures/observed-output/codemode/study/results-20261206/grading/reconciled.json)
and [reproducible aggregation](../../../fixtures/observed-output/codemode/study/results-20261206/grading/reconcile_grades.py).

## Admission and preservation

An earlier setup attempt stopped before any model submission because the native
catalog differed from its historical snapshot in exactly `family` and the
presence of `variants.none`. Its manifest, pins, report and zero-attempt status
remain intact. The separate metadata addendum admitted the exact observed
snapshot before inference while preserving strict whole-object comparison and
all fifty-two method files. This was not a model-trial retry.

The qualified implementation is `a214529b9764edf5918c8eacfe0839014e4e0317`.
Linux CI run `47678230113`, attempt one, passed thirty focused tests and
nineteen official manual replay controls, plus typecheck, structure and build.
The final input archive and independent binding reviews were published at
`b584996be6854adf0f267e59b62878867bee20e2` before the first inference; that
exact-head CI also passed in run `47678828112`.

| Preserved binding | SHA-256 |
| --- | --- |
| Frozen manifest | `3f34fe7cecbe843d3550879c931b2ef6807d84401f07719b0f9c5c718c68f497` |
| Reviewed pins | `cd5d77087b00930c72bf264d974b3f4599e8636bc223e747469ff6e4a9efc85f` |
| Prepared archive | `c5e27f381c7de29d4bf7d2e25610c441b612cedb50b7067ef9d86e955d951430` |
| Terminal report | `d2707de9c74a8ffbdea1f9e8547a3d5a3d6d4951ef241648eca620675dcf9d66` |
| Observation archive | `09451c4f4515a09f17d27431f1743f4157f674f8f0c158937c8b7512a574ad44` |
| Blinded grading packet | `ada96765fb5826c4b9362378de6131d677fd2021d466a73974b1ad6b6ccd6335` |

Source: [metadata-qualified admission](CODEMODE-METADATA-QUALIFIED-ADMISSION.md)
and its linked original qualification, preservation and independent reviews.

## Decision and concrete follow-up

**HOLD.** The complete cost comparison is unavailable, no model-generated
program reached official Code Mode, and the generation prompt has a material
contract defect. The observed Lean answers also fail the all-critical-correct
gate under either reviewer's treatment of header normalization. This run
provides no basis to promote the experimental copy representation or reverse
any prior HOLD decision.

The follow-up is separately specified in
[Code Mode follow-up requirements](CODEMODE-FOLLOWUP-REQUIREMENTS.md): an
explicit nested JSON envelope in the delivered prompt, a contract coherence
qualification, and evidence-led native shutdown diagnosis with synthetic local
responses before any fresh campaign. It requires a new preregistered admission;
the existing run cannot be resumed, spliced into later trials or repaired in
place. No new provider calls are part of that follow-up document.

The product source tree remains
`78ee9ba04ac329c27ca20937eb1373f949d84be1`. Research dependencies and artifacts
stay separate from the product. The work remains an isolated draft PR with no
merge, release or production promotion.
