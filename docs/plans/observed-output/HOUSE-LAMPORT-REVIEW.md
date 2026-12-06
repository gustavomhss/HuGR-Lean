# Dr. House and Leslie Lamport — adversarial agent review

**Production candidate technically approved; P2 corrected; protocol 4 local
native observation approved by both agents and exact-SHA CI confirmed.** The user then
authorized continuation with the same independent reviewers. The historical
HOLD below remains evidence of failed methods; protocol 4 is reviewed separately
in the resumption section. The PR receipt identifies the current exact tooling
SHA and CI result. No local fixture is a real-model utility result.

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

## Historical P2 correction and verification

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

## Historical qualification: two distinct failures, both preserved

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
only inside this archived experiment. At that checkpoint, the active
runner/protocol/bundle remained unchanged from `712bfc`.

**Both Dr. House and Leslie Lamport confirmed HOLD after independently reading
these receipts.** Neither failure reopens P2 or invalidates PR192's qualified
native preservation proof. No further attempt, timing adjustment, synthesized
CLI event, alternate frontend, model substitution or pin change was used to
produce a green result. A documentary branch based on `712bfc` preserves this
record without triggering another smoke on `codex/lean-utility-access-review`;
the workflow and its evidence gate are unchanged.

## Protocol 4 resumption after the user's authorization

The user authorized continuation with the same independent agent pair. The
replacement observation method is explicit in protocol 4 before any corpus
trial: subscribe to the owned server's official event stream before creating a
fresh empty session, let the official attached CLI submit once, then reconcile
native events, read-only export and SDK attempts before shutting down the owner.
CLI bytes remain literal, including empty output. The real-model campaign keeps
its ordinary native provider, model, access identity and endpoint. The separate
local fixture explicitly uses utility-fixture/boundary on loopback, with no real
model call. No login or provider proxy was introduced for the real campaign.

The author used isolated worktree commits `591f6706d72cd06a27f7b72098fc24c6a8a552fe`,
`f7eb4128589e3f9974306b869bc1c456f4895477` and
`076f270e73391cdbfe2ef00e0c35e8fb90a3441f`. These local commits identify author
checkpoints; the published integrated source and tree are identified in PR194.
The failed-attempt archives include the exact relevant source bytes, so evidence
does not depend on unpublished author branches.

### Adversarial findings and corrections

Both reviewers required actual server readiness before session creation, a single
prompt submitter, a monotonic whole-session deadline, bounded owner cleanup and
final reanalysis after closure. Idle events and quiet intervals do not prove an
export barrier. Each retry must match ordered SDK lifetimes; repeated busy status
is state, not an extra attempt. Unknown cost-bearing observations remain unknown.
Content-only disagreement, invalid JSON and output-length failures retain an
otherwise fully observed positive cost while making the answer unsuccessful.

The review also closed error-path gaps: malformed SDK lifetimes cannot escape
before receipts are saved; access-limit words inside ordinary prompts/answers do
not classify a quota block; only native error/retry and failed telemetry/process
channels do. Config parsing precedes receiver creation. Spawn receipts determine
whether the CLI was started; native events, export and SDK records establish
prompt acceptance. Unknown observedModelCalls remain null.

The first fresh local attempt exposed native registry notifications. Static
inspection of the pinned schemas, emitters and 43 modules defining 45 builtin
plugins established a finite rule: plugin.added with its exact known id;
catalog.updated, reference.updated and integration.updated with empty payloads.
No wildcard or arbitrary event ignore was added. Metadata may arrive after a
model step because bootstrap is asynchronous. Integration invalidation can also
accompany credential bookkeeping; the separate connection notification stays
rejected. Models-dev refresh stays rejected because the frozen environment
explicitly disables that path. The second capture identified integration.updated;
its single-entry correction was reviewed independently before a third attempt.

Owned shutdown may close the stream with TypeError / terminated / UND_ERR_SOCKET.
Its classification requires prior cleanup intent, a complete final frame and a
matching normal owner process receipt. The original cause and phase stay saved.
Premature closure, missing/foreign receipts, forced termination, parser error,
external abort and deadline remain fatal. Lamport separately checked a deadline
after beginClose; a later normal receipt did not convert it into success.

### Three distinct local attempts, no erased failures

| Protocol 4 attempt | Fixture requests | Native SSE | Export | Outcome |
| --- | ---: | --- | --- | --- |
| [First](../../../fixtures/observed-output/utility-client/native-events-v4-failed/SOURCES.md) | 1 | 13,528 B / 68 events | Not reached | Failed; primary cost unknown |
| [Second](../../../fixtures/observed-output/utility-client/native-events-v4-integration-failed/SOURCES.md) | 1 | 14,810 B / 72 events | Captured | Failed on unsupported integration notification; primary cost unknown |
| [Third](../../../fixtures/observed-output/utility-client/native-events-v4-qualified/SOURCES.md) | 1 | 14,836 B / 72 events | Captured and reconciled | Complete local proof; 49 synthetic tokens |

