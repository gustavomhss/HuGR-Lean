# Test-output presentation: consolidate successes, retain failures

This product check follows the [owner's clarified direction](../../plans/LEAN-NOISE-EDITOR.md#current-product-step):
show useful information directly, preserve original failure details, and keep the
complete output available for ordinary investigation.

## What changed

The default summary API can now recognize a complete, consistent flat Node TAP
report containing both silent passes and failures. It replaces the silent passing
blocks with one plain notice, copies every failure block and the original final
counts verbatim, and exposes the result only after storing the original. The
receipt displayed by the package recovers that complete original.

The existing guard still preserves unsupported or uncertain failed TAP exactly.
No conservative profile, native activation, command invocation or exit semantics
changed. The two historical Muse collections remain closed; this check made zero
model calls and does not revise their outcomes.

## Two actual captured outputs

Sizes below are UTF-8 bytes. Presented sizes include the actual recovery receipt.
No lines were added to either source to make the workload noisier.

| Actual source | Original | Previous presentation | Current presentation | What this proves |
| --- | ---: | ---: | ---: | --- |
| 173 passing tests, no failures; 1,052 stdout lines | 38,561 | 7,623 | 7,623 | Existing summary behavior removes 80.23% of this noisy output; final counts and exact recovery remain available. This reduction predates the new correction. |
| 3 failed tests and 2 passing tests; 243 stdout lines | 10,895 | 10,895 | 10,615 | New behavior omits the two silent passing blocks, keeps all three failures literal, and emits working recovery. |

The mixed report contains 398 bytes of removable passing progress. Its new notice
uses 53 bytes and its recovery receipt uses 65, leaving a net reduction of 280 bytes
(2.57%). Almost all remaining text is failure evidence. That evidence is retained
without shortening it to reach a percentage. A report containing only failures has
no passing progress for this helper to remove.

Read the actual presentations:

- Noisy all-pass output: [before](before.all-pass.txt) and [after](after.all-pass.txt).
  These are identical except for their independently generated recovery IDs.
- Mixed output: [before](before.mixed.txt) and [after](after.mixed.txt).
  The only new content before the original failure blocks is
  `# lean: 2 passing tests without diagnostics omitted.`
- [Before replay results](before.json), [after replay results](after.json), and
  [file/package/source hashes](manifest.json).

## Source provenance

**All-pass:** `product-tests.log` inside the retained
[run-48913354610.zip](../model-utility-context-v2/raw/run-48913354610.zip),
from source `bcf4b1f55cac321d2fc1f5cb48f9eea242947b3b`, Linux CI
[48913354610](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48913354610).
It is stdout from 15 real product test files, not the repository's entire suite.
The report contains 165 top-level results and 8 nested tests: 173 passes total.
The workflow captured stdout through `tee` with Bash `pipefail`; the successful
job continued to package validation. The ZIP digest and completed run are in the
[retained index](../model-utility-context-v2/raw/index.json). The stdout hash is
`abf75c3b07a4cf9d113f6816fa5b7281ba03e4a1b2a832a403f4e5008191ffd3`.

**Mixed:** the exact [failure fixture](../../../fixtures/summarize/node-tap-real-failure.txt)
from the actual five-test collision-defect check, source
`ef9ce87b873aaaa90c654058a7d6acea681fd675`, Linux CI
[48925411826](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48925411826).
Its [source record](../../../fixtures/summarize/SOURCES.md) identifies the captured
command, exit 1, complete stdout and empty stderr. The stdout hash is
`4c590a20881ca871fc798547801eec593c79a50acb97d726da6faf33ed9f254b`.

Both captures were produced under Node 22.17.1. These presentation replays used
Linux Node 24.24.0 and the public default factory from installed tarballs. The
baseline is the retained [TAP-preservation package](../model-utility-work/independent/tap-preservation/tap-after-fix-package.tgz).
The candidate's source subtree and tarball hash are pinned in `manifest.json`;
Linux CI also builds and exercises the installed candidate under Node 22.17.1.

## Preservation and recovery checks

The [installed test](../../../scripts/model-utility-work/test_presentation.mjs)
starts with an empty store and calls the package's public factory directly. It
does not pre-save the capture. It extracts the recovery ID actually appended by
the package and checks:

- All three complete failed blocks, including names, YAML and stack traces,
  match the original byte for byte; the final counts remain intact.
- Full recall returns the exact original text, UTF-8 bytes and SHA-256.
- Line recall and literal search find a passing test omitted from the presentation,
  using the original coordinates and unchanged text.
- `raw: false` and an unavailable store keep the full original on screen.

The [installed log](installed-tests.log) records 13 passes, zero failures or skips.
The same new positive test fails against the preceding installed package, which
keeps the mixed report whole. The 78 focused source tests passed, as did typecheck,
structure and public API inspection. The parser controls cover malformed counts,
missing footers, ambiguous boundaries, nested reports, diagnostics attached to
passes, bailouts, CRLF and literal diagnostic text resembling TAP. Mutations that
removed a failed block or admitted inconsistent counts were rejected by the tests.
Independent source/composition and public-recovery reviews found no blocker.

The saved presentation files contain the real IDs generated during the check.
Those IDs belong to that temporary local store; the original captured logs linked
above remain the durable evidence. This replay verifies the explicit installed
presentation API. Native interception and model-task economics are outside this
change's evidence.

## Reproduce the installed check

From this candidate checkout:

```bash
npm ci --ignore-scripts --no-audit --no-fund
npm run build
tap_check=$(mktemp -d)
npm pack --ignore-scripts --pack-destination "$tap_check"
npm install --prefix "$tap_check/consumer" "$tap_check/hugr-lean-0.8.0.tgz" \
  --ignore-scripts --no-audit --no-fund --package-lock=false
HUGR_WORK_PACKAGE_DIR="$tap_check/consumer/node_modules/hugr-lean" \
  node --test scripts/model-utility-work/test_presentation.mjs
```

The existing preservation workflow includes the parser and composition regressions;
the existing package workflow runs this installed check. Both inference steps
remain explicitly disabled.
