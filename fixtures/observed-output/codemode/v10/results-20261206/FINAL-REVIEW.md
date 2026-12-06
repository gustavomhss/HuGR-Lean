# Protocol 10 final results packaging review

**Outcome: no blocker or concrete inconsistency found in the reviewed results. HOLD is supported.** The final package `index.json` was intentionally pending at review time because it will include this audit; its final member coverage, sizes and hashes remain the publishing operator's final check.

Scope: read-only review of `fixtures/observed-output/codemode/v10/results-20261206` in `/workspace/scratch/774e6fc7127d/lean-l99-codemode-followup`. No provider/model requests, benchmark execution, new tests, repository edits or git changes were performed. Only this requested audit file was written.

## Evidence verified

- The execution ZIP has **830 files**, technical-audit ZIP **10 files**, and previously frozen prepared ZIP **189 files**. Every member set, indexed byte length and SHA-256 matched; no duplicate archive members or indexed paths were found. The nested technical-audit artifact index and stdout/audit links also matched. The copied terminal report, launcher and technical summary are byte-identical to their archived originals.
- The 24 archived workflow records agree with their 32 phase records. Raw `ai.streamText.doStream` spans, attempt records, JSON accounting and all 24 CSV rows independently reconcile to **32 distinct SDK attempts and native sessions**, zero native retries, and **24 complete, structurally qualified workflows**. Input/output totals are **95,594 / 11,191**, giving **106,785** tokens. Provider HTTP count is consistently unknown (`null`).
- Per-condition totals and sealed semantic aggregates agree:

| Condition | SDK attempts | Input | Output | Total | Critical correct | Whole answers / qualified credits |
|---|---:|---:|---:|---:|---:|---:|
| Native | 8 | 29,768 | 2,704 | 32,472 | 24/32 | 0/8 |
| Lean | 8 | 20,320 | 2,700 | 23,020 | 24/32 | 2/8 |
| Code Mode | 16 | 45,506 | 5,787 | 51,293 | 25/32 | 2/8 |

- The reviewer evidence index, packet, mapping, source workflow/final hashes and all 24 raw answer texts match the preserved execution evidence. The blinded ordering follows the stated workflow-ID SHA-256 sort. Both independent judgment/seal pairs match their hashes and packet identity. Reconciliation preserves the original booleans: **96/96 critical agreements**, **24/24 whole-answer agreements**, zero disagreements and no resolution overrides. The reconciliation command receipt matches the exact reconciliation bytes.
- The Lamport addendum and `representation-context-review.json` correctly withdraw R09/R19's presentation objections. The frozen case-3 view expands index 0 and refers exactly to it at indices 1–3. For R11, case 1 expands indices 0 and 9; other value references point to 0. These exact frozen views are present in the respective archived delivered prompts. Original critical/whole-answer booleans remain sealed and unchanged. The correction does not remove the independently documented critical omissions.
- `README.md` and `decision.json` agree with accounting and grading; all 24 README workflow rows match source data. The cost reduction is 29.108% against Native and 55.121% against Code Mode. The frozen protocol requires at least 20% full-cost reduction **and** all critical correctness/preservation requirements, so Lean's 24/32 critical result correctly produces **HOLD**. README limitations distinguish SDK attempts from HTTP requests, structural success from semantics, seen cases from unseen generalization, and valid Lean references from remaining errors. Both C4 Native/Lean prompt pairs are byte-identical, as claimed.
- Decision artifact links, preservation/qualification/admission hashes, and representation-evidence hashes resolve and match. Every README link currently resolves except the intentionally pending `index.json`.
- Reviewed HEAD was the specified freeze/publication commit `3d8a39c68d2aafe58e06bab3c46942849370679e`. Its `src` tree, source commit `56206214777f3d8717a2cee124390b0710a74901` and immutable P9 parent `18649abdc95f48699a93992ac6063afa7f4ac5b2` all resolve to `78ee9ba04ac329c27ca20937eb1373f949d84be1`.

## Principal SHA-256 identities checked

| File | SHA-256 |
|---|---|
| README.md | `eccb49130dcc00bb76522199a92f543492b476daa8851eb7126102aaf5d836fd` |
| decision.json | `82c44715af4924ab8c9150d6d6de9bd59989852432001ceeb9c3aad454094c43` |
| run-report.json | `439cc6843a41577bbf5cf830b84a2e084afd57b23ad06005c4ae5ec9444bebc4` |
| accounting.json | `08414b7f06cd714f6d97f7a3835bceff4bbf30a8b327939965ff01402443aff5` |
| execution-evidence.zip | `60810c0776212f721da31459a5146599cd0df0fb557bb83ad22c5bbd0d3b6ef1` |
| technical-audit.zip | `25ca02670d4bf0ababcf6fda07fac7c631a24129a8cf7aff160b515371c181d8` |
| Frozen prepared.zip | `4ec0dad53ffb730add6812753adc59d656cb85451a773ab2eb9e9dc7e2ec44f1` |
| grading/reviewer/packet.json | `54cabd101c8b513084fe90b36064819ea52f1521c139b39080ef1bdbbc5d2e73` |
| grading/private/mapping.json | `5b118aa757e9d17e53d1c770c023a910de294623ad91826aa61e48be5d28b3f3` |
| grading/house/judgments.json | `8d8c93aef7d8a597ad8cdaebf19ed34e96f3de320465f3767a1eea1eb0ed2449` |
| grading/house/seal.json | `8f9f551ecff09e8bfe8f4edbdc8920a3608baf944382083113175de60d298549` |
| grading/lamport/judgments.json | `1ba6ad2b48365ccf3b6cb7f9990f89da4c277f94ae76799c8779a665e240dd4e` |
| grading/lamport/seal.json | `9be267e13c9505011befe0f94ccb5eb4bb217da86c8dee0f19858d2dbc30af12` |
| grading/reconciliation.json | `254a2153b92016db22a810f55d2b8f8d8e673a333fdb4496593eec8a21420fca` |
| grading/lamport-representation-addendum.md | `f85f134689d12ac0ce07626b8599ff47b77f9ad4217c234920ac91f58723c676` |
| grading/representation-context-review.json | `8fd8527916bfdd2e6da5858787f726c3b991b9a995436b381bfaee599042b88f` |

This packaging review verifies preserved evidence, arithmetic and document consistency. It does not independently prove reviewer cognitive isolation or reassess all semantic judgments. The package states those limits explicitly.

Reviewed at 2026-12-06T20:57:41.891288+00:00.
