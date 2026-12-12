# Distribution status

## Current version and delivery source

The latest versioned publication is [v0.8.0](https://github.com/gustavomhss/HuGR-Lean/releases/tag/v0.8.0), confirmed in GitHub and the npm registry on 12 December 2026. The delivery source now prepares 0.9.0 from the integrated GraphQL and readable-output corrections. Version changes and shipped documentation produce a new archive; the product proofs from #255 do not identify that future published tarball. See [delivery status](DELIVERY.md), [release gate](RELEASE.md), [extension guide](EXTENSIONS.md) and the historical [0.8.0 showcase claim sheet](SHOWCASE-0.8.0.md).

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
