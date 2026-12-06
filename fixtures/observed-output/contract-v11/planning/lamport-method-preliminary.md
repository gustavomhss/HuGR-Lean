# Protocol 11 — independent preliminary method review (Lamport invariants/evidence lens)

**Decision: HOLD for final admission.** The bounded experimental design and revised common task are methodologically supportable. This is not permission for a provider submission, a semantic-success finding, or a deployment endorsement. The exact final source, successful exact-source Linux qualification, retained CI archive, reviewed pins, final frozen bundle and two actual final review receipts have not yet been presented together.

Reviewer: AI method reviewer `/root/p11_method_lamport`.
Review fixed at: 2026-12-06T22:10:46.408600+00:00.

## Independence and scope

I reviewed the protocol, frozen systems and contract, original corpus and capture archive, prospective task revision, runner/accounting/native observer/bundle/admission/qualification sources, relevant tests and the prospective offline grading tools. The main stable source was `c51961dfba4593b0697bcab0ca53e7af5689eb1c`. Grading tools were initially inspected at `5292011b46783f3101b51d26af37de4d4094aa82`; the concrete consistency correction was independently inspected at `442056e0e9c737e1a96e2c7ce2aaf94771333972`.

I did not author or tune study code, contracts, cases, prompts, oracle facts or grading outcomes. I made no provider calls, used no credentials, and made no GitHub writes. I did not read `planning/house-method-preliminary.md` or another new review. The requested limitations and revision documents describe reasons for the prospective amendments; I independently checked those amendments and independently recomputed the relevant preservation and cue counts.

The governing method is: each conclusion must follow from the admitted evidence at the stated boundary, and every state transition into a submitted or credited slot must preserve the freeze, observation, cost and termination invariants. A hash of a claimed receipt is not evidence of the receipt's contents unless those contents are retained and checked.

## Evidence directly checked

The original corpus manifest SHA-256 is unchanged:

`1c5ec5b8d65ba8923032a1a47c855a94ef80bc02c2e0542c9b27770773aef2f2`.

Using the stable Git objects, I verified every one of its 30 listed files against length and SHA-256, opened the retained ZIP and verified all 90 indexed archive members against their actual bytes. The ZIP is 182,885 bytes, SHA-256 `4ffc8e012e891c76b2da873884501618c77b5bec43ed0021bc4643ead1872608`. These checks are stronger than trusting the JSON index alone. The retained run describes successful capture run `47705392574`, attempt 1, source/workflow `e98af7997b1394f6ef3ed6ecdcc2771f6d657a59`, with the historical candidate source tree `78ee9ba04ac329c27ca20937eb1373f949d84be1`. I treated that evidence as capture qualification, not as qualification of the new study harness.

I independently read each native request and result and re-derived every original case using the retained oracle. The generated original case object was exactly equal to the original manifest entry. The expected-fact generator reads only the matching request and result for answer facts; it does not fill answers from setup logs, broker storage IDs or configuration. The request/RPC/text/send boundaries agree. Capture supervision identifies two distinct Kafka clusters, two producer processes with ordinary exits and no forced signals, and terminated broker groups with planned SIGTERM and no surviving group.

I executed the unchanged reducer offline and independently expanded every changed view using `tests/helpers/kafka-copy-oracle.ts`. This reproduced each entire original string, including field order, types, lexemes and whitespace. The singleton was byte-identical without expansion. The recomputed view hashes match the retained preservation receipt.

| Case | Native bytes | Lean bytes | Native cue copies | Lean cue copies | Independent result |
|---|---:|---:|---:|---:|---|
| Versions/provenance | 21,519 | 11,810 | 8 | 3 | Complete original reconstructed |
| Partial fanout | 5,799 | 3,603 | 2 | 1 | Complete original reconstructed |
| Equal occurrences | 7,319 | 3,762 | 5 | 1 | Complete original reconstructed |
| Singleton preview | 2,728 | 2,728 | 1 | 1 | Byte-identical passthrough |

The phrase counted is the generic advice in the business payload beginning “Controlled native evidence.” It is a real part of the captured result, but it was deliberately supplied by the corpus constructor. Native transport does not make this a naturally sampled production corpus.

## Common task and oracle judgment

The separately recorded task revision is justified before inference and leaves the original corpus, native evidence and system bytes unchanged. It makes observed address value types explicit for case 2 and atomicity explicit for case 4. It also removes the case-1 ambiguity under which a correct historical/current distinction could fail solely for not quoting a warning or supplying a field path. These are common-task changes applied identically to all four arms, with before/after hashes, not answer repairs after seeing outcomes.

