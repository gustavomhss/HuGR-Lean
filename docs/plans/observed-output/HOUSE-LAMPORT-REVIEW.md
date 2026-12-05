# Dr. House and Leslie Lamport — adversarial agent review

**Final decision: production candidate technically approved; P2 corrected;
native utility instrumentation HOLD.** The current PR194 CI is red. This
documentary checkpoint preserves the failed proofs without another native
attempt and does not activate the experimental lifecycle prototype.

The user requested this specific pair of independent agents: Dr. House
(`dr_house_client_review`) and Leslie Lamport (`leslie_lamport_review`). These
are review lenses used by agents, not endorsements by the named people. The
author and integrator resolve findings; neither reviewer authors the fix.

## Scope and initial verdict

| Scope | Reviewed commit | Verdict |
| --- | --- | --- |
| Experimental observed-output implementation, PR #192 | `3e9dc5ef99213efc9616e58ea1674d3b85b990d4` | Both approve technically within its qualified scope |
| Native utility tooling, PR #194 | `b04d2bc8f0922ab0d0488de0a55ea3a4ad053567` | Both request changes for P2 below |
| Real utility and promotion | Zero corpus trials | Unproved; no merge or publication approval |

The two commits have the same production source tree:
`e5a69c3cbfea67883664e379e33161c044b1f9fd`.
The earlier generic audit remains historical; it is not relabeled as a Lamport
review. The previous green tooling CI did not detect P2 and is not evidence
that the analyzer rejected the counterexamples below.

## P2 — incomplete native inventory can receive a known cost

Lamport found that `analyze()` checked the number of CLI finishes against SDK
spans and compared the final SDK text with only the last exported assistant.
It did not reconcile the full exported transcript, CLI part identities and
event order. House independently reproduced the principal counterexamples.

| Offline counterexample on the old tooling | Old result |
| --- | --- |
| Add an earlier assistant with its own start, text and length finish to the export, but no matching CLI events or SDK attempt | Structural success; 120 known tokens; no problems |
| Change the CLI text to a different answer | Same false structural success |
| Remove the CLI text event | Same false structural success |
| Change a CLI finish's message identity | Same false structural success |
| Reverse the CLI event sequence | Same false structural success |

The added assistant's normalized counters made the missing observation visible;
they are not an admissible source for recovering primary usage. The defect is
declaring an incomplete inventory complete, not a demonstrated loss in a real
corpus run: no real corpus trial has been executed.

The correction must reconcile session/message/part identities, order, finished
steps and exact text using the observations actually provided by the pinned
client. An unmatched, missing or ambiguously correlated cost-bearing record makes
the total unknown. A fully observed extra attempt retains its known cost even
when the transcript violates the experiment's structural constraints.
A content-only mismatch invalidates the answer while retaining an
otherwise complete, positive SDK cost. Fully observed malformed JSON and
output-length failures still cost tokens. Native message IDs must never be
equated to provider response IDs: the SDK only exposes the session correlation.

## Implementation review and retained evidence

Both agents reviewed the production reducers, independent reconstruction
oracles and adapter boundary. They found no new implementation blocker:

- Occurrences, source order, identities, lexical values and failure receipts
  remain explicit. Equal content does not collapse separate occurrences.
- References resolve only to earlier inline content in the same result; the
  admitted grammar prevents literal/reference ambiguity and reference chains.
- Unknown formats, incomplete results and no-gain cases retain their declared
  preservation or existing fallback behavior.
- The bounded owned argument snapshot and structural recheck after persistence
  close the previously recorded H1 race without freezing host-owned objects.

Lamport independently ran 46 focused tests: all passed, using local Node
24.22.3 and an existing TypeScript loader. House reconstructed all eight saved
CI155 native cases, checked hashes and exact next-model bytes, and reran the
independent oracles for the four positive cases. No producer or model was run.

| Native CI155 case | Before bytes | After bytes |
| --- | ---: | ---: |
| Search difference | 5,684 | 2,103 |
| Search limited | 1,541 | 1,078 |
| Search no gain | 154 | 154 |
| Search disabled | 5,684 | 5,684 |
| Copy versions | 31,212 | 15,914 |
| Copy partial failure | 5,449 | 3,348 |
| Copy no gain | 1,410 | 1,410 |
| Copy disabled | 31,212 | 31,212 |

These are previously captured native bytes, not new model-utility results.
[CI155](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47535084432)
qualifies the implementation commit above. The native route uses the existing
MCP plugin; it does not add global Kafka shell activation.

## Correction and final verification

**Both reviewers approve the corrected content; P2 is closed.** The author
worked in an isolated worktree. Four new regression tests failed on the old
code before passing after the correction. House independently ran all 19
client tests on the final files; Lamport ran 19 and additional counterexamples,
then reviewed the small final delta without repeating unaffected tests.

| Corrected behavior | Result |
| --- | --- |
| Consistent native transcript | Structural success; known SDK cost |
| Divergent CLI text only | Structural failure; complete known cost retained |
| Missing text, unmatched assistant, conflicting IDs or reversed CLI order | Structural failure; cost unknown |
| Invalid JSON, output-length failure or fully observed extra assistant | Structural failure; every known attempt cost retained |
| Retry spans received out of order | Ordered by nonoverlapping lifetimes; each attempt counted once |
| Attempt outside its assistant lifetime, overlap or missing counter | Cost unknown |

The helper uses the native CLI/export IDs and unambiguous ordered SDK lifetimes.
It never invents a native message ID in telemetry or uses normalized exported
usage to repair absent primary counters. Correlations that fail their identity
or finish-reason check are not listed as matched.

