# Protocol 10 independent technical source review

Reviewer: `/root/leslie_lamport_continuation_review` (Lamport technical review role).  
Date: 2026-12-06.  
Scope: source, preserved development controls and admission invariants. This reviewer made no provider request, accessed no credential, ran no native probe, and changed no author or historical artifact.

## Decision

**GO for the reviewed source to proceed to canonical exact-head Linux qualification. No remaining source blocker identified. This is not inference admission.**

Reviewed integrated source: `b56fbb487dea05e959b61c107c5d9dc4e3d07f6f`. Closed immutable parent: `18649abdc95f48699a93992ac6063afa7f4ac5b2`. The contract/planner/driver author's stable commit is `ae6cf5c53bb7b425ea46ad3c9660c99fc2d5228f`; its four files match the integrated source. The native code is integrated through `b1fd9e2bbd75e70de7b40082ea0e0a2edff2ff9b`, followed by `f43ad07619beb38495e010d3872ba51d4d8c9fad`, whose sole change exposes the already existing export-process receipt in the returned observation.

I checked the integrated Git delta with rename detection disabled: all 16 changed paths are additions. No historical tracked file was modified, removed or renamed. The later commit `1b9cb92c70045bb21b46fe01519e193d9900c5e0` adds only retained development evidence and the independent method memo. Every source hash below still matches the reviewed integrated source. Protocol 9 remains closed at HOLD; product source and the release registry are unchanged.

Before inference, the parent still needs canonical qualification and raw evidence for the published exact source, reviewed qualification/pins, the complete frozen prepared bundle and manifest, independent method review, and publication of the admission hashes and fresh output path. Development controls and this source memo cannot substitute for those gates.

## Concrete findings and their corrections

### A nominal cleanup reserve did not bound pending resources

The old receiver used `server.close(callback)` alone. An incomplete HTTP request could hold its active socket indefinitely. The old process helper waited for child `close`; a detached descendant inheriting stdout could keep that promise pending after the leader exited or was killed. A post-await elapsed check cannot preempt either wait. An outer subreaper used only around a smoke fixture would not correct the admitted study path.

The new receiver owns its sockets and requests, allows a 1000 ms drain, then destroys remaining owned connections and records a mandatory collector error. Already received spans remain available. The new process path puts each actual native child under a Linux child subreaper, records the native worker separately from its supervisor, adopts/reaps detached descendants, and bounds inherited-pipe closure. Forced or unproved cleanup invalidates the observation even if the leader exited zero. Targeted tests exercise these actual helpers.

### The four setup commands initially retained the old helper

Review found that `--version`, `models`, `debug config` and `debug agent` still used historical `execute` and mostly checked exit zero. That contradicted the per-native-child ownership contract and could hide forced descendant cleanup.

The corrected driver imports the new helper from the frozen bundle only after `validateBundle`. All four commands use it, and save their process receipt before applying the strict normal-process guard. The guard requires normal worker/supervisor exit, consistent identities, no timeout/truncation/force/failure, subreaper ownership, complete cleanup, and no remaining or forcibly killed descendants. Exit zero alone cannot qualify setup.

### Qualification initially checked the outer fixture owner but missed inner contradictions

I evaluated the initial validator purely in memory using the four preserved r2 reports. It accepted the valid baseline but also accepted normal-case copies with `backendReceipt.cleanupComplete=false`, nonempty `remainingChildren`, an incorrect supervisor PID, or `execution.cleanupComplete=false`. Protocol 9's observation summary did not know the new ownership fields, and a clean outer fixture owner did not prove the inner receipt.

The final planner independently validates attached-client, read-only export and backend receipts. Forced backend termination is accepted only as the designated negative control, which still must prove complete cleanup and absence of remaining processes. Review also caught a temporary schema mismatch: the Python handler records requested Linux SIGTERM as numeric `15`, not string `"SIGTERM"`. The final guard matches the real receipt.

On stable author commit `ae6cf5c`, my pure in-memory check accepted the four r2 controls with each corresponding raw export receipt attached to an in-memory copy. It rejected seven contradictions: incomplete backend cleanup; surviving normal-backend child; wrong supervisor identity; incomplete attached cleanup; incomplete export cleanup; surviving forced-control child; wrong requested-signal representation. The setup guard rejected exit zero with forced descendant cleanup. No original file was modified. Synthetic wrapper hashes used in this validator exercise were test inputs, not CI qualification.

## Invariants reviewed in the admitted path

The new observer cancels its owned SSE subscription after the native/export/SDK evidence barrier, awaits cancellation, then requests backend termination. A separate normal-backend guard remains mandatory. Intentional local abort, complete framing, successful attached CLI or known SDK usage cannot replace backend termination and ownership proof. Telemetry remains open through backend closure; final analysis follows receiver closure.

