# Delivery status

## Utility campaign baseline and candidate — 2026-12-12

The campaign audits published **v0.8.0**, source
`624da70d48e601b9e602790db987ecf7e57284d3`, and published archive SHA-256
`e48a79524644f3f4957059f84884a6fc3a59a442e1d2fe7626b61384abdd9687`.
The [published-artifact audit](https://github.com/gustavomhss/HuGR-Lean/pull/248)
and [consolidated campaign ledger](plans/LEAN-UTILITY-CAMPAIGN.md) provide its scope
and evidence. This is a pinned baseline, not a new registry-latest lookup.

The correction stack #250 → #251 → #252 remains **draft and unreleased**. Its
current candidate keeps the validated corrections and withdraws the later read
and JSON experiments. Neither its package manifest nor its Linux validation
publishes a version or extends native-host/economic claims beyond the retained
evidence. The following 8 December section records the earlier pre-publication
state and is retained as history.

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
