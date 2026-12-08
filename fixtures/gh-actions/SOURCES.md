# GitHub Actions matrix fixtures

The controlled fixtures in `tests/profile-gh-actions.test.ts` are original MIT test
material, authored for this repository. They use GitHub CLI's documented tab-separated
`gh run view --log` output shape and deliberately include retries, duplicate labels,
UTF-8/BOM, mixed line endings, terminal controls, and unknown boundaries. They are not
copied public logs or evidence of a real native execution. Public captures are kept
outside Git and are recorded with their repository/run/version/hash by the benchmark.

## Native terminal progress grammar

The terminal preamble grammar is independently implemented from these pinned
upstream formatting contracts. No upstream implementation is copied:

- GitHub CLI 2.79.0, commit
  `6b19a854710ff2c81070f109f35434cd20e40115` (MIT):
  [`pkg/cmd/run/view/view.go`](https://github.com/cli/cli/blob/6b19a854710ff2c81070f109f35434cd20e40115/pkg/cmd/run/view/view.go),
  [`pkg/iostreams/iostreams.go`](https://github.com/cli/cli/blob/6b19a854710ff2c81070f109f35434cd20e40115/pkg/iostreams/iostreams.go)
  and `go.mod`. The admitted noninteractive log path uses unlabelled progress
  indicators, `spinner.CharSets[11]`, cyan, with a 120 ms update interval.
- `briandowns/spinner` 1.23.2, commit
  `55430861f77b20de3f456775b00c706519464f36` (Apache-2.0):
  [`spinner.go`](https://github.com/briandowns/spinner/blob/55430861f77b20de3f456775b00c706519464f36/spinner.go),
  [`character_sets.go`](https://github.com/briandowns/spinner/blob/55430861f77b20de3f456775b00c706519464f36/character_sets.go).
  These define cursor hide/show, line erasure, the ordered eight-frame Braille
  cycle, and optional cyan/reset escapes on the qualified POSIX terminal path.

Local tests construct small controlled sequences from the format, preserving the
original prefix in the same UTF-16 source spans and recovery entry. Unsupported
colors, cursor instructions, ordering, warnings or incomplete progress frames
remain native. Real terminal capture hashes and CLI versions belong to the
separate native-process evidence; source inspection alone does not qualify an
actual terminal execution.

## Public benchmark material

Only bounded public excerpts and measurement receipts are retained as evidence;
full captures and private recovery records are not committed or uploaded. No
upstream implementation is copied. The reproducible commands, hashes, modifications
(source-linked selection and escaped display controls), and exact source ranges
are recorded in [the acceptance report](../../docs/GH-ACTIONS-LOGS-ACCEPTANCE.md)
and [the readability receipt](readability.json).
The corrected views and new judgments are recorded in the
[follow-up readability receipt](readability-followup.json) and the
[d7844c5 hosted snapshot](../../docs/evidence/gh-actions-logs/d7844c5/README.md).
They derive from the same pinned runs below; modifications remain source-linked
selection, control escaping and added local recovery metadata. Diagnostic and
repeated-scan regression inputs are original controlled MIT test material.

| Repository / run | Pinned source head and workflow path | Applicable source license |
| --- | --- | --- |
| `cli/cli`, 47482515888 (full and failed-only) | `f9d394efff6aa48ea198dfeae5369cdcac6b248e`, `.github/workflows/go.yml`; failing test `internal/ghcmd/feature_flags_test.go` | [MIT, Copyright 2019 GitHub Inc.](https://github.com/cli/cli/blob/f9d394efff6aa48ea198dfeae5369cdcac6b248e/LICENSE) |
| `cli/cli`, 47521766050 (successful matrix) | `8ad84d7f9ac0362e5f64e56925d229028e0d5bc8`, `.github/workflows/go.yml` | MIT, GitHub Inc. |
| `gustavomhss/HuGR-Lean`, 47533390872 | `39eee518d18a17a0d25833d79fac64482fb2058f`, `.github/workflows/ci.yml` | [Repository MIT license](../../LICENSE) |
| `jqlang/jq`, 47538711099 (earlier named-step holdout; later capture emits `UNKNOWN STEP`) | `2d7a0a36d6198ddc9968a2d88cbc3e3dc00dd7a4`, `.github/workflows/ci.yml` | [MIT for jq, Copyright 2012 Stephen Dolan; component notices in COPYING](https://github.com/jqlang/jq/blob/2d7a0a36d6198ddc9968a2d88cbc3e3dc00dd7a4/COPYING) |
| `jqlang/jq`, 46908238911, attempt 1 (mixed Automake holdout) | `824d180c66e7ed77d90a57979529fc59ca42ef66`, `.github/workflows/ci.yml`; test subject `tests/shtest` | [MIT for jq; component notices in COPYING](https://github.com/jqlang/jq/blob/824d180c66e7ed77d90a57979529fc59ca42ef66/COPYING) |
| `scipy/scipy`, 47558883126, attempt 1 (fresh native-label probe) | `b10959c5dc32c5f3f00d248a43cea2cb47dd71c8`, `.github/workflows/array_api.yml`; `scipy/integrate/tests/test_tanhsinh.py` | [BSD 3-Clause and component notices](https://github.com/scipy/scipy/blob/b10959c5dc32c5f3f00d248a43cea2cb47dd71c8/LICENSE.txt) |

The SciPy probe selects native `Test` evidence independently from public job logs
145795345104 and 145795345118. The former reports a failing torch special case;
the latter reports the aggregate JAX test result. It does not assert that the
torch-specific case passed under JAX. The full run completed at
2026-12-05T19:50:04Z; each native capture records its UTC start and elapsed age.
API step names do not qualify the capture: `Test` must occur in the actual
tab-separated `gh` output and the independent named-step oracle must verify the
displayed failure and sibling result. Otherwise qualification remains pending.
As with the other public sources, only bounded excerpts, escaped display controls
and measurement receipts are retained; no upstream implementation is copied.

The mixed jq expectation is pinned independently of the view. The public job log
for Windows amd64 (`143556239075`) emits `FAIL: tests/shtest`; Linux amd64
(`143556238914`), macOS amd64 (`143556239163`) and macOS arm64 (`143556238235`)
emit `PASS: tests/shtest`. These observations select a test subject, not run-log
line numbers. The native capture must establish every printed location. Separate
run/attempt API metadata fixes 25 jobs (21 success, 3 failure, 1 skipped) and the
native `Test` step in those six matrix jobs. That metadata never substitutes for
a step label in `gh` output. Named-step qualification requires actual native
`Test` rows and the independently verified failure/sibling excerpts; otherwise
it remains pending. The Automake and named-proof tests are small original MIT
fixtures, not modified public captures. Archive diagnostics read only ZIP entry
metadata and hashes; no full archive or recovery record is uploaded.
The two additional first-view observations and their exact input hashes are in
[readability-jq-followup.json](readability-jq-followup.json). They report correct
Windows identification and incomplete sibling evidence separately.

The complete-script follow-up pins the two native command echoes
`make check VERBOSE=yes` and `git diff --exit-code` in
`jq-mixed-script-expectation.json`. Qualification requires original Run/echo
excerpts and the exact Automake result from all three Windows and all three
Linux/macOS jobs. It retains `UNKNOWN STEP` and compares the complete observed
script, not an inferred step or job conclusion. The new scope and oracle tests
are original controlled MIT fixtures informed by the same pinned jq source;
no upstream parser implementation or complete public capture is copied.
The [new six-job readability receipt](readability-jq-run-script.json) retains
fresh isolated judgments, the preselected comparison scope and both input hashes.
The reused native prefix was subsequently confirmed byte-identical to the new
capture; the installed arm reads the corrected candidate's view. The receipt
distinguishes a complete comparison for these six jobs from unavailable results
for other Linux architectures, and makes no human or statistical speedup claim.

The historical Lean capture's unavailable bytes are not represented as recovered.
The independent 7,209,048-byte controlled case is generated by
`scripts/gh_actions_fixture.py`, original MIT test material, and has its own hash.
The [earlier named-step receipt](../../docs/evidence/gh-actions-logs/named-step-holdout.json)
preserves its candidate, capture hash, bounded view and identical pure-profile source
comparison with the earlier `ec035466` qualification. It does not qualify the
changed follow-up profile by source identity. Differing captures keep separate identities.

## Strict public native named-step holdout

`public-named-step-expectation.vite-47846054340.json` preserves the earlier genuine Vite CI run
[`vitejs/vite` 47846054340, attempt 1](https://github.com/vitejs/vite/actions/runs/47846054340/attempts/1),
source commit `2015c1c0a7aac756bb3b7f2d7c243bfb3e52b702`, workflow
[`.github/workflows/ci.yml`](https://github.com/vitejs/vite/blob/2015c1c0a7aac756bb3b7f2d7c243bfb3e52b702/.github/workflows/ci.yml).
The source is [MIT, Copyright 2019-present VoidZero Inc. and Vite contributors](https://github.com/vitejs/vite/blob/2015c1c0a7aac756bb3b7f2d7c243bfb3e52b702/LICENSE).
No upstream implementation or complete capture is copied.

The two expected payloads were selected from public original job logs before
inspecting any compact view: Windows Node 26 job `146722171993` reports a browser
log timeout waiting for `/hot updated/`; Ubuntu Node 26 job `146722172104` reports
899 passed, 515 skipped and 57 todo tests. The original ANSI bytes remain in both
JSON payload strings. Only the timestamp and physical line ending are excluded
from that payload expectation; the independent source oracle establishes every
actual native line. Both jobs belong to attempt 1 and report API
`Test serve (bundled dev)` step 13. Their original logs contain the complete
one-command Run script `pnpm run test-serve-bundled`. The Ubuntu aggregate does
not establish whether the particular Windows failure was passed or skipped there.

The [selection record](../../docs/evidence/gh-actions-logs/native-harness-followup/public-named-selection-47846054340.json)
preserves both original rows, command anchors and per-job timestamps. This new
source remains unqualified until the strict native capture and view gates pass.
The prior `7e971` selection of run `47829389137`, attempt 2, was preselected but
never executed: publication was delayed while native harness diagnostics were
corrected. Its expectation remains byte-exact in
`public-named-step-expectation.vite-47829389137.json`; this is not an expiration
claim. The earlier `47825827263` and `47810029436` expectations and all historical
source receipts remain unchanged.

Run, attempt, source commit, workflow, unique job labels, IDs, conclusions and
step numbers are separately pinned API provenance. They cannot rename native
`UNKNOWN STEP`. The required holdout fails if either original named payload or
its displayed comparison is missing. Its pure-view and installed Bash receipts
record byte-exact recovery, hashes, UTF-8 offsets and visibility in a 16 KiB
native first view. Those metrics measure evidence availability, not human reading
time. Full native captures and recovery records stay outside uploaded evidence.
The new holdout gate tests are small original controlled MIT examples, explicitly
distinct from this public capture.

### New independently pinned SciPy Windows holdout

The retained `public-named-step-expectation.scipy-47866922283.json` selects [SciPy run 47866922283, attempt 1](https://github.com/scipy/scipy/actions/runs/47866922283/attempts/1), source `8cfff863f12bf8a1e78ac0ef63c87c6e20a3e7a4`, `.github/workflows/windows.yml`, [BSD 3-Clause and component notices](https://github.com/scipy/scipy/blob/8cfff863f12bf8a1e78ac0ef63c87c6e20a3e7a4/LICENSE.txt). It was selected before rendering by recent completed mixed-run metadata: the newer SciPy Linux failure had no successful sibling with the same failed step. The Windows pair has a shared named `Test` step, metadata job IDs 146823585698 and 146823585503, and four jobs total. Independently fetched job logs reported the first `FAILED` result in the failed job's short test summary at 17:40:50.9374372 UTC and the successful ARM64 aggregate at 17:25:01.8938793 UTC on 2026-12-07. The exact bodies are pinned in the JSON; only timestamp and CRLF framing were excluded. This is a named-step comparison, not a claim that the individual failed test passed in the sibling job. The Vite failure history remains unchanged. Native `gh` must still emit the genuine names and bodies and the independent oracle must pass; metadata is not substituted for missing native labels.

### Named holdout after archive-name mismatch

The current `public-named-step-expectation.json` is pinned to [SciPy BLAS run 47869432195, attempt 1](https://github.com/scipy/scipy/actions/runs/47869432195/attempts/1), source `e7c2ed0b4f28127d75b9931d74ef0e935998e450`, `.github/workflows/linux_blas.yml`, [BSD 3-Clause and component notices](https://github.com/scipy/scipy/blob/e7c2ed0b4f28127d75b9931d74ef0e935998e450/LICENSE.txt). Selection followed the native archive-name diagnosis on the previous Windows capture: use a recently completed mixed public run with a failed/successful native API step pair and job names that need neither slash nor colon removal. The pair was selected by metadata and independently fetched job logs before rendering: jobs 146806503167 and 146806503195, step numbers 7 and 8, first short-summary FAILED result at 17:17:48.0023395 UTC and sibling aggregate at 17:14:45.3811457 UTC on 2026-12-07. The native named-step proof is unchanged and must verify both literal source rows. The failed prior Windows capture remains recorded; this selection does not reclassify it or guarantee archive availability. No raw full logs are committed.

### Bounded native source set

The historical six-source set at 45aa445 is preserved verbatim in `public-named-source-set.original-45aa445.json`. The active `public-named-source-set.json` now enumerates the four independently pinned fresh run/attempt expectations described below, in the original predeclared order. Selection is based only on complete pinned metadata, exact UTF-8 native stdout within 16 MiB and both literal named result bodies under their original job labels. Every candidate outcome is retained. The first eligible capture is frozen with its original and expectation SHA-256 before any product rendering. Neither view quality nor model response can select another candidate. If no source qualifies, the required named gate stays failed; unavailable source observations are not product passes. The strict existing view/recovery oracle and separate installed same-invocation proof still apply. The default single-source test remains available. Full native captures and selected private files stay outside artifacts.

### Fresh integrated named-source set

The four sources below were selected from original public job logs and complete pinned job/step metadata before the native run-log or renderer was inspected. The exact source bodies, job IDs, timestamps, physical job-log lines and attribution are recorded in [the selection manifest](../../docs/evidence/gh-actions-logs/fresh-named-source/selection.json). Only timestamp and line-ending framing were removed from the expected bodies; no native step label may be reconstructed from API metadata. The original fixed-order native selector, strict named view oracle, 16 MiB input bound and exact same-invocation recall remain unchanged.

| Source | Run / attempt | Pinned source commit | License |
| --- | --- | --- | --- |
| jqlang/jq | [47893461811/1](https://github.com/jqlang/jq/actions/runs/47893461811/attempts/1) | `e841559904428f7e5d2e7679eb3bfa2cca2c94e3` | [MIT for jq and component notices](https://github.com/jqlang/jq/blob/e841559904428f7e5d2e7679eb3bfa2cca2c94e3/COPYING) |
| scipy/scipy | [47879438984/1](https://github.com/scipy/scipy/actions/runs/47879438984/attempts/1) | `0a891ddcf54d6674232fea2649bba67a50da03a3` | [BSD 3-Clause and component notices](https://github.com/scipy/scipy/blob/0a891ddcf54d6674232fea2649bba67a50da03a3/LICENSE.txt) |
| pandas-dev/pandas | [47889273593/1](https://github.com/pandas-dev/pandas/actions/runs/47889273593/attempts/1) | `1b2472d486e0a60cf36cc0adee2e19dc5db6029b` | [BSD 3-Clause](https://github.com/pandas-dev/pandas/blob/1b2472d486e0a60cf36cc0adee2e19dc5db6029b/LICENSE) |
| rollup/rollup | [47890452760/1](https://github.com/rollup/rollup/actions/runs/47890452760/attempts/1) | `87df9f66477ae9d11cb250eeccf5b422e1262068` | [MIT for Rollup core and component notices](https://github.com/rollup/rollup/blob/87df9f66477ae9d11cb250eeccf5b422e1262068/LICENSE.md) |

The fresh set passed in isolated runs [47900972900/1](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47900972900/attempts/1) and [47902867159/1](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47902867159/attempts/1). Both selected SciPy array API run 47879438984/1, with genuine native `Test` labels and exact original/recovered bytes. JAX's aggregate is not evidence that the individual Torch failure passed under JAX. The earlier four positive delivery lanes and supplemental source results are historical; this integration changes packaged attribution, so a new exact-head package and complete strict matrix are required. Raw full logs remain outside Git. No release or merge is authorized by this change.

### Integrated-package supplemental public pin

The four-source set at `508b1e8` is retained verbatim as `public-named-source-set.integrated-508b1e8.json`. A single additional, independently preselected [SciPy BLAS run 47917081078/1](https://github.com/scipy/scipy/actions/runs/47917081078/attempts/1) is appended without changing the order or content of the four prior expectations. Source commit `7c6f15613e2f1a18e0005108b076c7b144c5dae1`, workflow `.github/workflows/linux_blas.yml`, [BSD 3-Clause and component notices](https://github.com/scipy/scipy/blob/7c6f15613e2f1a18e0005108b076c7b144c5dae1/LICENSE.txt). The two exact original job-log rows were observed before any native run-log capture or candidate render; metadata pins unique failed/successful jobs and their shared named step. [Selection receipt](../../docs/evidence/gh-actions-logs/integration-20261207/public-source-pin-47917081078.json) records source locations, timestamps and the literal bodies. The sibling aggregate is not proof of one specific test passing. All previous negative observations remain visible. The existing source selector and strict named-view and installed byte-recovery oracles are unchanged. No upstream implementation or full public log is copied. Qualification remains pending.
