# P12 terminal evidence — stopped after the first native attempt

Campaign `P12-20261206-contract-replication-1` used the published prospective freeze `e30acdf156d61edcac777dff785b1699f5566bce`, the newly explicit user authorization and two new method approvals. Its engine remains protocol 11. This is a separate replication of the four frozen controlled Kafka benchmarks; the P11 STOP evidence is unchanged.

The launcher recorded `finished`, exit code 0, at `2026-12-06T23:37:41.602926+00:00`. The engine produced a terminal report with status `incomplete; remaining submissions blocked`. Exit code 0 records successful completion of the runner's terminal bookkeeping; it does not mean successful observations or answers.

## Observed outcome and accounting

The 32 real terminal `result.json` records contain one attempted native workflow and 31 workflows not attempted after the stop. No workflow has a complete observation or valid final answer, and no nonempty final-answer text was recorded. The first workflow is `case-1-versions-native-current-1`.

The first row's `attempted: true` and the native session's `submitted: true` are engine flags derived from an attached CLI process spawning. They do not independently establish that the backend accepted or persisted its message POST. Host acceptance and provider acceptance remain unknown. The independent scoped audit, retained in `raw.zip`, states the available evidence and causal limits.

The raw engine report records zero observed SDK spans, zero observed native retries and zero known token subtotals. Its inventory is incomplete. These recorded zeros must not be interpreted as zero actual SDK attempts, provider requests, retries, usage or cost. Provider request count and all primary/input/output condition totals remain null. No qualified savings or comparative task-performance estimate can be calculated from this campaign.

`terminal-report.json` is a byte-identical copy of the original engine report, with SHA-256 `a2b7845b865fe6f6e904fdf3a57835cb38645d685ae161969731740e47c566f4`. `slot-ledger.json` indexes all 32 actual result records and their individual hashes without substituting a derived result. `accounting.json` preserves the engine values and separately explains the uncertainty. Historical synthetic qualification controls in `run/admission-evidence` are excluded from P12 campaign counts. P11 cost remains unknown and is not imported as zero or combined into a fabricated total.

## Failure evidence and final decision boundary

The independent scoped audit records premature loss of the owned local backend: the backend worker reported SIGKILL, the attached CLI encountered ECONNRESET on its loopback message endpoint and the SSE connection closed unexpectedly before intentional lifecycle cleanup. The sender of the signal and its underlying cause are unknown. These artifacts do not establish OOM, provider failure, a platform approval rejection or launcher cancellation as the cause.

Some raw analyzer messages, including `policyViolation: true`, exported agent/model mismatch and assistant-count complaints, are consequences of the missing export and incomplete evidence barrier. They do not prove that a provider rejected this model route or that the platform rejected this authorized launch. The original flags are retained, with their limits explained in the audit.

The raw engine promotion value `HOLD pending independent semantic grading` is an original pre-review placeholder and remains untouched. The final campaign disposition is recorded separately in `decision.json`: STOP because the native observation is incomplete; no qualified quality or token-cost comparison and no promotion. Completion of independent availability reviews does not create semantic evidence for absent answers. Kafka experiments remain inactive by default. This closure includes no resumption, replacement or new campaign execution.

## Evidence retention

`raw.zip` retains the actual run and launcher trees under `run/` and `launcher/`, the independent scoped audit under `audit/`, and preservation records under `preservation/`. `raw-index.json` gives member paths, byte counts and hashes plus the archive digest. The `raw-evidence/` directory is a local archive expansion for inspection and is not an additional publication source.

All 475 original regular files, totaling 5,639,305 bytes, were copied byte-for-byte after terminal state. The only exclusions are the two reproducible copied dependency directories:

- `run/native-runtime/current/config/opencode/node_modules/`
- `run/native-runtime/explicit/config/opencode/node_modules/`

Their dependency identities and installation receipts remain in the original run and frozen admission. No source file was deleted or rewritten. The retained original index identifies each source path, its archive path and its original byte hash. No global application database, global credential file or unrelated session was searched or copied by the preparer.

Credential-shape scanning examined retained bytes without knowing, retrieving or printing the user's credential. Its scope and findings are retained in the preservation report. Archive verification and the final publication index are separate from semantic grading and from operational qualification.

## Fresh independent grading packet

`grading-packet/reviewer/packet.json` and the two reviewer templates were produced by the unchanged `contract_v11_grading_packets.py` builder from this P12 terminal report and all 32 original result records. The packet SHA-256 is `650b92013b1cb499b25424eeed8b434b05f6016253bef365bbb89af9c54cbdec`. The engine schema stays protocol 11; `grading-context.json` supplies the P12 campaign identity externally.

Only the reviewer packet and the appropriate template should be supplied to each fresh independent grader. The private mapping, accounting, trial/order labels and the other grader's work must remain unavailable until that grader seals exact judgment bytes. Missing answers must retain null content judgments; neither the preparer nor a reconciler may invent semantic scores for absent text. Both fresh independent reviews and reconciliation are complete; see [grading/README.md](grading/README.md) and [grading/reconciliation.json](grading/reconciliation.json). Each review preserves null judgments for all 32 missing-answer slots and all 200 critical criteria. There are zero available answers, so no accuracy or meaningful semantic-agreement rate is reported. The final decision cites the actual seals and reconciliation.

## Scope of this preparation

This preparation made no provider call, started no OpenCode process, read no real credential and made no retry or input adaptation. It preserved and packaged the terminal outcome. No promotion, production reliability claim or savings claim follows from these incomplete observations. A new campaign, if ever requested, would require its own prospective authorization and admission; this stopped matrix is not resumed or repaired by these artifacts.
