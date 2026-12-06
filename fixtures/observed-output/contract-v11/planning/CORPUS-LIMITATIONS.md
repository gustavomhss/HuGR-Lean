# Prospective limitations of the Protocol 11 corpus

This note is fixed before the first real Protocol 11 model submission. The original native corpus manifest remains `1c5ec5b8d65ba8923032a1a47c855a94ef80bc02c2e0542c9b27770773aef2f2`. The captured requests, responses, source facts and first successful capture are unchanged.

## Controlled evidence contains generic semantic advice

The captured business payload's `detail` field contains: “Controlled native evidence. Equal business fields do not collapse different Kafka occurrences or turn preserved historical headers into a current write receipt.” This advice was authored before native capture and before inference. It contains no case-specific expected indices or addresses, but it is a semantic cue relevant to the task. These are controlled native captures, not a naturally sampled production corpus.

The original and Lean conditions preserve the same logical evidence. They do not preserve literal repetition of this cue:

| Case | Original cue copies | Lean cue copies |
|---|---:|---:|
| Versions | 8 | 3 |
| Partial fanout | 2 | 1 |
| Equal occurrences | 5 | 1 |
| Singleton preview | 1 | 1 |

The independent preliminary House-lens review measured these counts and verified complete reconstruction for the three changed representations. A change in cue repetition or salience can contribute to the Native/Lean contrast; its effect must not be assumed to cancel. Within one representation, the current/explicit comparison holds the delivered evidence string fixed. Neither contrast alone isolates one mechanism within the explicit contract.

Any semantic success applies to these controlled, semantically cued tasks. It does not establish uncued operational reliability, production readiness, or broad superiority. The first successful capture is retained without adaptive replacement or removal of the cue. The frozen system strings and reducer are unchanged.

## Scope of the cases and repetitions

All payload revisions test present-null `inspection` versus absent `approval`. They do not cover every missing/null/non-null combination. Four constructed cases and two repetitions per condition give descriptive observations; rubric rows within an answer are dependent, and the trials do not share controlled randomness. The identical singleton evidence under Native and Lean does not guarantee identical generated answers or token usage.

Historical P10 critical failures remain relevant to deployment. Passing preservation or receiving a favorable result in this bounded study is insufficient to activate the experimental Kafka reducers by default. Final integration separately verifies their exclusion from the default registry.

## Evidence

The native corpus and `ci/` capture receipts are in the adjacent `corpus/` directory. The independent preliminary review is retained as `house-method-preliminary.md` in this directory. The separate common-task revision is documented in `TASK-SPECIFICATION-REVISION.md`; it does not alter the original corpus or these limitations.
