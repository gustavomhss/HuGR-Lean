# Recovery latency with exact originals

## Definition of Done

Reduce latency before delivery while making the original independently retrievable.

## Invariants

Preservation precedes presentation. No deferred verification, altered activation, or edits to the two parent PRs.

## Quality Standards

Keep budgets, workloads, host facts and raw failure behavior. Use an isolated checkout and temporary stores.

## Completeness Criteria

Cover publication, selective reading, fault controls and a matched latency comparison.

## Success Criteria

Report measured changes, missed budgets and unverified conditions. Hold release and merge.

# WP1 · Publication

## Definition of Done

Remove redundant work from verified publication and admission.

## Invariants

Keep atomic writes, sync, locked readback, full byte equality and explicit original fallback.

## Quality Standards

Exercise Unicode, malformed records, capacity, expiry, concurrency and verification failures.

## Completeness Criteria

Review existing-record compatibility, storage bounds and retention policy.

## Success Criteria

Every accepted view remains exactly reversible or backed by an original verified before delivery.

# WP2 · Selective access

## Definition of Done

Demonstrate literal search and line ranges without requiring the entire dump in context.

## Invariants

Queries never rewrite stored bytes. Keep the complete original accessible.

## Quality Standards

Validate against an independent full input including Unicode and line endings.

## Completeness Criteria

Exercise search, selected ranges and exact full retrieval after queries.

## Success Criteria

Small lookups return bounded results and a subsequent complete read remains identical.

# WP3 · Measurement and review

## Definition of Done

Compare the current draft and candidate with the same inputs, budgets and sample counts.

## Invariants

No weakening gates, selective reruns for green or changes to historical measurements.

## Quality Standards

Use mutation probes, typecheck, structure and targeted tests in addition to CI.

## Completeness Criteria

Measure empty and populated stores separately. Report p95 and limitations.

## Success Criteria

Run exact revision checks on a separate draft and stop for lead review.
