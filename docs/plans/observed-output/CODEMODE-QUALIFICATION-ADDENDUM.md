# Code Mode qualification: review corrections and complete proof

This addendum supplements the unchanged `CODEMODE-COMPARISON-PLAN.md` and its
frozen four-case source inventory. It adds narrowly targeted technical probes
before any model request; it does not change the economic corpus, questions,
rubric, candidate, model or historical measurements.

## Problems found and corrected before the study

The first local implementation passed four complete-string round trips and
eight refusal/error/timeout controls. Lamport then identified two actual gaps:
Playwright changes some values before a Node-side encoder can inspect them, and
Chromium runs in a detached process group that a worker-group kill does not own.
The original twelve passing development results remain retained as limited
evidence. They are not the final arbitrary-program qualification.

The shared browser-compatible codec now encodes the official outcome before
`page.evaluate` returns. The boundary carries a JSON string and Node restores
the explicitly supported values. The same codec protects reader arguments
before the exact-match gate, including an extra own `__proto__` field. Unsupported
types and the 262,144-byte output ceiling cause explicit program delivery
failures, with retention of logs/outcomes stated accurately. The vendor
dispatcher, executor and normalization remain unmodified.

The Linux Python supervisor activates and verifies child-subreaper status,
checks ownership of its actual Node child, and remains alive to reap detached
Chromium descendants after a forced worker stop. It enumerates only its own
direct children by the kernel parent relation, not process names. It first
reaps natural exits and gives closing pipe readers up to one second within the
same cap. Only still-live owned children require a forced kill. The Node parent
checks artifact size before reading, and consumers check elapsed time through
receipt parsing against the complete process cap.

The first development subreaper probe relied on `task/*/children`, a file absent
in this local sandbox. It failed: its empty list did not establish ownership,
and the overall cap was exceeded. It is retained as a failed probe. The revised
implementation uses `PPid` from procfs and asserts the real spawned child is
visible before executing. A subsequent busy-loop probe demonstrated a worker
and Chromium in distinct groups, actual forced termination/reaping and no
remaining children. A normal-exit probe also exposed premature kill accounting
for adopted zombies; the final implementation reaps those natural exits first.

These mechanisms establish observed ownership/cleanup for this Linux setup.
Unavailable procfs, failed subreaper setup, transport loss or emergency cleanup
produce failed/unknown evidence, not a universal termination guarantee.

The first published setup checkpoint had no executed CI job. After fixing the
workflow environment, bootstrap `509af9338abc6e00d70245d90a4c6ab517d79ee9` passed
run `47671129485`. The first implementation CI, run `47672152327` at
`de2fc823e71c7caa9356ef9a85f03f5bb153db5b`, failed because shallow checkout did
not contain the pinned base used by `git diff`. The workflow now fetches history.
No failed or bootstrap-only run is admission evidence for Protocol 9.

## Final required deterministic cases

| Group | Required probes | Count |
| --- | --- | ---: |
| Original complete receipt round trips | versions, partial-fanout, unrelated-equal, no-gain | 4 |
| Reader and executor refusals/errors | changed argument, extra field, extra own `__proto__`, changed name, no read, caught second read, unknown tool, runtime error, asynchronous timeout | 9 |
| Actual browser delivery | literal names/exceptional primitive round trip; undefined with logs; Map refusal; sparse-array refusal; full-output size refusal | 5 |
| External process ownership | busy JavaScript preempted, detached Chromium descendants terminated/reaped | 1 |
| Total | All required; no favorable subset | 19 |

The external preemption control must fail execution while demonstrating observed
cleanup within its four-second cap. It is a successful **negative test**, never
a successful model workflow. Every ordinary positive/control execution requires
normal cleanup, no forced kill, exact runtime identity and complete delivery.

The qualification report includes a complete built JavaScript inventory, source
tree, descriptor/vendor/bundle/browser identity, all outcomes and process
receipts. Protocol 9 admission requires every named probe, their counters and
the independently retrieved successful exact-head CI run. Passing only the old
twelve cases can no longer admit the study.

## Independent review and preservation tests

House reviewed the 24-workflow/32-submission method and found two accounting
bugs in the first harness: an SDK terminal error could be treated as valid code,
and an unknown later attempt erased earlier known cost from the diagnostic
subtotal. Both now have protecting regressions. Failed terminal code is not
executed; complete cost and strategy success remain separate. Known subtotals
sum individual SDK attempts once without fabricating missing totals.

Retained destructive probes cover the persistent reader violation ledger, safe
own-property preservation across the codec, rejection of code from a failed
SDK attempt and preservation of known cost before an unknown retry. Every
mutation failed its protecting test and the original bytes were restored before
the green suite. Study-agent stdout transcriptions are explicitly identified as
copies of tool-captured output, not original host-saved log files.

The official client was also exercised against a deterministic local loopback
provider fixture: one synthetic observed SDK request, exactly 42 input plus 7
output tokens, no real provider/model request. That qualifies the observer's
mechanics; the synthetic 49 tokens are not economic study cost.

The final CI and study reports, rather than this development narrative, supply
the definitive head/run identities and results. Real requests require the
separately reviewed Protocol 9 bundle and authorized provider access.

## Final admission-order review, before activation

The first complete CI at `c442ba674009757e43ac1c823f3ab225a7aed1b3`, run
`47674629914`, passed all nineteen probes. Both reviewers independently verified
the CI archive, 135 replay artifacts, 97 candidate files and the first prepared
bundle. House independently reconstructed all 32 prompt/template files and
verified all four representations. The prepared manifest was
`48fcf167638aefe2379a4624a40bce72d638e4a4de4f8bbf81efa7e964f7016d`.

Lamport then found that runtime hashes were checked too late: descriptor
construction imported the entry before validating it, and the bundle pin was
checked only after execution. The current bytes were correct, but the promised
guard did not precede the action. That preparation is retained as superseded
before activation, with zero real model requests.

Execution now requires explicit runtime pins and the browser path. Versions,
lock and entry hashes are checked before importing the vendor; executable bytes
are checked before import/launch; the unchanged browser bundle is checked before
loading Playwright or starting the browser; and the observed browser version is
checked before page setup. Callers retain prechecks and the later evidence
comparisons. A benign synthetic vendor module supplies a load marker for the
regression: an early-import mutation makes the test fail, and exact restoration
returns green. The final study harness's two accounting preservation probes were
also rerun with raw host-saved logs after the caller changes.

The protocol, questions, corpus, descriptor, prompts, views and browser bundle
remain byte-identical. Updated runtime/harness pins, CI and a new prepared
manifest are required before model execution; the superseded manifest is never
an activated study.
