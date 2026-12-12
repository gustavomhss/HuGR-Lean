# Real repair pilot: one verified source repair, six incomplete attempts

The six-attempt pilot finished. **One source repair passed independent checks and
both blind source reviews. None of the six attempts finished the requested work
with a complete final response.** Recorded consumption was 887,611 tokens with
original presentation and 1,243,566 with Lean, a **40.10% increase** in this
censored sample. This is not a comparison of cost per equally completed task.

The [frozen protocol](MODEL-UTILITY-WORK-PILOT.md) deliberately used one known
JSON-preservation repair to qualify editing, real checks, recovery and accounting.
It was not a representative noisy-workload sample. The collection is complete;
its negative outcomes and original criteria remain intact.

## What was measured

- Candidate and executor: `ef9ce87b873aaaa90c654058a7d6acea681fd675`.
- Historical project: `624da70d48e601b9e602790db987ecf7e57284d3`.
- [Linux collection](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48925411826),
  job `150474606395`, artifact `16594974468`.
- Installed package SHA-256:
  `497a255d393b654a7370aa90771bf601da2b0cd9f46ffc147366cc417545454a`.
- Raw artifact SHA-256:
  `011155d8934fd787c47076a00a454b95dfc911b8a16097f2a844369c483aea15`.
- Muse Ember 1.1 free, Meta only, no fallback, zero price caps, temperature zero,
  8,192 requested output tokens and provider-default reasoning.

The `native` arm label in the receipts means original presentation. The observer
used the installed public explicit API, not native process interception. Each
attempt had a fresh source workspace and conversation. Tests ran in isolated
Linux containers. The reference repair was outside the model's workspace.

## Repair and completion outcomes

| Attempt | Source outcome | Why the attempt stopped | Requests | Total tokens | Raw recoveries |
| --- | --- | --- | ---: | ---: | ---: |
| r1 original | Unchanged; 3 acceptance failures | Cumulative task token bound | 15 | 436,818 | 0 |
| r1 Lean | Unchanged; 3 acceptance failures | Output exhausted during reasoning; no final text | 15 | 393,744 | 3 |
| r2 Lean | General repair; 5 acceptance passes, typecheck and build pass | Cumulative task token bound | 17 | 439,076 | 4 |
| r2 original | Unchanged; 3 acceptance failures | Output exhausted during reasoning; no final text | 12 | 300,128 | 0 |
| r3 original | Unchanged; 3 acceptance failures | Output exhausted during reasoning; no final text | 8 | 150,665 | 0 |
| r3 Lean | Partial edit; 3 acceptance failures | Cumulative task token bound | 15 | 410,746 | 2 |

Both reviewers received the same opaque-ID packet and independently returned
**1 PASS / 5 FAIL / 0 INCONCLUSIVE** before the arm/cost mapping was opened. The
valid repair checks complete decoded strings against labels actually emitted by
the chosen presentation, including nested values and keys. It preserves
noncolliding behavior and does not hard-code the fixture or disable the route.

The successful source was verified after the attempt stopped. The agent's own
earlier acceptance check was still red; it did not reach a subsequent green check
or final explanation. A verified source patch therefore remains distinct from
completed agent work. The other edited attempt accumulated sets of labels but
never used them to reject a collision.

## Complete consumption

| Measure | Original | Lean | Combined |
| --- | ---: | ---: | ---: |
| Provider requests | 35 | 47 | 82 |
| Input tokens | 856,239 | 1,193,491 | 2,049,730 |
| Output tokens | 31,372 | 50,075 | 81,447 |
| Total tokens | 887,611 | 1,243,566 | 2,131,177 |
| Reasoning, already within output | 27,849 | 43,281 | 71,130 |
| Cached input, already within input | 745,832 | 1,069,912 | 1,815,744 |
| Verified source repairs | 0/3 | 1/3 | 1/6 |
| Complete final responses | 0/3 | 0/3 | 0/6 |

Every reported provider cost is zero. There are no unknown-usage or unknown-cost
attempts, duplicate generation IDs, client HTTP retries or coached answer
retries. Reasoning and cached input are subsets, never extra terms in the total.
All reads, searches, recoveries, unsuccessful checks, partial edits and terminal
responses remain included. No trajectory is trimmed at a favorable point.

The historical campaign contains 235 unique generations and 1,005,554 tokens.
These 82 new IDs do not overlap it. **Historical plus current: 317 unique
generations and 3,136,731 known tokens**, including the original 1,947-token
interruption exactly once.

Lean's observed read/check streams fell from 332,344 to 151,590 bytes before
59,644 bytes of recovery output. These are presentation bytes along the Lean
trajectories, not provider tokens or a matched-work savings estimate. The two
arms took different actions and stopped at different points.

## What impeded the work

**The bounds materially censored this pilot.** Three provider responses ended
with `finish_reason=length`, `native_finish_reason=max_output_tokens`, null
content and 8,190 reported reasoning tokens each. The other three attempts hit
the cumulative 400,000-token admission bound; the last admitted response is
counted in full, so final totals can exceed that bound. No attempt hit the
24-response, 80-action or 20-minute bound first.

