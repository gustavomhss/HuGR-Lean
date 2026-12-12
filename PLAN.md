# HuGR-Lean: completion plan

## Current product direction

The owner's 11 December 2026 [noise-editor direction](docs/plans/LEAN-NOISE-EDITOR.md)
governs new product and utility work. Optimize useful, readable information and
verified task completion; retain the original for normal investigation. A 70–90%
reduction is a goal for sufficiently noisy workloads, not a universal admission
rule. Historical protocols and results retain their original criteria and dates.
The contextual v2 collection is complete; its next grammar-refinement round is
suspended. Existing native execution, evidence and recovery contracts still apply.

The [real repair pilot](docs/benchmark/MODEL-UTILITY-WORK-PILOT.md) freezes one known
repair with fresh source workspaces, editing, actual checks and independent final
verification. Its six attempts measure execution feasibility and total consumption;
they do not establish broad savings or change historical criteria.

That [six-attempt collection is complete](docs/benchmark/MODEL-UTILITY-WORK-RESULTS.md):
one independently verified source repair, no complete final responses, and
40.10% higher observed consumption with Lean under the frozen limits. The model
settings are not qualified for a broad economic comparison. Preserve the raw
records and close inference for this pilot. The owner's subsequent clarification
puts concrete output presentation before any further model-setting qualification
or economic experiment.

The subsequent trace audit also found omitted TAP failure names in the generic
fallback. A separate conservative correction now preserves failed or uncertain
TAP exactly, with focused and installed-package regressions. It does not change
the measured candidate, pilot outcomes or economic conclusions.

The bounded TAP step is complete: retained real before/after captures, literal
failure preservation and installed receipt recovery are recorded in its
[evidence](docs/evidence/noise-editor-tap/README.md). The conservative guard still
preserves unsupported or uncertain TAP intact. This step is part of the existing
[model-utility campaign](docs/plans/LEAN-UTILITY-CAMPAIGN.md), whose full 89-row /
112-entry inventory is now reconciled with later corrections and limitations.
The integration candidate withdraws the half-cap read, read-navigation and two
post-#250 JSON factoring experiments; their measured results remain historical.
Completion is the scoped candidate, consolidated evidence and Linux validation
for lead review. No new model collection, universal floor, merge or release is
part of this closeout.

## Scope of this plan
The frozen profile and exact-evidence rules below describe the conservative filtering pipeline.
Default summarize mode has a separate lossy/recovery contract in the [core manual](src/core/MANUAL.md)
and [adapter manual](src/opencode/MANUAL.md). [Delivery status](docs/DELIVERY.md) distinguishes the current publication, integrated source and historical artifacts (including 0.4.0 and its limitations); this plan is not a release receipt.

## Intent
One local MIT TypeScript package. Deterministic post-execution filtering, no extra model call.
Recognize command identity, validate the entire supported grammar, preserve declared evidence,
accept only smaller output. Unknown, incomplete, ambiguous or failed processing preserves original.
The current [native process contract](docs/NATIVE-PROCESS-CONTRACT.md) governs new native work:
one process-boundary wrapper, unchanged invocation and permissions, no harness-specific hook,
adapter or command rewrite. The historical OpenCode delivery below is a separate explicit API,
not a prerequisite or extension strategy for native activation.

## Deliveries
1. Foundation: types, package, license, build and test tooling.
2. Pure core: bounded input, conservative command recognition, validated source spans, fail-open.
3. OpenCode: real after-hook, actual execution metadata, model-visible end-to-end smoke.
4. Profiles: native Cargo, pytest, Jest/Vitest, Go, Git status, ripgrep; diagnostics and install progress
   admitted only with a full grammar and preservation tests. Reuse donor fixtures and pure logic.
5. UX: short plugin options, installed CLI, enable/disable/upgrade/remove instructions.
6. Optional raw: local files, exact boundary recovery, byte/TTL limits, lazy cleanup, safe identifiers.
7. Proof/release: combined corpus, destructive-regression probes, measured latency/reduction,
   clean-installed tarball, notices, compatibility matrix, GitHub release and npm when authenticated.

## Frozen profile contract
Read `src/types.ts` and `src/core/lines.ts`. Each profile exports a `Profile`; it owns only its grammar.
Return `undefined` for any unrecognized line, unsupported variant or inconsistent summary.
Reduction contains source spans and fixed formatting pieces. Required spans must be emitted intact.
Use UTF-16 indices for spans and UTF-8 bytes for size measurements. Failures may remain exact.
No command execution, filesystem or network in profiles/core. No arbitrary log deduplication.

## Reuse
TRS (MIT): native fixtures/parser knowledge. RTK (Apache-2.0): formats and edge cases.
CX (MIT): critical-evidence and installed-smoke methodology. Selective recovery, progress
and hook behavior follow explicit product contracts. Copied material records repository,
commit, path, license and changes.

## Done
Published package installs and filters supported real host calls; required evidence survives;
unknown output stays exact; raw recovery follows the selected mode and explicitly reports unavailable records; measured overhead
meets declared budgets; lifecycle is documented and reproducible. Compatibility never exceeds tests.

## Module discipline
One package, five modules: core, profiles, raw, opencode, cli. Every module has README, OWNERSHIP,
MAINTENANCE, MANUAL and BLAST_RADIUS. Source/test/script files target 400 logical LOC; 401–600
allowed, 601–750 tolerated, 751+ must split. `npm run structure` checks code size and document presence.
Review judges document truth and quality. The 400-line target is guidance, not a reason to split cohesive code unnecessarily; hard limit 750 remains. See the [architecture map](docs/ARCHITECTURE.md) for explicit composition seams and the static dependency guard, and [feature ledger](docs/FEATURES.md) for inventory parity. Run the architecture/ledger regression test alongside structure and typecheck.
