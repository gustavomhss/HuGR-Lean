# Independent House method review — Protocol 10

## Decision and scope

**METHOD GO, conditional on final exact-head qualification, reviewed pins and frozen bundle. This memo does not admit provider inference.** No material method blocker was found in the inspected protocol and concrete prompt/driver snapshots. Technical qualification and final activation remain separate gates.

Reviewer: House, an independent AI-agent adversarial review lens; not a real-person endorsement. This review used read-only source inspection. I did not run native probes, tests, a model, a provider request, or an official replay, and did not modify author or repository files. The only authored file is this memo. No assertion below treats another agent's reported test result as independently reproduced here.

Root checkout: `/workspace/scratch/774e6fc7127d/lean-l99-codemode-followup` at `5be2e6cedd22a6c10590da0d265a1158498ac31c` when this memo was sealed. Contract-author checkout: `/workspace/scratch/774e6fc7127d/lean-l99-codemode-contract-author` at `18649abdc95f48699a93992ac6063afa7f4ac5b2`. Some inspected new files were under active integration; their exact content hashes below, rather than their checkout HEAD alone, identify this review. Subsequent source changes require reconciliation at final bundle review.

Closed parent: `18649abdc95f48699a93992ac6063afa7f4ac5b2`. The root diff against that parent contains no modified, deleted or type-changed historical paths at inspection. The historical Protocol 9 document, planner and driver also compare byte-for-byte with that parent. The product source tree remains `78ee9ba04ac329c27ca20937eb1373f949d84be1`. This is a research follow-up and provides no merge, release or product-promotion approval.

## The three declared changes are methodologically coherent

The protocol explicitly declares (1) the literal nested generation envelope, (2) separately qualified ownership and shutdown of the native observer, including a 10,000 ms cleanup reserve, and (3) a uniform earlier-capture clarification in Code Mode final prompts. It does not retrospectively repair Protocol 9's rejected generations, costs, stopped matrix or grades. It correctly says that a new outcome cannot identify the isolated causal effect of one change.

The actual contract module contains this exact generation example:

```json
{"answer":{"code":"<nonempty JavaScript program>"},"limitations":[]}
```

It also specifies that `answer` is an object with exactly the `code` string property, that `limitations` is empty, and that no extra text is allowed. The same unchanged strict parser is imported from the historical driver. Its refusal of string-valued `answer`, extra/missing fields, native-terminal failure and output-length exhaustion remains deliberate. The literal example qualifies envelope coherence; its placeholder is not an executable task answer and does not prove model compliance or code quality.

Generation-instruction UTF-8 SHA-256: `9b60efab4d41e0de7c91f90ed5271b3c68b896dce022b9b80268784ea4750edf`.

Every new Code Mode final uses the same context:

> This task concerns an immutable response captured from an earlier producer call. The code and execution status below describe analysis of that capture, not a new producer call. Determine facts about the earlier operation from returned evidence; if necessary evidence is missing, say so.

Final-context UTF-8 SHA-256: `3acb6a37bba233ae06424453f99c467df300fc5c0224fd6493e0267fc022b68e`.

This is workflow provenance, not an oracle hint. It distinguishes analysis failure from the outcome of the earlier producer call without declaring that the earlier operation succeeded, wrote data or had any particular version/address. Native and Lean already label their supplied text as a completed result. Adding the clarification only where an intermediate execution status creates ambiguity is coherent; all its tokens remain charged.

The contract module obtains the original matrix and fixed prompts from the old pure planner, replacing only generation prompts and dynamic Code Mode final templates. The new driver has its own execution loop and imports the new finalPrompt, so the clarified template is used when a final request is actually assembled. This avoids the closure-bound old-loop problem. The same final constructor serves valid execution, invalid generation and ordinary program failure. It includes the original question/call and complete generated program or invalid raw generation plus the actual execution/failure envelope. No additional data read, semantic projection or operator repair is added.

## Units, fairness and limits of inference

The plan retains four original seen captures, three conditions and two trials: 24 logical workflows, 24 final-answer slots and 32 planned fresh native submissions. Each Code Mode workflow uses two independent fresh sessions, with official execution between them. Native and Lean each use one. The order, original questions, calls, semantic rubric and Lean views are inherited; the metadata/configuration/model and free NVIDIA-only route remain fixed. There is no paid recovery, availability inference, manual program substitution or operator retry.

