# Consolidated residual register — after both cleanup passes

Delivery base: 6246fd95432c59e2afb1c11058702b5138a9e5b0.

No experimental product code has been merged. Closed or superseded capture-only histories have been consolidated into this archival branch. Original commits and paths are recoverable; this is not a claim that every historic fixture shipped.

Original refs: 379. First pass removed 233. Second pass removed 58. Remote refs now: 89 (including this archive).

| Family | Retained references | Distinct histories to reconcile | Open PR heads |
| --- | ---: | ---: | ---: |
| Automatic selection and structured tools | 2 | 2 | 0 |
| Docker / Turborepo / structural | 9 | 4 | 5 |
| Git and context | 1 | 1 | 0 |
| GitHub Actions and harness | 24 | 23 | 0 |
| JSON / GraphQL / SQL | 2 | 2 | 0 |
| Kubernetes | 4 | 4 | 0 |
| Maintenance | 3 | 0 | 0 |
| Model utility and provenance | 7 | 7 | 0 |
| Native coverage and runners | 2 | 2 | 0 |
| Other research and infrastructure | 5 | 5 | 0 |
| Release and distribution | 15 | 3 | 0 |
| Research and documentary audit | 8 | 7 | 1 |
| Test reports / TAP / IaC | 6 | 3 | 2 |

## Active product and research PRs

