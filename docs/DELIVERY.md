# Delivery status

## Current delivery

[Lean 0.16.3](RELEASE.md#0163--2026-12-28) is published on npm and GitHub.
The [MCP server](../README.md#mcp-recall) exposes one tool, `lean_recall`,
for querying a saved original. The CLI still works independently.
The [publication receipt](DISTRIBUTION.md#published-0163--artifact-identity)
identifies the verified archive and installed checks. The 0.16.4 candidate is not yet published.

## Historical 0.12.1 publication

[v0.12.1](https://github.com/gustavomhss/HuGR-Lean/releases/tag/v0.12.1) adds the [agent activation check](../src/cli/MANUAL.md#agent-activation-check).
The [publication receipt](DISTRIBUTION.md#published-0121--artifact-identity) covers the exact npm and GitHub archives.
The [complete task study](benchmark/agent-tasks/README.md) measures earlier 0.11.0 reports.

## Historical 0.11.0 publication

- **Published and verified:** [v0.11.0](https://github.com/gustavomhss/HuGR-Lean/releases/tag/v0.11.0) and npm `hugr-lean@0.11.0`, from source `74a58cfb9ffc93a8e83f9c90c4cfed3492a41c57`, tree `5c26b3a8f991fa750e1b78bc0f9b37f7a096d907`.
- **Integrated scope:** [#276](https://github.com/gustavomhss/HuGR-Lean/pull/276) merged at `f84a0bcaca0ffcd0456f2b332a58b3648b4a1421`; four Linux workflows passed (3,242 general tests, zero failures, five skips). Explicit-shell Docker replicas, grouped Turbo and exact Jest JSON retain their distinct process/recall boundaries; #271's TAP guard is included. [#277](https://github.com/gustavomhss/HuGR-Lean/pull/277) prepared the versioned release with no production runtime changes; the tested tree equals the release tree.
- **Qualification:** [preflight 49200429769](https://github.com/gustavomhss/HuGR-Lean/actions/runs/49200429769) and [rehearsal 49200429783](https://github.com/gustavomhss/HuGR-Lean/actions/runs/49200429783) passed all 18 jobs. The separate [canonical release 49301811342](https://github.com/gustavomhss/HuGR-Lean/actions/runs/49301811342) passed all 14 prepublication jobs, then npm publication succeeded; its 12 failed readback attempts remain in the historical run. [Readback-only recovery 49315285582](https://github.com/gustavomhss/HuGR-Lean/actions/runs/49315285582) verified the original archive and created the GitHub Release without republishing.
- **Archive:** `hugr-lean-0.11.0.tgz`, 446,779 bytes / 431 files, SHA-256 `7c13a0d66642acf8a4306c72a6470d76d6f844b329b925127c7d86035430071a`. [Publication receipt](DISTRIBUTION.md#published-0110--artifact-identity).
- **Performance:** the tagged archive's frozen Docker replay is 9,290 → 2,246 local display tokens (75.82%); grouped Turbo 50,772 → 9,911 displayed bytes (80.48%); combined report proof has 34 exact recalls. Earlier fresh daemon evidence (75.36%) remains a separate observation. End-to-end task economics remain unproven for #276; TAP remains partial improvement. See [versioned evidence](PERFORMANCE-LEDGER.md) and [campaign closeout](plans/NOISE-CAMPAIGN-CLOSEOUT-20261213.md).
- **Post-publication documentation:** these receipts reconcile the current repository documentation, not the immutable npm archive or tag. No repack, tag move, runtime change, new inference or website change.

## Historical 0.10.2 publication

- **Published:** [v0.10.2](https://github.com/gustavomhss/HuGR-Lean/releases/tag/v0.10.2) and npm `hugr-lean@0.10.2` are verified at source `b927bbec97ed27642575370bd11f95b45444d574`, tree `95d998f0e13dd5938c99f838d2849d1f0962e26a`.
- **Reduction acceptance:** the unchanged original cohorts reach 70.44% for test reports and 71.79% for IaC, with full recovery footers. The strict-majority condition passes at 3/5 and 18/18. The retry-dense test exceptions remain in the weighted total; Vitest-small is reported separately.
- **Qualification:** [source CI 49046820827](https://github.com/gustavomhss/HuGR-Lean/actions/runs/49046820827) and [documentation CI 49046847737](https://github.com/gustavomhss/HuGR-Lean/actions/runs/49046847737) qualified PR #268. All 13 prepublication jobs in the separate [canonical release run 49047468960](https://github.com/gustavomhss/HuGR-Lean/actions/runs/49047468960) passed; npm publication succeeded, but that run retains its failed registry readback. The separate [recovery 49050539566](https://github.com/gustavomhss/HuGR-Lean/actions/runs/49050539566) verified the published bytes without republishing.
- **Archive and readback:** `hugr-lean-0.10.2.tgz`, 438,561 bytes / 421 files, SHA-256 `d1303a0dbcc0c19de2b0f468387de41d1025c5dc3af6f908fb9341c7cdde54ec`; the [publication receipt](DISTRIBUTION.md#published-0102--artifact-identity) binds npm/GitHub verification and distinguishes the ordinary installed-proof tarball.
- **Scope:** presentation and the fixed-cohort performance gate changed. Process admission, diagnostics, original recall, SQL HOLD and other research dispositions retain their declared boundaries. These byte results establish no model-token or task-time claim.

## Historical 0.10.1 publication

- **Published:** [v0.10.1](https://github.com/gustavomhss/HuGR-Lean/releases/tag/v0.10.1) and npm `hugr-lean@0.10.1` are verified.
  The source is [`9783beef56602a31e0baa075327457d492039c28`](https://github.com/gustavomhss/HuGR-Lean/commit/9783beef56602a31e0baa075327457d492039c28), tree `d7d717d0025538ac1d7f17f9c55c1822c0e020cc`.
- **Integrated scope:** PR [#261](https://github.com/gustavomhss/HuGR-Lean/pull/261), at merge
  `23329b9890beb21ecde10a4a35831fb016bfa965`, integrated the three
  [Kubernetes inventories](COVERAGE.md#activation-and-integration-routes),
  [test reports](TEST-REPORTS.md) and [IaC plan events](IAC-PLAN-EVENTS.md),
  retaining setup/uninstall hygiene #260 and the existing capture/raw contract.
  [Source CI 49031304707](https://github.com/gustavomhss/HuGR-Lean/actions/runs/49031304707/attempts/1) and
  [documentation CI 49031360159](https://github.com/gustavomhss/HuGR-Lean/actions/runs/49031360159) passed
  for original candidate `0400212a467b4156ff93dd2dc8a9400a3b58d463`. These are 0.10.0
  integration receipts, separate from the 0.10.1 release.
- **Release correction:** PR [#263](https://github.com/gustavomhss/HuGR-Lean/pull/263) changes the
  developer mutation probe target to the shared capture guard.
  [Documentation CI 49035215432](https://github.com/gustavomhss/HuGR-Lean/actions/runs/49035215432) passed.
- **Qualification and npm publication:** [run 49035463340, attempt 1](https://github.com/gustavomhss/HuGR-Lean/actions/runs/49035463340/attempts/1)
  passed 13 gates before publication: resolve, three general OS checks,
  retained research, pack and seven native Linux lanes over one exact archive.
  npm publication succeeded; immediate registry readback returned E404,
  so the GitHub Release step was skipped. That failure remains in the record.
- **Readback and GitHub Release:** [recovery run 49037465929, attempt 1](https://github.com/gustavomhss/HuGR-Lean/actions/runs/49037465929)
  verified identical npm archive bytes and created the GitHub Release
  without publishing to npm again. Both executions retain the same source,
  tag and closed archive; see the [publication receipt](DISTRIBUTION.md#published-0101--artifact-identity).
- **Separate installed proof:** the normal 475,916-byte tarball,
  SHA-256 `96cacc4c1424e8e20e5d66d5632ca0edd7820ec38ea7506b754b4a22a5e30428`, belongs to the earlier 0.10.0 integration
  proof, not the new source or the closed
  release archive `hugr-lean-0.10.1.tgz` / SHA-256 `93aec43106665125cec1ed14ae2070276c44957ebbb06a278033da056c5d2f5a`.
- **Research disposition:** the [finite closeout](plans/operation-dominance/CLOSEOUT-2026-12.md)
  preserves historical heads and SQL #243 on HOLD; no historical codec score,
  broader W00–W09 operation or new SQL runtime route is promoted.

## Historical 0.9.0 publication — 2026-12-12

- **Published:** [v0.9.0](https://github.com/gustavomhss/HuGR-Lean/releases/tag/v0.9.0) was the published baseline confirmed on 12 December 2026; the following bullets preserve that closeout's status. The tag identifies `493d56c78123c182305ed09e36a02ac6ed3a61e5`.
- **Integrated product:** [PR #255](https://github.com/gustavomhss/HuGR-Lean/pull/255) merged at [`0a686567`](https://github.com/gustavomhss/HuGR-Lean/commit/0a6865678e1b5d314089933b9a00f47ab4391d2f), retaining the GraphQL delivery, readable-output corrections and full/line/literal-search recall. Its tree exactly matches the tested `e27719d` candidate.
- **Reused product evidence:** [Linux verify](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48997861263) passed 3,118 general tests with zero failures and five conditional skips; [GraphQL package integration](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48998009117) passed 214 checks and three exact original recalls. These results qualify that product tree, not the new versioned release archive.
- **Qualification and npm publication:** the [original release run](https://github.com/gustavomhss/HuGR-Lean/actions/runs/49009085268) passed its 12 qualification gates for the frozen [`493d56c7`](https://github.com/gustavomhss/HuGR-Lean/commit/493d56c78123c182305ed09e36a02ac6ed3a61e5) source and completed npm publication of one closed archive. Its immediate registry readback returned E404, so the GitHub Release step was skipped. The error alone does not establish its cause.
- **Recovery closeout:** the [separate readback and GitHub Release recovery](https://github.com/gustavomhss/HuGR-Lean/actions/runs/49012807508) verified identical archive bytes read from npm and then created the GitHub Release, without running npm publication again. It retained the same source, tag and archive. See the [artifact identity and both execution receipts](DISTRIBUTION.md#published-090--artifact-identity) and [release gates](RELEASE.md).
- **Later development source:** [PR #257](https://github.com/gustavomhss/HuGR-Lean/pull/257) merged at [`a80fc575`](https://github.com/gustavomhss/HuGR-Lean/commit/a80fc575d3286c14e422f37db10cb0eaf62c5552), adding the [Deployment inventory summary](KUBECTL-DEPLOYMENTS.md); [PR #258](https://github.com/gustavomhss/HuGR-Lean/pull/258) merged at [`8d4f8012`](https://github.com/gustavomhss/HuGR-Lean/commit/8d4f80129ba6be1d44e7324b3e1c647941661149), adding the [ReplicaSet ownership and status summary](KUBECTL-REPLICASETS.md). Both remain unreleased and are absent from the frozen 0.9.0 cut. The current branch and its manifest do not replace that release source or inherit its archive qualification.
- **Node development addition:** the subsequent [Node inventory summary](KUBECTL-NODES.md) retains original labels/spec/non-image status, counts known image catalogs and uses verified full raw recall. It also remains outside the published 0.9.0 archive; see its [independent delivery record](plans/operation-dominance/W04-NODES-DELIVERY.md).
- **Scope:** supported summaries consolidate routine output while keeping failure details and the original recovery contract. The TAP change is in the explicit summary API; native activation and research dispositions do not expand.

The 0.8.0 closeout below is a historical snapshot from before its publication;
its then-current authorization and publication statements are not current status.

## 0.8.0 delivery and qualification — 2026-12-08

- **Published:** [v0.7.0](https://github.com/gustavomhss/HuGR-Lean/releases/tag/v0.7.0) remains the latest public npm/GitHub artifact.
- **Integrated and qualified:** [PR #232](https://github.com/gustavomhss/HuGR-Lean/pull/232) merged at [`a056a3d78e617010d49b20ff663d07929a23f13d`](https://github.com/gustavomhss/HuGR-Lean/commit/a056a3d78e617010d49b20ff663d07929a23f13d) after all 15 rehearsal jobs and the documentation/skill gate passed. The merge tree exactly matched the qualified candidate `d3dfee8d759b3e6a6245184bf8577ed6783a3f38`. The source declares `0.8.0`; this merge did not publish it. The [distribution ledger](DISTRIBUTION.md) records the immutable archive, receipts and exact-SHA boundary.
- **Included product routes:** Docker (#189), Turborepo (#190), HTTP JSON (#191), native Kubernetes Pod JSON v2 (#195), foreground-terminal GitHub Actions matrix logs (#217), the qualified Linux Bash generic captured shell (#233), release hardening (#226), and the native process-boundary contract (#231). The [#233 merge](https://github.com/gustavomhss/HuGR-Lean/commit/cc42120a70ebc10bef18dc338c14f87ce8aa5b0a) matched its qualified tree; #232 independently qualified that release archive, including the new generic-shell lane. Ordinary non-TTY direct/ambiguous GH routes remain byte-exact native passthrough.
- **Research/HOLD:** Kafka, JSON packing, guarded Git-context, structural encoders, request-level compression and event streams are not activated by this candidate.
- **Release boundary:** the owner authorized merge of #232, not publication. At this dated closeout, no v0.8.0 tag or publication had been authorized. A subsequent tree, including editorial changes to shipped documentation, requires its own exact-artifact qualification; the final tagged workflow must still verify registry readback before creating a GitHub Release.

The following sections are preserved historical audit records for v0.4.0 and
v0.4.1. Their historical references to the current checkout do not describe the
December delivery branch. They remain useful for understanding older artifacts.

## Published: 0.4.0

`hugr-lean@0.4.0` is published on npm and as a
[GitHub release](https://github.com/gustavomhss/HuGR-Lean/releases/tag/v0.4.0).
It is not an unpublished release candidate.

- Release tag `v0.4.0`: `0660c2b5dc9249816330603160aadfaeb33e5fc7`.
- [Release workflow run 38402476737](https://github.com/gustavomhss/HuGR-Lean/actions/runs/38402476737)
  completed structure, typecheck, tests, build, installed smoke and package checks on Linux,
  macOS and Windows. It does not execute the real OpenCode host.
- npm and GitHub release tarball SHA-256:
  `5ff983c58aa056d82059d5edd5b428478dda50a7683a201b7d844949aa1712a3`.
- npm registry signature and provenance attestation were independently verified. The attestation
  binds the archive to the release commit, tag and workflow; provenance does not prove correctness.
- Default-branch head at audit, `ca71fb8d6da2ca5b17dfb5bda9e7120d5427a3c2`, has the same tree as
  the release tag (`af1e9f1bd9781588fde339737e6c006886c64a4f`). There is no separate CI run
  claimed for that merge commit or for later local changes.

## Evidence and limits

- Independent clean npm-package and tarball installs on Linux/Node 24.22.1 passed CLI `doctor`
  and the installed public-API inspection. The package requires Node 22+.
- Recorded actual-host proof is OpenCode 1.18.17 on macOS with an isolated configuration and
  a local model mock. Linux/Windows package CI is not actual-host proof for those systems.
- The CLI, pure core and raw store work without OpenCode. CLI `filter` is the conservative
  filtering path, not the plugin's summarize mode. See the [README](../README.md#standalone-use).
- The 41.3% number is historical offline tool-output **byte** reduction on one developer's
  private corpus, before additional recall/read traffic. It does not establish net token,
  cost or task-quality improvements. A separate 12-pair historical A/B in
  [PR #163](https://github.com/gustavomhss/HuGR-Lean/pull/163) is inconclusive.
  See [benchmark scope](BENCHMARK_REAL.md#lean-20-summarize-replay-2026-10-12).

## Known limitations of the published 0.4.0 artifact

The audit reproduced failure evidence lost during carriage-return cleanup without a recall
record, failure continuation blocks cut after 40 lines or at summary boundaries, read output
exceeding the advertised 8 KiB cap, and a recovery footer naming `lean recall` rather than
`hugr-lean recall`. The CLI's conservative `filter` path does not use that summarizer.
For byte-preserving refusal on failed or unknown shell observations, use CLI `filter` or the
plugin's `mode: "lossless"`; do not treat published 0.4.0 summarize mode as an absolute
failure-preservation guarantee.

Local fixes, tests or documentation do not replace the published archive. A subsequent release
needs its own version, exact source/artifact identity, checks and publication authorization.
No new release, fresh benchmark, broader host support or remote CI result is implied here.

## 0.4.1 source fixes

The current checkout incorporates fixes for the audited CR overwrite, failure continuation,
read-sizing and recovery-footer defects. The OpenCode adapter also enforces `maxInputBytes`
before every native string path and disables duplicate automatic fallback. Direct pure-core
summarization remains caller-bounded; read limits exclude recall and refuse unfit complete rows
rather than truncating them. Failure recognition is still heuristic, not semantic completeness.

Raw writes now publish before evicting unexpired originals and preserve validated ownership
through cleanup faults. A failed operation may already have published a complete new record;
postpublication crash/deletion failures can retain extra records above normal admission limits.
Ambiguous ownership/filesystem state still refuses automatic cleanup. See the
[core](../src/core/MANUAL.md), [adapter](../src/opencode/MANUAL.md) and
[raw](../src/raw/MANUAL.md) manuals and [0.4.1 changelog](../CHANGELOG.md#041--2026-12-02).

The distribution and benchmark evidence above identifies 0.4.0. Refer to the versioned
release workflow and package digest for the exact 0.4.1 artifact.

## Historical evidence

The [pre-publication delivery ledger](history/DELIVERY-2026-10-13.md) preserves the earlier
candidate, failed CI, local proof and human-review records. Its pending publication statements
and owner steps are historical, not current instructions. Earlier benchmark and release records
remain evidence for their named source and corpus only.