All three CLI invocations exited zero with original stdout and stderr of 0 B.
The third attempt captured one doStream attempt and its outer span, the exact
fixture JSON and synthetic usage 42 input + 7 output. There was no reconnect,
timeout, force or truncation. Native event order, full transcript, final parts,
export and SDK inventory reconciled before normal owned cleanup. It is a new
proof on corrected source, not a replayed report from either failed attempt.
The eighteen readable capture files and source hashes are indexed by manifest
`6bc4a9f715d192876f3859f7f2354dd1e808ad122a102325b055336e06229a00`.
Report SHA-256: `536ea9ccae8bbfb603d5464b13557921c373e4bfc94c88e847c9c6d954c8f51e`.

**Dr. House and Leslie Lamport independently approve this third local capture.**
Each decoded the original SSE and compared all 72 objects with the saved NDJSON,
then reconciled the real export and SDK records without relabeling the fixture.
The final two messages and four parts, one attempt, synthetic usage and normal
cleanup agreed. Lamport reproduced report.analysis exactly from the saved data.
Neither reviewer reran OpenCode or a model. Their audit distinguishes CLI spawn
from native prompt acceptance and keeps the real campaign separate from the
local completion endpoint. These are agent verdicts, not human endorsements or
formal GitHub approvals; exact-SHA CI and real utility remain separate gates.

### Reviewed bytes and verification

| Final integrated file | SHA-256 |
| --- | --- |
| utility-client.mjs | `2a5333e5fe08c5d641e26e48588c9820e72a5de3405263b02983ce2b6b25f999` |
| utility-client-evidence.mjs | `73d73bf932462aa5df71b96ff7c4fa3badc9690a1bbf205c1e71b2e58533dc82` |
| utility-client-native-events.mjs | `be4798bcd6150967bb4346f1008cfef759cecf6cf805ba542ece270b64f94ed1` |
| utility-client-smoke.mjs | `a2fc65f22bececd8fbe77dce733639a68093ea8451ab650cbbcbf5c819cc5ff3` |
| observed-output-utility-client.test.ts | `06ab9e5405ee6cef0bac22aaa6091e4147b94061d85a6e7c0ec5015ee78ed208` |
| observed-output-native-events.test.ts | `64b3bd8e2b6d2fc14c388c897e0102ff5383a7042271990e4e6bc5b11ba70789` |
| CLIENT-UTILITY-PROTOCOL.md | `ddb3fd89214160ebdd0d502c033bd9409b33447b8940024b568fff68e22ea20d` |

Both reviewers approved the exact code deltas and independently ran the affected
checks. The integrated suite passed 36 tests before the final metadata entry;
its two changed tests and typecheck then passed. Three preserved mutation
receipts cover six faults: [accounting/readiness/retry order](../../../fixtures/observed-output/utility-client/native-events-mutation.json),
[metadata/transport closure](../../../fixtures/observed-output/utility-client/native-events-metadata-mutation.json)
and [connection notifications](../../../fixtures/observed-output/utility-client/native-events-integration-mutation.json).
Each mutation failed a relevant check, followed by exact restoration and green
checks. Reviewer counterexamples and mock transports are offline work, not
extra native fixture requests or real-model trials.

The protocol 4 bundle is frozen at manifest
`42b943bb3fdef83d931710e70db4de833225d114494a6312c0bd06ef0dabf003`, archive
`4c571d0884ccd31d01615000231901842bd8b27aa82bfc0cfbc894e7ddc091ba`.
It has 118 indexed files and three wrappers, retaining all 77 historical files,
34 sessions and 40 logical cells. The workflow checks the complete archive and
all three harness modules against current source, then runs the focused suite
and the same native fixture. It binds checkout and workflow SHA to GITHUB_SHA.
The exact published SHA, run, attempt and captured CI proof belong in the PR
receipt, with real access/utility kept as a separate gate.

## Exact-SHA CI and ordinary access continuation

The same reviewed tree was published as **434653ed9cb47e69fd2fbac1f64bfd3525fa89cb**,
with source tree e5a69c3cbfea67883664e379e33161c044b1f9fd unchanged.
[CI run 47556862665, attempt 1](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47556862665)
passed on that exact source SHA and workflow SHA. All 36 focused tests passed,
with no failures, skips or cancellations; structure, typecheck, build, bundle
verification and native observation also passed. This later documentary checkpoint
does not claim a new CI run of its own SHA.