I find the revised common questions and critical rubric coherent and visibly answerable from the permitted evidence:

- Case 1 has three revision/state groups, with differences from the first item at indices 2, 3 and 7. Current source coordinates, current destination write coordinates and preserved historical header coordinates are separable in the receipts. The historical coordinates are strings. Returned order does not by itself establish the event's chronological evolution.
- Case 2 has failed indices 0 and 3 around successful indices 1 and 2. The successes share a current source occurrence but have different destination clusters/writes. The failed items contain errors and indices; the missing returned source/write receipt cannot be reconstructed from the successful siblings, historical headers or setup facts. Matching request fields can still be reported as intentions. An error's quoted destination name must not be promoted into a write receipt.
- Case 3 has five successful copies and three distinct source occurrences. The repeated source groups are [0,3], [1,4] and [2], while all five payload values are equal. The equality of payload bytes cannot identify distinct Kafka addresses as one occurrence or establish cross-partition causality.
- Case 4 explicitly returns applied false and a no-write note while exposing numeric zero written fields. These numbers must be retained as observed fields without becoming a real destination record. The oracle's mechanical `currentDestination` projection needs its accompanying `writtenCoordinateInterpretation`; graders must not mistake that projection for a successful-write assertion. Intended destination partition/offset are absent.

The corpus uniformly uses present-null inspection and absent approval; it supplies no coverage of all other presence/value combinations. Grading should not invent coverage or additional common requirements. Additional short field paths and explicit source labels required by the explicit public system are a separate diagnostic. An incorrect or invented pointer is still an unsupported assertion in any arm.

## Invariants supported by the inspected implementation

**Freeze.** Exact hashes bind the two public systems, model/provider configuration, historical reducer source tree and original corpus. Preparation recomputes Lean views and complete user prompts. Before every submission, the runner rechecks source, manifest/artifacts, native binary, dependency preparation and effective native configuration. Synthetic delivery checks inspect the actual native request and prove both selected system variants are delivered, with no explicit-system leakage into current arms. Final review must check the revised tasks are covered by these same mechanisms.

**One planned matrix, no adaptive repair.** The matrix generator implements the stated 4-by-4 rotated order and reverse order in the second trial, for 32 distinct final slots. One new empty native session is created per workflow, with tools disabled. Prompt text is identical across contract variants within each representation. The 32-entry ledger retains unattempted slots after a stop. No availability-model call or model-answer repair is present in the P11 path.

**Actual start spacing and cap.** The runner waits at least ten seconds after the previous observation finishes before starting the next observation, so variable backend startup cannot shorten the actual attached-client start interval below ten seconds. Preflight, generation/observation, cleanup and evidence persistence are inside the monotonic 300-second workflow budget. Ten seconds are reserved for cleanup. An overrun disqualifies the workflow and blocks later submissions; the separate cap receipt handles the case where persistence itself crosses the cap.

**Observation is distinct from semantic success.** Qualification requires a complete native SSE/session-export/SDK span reconciliation, unique session and attempt identities, admissible model/provider parameters and proved owned-process cleanup. Only the exact legacy shape problem is released for an observed malformed answer. Malformed or semantically wrong text with qualified observation remains charged and does not cause a semantic retry. A finish at the length cap can remain observed while failing the final-answer structural diagnostic. Infrastructure, accounting, route, access, freeze and cleanup defects stop later submissions.

**Complete costs.** The SDK adapter's positive input/output inclusive totals are cross-checked against SDK-delivered OpenRouter counters. Reasoning/cache detail is not added twice. Every observed attempt counts; duplicate observations of the same trace/span are deduplicated, conflicting identities cannot produce complete totals, and known unique attempt costs survive an incomplete run. The four condition totals use all eight planned finals per condition and include system and response text. They are SDK totals, not an independent billing measure or proof of the number of provider HTTP requests.

**Qualification.** The proposed controls exercise both actual system variants, a malformed final with retained usage, and a forced owned-backend cleanup followed by a 32-slot stopped ledger. The load-bearing mutation removes the observation-stop gate, requires the forced-cleanup test to fail, restores exact original source bytes, then requires the same test to pass. These are meaningful intended gates; the final successful exact-source Linux receipts still have to be supplied and independently inspected.

## Concrete findings and remaining admission blockers

