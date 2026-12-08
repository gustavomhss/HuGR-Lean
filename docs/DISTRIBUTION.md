# Distribution status

## Current version and delivery source

The last versioned publication recorded in the repository is [v0.7.0](https://github.com/gustavomhss/HuGR-Lean/releases/tag/v0.7.0), with [release notes](RELEASE.md#070--2026-12-03). The December delivery tree contains newer integrated features but still declares version 0.7.0. See [current delivery status](DELIVERY.md), [extension guide](EXTENSIONS.md), and [exact candidate package receipts](benchmark/EXTENSION-RESULTS.md). Do not identify any rebuilt delivery tarball with the published artifact solely by its filename or manifest version. The historical v0.4.0 hashes below identify that artifact only.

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
