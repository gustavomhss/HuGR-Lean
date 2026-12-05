# Execution and qualification

Status: W0 in progress. The user authorized execution on 2026-12-05, requested agent parallelism and committed Git checkpoints. This subsequent instruction authorizes execution of the reviewed plan; it does not authorize merging or publication.

- Reviewed planning commit: `4be5942f1283781c70131cb5cc98d11be97e695c`.
- Reviewed PLAN.md SHA-256: `143b9003ed8af792c71e3d8de675a9a771f4ad39446a70039577e625ceb4fc42`.
- Reconciled delivery base: `29b7d343b2a5c68e615390ca90186220becadd2c` (2026-12-05).
- Integration branch: `codex/lean-observed-output`.
- Preserve [the reviewed plan](PLAN.md) and its [review record](REVIEW.md); execution findings are recorded here and in the owned qualification notes.

## Ownership and isolation

| Work | Owner | Branch | Assigned files |
| --- | --- | --- | --- |
| W0/W1 Kafka | `execute_kafka` | `agent/lean-kafka-w0` | `qualification/kafka.md`, `fixtures/observed-output/kafka/**`, `scripts/observed-output/kafka*` |
| W0/W2 events | `execute_events` | `agent/lean-events-w0` | `qualification/events.md`, `fixtures/observed-output/events/**`, `scripts/observed-output/events*` |
| W0/W3 related results | `execute_multihop` | `agent/lean-multihop-w0` | `qualification/multihop.md`, `fixtures/observed-output/multihop/**`, `scripts/observed-output/multihop*` |
| W0 integration and W4 | root | `codex/lean-observed-output` | This manifest, common proof/CI entry points, shared registry/core/host seams and integration documentation |

Qualification notes are under this document's directory. Other assigned paths are relative to the repository root. Each agent uses its own worktree. Production format/test file ownership is assigned only after a real capture establishes its grammar. Shared-seam edits belong to the integrator and are explicit dependencies of the format work. The root publishes committed checkpoints and manages PRs/CI; agents do not race remote branch updates.

## Qualification decisions

| Objective | Primary investigation | Current state | Required before reducer work |
| --- | --- | --- | --- |
| Kafka distributed result | `denizgursoy/kafka-mcp` at `0988c0c220d909d40643632ef875c4a568a0f089` | Investigating real capture | Pin native producer, exact source unit, fields, scope and writable result boundary; freeze four cases and baseline. |
| Bounded live event result | Real browser tool with CDP/network/WS observations | Investigating real capture | Capture successive bounded windows from the live producer, preserve identities/order and pin native host route. |
| Explicit related result batch | Real existing producer's read/write receipts | Investigating real capture | Capture one actual batch with declared source/destination or operation relationships and count original producer operations. |

No family is qualified by this checkpoint. A table pilot does not fulfill the distributed objective, a metadata comparison does not prove message delivery, and protocol coverage is recorded separately. A primary and one alternative producer are the investigation limit for each family.

## Common evaluation commitments

The plan's criteria remain unchanged: four model cases per admitted family, at most three conditions and two fresh sessions per condition/case, at most two follow-up calls and five minutes per session. Wholly rejected conservative outputs must remain exact; format-local declines retain existing fallback behavior. Promotion requires correct critical answers, non-regressed diagnostic results and at least 20% fewer total model-visible tokens independently for each family, including the no-gain control and follow-ups.

W0 must fill producer/host pins, capture hashes, actual corpus questions/answers, baseline commands, configuration and resource measurement method before production reducers begin. Those fields are not inferred from this initial checkpoint. Real captures may run on an isolated Linux CI runner when local native dependencies are unavailable; fixture-only mocks do not qualify native support.

## Progress

- Planning and two-round adversarial review are complete at the recorded planning commit.
- Three independent qualification agents are active on isolated worktrees.
- This checkpoint changes execution documentation only. Native captures, reducer implementation, model evaluation and candidate CI are not yet complete.