House independently audited the [20 original CI artifact files](../../../fixtures/observed-output/utility-client/ci-434653ed/SOURCES.md):
14,599 B SSE / 72 events, the real transcript/export, one fixture request, one
SDK attempt and its outer span, synthetic 42 + 7 usage, literal empty CLI streams
and normal owner cleanup. The receiver's own AbortError after closure is recorded
as expected with a complete frame. The artifact ZIP is 17,482 B, SHA-256
`daf4af5cb9d965fbea6139bb2511102493736f7fd28a63adf4a307679861b7bc`.
House confirmed qualification on Linux/Node 22.17.1 without rerunning anything.

Lamport then reviewed the exact entrypoint for a single ordinary access preflight,
SHA-256 `471dabbb817df1e7f3d517598cad3c789b360fdb882ce6b80a7f7d576644a055`.
It verifies the same frozen bundle and invokes its shared observer once, after
the same four native setup checks. The original system instruction remains;
only a neutral question outside the corpus is supplied. The preflight snapshot
is an execution artifact, not an additional product command or part of the
already completed CI commit.

The [new real preflight](../../../fixtures/observed-output/utility-client/access-v4-preflight/SOURCES.md)
again encountered **free_usage_limit**. Its native retry status and the SDK
exception channel agree. One failed doStream attempt was observed; the host's
announced retry attempt 1 was interrupted before resumption. The access abort
preceded cleanup intent, so expected:false remains correct for that SSE ending.
CLI and backend received requested SIGTERM, with no timeout or force, after about
17 seconds. The original CLI streams are empty; SSE is 10,904 B / 62 events.
There was no export or completion barrier; primary usage and provider HTTP
request count remain unknown. No later provider invocation or corpus trial ran.

The archive preserves all 25 emitted files and the exact entrypoint. Report
SHA-256 is `03ca29f456701cb67c2b15922afdcec6e4ecdb5bd412b2b723b0d52fcff2e1f4`;
archive SHA-256 is `8105f4d335c447c532eda418473bf40ef3350dba76df219b2bd49697fb33fadf`.
House and Lamport independently decoded all events and checked the identities,
hashes, quota channels, unknown cost and process order. Lamport also reproduced
the failed/unknown analysis exactly. Both verified the committed capture copies
and approved the factual record and stopping decision, not access or utility.
No code correction or new attempt was indicated by this blocked capture.

## Limits that remain

The earlier no-login preflight required a 300-second watchdog after its limit
error. The new reviewed observer detected the renewed limit and stopped in about
17 seconds. Both receipts remain distinct and retain unknown cost. There are
zero real corpus trials and no semantic grades. The local completion fixture's
42 input and 7 output tokens are synthetic instrumentation checks only.

W1/W3 remain experimental. W2 and the competitive comparison remain held or
unverified as recorded in the protocol. Technical approval does not establish
real token savings, semantic correctness, competitive differentiation, or
permission to merge or publish.


## Authorized OpenRouter continuation and Nemotron selection

The user supplied legitimate temporary OpenRouter access, then explicitly selected
Nemotron 3 Ultra after the initial Gemma preflight was blocked upstream. The
[Gemma record](CLIENT-UTILITY-OPENROUTER-EVIDENCE.md) preserves that failure and the
[Nemotron record](CLIENT-UTILITY-NEMOTRON-EVIDENCE.md) identifies the active arm.
No corpus answer was observed before either model selection.

Both agent reviewers approved the protocol 6 (`5d2f40ef…`) and the two-file model
delta at author commit `0b5f407…`. House approved the actual Nemotron local fixture
and all 119 indexed files / 122 members of manifest `dee2a3de…`, including original
77 files / 34 prompts / 40 cells. Lamport approved the real neutral preflight report
`7d75f6aa…` and identity artifact `e4764ac0…` after independent hash, transcript, SDK
usage and lifecycle reconciliation. Those approvals are separate from corpus
grades and the later exact-SHA CI receipt.

Findings resolved before trials: correct active versus historical model fields;
exact native SDK provider identity; early OpenRouter quota stops; primary usage
crosschecks without double counting; policy stops preserving known cost; response
identity published only after a complete preflight; and a CI bundle gate anchored
to actual historical bytes rather than self-reported hashes. The two earlier
mutation probes remain committed, with detected failures and exact restoration.
There is no remaining source/contract finding at this checkpoint. No merge or
publication is authorized by these agent reviews.

## Completed first Nemotron round