1. **Task revision application was absent from the reviewed stable harness at c51961d.** `readCorpus`, `studyPlan`, bundle preparation/revalidation and `REQUIRED_SOURCES` still used the original tasks without applying or pinning `task-revision.json`. The parent identified this as work in progress. Final admission requires the correction in executable code, negative tests for changed/omitted revisions, and inspection of the final prompts and common rubric. The explanatory markdown alone cannot satisfy this gate.

2. **The stable admission function did not validate actual retained review and qualification archive bytes.** At c51961d, `validateAdmission` checked declared CI properties and two arbitrary digest-shaped review claims; the final receipt files and actual CI archive contents were not loaded there. A digest-shaped field and a reviewer name do not prove approval. The parent identified stronger binding as work in progress. Final admission requires validation of the retained successful exact-source Linux CI record and archive, member hashes and qualification report, and both actual independently authored final review receipts tied to the same bundle/pins/source/output location. A capture-only CI run is insufficient.

3. **No final exact bundle/pins/CI set has yet been reviewed.** Every source or grading-tool change after qualification changes the object requiring review. The final admission must identify one exact candidate commit, one successful Linux run at that source, the unchanged historical reducer source tree/build, one pinned corpus and task revision, a complete frozen bundle, and the fixed fresh output directory. This preliminary document must not be substituted for either final approval.

4. **A concrete grading reconciliation defect was found and corrected prospectively.** At grading commit 5292011, two independently valid sealed reviews could be reconciled with inconsistent per-field decisions. I reproduced a synthetic result with `answered=false`, `correct=true`, `wholeAnswerCorrect=true`, `qualifiedTaskCompletionCredit=true` and status `reconciled`. I reported that failure before any inference. Commit 442056e now rechecks `correct => answered` and `wholeAnswerCorrect => every critical item correct` after adjudication and explicitly requires both answered/correct for credit. I inspected the exact diff and ran all five prospective grading tests successfully, including the conflicting-resolution controls. This particular blocker is resolved at that commit. Those corrected tools and their imported `codemode_v10_grading_packets.py` helper must be part of the final frozen source inventory and exact-source checks.

5. **Final grade interpretation remains an explicit human/agent responsibility.** The offline tools preserve all 32 slots, raw malformed/unqualified text, the revised common task, exact delivered representation and public system. They separate content grades from observation qualification and deny unqualified text task completion credit. The hashes and seal mechanism do not themselves prove reviewer isolation or semantic truth. Two fresh semantic reviewers must seal independent judgments before seeing each other's grades, condition mapping, order or costs. Reconciliation explanations must address supported versus unsupported claims, not merely choose favorable booleans. No automated schema check can supply the semantic promotion decision.

## Supported bounds and eventual decision rule

The experiment can support a descriptive diagnosis of these four deliberately constructed, semantically cued cases under the specified model, free Nvidia route, native host, public systems, cap and frozen representations. Within a representation, the evidence string is fixed for the current/explicit contrast. The contrast estimates the effect of the whole explicit instruction package under these conditions, not one uniquely isolated instruction mechanism.

Across representations, complete information is preserved but repetition and salience change. The cue counts above establish that cue influence cannot be assumed to cancel. Any positive Native/Lean result therefore remains conditional on these cued tasks; it cannot establish uncued production reliability. Four cases and two repeats also cannot justify population superiority, general noninferiority, confidence claims based on treating rubric rows as independent trials, or universal reliability. The singleton verifies a no-gain representation control, not deterministic identical model replies or costs.

Semantic admissibility, byte preservation and deployment acceptance must remain separate. A proposed use requires all critical questions to be answered correctly in both trials, no worse overall correctness/follow-up than the comparable native condition, and at least 20% lower complete SDK input-plus-output tokens under the same public contract. Native failure cannot rescue a Lean critical error. Incomplete accounting cannot establish the token gate. Explicit-contract-dependent benefit applies only to that contract. Earlier P10 critical failures remain relevant. The final delivery registry must separately keep the HOLD Kafka reducers inactive by default and qualify the exact integration source; historical candidate evidence must not be regenerated from a later gated registry.

## Final-review handoff

Provide the exact final source commit, pins path/SHA-256, successful Linux CI record, artifact ZIP and index, qualification report, bundle path/manifest SHA-256, fixed output directory and final receipt format. I will independently recheck that concrete set and either identify a blocker or write an actual final receipt. Until then this review remains **HOLD**, with no provider submission authorized by this document.