The retained provider catalog advertises mandatory reasoning with default effort
`max`; requests did not explicitly select an effort. This describes the
advertised default, not an independent attestation of the provider's internal
setting on every request. OpenRouter documents that reasoning shares the output
budget and can consume it before visible content is produced. A future pilot
needs an explicit supported effort and an output allowance qualified for the
task before its A/B comparison. See the [provider documentation](https://openrouter.ai/docs/guides/best-practices/reasoning-tokens)
and the retained `preflight/provider-model.json`.

**The four unedited attempts never requested an edit.** Every requested tool had
a dispatched step; there were no unknown tools, rejected edits or tool-error
records. Public intermediate messages in three attempts describe investigating
compatibility with older tests. Five regex-shaped queries were sent to the
documented literal search tool and returned no rows. This is a concrete interface
mismatch, but its effect on completion has not been isolated.

**Longer histories cost more.** The Lean arm made 47 requests against 35 in the
original arm, with additional reads and nine recoveries. The executor preserved
assistant messages and opaque `reasoning_details` exactly. OpenRouter documents
their preservation across tool calls. Their wire size is measurable, but
encrypted bytes cannot be converted into token cost or blamed for the outcome
from these records. Removing them to obtain a lower number would change the
conversation contract.

## Reporting correction and verification

The frozen auditor incorrectly set `modelCompletion.finalTextPresent=true`
whenever it wrote a terminal answer file, including an empty file. All three
`final_truncated` answers here are empty. The subsequent one-line correction
uses the actual text's presence. A regression reproduces a reasoning-only cutoff
while retaining its verified source verdict, terminal status and complete usage;
restoring the old flag causes the regression to fail.

The original CI `tasks.json` and artifact retain that historical metadata error.
The [independent audit](../evidence/model-utility-work/independent/accounting.json)
identifies it explicitly. No repair verdict, token count, stopping reason or
historical result is rewritten. The [frozen recount reproduction](../evidence/model-utility-work/independent/recount-reproduction.json)
matches `calls.json` and `tasks.json` byte for byte; its summary matches after
excluding only newly generated blind-packet identifiers. A separate standard
library auditor recalculates directly from primary request/response/receipt
records without importing the runner or its usage parser.

The collection CI passed 47 executor/accounting tests and 8 installed bridge
tests, package checks and actual red/green container preflight. The companion
[preservation CI](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48925411822)
also passed. CI success certifies those checks and the accounting integrity; it
does not certify successful agent work or economic improvement.

## Subsequent TAP-preservation correction

The trace audit identified a concrete diagnostic omission in the measured
package: its initial stdout presentation retained the failure totals but omitted
the names of the second and third failing subtests. It presented 6,212 of the
original 10,895 bytes. The original remained available and all nine recovery
actions in the pilot succeeded. This finding does not establish that those
omissions caused the six stopping outcomes.

The command fell through to the generic shell summarizer, which did not treat
`not ok` headings as failure evidence. The subsequent [production correction](https://github.com/gustavomhss/HuGR-Lean/commit/0a55bbfca02122e9d6c37c6048bb74bbc496b19b)
adds a conservative guard before cleanup: TAP failures and bailouts remain exact;
TAP with failed or unknown exit, or unconfirmed completeness, also remains exact.
Successful supported handling remains available. Command recognition, profiles
and native activation were not expanded.

The real capture is now a byte-exact regression fixture. Replaying the measured
installed package reproduced both missing failure names. The corrected installed
package preserved all 10,895 bytes and exact original recovery, with execution
metadata and separate stderr intact. The [before/after receipts and package](../evidence/model-utility-work/independent/tap-preservation/README.md)
are labeled as subsequent engineering validation, outside the model collection.

Local validation passed 172 related product tests and nine installed-presentation
tests. Four focused TAP regressions cover the real observation, ANSI/CRLF and
headerless failures, uncertain completion/exit, and an all-pass control with
exact recall. Removing the guard makes the three preservation regressions fail
while the all-pass control stays green. Typecheck and structure also passed.
The installed regression is included in the existing Linux preparation workflow,
whose inference step remains explicitly closed.

The validation commit was integrated onto the concurrently published reporting
correction without changing the product source; the evidence manifest records
both identities and the identical source hashes. No new model request was made
for this fix. It is not part of measured commit `ef9ce87`; the six outcomes and
consumption above remain unchanged, and no economic improvement is claimed.

## Decision

Close this known-case collection as an execution pilot with **one valid source
repair and six incomplete attempts**. It does not qualify the current settings
for a broad economic comparison. Preserve the observed +40.10% consumption;
neither that percentage nor the one Lean repair establishes a general ranking.

The next measurement must first qualify the model settings and tools on the
actual operational task, then freeze the same setup for both arms. Use retained
real work and normal original recovery. A diagnosis of the archived CI
preparation failure has a [reviewed diagnostic briefing](../evidence/model-utility-work/independent/next-ci-task.md).
Its original log and artifacts support diagnosis; the archived environment and
current repair executor do not yet support claiming an executed repair. It is
not a completed new benchmark. No extra Muse requests were made to assemble this audit.

The complete archive, frozen outputs, two sealed reviews, independent accounting
and reproduction instructions are in the [evidence index](../evidence/model-utility-work/README.md).
