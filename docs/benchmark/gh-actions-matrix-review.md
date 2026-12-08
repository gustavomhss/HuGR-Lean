# Adversarial matrix-log review after bb8

Reviewed production head: `bb8e17bf34507bf545d4ba4a31c2b6066abb1ca9`.
Base: `delivery/github-ready`. Delivery: [draft PR #193](https://github.com/gustavomhss/HuGR-Lean/pull/193).

Two fresh model-assisted reviews used the requested Dr. House diagnostic style
and Leslie Lamport invariant/counterexample style. These are not reviews by
those people. A third implementation agent independently reproduced the TAP
finding, and the profile fixes received cross-review.

The existing bb8 suite passed 2,353 tests, and OpenHands consumed its compact view
in a complete native proof. Three additional controlled counterexamples exposed
gaps in that coverage. None of the three lost the recoverable original bytes.

## R1 — P2: script source displaced the actual failure

Actions echoes a Run script before executing it. A valid script can contain a
heredoc with failure-shaped fixture text. The previous global failure scan treated
that echoed source as execution evidence before validating the header.

A 16,372-byte controlled capture with 40 such literals demonstrated:

| Observation | Reviewed bb8 | Corrected profile |
| --- | --- | --- |
| View bytes | 2,308 | 1,400 |
| Linux failure count | 40 | 0 |
| First failure excerpt | Script literal at L4 | Actual Windows assertion at L132–L134 |
| Actual assertion body and direct location | Absent | Present |
| Failure lines | Forty literals plus L132/L134 | L132 and L134 |

The correction indexes complete verified Run headers before selecting evidence.
It classifies headers even when their first command is outside the recognized
command list; this does not admit that command for cross-job comparison.
Failure counts, priority, result subjects, named-step sibling results and fallback
tails all exclude the verified source rows. Malformed headers and standalone cyan
output retain their evidence. Recognized Run scripts remain eligible for original
source excerpts; all script-source bytes remain available in exact recovery.

Regression: [gh-actions-header-evidence.test.ts](../../tests/gh-actions-header-evidence.test.ts).
The new suite was red before the fix: four failures and one preservation invariant
passed. Four targeted mutations were rejected, and source restoration was checked
byte for byte.

## R2 — P2: nested TAP lost the child assertion

Native Node TAP indents child `not ok` markers. The earlier expression recognized
only the later unindented suite failure, whose body said that a subtest failed.
The earlier actual/expected values, assertion location and stack had no direct
locator in the compact view.

An independently generated Node 24.22.3 observation changed from a first excerpt
at outer-suite L99–L107 to the complete child at L68–L97. The corrected view was
3,471 bytes. These are one local capture's physical locations and size, not
fixed limits for every Node version or temporary path.

The correction permits horizontal indentation specifically for TAP markers and
retains the original body and indentation. A child diagnostic ends at its own
YAML terminator; unknown diagnostic rows and exact bounded continuation locations
remain intact. Job, step and command boundaries still stop collection.

Regression: [gh-actions-tap-context.test.ts](../../tests/gh-actions-tap-context.test.ts).
It generates a real nested Node assertion using the executing runtime, and covers
deeper nesting, CRLF/source spans, bounded continuation and uncertain boundaries.
Six cases failed and one invariant passed before implementation. A marker-only
context mutation failed all three selected preservation probes and was restored.

The two profile fixes at local commit `3ac652fa74bc119794156d0c95b40ceadcc39f3a`
passed 108 combined focused tests with zero failures or skips. This is profile
verification, not hosted qualification of the later collector changes.
Independent cross-review also exercised indented TAP literals inside
verified headers followed by adjacent real child failures.

## R3 — P2: a handled signal changed native success into interruption

The wrapper previously applied any pending signal to an explicitly observed
native exit zero. A producer could catch SIGINT or SIGTERM, complete its original
output, and exit successfully; the wrapper still returned interruption.

A separate [hosted red probe](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47728343079)
used unchanged bb8 production files. The probe-only commit was
`0b8f2eb926a78f6da4fa43abd84a9a43e6a1d613`; its workflow verifies the production,
package and build/script source equality before compiling.

| Delivery | Native status | Activated bb8 status |
| --- | ---: | ---: |
| Targeted SIGTERM | 0 | −15 |
| Foreground-group SIGTERM | 0 | −15 |
| Targeted SIGINT | 0 | −2 |
| Foreground-group SIGINT | 0 | −2 |

All cases executed once with unchanged arguments and emitted the same 43,741
bytes, SHA-256
`12ec89501663d55a4faf2eaf0a2a7eec91d7feb6268b90e15841a787a504a1c8`.
The controlled producer records its ready, signal handler and successful exit
ordering. It does not exercise a real gh or TypeScript compiler signal handler.

[Red artifact 16020536371](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47728343079/artifacts/16020536371)
is 736 bytes; ZIP SHA-256
`25e683960416387f0831e488c578f6f4bdbb377ea2e8d4613fcdd22427a1be79`.
Its [bounded JSON](../evidence/gh-actions-logs/review-bb8/handled-signals-red.json)
contains statuses, counts, hashes and timing gates; no original stream or credentials.

The broker now acknowledges native exit separately from final terminal delivery.
The wrapper uses that acknowledgement only for phase tracking: existing
`done`/`late` records still govern completion and handoff. A signal observed before
the acknowledgement preserves an explicit native success; a signal observed
after it can interrupt pending processing. The first overall and first post-exit
signals are tracked separately, and every signal still vetoes replacement.

The phase rule is ordered by the acknowledgement received by Node. It does not
claim globally synchronized physical signal/exit timestamps across processes.

Cross-review exposed a second ordering risk in the initial correction: stdout
and the control descriptor have independent callbacks. Ruby writing the exit
acknowledgement first did not prove that Node processed it before starting
readback. An in-memory transport counterexample delivered stdout EOF first,
started readback, then delivered the queued acknowledgement; the readback's
SIGTERM incorrectly returned zero. This is a deterministic protocol observation,
not a claimed occurrence in the hosted native probe.

Document processing now waits for a validated successful exit acknowledgement.
The wait and reduction share one existing reply deadline. Missing or unsuccessful
acknowledgement, control loss or cancellation cannot authorize replacement;
`done`/`late` still controls final delivery. A separate live-control check also
vetoes a replacement if the control stream closes during reduction.

Permanent checks:

- [Protocol regression](../../tests/foreground-document-protocol.test.ts) runs
  without Ruby and explicitly controls descriptor delivery order, acknowledgement
  failure, disconnect, cancellation and signals on both sides of the phase change.
  All 21 cases passed in independent cross-review. Removing the acknowledgement
  barrier in an isolated compiled copy caused 13 failures; the byte-exact restored
  copy passed all 21. The [mutation receipt](../evidence/gh-actions-logs/review-bb8/protocol-ack-mutation.json)
  records the compiled-file hash and restoration result.
- [Installed smoke](../../scripts/gh-actions-handled-signal-smoke.py) compares
  eight native/activated cases across document and line collectors, checks the
  real Ruby broker mode, exact output, native handler ordering and one execution.
- [Integration regression](../../tests/foreground-handled-signals.test.ts)
  also injects early/malformed phase records and restores the original status
  bug as a compiled-code mutant. Restoration is byte-exact.
- Existing readback SIGINT/SIGTERM, default fatal signals, Node SIGKILL, session
  lifetime and curl collector regressions remain required.

Local Ruby is unavailable, so the new native integration test is explicitly
skipped locally. Local compilation, typecheck, Python syntax and boundary/recovery
checks are not substituted for hosted execution.

## Evidence and qualification

The production files and tarball changed in this follow-up. Earlier native
harness and named-step receipts retain their original SHA and package identity;
they are not exact-head proof for this correction. The [PR](https://github.com/gustavomhss/HuGR-Lean/pull/193)
records the revised package hash, complete hosted results, native proof attempts,
public metrics and any remaining coverage limits after CI finishes.

The Codex foreground restriction is unchanged. No harness/provider adapter,
session-owner workaround, cache exclusion, weakened recovery check, merge, tag or
release is part of these corrections.

A nonblocking observation remains: variable fractional precision in otherwise
accepted timestamps can conservatively split an observed block because ordering
is lexical. The qualified native captures use fixed-width fractions. No current
native witness establishes a correspondence defect; original bytes remain intact.