The 10000 ms reserve remains inside the unchanged 120000 ms generation and 300000 ms workflow caps. Its declared components are SSE cancellation 1000 ms, backend grace 5000 ms, other-child grace 1500 ms, receiver drain 1000 ms, with the balance for ownership/reaping and bounded bookkeeping. Official Code Mode executor/process limits are unchanged. Monotonic postchecks reject phase/workflow overruns. These mechanisms do not assert recovery from every operating-system failure: any unproved receipt remains a hard stop.

The strict generation parser is unchanged. The actual prompt contains the complete literal nested envelope and explicitly requires an object-valued `answer` with exactly one nonempty `code` string and empty `limitations`. Preparation, validation and the actual submission path check the assembled instruction and example. A flat answer string remains an ordinary known-cost generation failure; it is not repaired or executed.

The identical earlier-capture clarification appears in all eight Code Mode final templates and in the dynamic prompt for success, ordinary failure and unexecuted programs. It gives no receipt fact and does not assert producer success. Native/Lean prompts, corpus, original questions, rubric/oracle, views, order and trial count are reused. No-gain/reconstruction requirements and the complete-cost gate remain active.

Malformed generation and ordinary program/read/delivery failures retain observed costs and take the fixed final-error path when observation is complete. Cleanup, evidence, identity, access/policy, accounting or deadline failure blocks the next submission. Remaining slots stay unattempted. No repair, operator retry, old-answer substitution or resumption of Protocol 9 is admitted.

## Independent inspection of development r2 evidence

Directory: `/tmp/l99-native-lifecycle-qualification-20261206-r2`.

I reconciled each raw backend and attached receipt, export receipt, SSE status, lifecycle receipt and delivered request body with its report. All four user messages exactly match their 4211-byte prompt, SHA-256 `267d1a5db226411e60685bc790ef8bebaf3b36a398fde92279e79910b57a9088`. The literal example was delivered and accepted by the unchanged parser. These are local synthetic responses, not model utility or real model-token measurements.

| Control | Observation | Accounting and ownership |
| --- | --- | --- |
| normal-a | Complete; valid generation; cleanup about 32.5 ms | Synthetic 42 input + 7 output retained; internal/outer cleanup complete; no force |
| normal-b | Complete; valid generation; cleanup about 39.5 ms | Same known synthetic usage; internal/outer cleanup complete; no force |
| malformed | Complete observation; malformed generation rejected; cleanup about 35.5 ms | Known synthetic usage retained; strategy failure without observation hard stop |
| forced | Exact owned backend SIGSTOPped externally after the ordinary evidence barrier; requested SIGTERM followed by SIGKILL after 5002 ms | Observation rejected; known synthetic attempt usage 49 retained; qualified phase/condition totals null; orchestration invoked observation once and left the next slot unattempted |

The forced control has complete framing and intentional local SSE closure while backend cleanup remains disqualifying. Its raw receiver reports no access/collector errors. The owned backend/group ended. The outer fixture supervisor reports no remaining children and no additional kills. The 49-unit attempt is independently known; the generic summary label about unknown/unreconciled phase cost is not evidence that this attempt's usage was lost.

The r2 observer hash is `b62e495c422cce0c08d16d9ed600e578b0451a6521d7c8a1999427b8b1b0a5b6`. The integrated observer differs only by exposing the existing export receipt without stdout/stderr in its returned object. The r2 observations remain development evidence at their original hashes and cannot silently become qualification of the later integrated source.

| Development report | SHA-256 |
| --- | --- |
| `normal-a/report.json` | `2eb7bcdc18033a3f89b10a52ad305fdeba5e144a89e1cf5c00ccea6911dce04b` |
| `normal-b/report.json` | `d689e812fe5d40fce7955bb89a7caf3025394c7b32e79ce50f5ec3e51d895c9e` |
| `malformed/report.json` | `91867d4b74c9386ed4e72e54069bca071f784c155d838b080d4b7cba5e71bf95` |
| `forced/report.json` | `baaacf0d52eb049a0fb98531ce440caf6b92ce9f1072b35d969c1435d3bf53e8` |

## Test and mutation records inspected

I read `/tmp/l99-native-lifecycle-validation-20261206/validation.json` and its raw mutation output. Removing the explicit complete-SSE-frame gate made the relevant test fail. Exact restoration returned the original observer hash and seven passing native tests. The suite covers actual incomplete OTLP socket destruction and adoption/reaping of a detached child retaining stdout.

I read `/tmp/l99-codemode-v10-contract-author-20261206/evidence-index.json`, its mutation receipt and source. Flattening only the actual prompt example failed with the parser unchanged; exact restoration returned contract SHA `90957f079919dada30eaa888119e000e5b144c7c9d56e45dee20442733a782e5`. The stable author record has 11 passing focused tests, typecheck and structure checks. Final tests include the specific setup and inner-ownership counterexamples found in review.