- [#236 — Benchmark: canonical performance ledger for the published 0.8.0 artifact](https://github.com/gustavomhss/HuGR-Lean/pull/236) — benchmark/performance-ledger-v080 @ d8b190f0af19
- [#237 — Integration: promote qualified Docker and Turborepo structural compression](https://github.com/gustavomhss/HuGR-Lean/pull/237) — integration/structural-promotion-20261208 @ 135093ade072
- [#244 — Draft: qualify native Docker hybrid integration at 70% admission](https://github.com/gustavomhss/HuGR-Lean/pull/244) — integration/native-hybrid-20261210 @ c16f45c9811b
- [#246 — Native hybrid promotion: cancellation-safe Docker storage and exact fallback](https://github.com/gustavomhss/HuGR-Lean/pull/246) — integration/structural-native-hybrid-20261210 @ 61c9aff1a2d5
- [#247 — Docker: qualify counted headers and contiguous state rosters](https://github.com/gustavomhss/HuGR-Lean/pull/247) — research/structural-state-counts-20261211 @ e01727f82776
- [#253 — Research: readable test-suite noise reduction with exact raw](https://github.com/gustavomhss/HuGR-Lean/pull/253) — research/noise-editor-node-tap-pilot @ 7805cb654b93
- [#273 — feat: summarize silent Jest JSON passes with native stderr preserved](https://github.com/gustavomhss/HuGR-Lean/pull/273) — codex/noise-jest-json @ 3b2b7bc27d17
- [#274 — feat: fold redundant grouped Turbo prefixes with exact recall](https://github.com/gustavomhss/HuGR-Lean/pull/274) — codex/noise-turbo @ a642272f7b69

## Retained distinct histories

These are candidates or evidence to reconcile, NOT a list of missing features. Native capture-only lanes are no longer separate working refs. Preserve explicit HOLD decisions, published product evidence and negative economic results.


### Automatic selection and structured tools

| Reference / original tip | Role | PRs |
| --- | --- | --- |
| feat/automatic-selection / [05f4807e7065](https://github.com/gustavomhss/HuGR-Lean/commit/05f4807e7065a0ab613b6e3b5db73178d9563e18) | distinct history — reconcile | [#159](https://github.com/gustavomhss/HuGR-Lean/pull/159) (closed) |
| lean-profile-selection / [465fb4c04773](https://github.com/gustavomhss/HuGR-Lean/commit/465fb4c04773f1a40733c9f4c334b980e3195646) | distinct history — reconcile | [#132](https://github.com/gustavomhss/HuGR-Lean/pull/132) (closed) |

### Docker / Turborepo / structural

| Reference / original tip | Role | PRs |
| --- | --- | --- |
| audit/lean-structural-admission-20261208 / [1612bff49315](https://github.com/gustavomhss/HuGR-Lean/commit/1612bff49315d42989eff8f79c77ab8b6053368b) | distinct history — reconcile | [#228](https://github.com/gustavomhss/HuGR-Lean/pull/228) (closed) |
| audit/structural-v39-meta-catalog-20261210 / [90b0af8bb279](https://github.com/gustavomhss/HuGR-Lean/commit/90b0af8bb2793e2ffb932bdc8f1291f3da55963d) | distinct history — reconcile | — |
| ci/structural-readable-meta-20261211 / [71cd9d00836d](https://github.com/gustavomhss/HuGR-Lean/commit/71cd9d00836d16137cd8a9280cdbe095fc9636c7) | distinct history — reconcile | — |
| ci/structural-v38-owner-delegated-20261210 / [3a44b2eb2e19](https://github.com/gustavomhss/HuGR-Lean/commit/3a44b2eb2e19b1fe8e4a1c19ae1c60aebc276462) | distinct history — reconcile | — |
| codex/noise-turbo / [a642272f7b69](https://github.com/gustavomhss/HuGR-Lean/commit/a642272f7b69a5f936414967a6d34e63f565d496) | retained provenance or active reference | [#274](https://github.com/gustavomhss/HuGR-Lean/pull/274) (open) |
| integration/native-hybrid-20261210 / [c16f45c9811b](https://github.com/gustavomhss/HuGR-Lean/commit/c16f45c9811b98c407b2e490f2dd16412f5960d5) | retained provenance or active reference | [#244](https://github.com/gustavomhss/HuGR-Lean/pull/244) (open) |
| integration/structural-native-hybrid-20261210 / [61c9aff1a2d5](https://github.com/gustavomhss/HuGR-Lean/commit/61c9aff1a2d5b361f7930fe179283941f92dde14) | retained provenance or active reference | [#246](https://github.com/gustavomhss/HuGR-Lean/pull/246) (open) |
| integration/structural-promotion-20261208 / [135093ade072](https://github.com/gustavomhss/HuGR-Lean/commit/135093ade072602c264e7ca158bd61971240653d) | retained provenance or active reference | [#237](https://github.com/gustavomhss/HuGR-Lean/pull/237) (open) |
| research/structural-state-counts-20261211 / [e01727f82776](https://github.com/gustavomhss/HuGR-Lean/commit/e01727f82776ab1fc4db75929d6e5d7a1535d171) | retained provenance or active reference | [#247](https://github.com/gustavomhss/HuGR-Lean/pull/247) (open) |

### Git and context

| Reference / original tip | Role | PRs |
| --- | --- | --- |
| codex/lean-guarded-matched-live-e02aa33-20261207 / [44d1cf8b7fbb](https://github.com/gustavomhss/HuGR-Lean/commit/44d1cf8b7fbbafa636e3d846978934404f42142b) | distinct history — reconcile | — |

### GitHub Actions and harness

| Reference / original tip | Role | PRs |
| --- | --- | --- |
| ci/gh-current-docs-package-equivalence-08c1 / [56cfd4bf3f9b](https://github.com/gustavomhss/HuGR-Lean/commit/56cfd4bf3f9b06d9458aebf31202ef845e426f14) | distinct history — reconcile | — |
| ci/gh-final-adbecc-20261208 / [872e61f2c750](https://github.com/gustavomhss/HuGR-Lean/commit/872e61f2c75048ba7ee12f03023af8ecc73182a7) | distinct history — reconcile | — |
| ci/gh-final-adbecc-20261208-v2 / [d39434c52576](https://github.com/gustavomhss/HuGR-Lean/commit/d39434c52576f4fa064baa1ff0ef490c3a0e5a1d) | distinct history — reconcile | — |
| ci/gh-supported-scope-docs-08c1 / [273bc3704926](https://github.com/gustavomhss/HuGR-Lean/commit/273bc3704926406899a39691fbc12db189e789af) | distinct history — reconcile | — |
| ci/gh-supported-scope-evidence-08c1 / [f975e5296b80](https://github.com/gustavomhss/HuGR-Lean/commit/f975e5296b80cc79bb5198030af840a6c78e2d1a) | distinct history — reconcile | — |
| ci/mcp-trace-proof-dispatch-220 / [a4f1a0eced4b](https://github.com/gustavomhss/HuGR-Lean/commit/a4f1a0eced4b051419aad5d9406f6deca8343bc2) | distinct history — reconcile | — |
| codex/lean-ci-matrix-logs / [3a52f67aec44](https://github.com/gustavomhss/HuGR-Lean/commit/3a52f67aec44a631487a3a0b8b814c6e0f953fbb) | retained provenance or active reference | [#193](https://github.com/gustavomhss/HuGR-Lean/pull/193) (closed) |
| codex/lean-fresh-named-source / [80d4865086d4](https://github.com/gustavomhss/HuGR-Lean/commit/80d4865086d429c6b8d2672b0a0803402a6ff22d) | distinct history — reconcile | — |
| codex/lean-gh-codex-close-contract-28c54590 / [c5790a9c8d30](https://github.com/gustavomhss/HuGR-Lean/commit/c5790a9c8d30682faf29a8adad390eefd16b0c85) | distinct history — reconcile | — |
| codex/lean-gh-codex-hook-delivery-20261208 / [6b25c00befd6](https://github.com/gustavomhss/HuGR-Lean/commit/6b25c00befd66f56d4d390a38b101c15bf0f61fa) | distinct history — reconcile | [#230](https://github.com/gustavomhss/HuGR-Lean/pull/230) (closed) |
| codex/lean-gh-codex-hook-product-20261208 / [48073c768e94](https://github.com/gustavomhss/HuGR-Lean/commit/48073c768e944436d0116876cea11a9d347a22de) | distinct history — reconcile | — |
| codex/lean-gh-final-harness-28c54590 / [621dbef4a642](https://github.com/gustavomhss/HuGR-Lean/commit/621dbef4a64216ed8f7a65e4e18106ed6cf59214) | distinct history — reconcile | — |
| codex/lean-gh-integrated-empirical-20261207 / [683fb2273c47](https://github.com/gustavomhss/HuGR-Lean/commit/683fb2273c47765b774de988a06c674e0484a07d) | distinct history — reconcile | — |
| codex/lean-gh-integrated-empirical-repair-20261207 / [2293f6e38805](https://github.com/gustavomhss/HuGR-Lean/commit/2293f6e388051f77733546364744e46c5ee38c52) | distinct history — reconcile | — |
| codex/lean-gh-integration-public-20261207 / [e32e9839f396](https://github.com/gustavomhss/HuGR-Lean/commit/e32e9839f396ed16ab75b94d2fb0f338668e71ca) | distinct history — reconcile | — |
| codex/lean-gh-named-preflight-20261207 / [9cf2f4827446](https://github.com/gustavomhss/HuGR-Lean/commit/9cf2f48274463118ced244c828668b438832c869) | distinct history — reconcile | — |
| codex/lean-gh-openhands-result-observation / [ee9602d26c0e](https://github.com/gustavomhss/HuGR-Lean/commit/ee9602d26c0ec73252b75e9cc944524553937e2f) | distinct history — reconcile | — |
| codex/lean-gh-public-resilience-evidence / [5c8869e6c454](https://github.com/gustavomhss/HuGR-Lean/commit/5c8869e6c4549dac043fb54916d72a8cb1a5c22a) | distinct history — reconcile | — |
| codex/lean-gh-review-evidence / [e207412a71e2](https://github.com/gustavomhss/HuGR-Lean/commit/e207412a71e215e5bffe23019f1d3e85fc9ac42b) | distinct history — reconcile | — |
| codex/lean-gh-shell-preflight-20261207 / [3b461ed4aa4e](https://github.com/gustavomhss/HuGR-Lean/commit/3b461ed4aa4ef6a48bcd997d0e20ca1a4d3a3ed9) | distinct history — reconcile | — |
| codex/lean-gh-sixth-source-47934848936 / [3a8b1eb2ad30](https://github.com/gustavomhss/HuGR-Lean/commit/3a8b1eb2ad303526d4823440c489bcee27512ae0) | distinct history — reconcile | — |
| codex/lean-matrix-labels-20261207 / [b3154bd52e78](https://github.com/gustavomhss/HuGR-Lean/commit/b3154bd52e78d7ebf9503f5b3b251dfd3b424124) | distinct history — reconcile | — |
| codex/lean-matrix-signal-probe-bb8 / [0b8f2eb926a7](https://github.com/gustavomhss/HuGR-Lean/commit/0b8f2eb926a78f6da4fa43abd84a9a43e6a1d613) | distinct history — reconcile | — |
| codex/lean-named-step-validation / [94006fab20a3](https://github.com/gustavomhss/HuGR-Lean/commit/94006fab20a33f620f154ac6c985fcf94015cb2e) | distinct history — reconcile | — |

### JSON / GraphQL / SQL

| Reference / original tip | Role | PRs |
| --- | --- | --- |
| dominance/w05-graphql-introspection / [b58276435c2c](https://github.com/gustavomhss/HuGR-Lean/commit/b58276435c2cea31c995ab2c44bc7bffbac0afb3) | distinct history — reconcile | [#245](https://github.com/gustavomhss/HuGR-Lean/pull/245) (closed) |
| dominance/w05-sql-result-rows / [fa77d868ca8c](https://github.com/gustavomhss/HuGR-Lean/commit/fa77d868ca8c44add9fc87fe32abb28e778ecea1) | distinct history — reconcile | [#243](https://github.com/gustavomhss/HuGR-Lean/pull/243) (closed) |

### Kubernetes

| Reference / original tip | Role | PRs |
| --- | --- | --- |
| ci/kubectl-v2-k3-live-20261207 / [a00f29ae296c](https://github.com/gustavomhss/HuGR-Lean/commit/a00f29ae296cf722123e985d74112bce34ffaa6e) | distinct history — reconcile | — |
| ci/kubectl-v2-k3-live-20261207-r2 / [ab2391250617](https://github.com/gustavomhss/HuGR-Lean/commit/ab23912506178034754ed1ef3b945a4a8c5f7e4e) | distinct history — reconcile | — |
| codex/lean-kubectl-mcp-mailbox / [6bdf4957d4d9](https://github.com/gustavomhss/HuGR-Lean/commit/6bdf4957d4d9ea134fba29deeb8eee03aaf39ae7) | distinct history — reconcile | — |
| dominance/w04-resource-native / [8c7d1107a748](https://github.com/gustavomhss/HuGR-Lean/commit/8c7d1107a74841f9692df0dbf1a330f83f1445c6) | distinct history — reconcile | [#240](https://github.com/gustavomhss/HuGR-Lean/pull/240) (closed) |

### Maintenance

| Reference / original tip | Role | PRs |
| --- | --- | --- |
| codex/noise-campaign-source-20261213 / [3127e5015377](https://github.com/gustavomhss/HuGR-Lean/commit/3127e501537760c6449a75f3568a91b868d1b0d9) | retained provenance or active reference | — |
| delivery/github-ready / [6246fd95432c](https://github.com/gustavomhss/HuGR-Lean/commit/6246fd95432c59e2afb1c11058702b5138a9e5b0) | retained provenance or active reference | [#3](https://github.com/gustavomhss/HuGR-Lean/pull/3) (closed) |
| main / [69607794cbb2](https://github.com/gustavomhss/HuGR-Lean/commit/69607794cbb2a3ce6707a509777ac648aa859bdd) | retained provenance or active reference | — |

### Model utility and provenance

| Reference / original tip | Role | PRs |
| --- | --- | --- |
| codex/lean-v080-model-utility-handoff / [fc19ab2459cc](https://github.com/gustavomhss/HuGR-Lean/commit/fc19ab2459ccaf0d40ac6f663a9174f25298563b) | distinct history — reconcile | [#248](https://github.com/gustavomhss/HuGR-Lean/pull/248) (closed) |
| codex/lean-v080-utility-context-v2 / [f176915302ce](https://github.com/gustavomhss/HuGR-Lean/commit/f176915302cee83a133931059e5ea5de0869504e) | distinct history — reconcile | [#252](https://github.com/gustavomhss/HuGR-Lean/pull/252) (closed) |
| research/musember-residual-six-20261212 / [20f1208968cf](https://github.com/gustavomhss/HuGR-Lean/commit/20f1208968cfc09f96b6bf7db2b072ff1b1cf26d) | distinct history — reconcile | [#262](https://github.com/gustavomhss/HuGR-Lean/pull/262) (closed) |
| utility/cargo-native / [97578687a809](https://github.com/gustavomhss/HuGR-Lean/commit/97578687a809b56a451ae2d52fab2085c41a3d0d) | distinct history — reconcile | — |
| utility/go-native / [739849a945d5](https://github.com/gustavomhss/HuGR-Lean/commit/739849a945d5173b00ce50c347bb568b0335b35f) | distinct history — reconcile | — |
| utility/integration / [0d590400fad5](https://github.com/gustavomhss/HuGR-Lean/commit/0d590400fad5b38e6656caeb7bc002ff64b883ba) | distinct history — reconcile | [#162](https://github.com/gustavomhss/HuGR-Lean/pull/162) (closed) |
| utility/pytest-native / [a8068deb32e8](https://github.com/gustavomhss/HuGR-Lean/commit/a8068deb32e8ce9b88dd28a6b2a753765eabfdcf) | distinct history — reconcile | — |

### Native coverage and runners

| Reference / original tip | Role | PRs |
| --- | --- | --- |
| campaign/native-v2/C05 / [2bbe9c7f5610](https://github.com/gustavomhss/HuGR-Lean/commit/2bbe9c7f5610a88759d0b86a0f8f1c129e3f8bc4) | distinct history — reconcile | [#92](https://github.com/gustavomhss/HuGR-Lean/pull/92) (closed) |
| codex/lean-bun-terminal / [73d46b3e456c](https://github.com/gustavomhss/HuGR-Lean/commit/73d46b3e456c648d7c35d28d3b3110b447ed121a) | distinct history — reconcile | [#174](https://github.com/gustavomhss/HuGR-Lean/pull/174) (closed) |

### Other research and infrastructure

| Reference / original tip | Role | PRs |
| --- | --- | --- |
| codex/lean-080-public-docs / [08767219fe61](https://github.com/gustavomhss/HuGR-Lean/commit/08767219fe6125e71b5a92bbe43a2c04b3a00563) | distinct history — reconcile | [#249](https://github.com/gustavomhss/HuGR-Lean/pull/249) (closed) |
| codex/lean-codex-diagnostic-evidence / [68156f4c689d](https://github.com/gustavomhss/HuGR-Lean/commit/68156f4c689dcda6c3d67ee7cf7327cb46ae2041) | distinct history — reconcile | — |
| codex/lean-openhands-event-diagnostic / [1ee7a3862dc1](https://github.com/gustavomhss/HuGR-Lean/commit/1ee7a3862dc12cbd5af451d4923ddf083045919e) | distinct history — reconcile | — |
| codex/omni-lean-pilot / [659c97e3ec38](https://github.com/gustavomhss/HuGR-Lean/commit/659c97e3ec381a02ab66825e1763041080ada3c2) | distinct history — reconcile | [#188](https://github.com/gustavomhss/HuGR-Lean/pull/188) (closed) |
| codex/shell-capture-mode / [d35cea6f27f4](https://github.com/gustavomhss/HuGR-Lean/commit/d35cea6f27f4cbd6327080c930bdb17a810bdc16) | distinct history — reconcile | [#168](https://github.com/gustavomhss/HuGR-Lean/pull/168) (closed) |

### Release and distribution

| Reference / original tip | Role | PRs |
| --- | --- | --- |
| audit/lean-release-docs-consolidated-20261207 / [3628237652d4](https://github.com/gustavomhss/HuGR-Lean/commit/3628237652d427472046556635d5c0e66e38e6b7) | distinct history — reconcile | — |
| automation/lean-v0101-readback-recovery-20261212 / [6e7426754a06](https://github.com/gustavomhss/HuGR-Lean/commit/6e7426754a061b595107cd8d7b6b935d698da159) | retained provenance or active reference | — |
| automation/lean-v0102-readback-recovery-20261212 / [9fa7477e6e32](https://github.com/gustavomhss/HuGR-Lean/commit/9fa7477e6e32e7c6f91c74ba0ff141800e5613d3) | retained provenance or active reference | — |
| automation/lean-v090-readback-recovery-20261212 / [09f27bd56145](https://github.com/gustavomhss/HuGR-Lean/commit/09f27bd56145ca0dd00387f638879f3725bf264b) | retained provenance or active reference | — |
| automation/lean-v090-tag-20261212 / [983cc27ad53b](https://github.com/gustavomhss/HuGR-Lean/commit/983cc27ad53b025a20af20bb4165a65f23a7c4fb) | retained provenance or active reference | — |
| codex/npm-credential-preflight-041 / [d6d43416d3e5](https://github.com/gustavomhss/HuGR-Lean/commit/d6d43416d3e5e52893562ce54a2d2d028008785f) | distinct history — reconcile | — |
| codex/npm-oidc-preflight-041 / [d979112d2e61](https://github.com/gustavomhss/HuGR-Lean/commit/d979112d2e61d58d6582ac9eb8a5fd9923da212e) | distinct history — reconcile | — |
| ops/authorized-v0.8.0-tag-20261208 / [2c194bbf0ae1](https://github.com/gustavomhss/HuGR-Lean/commit/2c194bbf0ae1a81c748fd34eed1101e6fc4afcb8) | retained provenance or active reference | — |
| publish/readable-reports-v0100 / [0df71a0cd99f](https://github.com/gustavomhss/HuGR-Lean/commit/0df71a0cd99fcbbf62c65fcc76feade342cc1863) | retained provenance or active reference | — |
| publish/readable-reports-v0101 / [2812a59e7e93](https://github.com/gustavomhss/HuGR-Lean/commit/2812a59e7e934143875b7cf8af29f79d5dc12a15) | retained provenance or active reference | — |
| publish/readable-reports-v0102 / [1e5d8e625990](https://github.com/gustavomhss/HuGR-Lean/commit/1e5d8e625990097e2e06d82b8b7d6f1fc00ae782) | retained provenance or active reference | — |
| release/0.4.0 / [5093ec109374](https://github.com/gustavomhss/HuGR-Lean/commit/5093ec109374ed9a7caa04117213fd1ad980de5b) | retained provenance or active reference | [#161](https://github.com/gustavomhss/HuGR-Lean/pull/161) (closed) |
| release/readable-reports-v0100 / [23bcd1eecf18](https://github.com/gustavomhss/HuGR-Lean/commit/23bcd1eecf188a624c0baee5f6a9fcad514ad9da) | retained provenance or active reference | — |
| release/v0.8.0-docs-closeout-20261208 / [a290f2bd900b](https://github.com/gustavomhss/HuGR-Lean/commit/a290f2bd900bdb7fe86e2d54f337bcf0a087641c) | retained provenance or active reference | [#235](https://github.com/gustavomhss/HuGR-Lean/pull/235) (closed) |
| release/v0.8.0-rc-20261208 / [d3dfee8d759b](https://github.com/gustavomhss/HuGR-Lean/commit/d3dfee8d759b3e6a6245184bf8577ed6783a3f38) | retained provenance or active reference | [#232](https://github.com/gustavomhss/HuGR-Lean/pull/232) (closed) |

### Research and documentary audit

| Reference / original tip | Role | PRs |
| --- | --- | --- |
| audit/lean-closed-package-native-20261208 / [30c16e5b5fbc](https://github.com/gustavomhss/HuGR-Lean/commit/30c16e5b5fbcec35d782b31a03bd3a764490f4f8) | distinct history — reconcile | — |
| audit/lean-history-screen-20261208 / [3c7f1860c347](https://github.com/gustavomhss/HuGR-Lean/commit/3c7f1860c347be759f1d9e189c99d5d44a513dc8) | distinct history — reconcile | — |
| audit/lean-integrated-public-evidence-20261208 / [2b245ac5d432](https://github.com/gustavomhss/HuGR-Lean/commit/2b245ac5d432eaa9d06146011283951a55f97743) | distinct history — reconcile | — |
| audit/lean-pem-review-20261208 / [1117b862347e](https://github.com/gustavomhss/HuGR-Lean/commit/1117b862347e6a51677c5939d9d9d083c8ad9e1d) | distinct history — reconcile | — |
| audit/lean-public-evidence-20261207 / [3e51a9b39354](https://github.com/gustavomhss/HuGR-Lean/commit/3e51a9b393544f8a926f15b76e1c41570efebf53) | distinct history — reconcile | — |
| benchmark/performance-ledger-v080 / [d8b190f0af19](https://github.com/gustavomhss/HuGR-Lean/commit/d8b190f0af1943fd0d430ed4d17cacaf7bdbf73d) | retained provenance or active reference | [#236](https://github.com/gustavomhss/HuGR-Lean/pull/236) (open) |
| ci/extension-docs-dispatch-215 / [dd40cf19345d](https://github.com/gustavomhss/HuGR-Lean/commit/dd40cf19345d38dc720c2afe50325fe132d7c016) | distinct history — reconcile | — |
| ci/prepare-v0.8.0-rc-20261208 / [a028468235d3](https://github.com/gustavomhss/HuGR-Lean/commit/a028468235d3941da3ad303d0fbda9c8146bc304) | distinct history — reconcile | — |

### Test reports / TAP / IaC

| Reference / original tip | Role | PRs |
| --- | --- | --- |
| codex/lean-tap-economics-brief / [11915286f30f](https://github.com/gustavomhss/HuGR-Lean/commit/11915286f30f4043f609a5238d962a17cd5568c2) | distinct history — reconcile | [#270](https://github.com/gustavomhss/HuGR-Lean/pull/270) (closed) |
| codex/noise-jest-json / [3b2b7bc27d17](https://github.com/gustavomhss/HuGR-Lean/commit/3b2b7bc27d17c6b28a57bc39b4cfd337b8219caa) | retained provenance or active reference | [#273](https://github.com/gustavomhss/HuGR-Lean/pull/273) (open) |
| dominance/w03-test-reports / [a1c487c28c0c](https://github.com/gustavomhss/HuGR-Lean/commit/a1c487c28c0c620fd7b57bc3cb8c2d614317ce2d) | distinct history — reconcile | [#241](https://github.com/gustavomhss/HuGR-Lean/pull/241) (closed) |
| dominance/w04-iac-reports / [d98b19179077](https://github.com/gustavomhss/HuGR-Lean/commit/d98b191790772d858ed0b6a5b6249aa7496663ce) | distinct history — reconcile | [#242](https://github.com/gustavomhss/HuGR-Lean/pull/242) (closed) |
| research/noise-editor-node-tap-pilot / [7805cb654b93](https://github.com/gustavomhss/HuGR-Lean/commit/7805cb654b937edf431b49720e9f5cce295f1179) | retained provenance or active reference | [#253](https://github.com/gustavomhss/HuGR-Lean/pull/253) (open) |
| research/tap-token-economics-20261213 / [ddd2cbe72579](https://github.com/gustavomhss/HuGR-Lean/commit/ddd2cbe72579ae2767be035516be0599f32c3c55) | retained provenance or active reference | [#272](https://github.com/gustavomhss/HuGR-Lean/pull/272) (closed) |
