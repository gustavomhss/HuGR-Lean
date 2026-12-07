# Code Mode follow-up requirements after the stopped Protocol 9 run

Status: unactivated requirements and concrete contract correction. This file
does not amend the completed observations, authorize resuming the interrupted
matrix, admit a new model campaign or change any historical protocol/harness.
No new provider request is part of this document.

## Correct the generator contract before another campaign

Protocol 9 rejected four observed generations before official execution. The
responses were valid JSON with a nonempty string at `answer` and `limitations`
equal to an empty array. The frozen parser required an object at `answer` with
exactly the property `code`. The prompt did not communicate that nested shape
unambiguously. Both independent reviewers identified this as a material defect
in the benchmark prompt that escaped the pre-execution review.

The proposed replacement instruction is concrete:

> Return exactly one JSON object with this shape:
> `{"answer":{"code":"<nonempty JavaScript program>"},"limitations":[]}`.
> `answer` is an object with exactly one property, `code`, whose value is a
> nonempty string. `limitations` is an empty array. Return the complete JSON
> object as the response, with no additional text.

This must be reviewed as part of a new, separately versioned generation prompt.
It must appear in the actual prompt bytes delivered by the native client. A
contract qualification should verify that the example in that prompt is
accepted by the new parser and that string-valued `answer`, extra fields,
missing fields and malformed JSON fail as declared. Retain a negative mutation
that removes or changes the nested-envelope requirement. Such tests establish
interface coherence; they do not predict model adherence or code quality.

Keep the complete official descriptor, original question/call and neutral
captured-result reader. Do not add oracle-specific hints, answers, convenience
projections, an operator repair step or a hidden alternative parser. The four
already rejected programs remain unexecuted records of Protocol 9. Do not
retrofit their envelope, discard their costs or treat a later run as their
continuation.

## Qualify native backend shutdown before another campaign

The sixteenth submission returned an SDK response but its owned OpenCode
backend did not exit within the fixed 5000 ms graceful shutdown allowance. The
supervisor recorded SIGKILL/forced cleanup. The frozen observer correctly
withheld complete observation qualification and stopped the remaining matrix.
The current receipts establish that event, not the backend's internal reason.

Before selecting a remedy, reproduce and inspect the owned native backend
lifecycle using the existing local synthetic-provider fixture. Retain process
ownership, termination timing, stream closure and explicit final receipt
states. Collect diagnostics that identify outstanding handles/connections or
shutdown work without recording credentials. A local synthetic response is
qualification evidence only and must remain outside model-utility accounting.

Do not qualify a future observer simply by ignoring forced cleanup, treating
the complete SSE frame as a normal exit, relabeling SIGKILL, or erasing the last
known SDK usage. Select and document any lifecycle change from actual evidence.
If a shutdown bound changes, preregister the whole phase/workflow caps and
cleanup reserve coherently before inference. Preserve all old observer bytes
and the stopped run. Include a deterministic forced-shutdown negative control
that still blocks remaining submissions, retains known costs and verifies that
owned descendants have ended.

## New admission, separate from Protocol 9

Only after the prompt contract and native lifecycle qualify should a new plan
freeze its complete corpus, prompts, parser, observer, runtime, caps, matrix,
budget, failure rules and independent grading. Use a new output directory and
new manifest/pins, reviewed and published before any inference. All comparisons
must use complete new observations; do not splice the sixteen existing calls
into a repaired matrix or replace its unattempted slots with later answers.

The Code Mode executor still requires its official vendor/browser identities
and complete reader/delivery/cleanup proofs. A later valid workflow must count
generation plus execution-result interpretation and all native SDK retries.
The inherited Lean preservation and critical-correctness gates remain active.

This is a research follow-up. It supplies no basis to merge, release or promote
the experimental Kafka copy representation. The production source tree and
prior protocol decisions remain unchanged.