| Final reviewed file | SHA-256 |
| --- | --- |
| `scripts/observed-output/utility-client-evidence.mjs` | `2fd994bab4e1821caee390c4cc36ee661dcbf6371120979563b17d363778437b` |
| `tests/observed-output-utility-client.test.ts` | `72b65141dfc2ad4d6feac46d0de6092656443dd476cc33c48e00cb0ac182206a` |

Two [mutation probes](../../../fixtures/observed-output/utility-client/transcript-mutation.json)
in a byte-identical temporary copy removed accounting-error propagation and
ignored divergent CLI text. Both produced regression failures. Restoration
recovered the exact reviewed helper hash and 19/19 passing tests; the reviewed
worktree was never changed during those probes.

The integrated local check passed structure, typecheck, build and **21/21 tests**
(19 tooling plus 2 corpus checks). A fresh official-client local fixture also
passed: one loopback completion, two SDK spans, synthetic 42 + 7 usage, and a
read-only export reconciled by the same helper used in the analyzer. Both
reviewers independently checked the saved native records without relabeling
the provider or model. The CI uploads the export and its stderr alongside the
existing eight evidence files.

The corrected bundle was frozen before any real trial. Its 117 indexed files
and three wrappers preserve all 77 historical files, 34 exact user texts and
40 logical cells. Manifest SHA-256:
`602966a8a53cc5d4e5ce619cb5b76844b95cf4c28140b2d7a99f14fa1493ecd3`.
Archive SHA-256:
`dd6a9fe336943d5576a8a71c15732669a977f492f38a10406cd93de42fe3e704`.
The old `b04d2bc` bundle remains in Git history; the revised harness and protocol
are checked against the new archive. No production source, dependency, model,
question, corpus or answer criterion changed.

The published tooling SHA is `712bfc90e50aa4e5fac54e12f572898ce356feef`.
[Its Linux CI, attempt 1](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47546692149)
passed the 21 tests, structure, typecheck, build and bundle checks, but **failed
the native observation step**. The earlier green run on `b04d2bc` is historical
and does not qualify this correction. The production candidate and its CI155
qualification remain at the implementation SHA above.

## Native qualification: two distinct failures, both preserved

The standalone CI fixture completed one local request, printed its expected
CLI response and exited zero. Its collector received 438 spans, **none of them
model spans**, so the smoke rejected the evidence before export/reconciliation.
The [eight original artifact files](../../../fixtures/observed-output/utility-client/failed-ci-712bfc/SOURCES.md)
are preserved byte-for-byte. Artifact ZIP SHA-256:
`02aa965a804021de31c6abb2b2da88db80ccc73c338786db776fbaaff16b7363`.

The pinned [CLI entry point](https://github.com/anomalyco/opencode/blob/02546dfc2e4515a4f90aaf9ceb3890df2ac2b479/packages/opencode/src/index.ts)
forces process exit, while its
[tracing exporter](https://github.com/anomalyco/opencode/blob/02546dfc2e4515a4f90aaf9ceb3890df2ac2b479/packages/core/src/observability/otlp.ts)
batches asynchronously. Source inspection supports a lifecycle race; the capture
alone does not identify where each missing span was lost. Increasing batch size
or waiting after the owner has exited does not establish a completion barrier.

Both reviewers recommended investigating only the official temporary
`serve` + `run --attach` lifecycle. The isolated prototype was designed to keep
the SDK owner alive until evidence completion or failure, with one monotonic
deadline, bounded cleanup and all P2 checks retained. One local fixture attempt
was made:

| Attached-mode observation | Result |
| --- | --- |
| Owned backend | PID 16; used its announced `http://127.0.0.1:4096` URL |
| Fixture completion requests | 1; no real provider or corpus request |
| CLI result | Exit 0; stdout 0 B; stderr 0 B |
| Session ID / export / observation barrier | None / not reached / not reached |
| Backend cleanup | Requested SIGTERM; no timeout or forced kill |

The [pinned attach path](https://github.com/anomalyco/opencode/blob/02546dfc2e4515a4f90aaf9ceb3890df2ac2b479/packages/opencode/src/cli/cmd/run.ts)
returns from `finish()` without awaiting the SSE consumer. The observed empty
CLI transcript is consistent with that race and cannot be filled from export.
This attempt also retained zero AI spans, but it was aborted before the
collection barrier; that fact does **not** prove a second exporter flush failure.

The [HOLD archive](../../../fixtures/observed-output/utility-client/lifecycle-hold/SOURCES.md)
preserves the exact proposed sources, twelve captured/source/validation files,
26 passing offline tests and two detected mutations. Archive SHA-256:
`0276fc2f96333c19c5b15f8464b61df0163b348c89da1feec0ee62bd44d7d390`.
Those unit checks do not qualify the native method. Proposed protocol 3 exists
only inside this archived experiment; the active runner/protocol/bundle remain
unchanged from `712bfc`.

**Both Dr. House and Leslie Lamport confirmed HOLD after independently reading
these receipts.** Neither failure reopens P2 or invalidates PR192's qualified
native preservation proof. No further attempt, timing adjustment, synthesized
CLI event, alternate frontend, model substitution or pin change was used to
produce a green result. A documentary branch based on `712bfc` preserves this
record without triggering another smoke on `codex/lean-utility-access-review`;
the workflow and its evidence gate are unchanged.

## Limits that remain

The actual no-login Big Pickle preflight reached a free-usage-limit error. It
produced 0 B stdout and 0 B stderr and required its 300-second watchdog; provider
HTTP request count and token cost remain unknown. There are zero completed real
corpus trials. The local completion fixture's 42 input and 7 output tokens are
synthetic instrumentation checks only.

W1/W3 remain experimental. W2 and the competitive comparison remain held or
unverified as recorded in the protocol. Technical approval does not establish
real token savings, semantic correctness, competitive differentiation, or
permission to merge or publish.
