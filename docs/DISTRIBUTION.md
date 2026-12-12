# Distribution status

## Current version and delivery source

The latest versioned publication is [v0.9.0](https://github.com/gustavomhss/HuGR-Lean/releases/tag/v0.9.0), confirmed in GitHub and the npm registry on 12 December 2026. Its frozen source [`493d56c7`](https://github.com/gustavomhss/HuGR-Lean/commit/493d56c78123c182305ed09e36a02ac6ed3a61e5) includes the integrated GraphQL and readable-output corrections. The [original release run](https://github.com/gustavomhss/HuGR-Lean/actions/runs/49009085268) qualified the closed archive and completed npm publication. A separate recovery subsequently verified the registry bytes and created the GitHub Release; both execution receipts are recorded below. See [delivery status](DELIVERY.md), [release gate](RELEASE.md), [extension guide](EXTENSIONS.md) and the historical [0.8.0 showcase claim sheet](SHOWCASE-0.8.0.md).

The next development candidate is **0.10.1, not yet published**. It includes the
[Deployment](KUBECTL-DEPLOYMENTS.md) #257, [ReplicaSet](KUBECTL-REPLICASETS.md) #258
and [Node](KUBECTL-NODES.md) #259 inventories, readable
[Vitest/Playwright reports](TEST-REPORTS.md) and completed
[Terraform/OpenTofu plan events](IAC-PLAN-EVENTS.md). All five additions are outside
the frozen 0.9.0 archive. The [finite closeout](plans/operation-dominance/CLOSEOUT-2026-12.md)
tracks final integrated CI, installed byte/recovery evidence and publication;
those results remain pending, with no 0.10.1 archive digest or registry receipt
claimed here.

The prospective release uses the unchanged canonical general checks on Linux,
macOS and Windows and seven native Linux lanes over the same checked archive:
the six existing lanes plus `readable-reports`. The new lane must consume the
exact archive from the release pack job; a separate local pack or the published
0.9.0 digest cannot substitute for that identity. See the [release gate](RELEASE.md).

## Unpublished 0.10.0 — blocked before publication

The immutable tag `v0.10.0` remains at
`23329b9890beb21ecde10a4a35831fb016bfa965`. Its
[release run 49032427968](https://github.com/gustavomhss/HuGR-Lean/actions/runs/49032427968)
passed the general Linux/macOS/Windows checks, retained evidence and packing.
The GH native lane stopped at a mutation-probe anchor that still pointed to
`dist/cli/gh-actions.js` after the admission guard moved to the shared
`dist/cli/captured-shell.js` module. Publication was blocked.

Its closed `hugr-lean-0.10.0.tgz` is 436,063 bytes / 421 files, SHA-256
`70c37984f47b843b42073dbbe8f469441d70100a7c5b7fc842f5b75eb74f8808`.
The exact-archive report lane passed 44 retained cases, 111 invocations and
28 original recalls. These receipts remain evidence for that unpublished
candidate; they are not 0.10.1 publication or whole-release acceptance.
The 0.10.1 candidate corrects the developer probe's target file and receives
its own tag, archive and complete canonical qualification.

## Published 0.9.0 — artifact identity

- Tag and source: [`v0.9.0` at `493d56c78123c182305ed09e36a02ac6ed3a61e5`](https://github.com/gustavomhss/HuGR-Lean/commit/493d56c78123c182305ed09e36a02ac6ed3a61e5).
- Original qualification and npm publication: [release run 49009085268](https://github.com/gustavomhss/HuGR-Lean/actions/runs/49009085268).
- Final registry readback and GitHub Release: [separate recovery run](https://github.com/gustavomhss/HuGR-Lean/actions/runs/49012807508).
- Exact closed archive: `hugr-lean-0.9.0.tgz`, **413,413 bytes / 394 files**, SHA-256 `7194902435b5117f57eb81b93f1ad19589bc3d1539b3f4ae3bd8b0e030e74cb2`.
- npm version: [`hugr-lean@0.9.0`](https://www.npmjs.com/package/hugr-lean/v/0.9.0); registry SHA-1 `3f00a62e7c3b5595a2a1c797b5520c1711f027c2`, integrity `sha512-4IEAVThiHnoMqY7yylQTCMT8CXsLxSF5Owiz3hPDMdOJ1MG6v6cGmZtalEMyX7oOnwbrTPUVkSTL1H3JKdCkxg==`.
- GitHub release and archive/checksum assets: [v0.9.0](https://github.com/gustavomhss/HuGR-Lean/releases/tag/v0.9.0), created after successful registry readback.

The original run's 12 qualification gates succeeded, including general Linux,
macOS and Windows checks, retained checks and the six native Linux lanes. Its
npm Trusted Publishing step succeeded. The immediate registry readback then
returned E404, and the GitHub Release step was skipped. Delayed registry propagation
was considered as a possible explanation; the response does not establish a cause.
The original workflow therefore did not complete successfully as a whole.

The separate recovery reused the same qualified archive, verified the registry
tarball byte for byte and then created the GitHub Release. It did not repeat npm
publication, rebuild the archive or move the tag. The qualification and publication
receipt belongs to the original run; the final readback and GitHub Release receipt
belongs to the recovery run. General checks on three operating systems do not widen
the documented native-route support.

The tag and archive retain their reviewed pre-publication documentation. This
current ledger records the final outcome; later documentation edits do not replace
the published bytes. Local preflight archives and the #255 product evidence remain
separate observations, with no transfer of their archive identities to this release.

## Published 0.8.0 — artifact identity

- Tag target: [`624da70d48e601b9e602790db987ecf7e57284d3`](https://github.com/gustavomhss/HuGR-Lean/commit/624da70d48e601b9e602790db987ecf7e57284d3).
- GitHub release: [v0.8.0](https://github.com/gustavomhss/HuGR-Lean/releases/tag/v0.8.0), published on 8 December 2026 UTC.
- npm version: [`hugr-lean@0.8.0`](https://www.npmjs.com/package/hugr-lean/v/0.8.0); registry metadata reports 364 files and SHA-1 `2aa82fe935dfe619e4a176d47d3fdbfbee6dcc7c`.
- GitHub tarball asset: 380,957 bytes; asset-metadata SHA-256 `e48a79524644f3f4957059f84884a6fc3a59a442e1d2fe7626b61384abdd9687`. Its checksum file is attached to the same release.

These are fresh registry/release metadata observations, not a new independent
download audit. The earlier rehearsal below identifies a different archive and
remains unchanged; neither digest qualifies the 0.9.0 candidate.

## Qualified 0.8.0 candidate — immutable rehearsal evidence

- Exact tested source: [`d3dfee8d759b3e6a6245184bf8577ed6783a3f38`](https://github.com/gustavomhss/HuGR-Lean/commit/d3dfee8d759b3e6a6245184bf8577ed6783a3f38).
- Integrated #232 merge: [`a056a3d78e617010d49b20ff663d07929a23f13d`](https://github.com/gustavomhss/HuGR-Lean/commit/a056a3d78e617010d49b20ff663d07929a23f13d); identical Git tree `b731a16f43a85f8afd7b65365587a292fe6df2bf`.
- [No-publication rehearsal, attempt 2](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48130015964/attempts/2): 15/15 successful jobs; [documentation and skill qualification](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48130033404): 13/13 tests, no skips.
- Exact closed archive: `hugr-lean-0.8.0.tgz`, 380,876 bytes, 364 files, SHA-256 `da2c5843f932389f8a3471f74352449671371ec0142c97859e6ac9c8cee8f456`. [Retained CI artifact](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48130015964/artifacts/16201721066); source/build comparison and installed smoke over 856 fixtures passed.
- General test partitions: Linux 2,993 passed / 7 skipped; macOS 2,954 passed / 47 skipped; Windows 2,765 passed / 226 skipped; zero failures in all three. Skips include explicitly scoped POSIX-only native evidence, optional or platform-specific tests; they do not establish Windows-native shell support.
- Retained research, version drift, metadata, independent archive transfer and all six native Linux lanes passed. The first kubectl 1.37.0/Zsh activation failed; its [successful retry receipt](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48130015964/artifacts/16201989206) binds the same archive digest without source changes. The earlier failed receipt remains in CI.

This is rehearsal evidence, not npm provenance or a publication receipt. No external model
inference was requested. Later source or documentation changes do not inherit this archive's
identity or qualification. The tag-triggered workflow must build, qualify and verify its own
exact archive before publishing and reading it back. A later published digest may differ.

## Published 0.7.0 — artifact identity

- GitHub release: [v0.7.0](https://github.com/gustavomhss/HuGR-Lean/releases/tag/v0.7.0), published 2026-12-04 UTC.
- Tag target: [0401ab30bc3376cfaa638893b2fc549aadf487db](https://github.com/gustavomhss/HuGR-Lean/commit/0401ab30bc3376cfaa638893b2fc549aadf487db).
- npm version: [`hugr-lean@0.7.0`](https://www.npmjs.com/package/hugr-lean/v/0.7.0).
- GitHub release tarball: 258,962 bytes; asset metadata SHA-256 `146144d8fc1890195f1c1816c3c7051747d032a6c788b4186dbab2709d1beea1`.
- GitHub release also provides `hugr-lean-0.7.0.tgz.sha256`.

An independently downloaded archive audit on 2026-12-07 ([run 47947578463](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47947578463)) compared the npm and GitHub tarballs byte-for-byte, verified the release checksum and registry SHA-1/SHA-512 integrity, checked the advertised attestation and registry signature metadata, and installed the exact published version in an isolated consumer. `npm audit signatures --json` exited zero with empty `invalid` and `missing` lists; the installed CLI reported 0.7.0. This verifies the recorded published artifact, not the safety or qualification of later builds. Later delivery builds have separate source pins and digests. The [operational skill](../skills/hugr-lean/SKILL.md)
is repository documentation and is not automatically registered by npm install.

## Published 0.4.0 (historical artifact)

- npm package: [`hugr-lean@0.4.0`](https://www.npmjs.com/package/hugr-lean/v/0.4.0).
- [GitHub release `v0.4.0`](https://github.com/gustavomhss/HuGR-Lean/releases/tag/v0.4.0):
  `hugr-lean-0.4.0.tgz` and `hugr-lean-0.4.0.tgz.sha256`.
- Tag source: `0660c2b5dc9249816330603160aadfaeb33e5fc7`.
- Tarball SHA-256: `5ff983c58aa056d82059d5edd5b428478dda50a7683a201b7d844949aa1712a3`.
- [Release CI](https://github.com/gustavomhss/HuGR-Lean/actions/runs/38402476737) and
  [npm provenance](https://registry.npmjs.org/-/npm/v1/attestations/hugr-lean@0.4.0)
  identify the published artifact. The npm tarball matches the GitHub release asset digest.

The package is one MIT TypeScript/JavaScript package with zero runtime dependencies and Node
22+ support. OpenCode is needed for the plugin, not for the CLI, `hugr-lean/core` or
`hugr-lean/raw`. Installation and standalone examples are in the [README](../README.md).
The root and `./server` exports are the OpenCode plugin; `./core` and `./raw` are library APIs.
The installed command is `hugr-lean`, not `lean`.

See the [installation instructions](../README.md#install) for current version pins.
Add the package to the OpenCode plugin list to enable it. The tarball installation uses npm
to install the downloaded archive without contacting the registry.

## Verification boundary

Installation, registry signatures and provenance establish availability, package shape and
origin. They do not establish the summarizer's preservation guarantees or real-world usefulness.
See [current delivery status and published-artifact limitations](DELIVERY.md).

A locally rebuilt archive is a separate artifact even when `package.json` still declares the published version.
Record its full source SHA and digest; do not reuse the published archive's evidence or claim
that local changes have shipped. Node/package CI and actual OpenCode-host tests are separate.

## History

The [pre-publication distribution record](history/DISTRIBUTION-2026-10-13.md) retains the 0.2.0
archive identities and 0.3.0/0.4.0 candidate discussion. Its source-only and unpublished statements
are superseded by the verified 0.4.0 release above. Earlier archive hashes remain identifiers
for those artifacts only.