The integrated log `/tmp/l99-codemode-v10-integration-20261206/tests.log` shows 48 passed, zero failed and zero skipped. Typecheck, structure and build logs are also retained there. I inspected the records rather than starting another native probe. My own executions were source/evidence reads and pure in-memory validator checks.

| Integrated validation log | SHA-256 |
| --- | --- |
| `tests.log` | `7463e2751769d9ec0e8453c01e620ff66543112f4b2bc3b528419b150a1fccdd` |
| `typecheck.log` | `049d9b860cc3989bb315fe7d38dbe357c86b6ee4c81703809b10ce0d235f69aa` |
| `structure.log` | `8597bf7d33766048d165d4d19a778c2d6ee2d9b9e2a12324082021918c85b803` |
| `build.log` | `733d4775ab56ced359785436d9bb2dba011c879bb12d4bd453389f5a01ac9dfc` |

## Remaining admission conditions and practical limits

1. Run canonical exact-head Linux CI with source and workflow SHA equal. Retain all nineteen existing official-runtime proofs and all four serial native controls, their raw bodies/evidence/ownership receipts, source hashes and build inventory. A setup-only green result is insufficient.
2. Bind native qualification to the same CI artifact and source as official-runtime qualification. Independently reconcile retained raw evidence and inventory. Match the actual native generation-prompt hash to the frozen plan, rather than accepting a template name or declared success counter.
3. Freeze and publish the new pins, source/runtime/client/model identities, complete 24-workflow/32-phase bundle and manifest before inference. Every helper, including the Python owner, must remain pinned before admitted dynamic imports. Preserve the existing official vendor/browser and native identities.
4. Record method approval and perform the final independent qualification/bundle binding review. This source memo stays conditional until those checks and publication are complete. Use a fresh output path and close the matrix after any hard stop.

The internal cause of Protocol 9's forced shutdown remains unknown. Its normal legacy baseline does not reproduce the failure; these controls do not establish that an open SSE subscription caused it. This is bounded lifecycle hardening plus an explicit prompt contract. The comparison changes three declared factors together on four already seen captures, so it cannot isolate causal contributions or establish unseen-data performance. This review does not promote the experimental candidate, rewrite historical verdicts or authorize merge/release.

## Reviewed integrated hashes

| File | SHA-256 |
| --- | --- |
| `docs/plans/observed-output/CLIENT-UTILITY-CODEMODE-V10-PROTOCOL.md` | `8ed8a8bfcf2d67bf5867c3f218193cb334f79d44bcca9109d9bc92d82d58db28` |
| `docs/plans/observed-output/CODEMODE-V10-IMPLEMENTATION-NOTES.md` | `3d977c275cf77e60aec870a2bc9ce7fede7dadc0428cb1d553775d947d5fba13` |
| `.github/workflows/codemode-followup.yml` | `9530980002571e1daeeebd863d1d88fd0fe187b8f838404605cc63a87b45dc7f` |
| `scripts/observed-output/codemode-followup-qualification.mjs` | `8d23a16f51fe6a2652eaa613970534e2bee2c784cbc700029ad4766732cf6f52` |
| `scripts/observed-output/utility-client-lifecycle.mjs` | `b40327296c43b8d89daa98071438aa50602c36a2f3e922244e4f2a98b4630024` |
| `scripts/observed-output/utility-client-lifecycle-process.mjs` | `0e36cdcbb8679feff921037309edcb5b7dcfdb57cb5abd3c43b69db03370a61b` |
| `scripts/observed-output/utility-client-lifecycle-process.py` | `f836f35d7881bcbee1039501f99aef082550c362651cadf19fbd56f04bdc2e48` |
| `scripts/observed-output/utility-client-lifecycle-receiver.mjs` | `19a0cb19611f1ff333b9181687e9ba6edad4625976621a0bdc861a04d68e5969` |
| `scripts/observed-output/utility-client-lifecycle-smoke.mjs` | `ba6987728d61799ae9f0d4eed1127444f53d34b2069f5363c8d34a5dffb94a9e` |
| `scripts/observed-output/utility-codemode-generation-contract.mjs` | `90957f079919dada30eaa888119e000e5b144c7c9d56e45dee20442733a782e5` |
| `scripts/observed-output/utility-codemode-v10-plan.mjs` | `38d68e58d5cdc7e61e4f66300e913c0e6c73d3fa17b888c7607a15f0022b01ca` |
| `scripts/observed-output/utility-codemode-v10.mjs` | `8611d274f4e0a2d453529e8d2618d20b4606df8948bf23b02f43894c713eec98` |
| `tests/observed-output-utility-client-lifecycle.test.ts` | `4fe3aca61c3d790e1171b2561b8580f50e0986c1d61a959044e4976c523ff094` |
| `tests/observed-output-codemode-v10-study.test.ts` | `85f515877a92abe81b2cdc2f494bd5e082e15334d555d65acc33bb4ed87b401a` |