Both agents independently finished all 34 physical / 40 logical grades before
exchanging notes. House and Lamport both approve the capture/accounting evidence
and hold utility promotion: the measured token reductions pass, but critical
answers fail. [Round-one results](NEMOTRON-ROUND-1-RESULTS.md) preserve their
separate counts, concrete counterexamples, exact artifact hashes and limits.
The 34 SDK attempts used 75,674 inclusive input/output tokens without retries.
The entire original corpus capture and prior installed MCP proof are retained.

Their original grades remain immutable. Any subsequent peer adjudication or
single permitted Kafka presentation revision receives its own record. Neither
review treats a technically reconstructible result as proof that the model
interpreted it correctly. W2 stays HOLD; no merge or publication is authorized.

## Protocol 7: final single Kafka revision preparation

Both independent agents approved the final entry, source/method and complete
frozen bundle before the revised matrix. House
[entry/bundle receipt](../../../fixtures/observed-output/utility-client/nemotron/kafka-revision-tooling/reviews/house-entry-bundle-review.json)
is `c291d9dd311f55758cb3488f1d98a741afc26f9541e252ff59efa3cd0811ace1`;
Lamport's [bundle/archive/workflow receipt](../../../fixtures/observed-output/utility-client/nemotron/kafka-revision-tooling/reviews/lamport-bundle-audit.json)
is `bbaaafa3ffe8713cba1b63dd8677dd151b96573150380a32ad7615995b92d095`.

The bundle manifest is `9303c025ee4ea82ae450d28ee90e01bfcee0b4eb11d973015406e90d182a841d`;
archive is `54bb2d89662fd825e362d5a35f5a58685dcf23539c27d151f9164a925bc31c8f`.
All 259 files are retained, including the full original bundle, all 97 qualified
JavaScript files, raw CI receipts, adjudication, unchanged baselines and the six
candidate prompts whose only change is 177 extra bytes of generic table notation.

Lamport found two concrete tooling defects before any revised model session:
a coherently edited build manifest could certify an unqualified build, and an
invalid observation with known token cost could leave the matrix running.
The final entry checks four raw qualified CI receipt hashes before parsing or
import, and stops whenever structural success is not true without discarding
known cost. Original findings, diagnostic snapshot, independent closure and
two red/restore/green mutation records remain in the
[tooling evidence](../../../fixtures/observed-output/utility-client/nemotron/kafka-revision-tooling/SOURCES.md).
Both agents found no remaining blocker. This is permission to proceed through
the exact published-SHA CI gate, not a semantic grade or promotion decision.

The revised production source already passed native qualification on
[fdc8252, run 47568794086](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47568794086).
House independently verified all eight native calls and ten resource limits in
the [retained CI evidence](../../../fixtures/observed-output/utility-client/nemotron/kafka-revision-ci-fdc8252/SOURCES.md).
No revised model call had occurred at this preparation checkpoint.

## Protocol 7: execution and both independent grades closed

The [final Kafka revision record](NEMOTRON-KAFKA-REVISION-RESULTS.md) preserves
all 18 physical sessions and 24 logical cells from the single permitted revision.
Both agents finished their new grades independently before peer exchange:
[House](../../../fixtures/observed-output/utility-client/nemotron/kafka-revision-corpus-v7/reviews/house/HOUSE-REVIEW.md)
and [Lamport](../../../fixtures/observed-output/utility-client/nemotron/kafka-revision-corpus-v7/reviews/lamport/LAMPORT-REVIEW.md)
conclude **HOLD**. Their immutable final grade hashes are respectively
`f5d04c1bae40c1a9631b577a7edcb267adfd0c2d8dd6729f55286e0c1151ca93` and
`0e5c4b9b380e54342e2991c9b92cec3edcc27c609b3b2de6db89c81352e22278`.

Both candidate difference trials still swap partition and offset. Both candidate
limited trials still describe the exact repeated second payload as empty or
unknown. Both reviewers qualify only two of eight candidate answers on all
critical criteria and one of eight overall. Their residual text/extra-claim
judgments remain separate; no favorable grader or new consensus is substituted.

Seventeen observations pass structural checks. The final no-gain candidate has
a complete captured answer/SSE frame but forced backend cleanup with SIGKILL,
so its primary cost remains unknown. Its 507 observed SDK tokens are diagnostic,
not a replacement for that unknown. The known physical subtotal is 20,341; the
full candidate cost and reduction percentage remain unknown. No retry followed.

The complete revised archive retains 312 original emitted files, and both
reviewers plus the separate accounting auditor verified the observations and
retention. Original first-round grades remain unchanged. The single revision is
exhausted: stop further formatter changes and real utility calls under this
protocol. Multi-hop and W2 remain held; return the draft PR for review without
merge, release or an unsupported competitive claim.