Thirty-two is the planned submission budget, not a promise of exactly 32 provider HTTP attempts: native retries remain visible and costed. New submissions cannot replace Protocol 9's missing slots. The earlier 16 attempted submissions and 16 unattempted submissions remain a closed record.

The complete descriptor is still delivered to generation, and the single generic reader exposes one immutable original capture under the exact original call. The executable receives neither oracle facts nor a receipt-specific helper. A one-execution program must discover and use the data within its execution; there is no adaptive inspection round. This remains benchmark orchestration, not native OpenCode Code Mode integration, a live Kafka write, a general multi-hop workflow or proof about all Code Mode configurations.

The four cases have been inspected and used before. Two trials describe behavior under these fixed repeated conditions; they are not an independent unseen workload sample. A favorable complete result may support a bounded comparison of these workflows on these receipts. It cannot establish population prevalence, unseen-data performance or general superiority. The protocol states these limits and excludes an automatic further campaign.

## Costs, failures and deadlines

The new driver reuses the established observation, parser, public-execution and accounting helpers. Structural answer shape is separated from independent observation completeness. A complete malformed terminal answer remains an ordinary strategy failure; an SDK attempt marked failed cannot supply executable code or a successful final answer. Invalid generation runs no program but still receives the one fixed final request, provided no hard stop occurred.

All observed SDK input/output tokens are counted, including descriptor, call, program, logs/errors, clarification, repeated context and final answer. Known-cost semantic/program failures stay in condition totals. Independent known-attempt diagnostic subtotals are deduplicated by trace/span identity. Missing phases or unknown/unqualified usage do not become zero and cannot yield a complete condition ratio. No Protocol 9 cost is reused. These distinctions are implemented by the reused summary and the new loop, rather than left only in prose.

The 10,000 ms observer reserve is inside the existing 120,000 ms generation and 300,000 ms workflow caps. For a full generation phase, the request-work allowance is reduced to 110,000 ms before cleanup. The final phase receives only remaining workflow time. Submission spacing, execution, evidence persistence and cleanup consume the same aggregate budget; reserve is not appended to it. The loop checks phase/workflow overruns and blocks further work. Official runtime bounds, output-token cap and delivery limits remain unchanged.

Wrong routing/identity, unknown or unreconciled usage, missing observation, infrastructure/transport loss, forced or unproved cleanup, interruption and deadline exhaustion remain hard stops. The current and remaining slots are retained explicitly. A hard stop closes this matrix; no resume or favorable subset is admitted. An honest statement that analysis lacked evidence remains a limitation, not successful completion of the original factual question.

## Semantic and product decision gates

The original questions and critical rubric are preserved. House and Lamport must grade independently and seal item-level judgments before reconciliation; answered facts, correctness, whole-answer correctness, unsupported claims and honest unresolved limitations remain distinct. Final text from an unqualified observation may be described diagnostically, but cannot confer workflow success. Successful execution/read contract, complete observation, semantic correctness and cost qualification are separate gates.

The Lean gate remains at least 20% reduction in complete observed model token cost together with all critical correctness and exact-preservation requirements. Byte reduction is not this token result. The no-gain control must remain byte-identical, and all reduced views must reconstruct the complete original. Failure of Code Mode does not rescue a failing Lean answer or establish Lean superiority. All three comparisons must be reported, including unknown ratios where qualification is incomplete.

## Pending admission obligations

