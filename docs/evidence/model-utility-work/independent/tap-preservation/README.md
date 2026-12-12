# Subsequent TAP-preservation evidence

This validation follows the completed repair pilot; it does not replace or
reclassify any of its six attempts. No model requests were made for this fix.

## Finding and correction

The measured package at `ef9ce87b873aaaa90c654058a7d6acea681fd675` presented the
initial 10,895-byte TAP failure capture in 6,212 bytes and omitted the names of
two failed subtests. Its original recovery remained intact. The new conservative
guard preserves failed or uncertain TAP exactly before generic shell cleanup.

The original guard was validated locally at
`91bc093ff2bc5201313cb31ae20a4f5e5924b20a`. The same four product/test/fixture files
were then integrated unchanged onto the concurrent reporting correction as
[`0a55bbfca02122e9d6c37c6048bb74bbc496b19b`](https://github.com/gustavomhss/HuGR-Lean/commit/0a55bbfca02122e9d6c37c6048bb74bbc496b19b).
The original receipts are preserved without rewriting their source identity;
`manifest.json` records the relationship and hashes.

## Retained records

- `trace-diagnosis.json`: read-only observations of the original collection,
  including the omission, all nine successful recoveries and zero tool errors.
- `tap-before-fix.json`: replay through the measured installed package.
- `tap-after-fix.json`: replay through the subsequently corrected installed
  package, preserving all 10,895 bytes and exact original recovery.
- `tap-installed-tests.log`: nine installed-presentation tests, all passing.
- `tap-after-fix-package.tgz`: the exact subsequent package used for these local
  checks, SHA-256
  `c04c63527a944e1a5d57e4c52b6821baf81783d9ad1076d1ccf957adf10bae10`.
- `manifest.json`: hashes, sizes, the exact fixture identity and commit mapping.

These installed checks used Linux and Node 24.24.0. The committed regression runs
again in the existing CI preparation workflow on Node 22.17.1. Its model
inference step remains disabled. The fixture is byte-identical to the original
artifact's `preflight/initial-capture.json` stdout, with SHA-256
`4c590a20881ca871fc798547801eec593c79a50acb97d726da6faf33ed9f254b`.

## Replay the installed regression

From a checkout containing the regression, install the retained subsequent
package into a fresh directory, then point the presentation suite at it:

```sh
npm install --prefix /absolute/path/to/fresh-install \
  ./docs/evidence/model-utility-work/independent/tap-preservation/tap-after-fix-package.tgz \
  --ignore-scripts --no-audit --no-fund --package-lock=false
HUGR_WORK_PACKAGE_DIR=/absolute/path/to/fresh-install/node_modules/hugr-lean \
  node --test scripts/model-utility-work/test_presentation.mjs
```

The new regression checks the complete real failure capture, unchanged command
and metadata, separate stderr and exact original recovery through the installed
API. It makes no model request and does not exercise native process interception.

Preserving the full diagnostic costs the attempted reduction in this case. No
new model completion or economic improvement is inferred from these checks.
