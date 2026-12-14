# HuGR-Lean: completion plan

## Current product direction — 12 December 2026

The owner's direction is to remove routine noise from the presentation, keep
failure text and its diagnostic details as originally produced, and retain the
original for normal investigation. Full or partial raw access is expected use.
A 70–90% reduction is a goal for sufficiently noisy output, not a universal gate.

The [bounded product integration](docs/plans/LEAN-NOISE-EDITOR-DELIVERY.md)
was completed by [PR #255](https://github.com/gustavomhss/HuGR-Lean/pull/255)
and published in [v0.9.0](https://github.com/gustavomhss/HuGR-Lean/releases/tag/v0.9.0).
The reviewed product diff, focused and installed recovery checks, and Linux CI
qualified the final integration candidate. The historical model campaigns and
unpromoted JSON/read experiments remain on their own branches. No further model
collection is part of this completed step. The [delivery record](docs/DELIVERY.md)
links the integration evidence and separate versioned publication receipts.

The [bounded December closeout](docs/plans/operation-dominance/CLOSEOUT-2026-12.md)
records the readable test reports, finite completed IaC operation, archived SQL
research and verified publication. Version 0.10.1 completed functional delivery
but missed the owner's byte-reduction floor: 46.06% for tests and 55.93% for IaC.
Those results remain in the historical acceptance correction.

Published **0.10.2** closes the reduction item on the same original cohorts:
**70.44%** for five test reports and **71.79%** for eighteen IaC reports,
including recovery footers. The installed gate requires 70% weighted reduction
and a strict majority of each family's cases reaching 70%, separately from
preservation and exact recall. The two diagnostic-heavy test cases remain in the
weighted total; the new Vitest-small summary is outside the fixed baseline.
These are UTF-8 byte measurements, not token savings. The
[measurement record](docs/benchmark/READABLE-REPORTS-REDUCTION.md) and
[publication receipt](docs/DISTRIBUTION.md#published-0102--artifact-identity)
bind the source, archive, qualification and readback. Broader W00–W09 expansion
and the unchanged SQL HOLD remain separate.

The subsequent readable noise campaign is integrated by #276.
Its [closeout](docs/plans/NOISE-CAMPAIGN-CLOSEOUT-20261213.md) records the
approved tree and historical research dispositions. The
[versioned performance evidence](docs/PERFORMANCE-LEDGER.md) preserves
measurement boundaries and unknowns. [v0.11.0](https://github.com/gustavomhss/HuGR-Lean/releases/tag/v0.11.0) is published and byte-verified.
The [distribution receipt](docs/DISTRIBUTION.md#published-0110--artifact-identity)
records the canonical 14 prepublication jobs and readback-only recovery.
The finite implementation and release campaign is closed; no repeated model
research or functional gate remains in this scope.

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