1. Publish the final integrated source candidate and obtain exact-head Linux CI, with its actual native client binary, official vendor/browser identities, copied build inventory and nineteen official runtime controls. This memo is not a substitute for those receipts.
2. Qualify the final native observer and setup process path, including actual ownership/exit/reaping, bounded SSE and OTLP closure, and the detached-child/inherited-pipe regression. The four synthetic sessions must include two normal sessions, a malformed terminal answer and a completed response followed by forced backend shutdown. The forced case must preserve known usage, remain unqualified, block the next submission and prove its owned processes ended.
3. Verify the complete synthetic request body contains the actual newly assembled generation prompt and literal nested example. Unit assertions of a helper string alone do not establish delivery. Retain the load-bearing contract mutation and restoration evidence and the actual bounded-resource regression evidence.
4. Bind raw final qualification to the same source candidate and harness hashes as the pins, including the native observer/process/receiver modules and driver. Developmental R2 evidence that predates an additive exportReceipt return field is useful development history, not final exact-byte qualification.
5. Freeze and review the complete pins, qualification receipts, corpus/oracle/rubric, four views, 32 prompt/template files, explicit contract/context files, complete source/runtime identities, caps, order and new output directory. Verify unchanged native/Lean prompt bytes, case questions, call objects and historical artifacts, and confirm the actual dynamic final bytes follow the frozen template.
6. Complete Lamport's technical review and this review's final bundle/hash reconciliation. Publish admission with exact hashes before the first real request. No provider request is admitted by this conditional method memo alone.

The retained legacy baseline does not reproduce the historical shutdown failure. Neither normal synthetic sessions nor these design changes prove that the earlier open SSE stream caused it. The protocol appropriately keeps Protocol 9's internal failure cause unknown and describes explicit resource ownership as hardening.

## Inspected source identities

The table binds the inspected method and qualification-wiring snapshots. Reading a test or qualification driver here is not a claim that its tests were executed by this reviewer. Native lifecycle internals and their raw proof remain under the independent technical review and final admission gates above.

| Checkout | Source | Bytes | SHA-256 |
| --- | --- | ---: | --- |
| root | `docs/plans/observed-output/CLIENT-UTILITY-CODEMODE-V10-PROTOCOL.md` | 23256 | `8ed8a8bfcf2d67bf5867c3f218193cb334f79d44bcca9109d9bc92d82d58db28` |
| root | `docs/plans/observed-output/CODEMODE-V10-IMPLEMENTATION-NOTES.md` | 6218 | `3d977c275cf77e60aec870a2bc9ce7fede7dadc0428cb1d553775d947d5fba13` |
| root | `docs/plans/observed-output/CODEMODE-FOLLOWUP-REQUIREMENTS.md` | 4675 | `38419036bb71f04d29bc9d9b891da1e6aea7f60a6f7c876e408ba3c67c590959` |
| root | `docs/plans/observed-output/CLIENT-UTILITY-CODEMODE-PROTOCOL.md` | 14356 | `0151b7ac86fb32d3114a5148c3583bae1eaa8a13e112b1f5f3d3f8b3c842bd9d` |
| contract-author | `scripts/observed-output/utility-codemode-generation-contract.mjs` | 3619 | `90957f079919dada30eaa888119e000e5b144c7c9d56e45dee20442733a782e5` |
| contract-author | `scripts/observed-output/utility-codemode-v10-plan.mjs` | 29020 | `38d68e58d5cdc7e61e4f66300e913c0e6c73d3fa17b888c7607a15f0022b01ca` |
| contract-author | `scripts/observed-output/utility-codemode-v10.mjs` | 16154 | `8611d274f4e0a2d453529e8d2618d20b4606df8948bf23b02f43894c713eec98` |
| contract-author | `tests/observed-output-codemode-v10-study.test.ts` | 26946 | `85f515877a92abe81b2cdc2f494bd5e082e15334d555d65acc33bb4ed87b401a` |
| root | `scripts/observed-output/utility-codemode-plan.mjs` | 24419 | `17958383a79d0c8387007c85bc08c1205e8a389f03c80357285a3d65c4d75ace` |
| root | `scripts/observed-output/utility-codemode.mjs` | 26834 | `217d632d272a90611e78cd89e3bf5b65b230cc0a38b6aafd2ac4694f63ad4a2a` |
| root | `scripts/observed-output/codemode-followup-qualification.mjs` | 9567 | `8d23a16f51fe6a2652eaa613970534e2bee2c784cbc700029ad4766732cf6f52` |
| root | `.github/workflows/codemode-followup.yml` | 7391 | `9530980002571e1daeeebd863d1d88fd0fe187b8f838404605cc63a87b45dc7f` |

## Seal

This memo is an immutable independent pre-admission method review. Its own SHA-256 and byte size are returned to the root reviewer separately. A later final admission review must be a separate artifact; this memo must not be rewritten to claim retrospective qualification.
