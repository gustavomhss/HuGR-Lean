# Complete-script and named-step qualification

Candidate **`e5d2a470b34d2fadf909ecf526a189e51992ffbc`**, tree
`6a20989b5da06cc59a039a0cc09676bb6636f07d`, is the integrated Run-script correction
for [draft PR #193](https://github.com/gustavomhss/HuGR-Lean/pull/193).
[CI 47563951003](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47563951003)
checks that exact checkout and its installed tarball. It completed successfully:
**2,256 tests, 2,256 passed, zero failed, zero skipped**, in 317,324.069 ms.
All public, installed-process, native harness, package, comparator and eight
restored mutation gates passed. [ci-result.json](ci-result.json) records the
completed job-log counters and artifact identity.

This is an unreleased review candidate. The draft PR's final head and exact-head
CI may include later documentation; every receipt here qualifies this SHA.

## What this snapshot establishes

| Acceptance | Observed proof | Material limit |
| --- | --- | --- |
| A1 | Ten installed compact invocations, four pipe/redirection controls and four unsupported/native forms; one activation, unchanged argv and one native execution per call. Run/job/attempt/repo forms are retained in the native receipt. | Run plus job preserves the native warning; live interactive picker selection is not automated. |
| A2 | jq requires all three Windows failures and all three exact-script sibling results. SciPy requires original native `Test` failure and sibling excerpts. All 406 displayed source-row occurrences in 69 installed excerpts pass independent fidelity/occurrence checks. | `UNKNOWN STEP` is preserved; job IDs and conclusions are not inferred. The remaining Linux blocks are not assigned a specific test result. |
| A3 | Eight public capture measurements; every first view is below 16 KiB. A new isolated reader locates all six pinned jq jobs/results in 29,670.990 ms without recall. | One agent per input; no human or statistical speedup claim. |
| A4 | Every public original is buffer-equal to its RawStore readback. All ten installed receipts recover their same-invocation merged PTY stream exactly, with owner-only storage. | Ordinary stdout and terminal progress are distinct byte streams with separate hashes. |
| A5 | Installed Bash/Zsh boundaries and independent collector death checks pass, including existing curl regressions. | Host qualification remains Linux, with the recorded foreground process relationship and system Ruby. |
| A6 | The installed native OpenCode tool and subsequent model response pass without an adapter; package and restored mutation gates run on the exact candidate. | The OpenCode model tool remains native through pipes; compact model-visible output is pending. |

## jq: full original script and six divergent results

Source: [jqlang/jq run 46908238911](https://github.com/jqlang/jq/actions/runs/46908238911),
attempt 1, head `824d180c66e7ed77d90a57979529fc59ca42ef66`,
`.github/workflows/ci.yml`. The 5,079,086-byte ordinary capture has 42,661 rows
and 24 observed blocks. Its native step label remains **`UNKNOWN STEP`**.

The identity includes both reported commands, not just the first Run line:

```sh
make check VERBOSE=yes
git diff --exit-code
```

The independent script oracle validates the header, counts every raw Run
occurrence, checks boundaries and requires full Run/echo excerpts plus original
results from all six expected jobs. It reads native frames directly and does not
import the product parser, scopes or spans. Both the pure view and installed
terminal view pass, with **36 displayed rows in 24 excerpts**.

| Observed job | Run plus both echoes | Result for `tests/shtest` |
| --- | --- | --- |
| `windows (arm64)` | L2367–L2369 | FAIL at L2597 and L2626; exit-status summary L5397 |
| `windows (i386)` | L6631–L6633 | FAIL at L6844 and L6873; exit-status summary L9644 |
| `windows (amd64)` | L27521–L27523 | FAIL at L27734 and L27763; exit-status summary L30534 |
| `macos (arm64)` | L862–L864 | PASS at L1014 |
| `linux (amd64)` | L17128–L17130 | PASS at L17310 |
| `macos (amd64)` | L33748–L33750 | PASS at L33900 |

The script identity SHA-256 is
`191e27c3baa448589b9ec434eccc85d8ef49af1a517601f8692c6cc3eabe35fd`.
The pure view is **8,175 bytes / 3,098 tokens**, SHA-256
`c7b4b3b4e3e898ac796f21b3a06da36be401a28d435be35d280bf838781f44dd`.
The installed view is **8,455 bytes**, SHA-256
`e1a0c37a9ad44f6c4a88a6144a0e553b03e4a0d1e5c40fe3af97d98b853a8d66`.
Its actual original stream is **5,079,372 bytes**, including 286 native progress
bytes. The printed receipt recovered precisely that invocation's bytes.

## SciPy: actual native step labels

Source: [SciPy run 47558883126](https://github.com/scipy/scipy/actions/runs/47558883126),
attempt 1, head `b10959c5dc32c5f3f00d248a43cea2cb47dd71c8`,
`.github/workflows/array_api.yml`. The integrated capture started at
**2026-12-05T20:12:16.381Z**, 1,332,381 ms after the run completed. It returns the
same **1,479,903 bytes** as the [first fresh probe](../cb22bc1/README.md).

The native column is `Test` for both matrix jobs. The named-step oracle confirms
the original torch failure at **L4565** and the JAX aggregate at **L7613**, under
`Reported step comparison: Test`, in both the pure and installed views. The latter
is **6,638 bytes**; its **1,480,121-byte** original includes 218 progress bytes.

The JAX result is `19355 passed, 11483 skipped, 335 xfailed, 2 xpassed` for the
reported step. It does not claim that the torch-specific failing parameter passed
under JAX. Job conclusions stay unknown in the product. API provenance is separate
from the native labels; the helper job still has `UNKNOWN STEP` rows.

The archive inventory observes **3 job, 26 step and 3 other entries**. Its complete
268,098-byte archive has SHA-256
`e94ea27886c74e5a9c696862da948f020bf2012cfc8cf4522e337d7389e60e41`.
The jq archive still has 24 job and 24 system entries, without per-step files.
These observations establish the downloaded shapes, not a universal retention
deadline or the reason older captures changed.

## Measurements

GitHub CLI 2.79.0, Node 22.17.1, Linux x86_64;
`@dqbd/tiktoken@1.0.22` with `o200k_base`. View time is the median of three pure
calls. Save/readback is a separate phase and excludes native download and terminal
delivery. RSS and native elapsed values remain in the JSON receipts.

| Capture | Original bytes / tokens | Pure-view bytes / tokens | Installed bytes | Median view ms | Save/readback ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| SciPy mixed | 1,479,903 / 557,490 | 6,358 / 2,511 | 6,638 | 40.290 | 41.515 |
| Lean large | 6,143,797 / 2,326,189 | 6,579 / 2,687 | 6,859 | 259.710 | 97.827 |
| Lean explicit attempt 1 | 6,143,797 / 2,326,189 | 6,579 / 2,687 | — | 211.936 | 108.054 |
| CLI successful | 464,232 / 186,994 | 4,523 / 1,669 | 4,802 | 15.107 | 11.915 |
| CLI mixed | 434,849 / 175,322 | 8,836 / 3,159 | 8,159 | 15.716 | 16.099 |
| CLI failed-only | 79,377 / 31,072 | 5,990 / 2,038 | 6,132 | 2.546 | 10.005 |
| Earlier jq holdout | 4,302,668 / 1,687,237 | 5,563 / 1,994 | 5,843 | 134.571 | 170.392 |
| jq mixed | 5,079,086 / 2,034,193 | 8,175 / 3,098 | 8,455 | 186.171 | 76.524 |

The six established public view hashes other than the changed jq mixed view
remain unchanged from `206ddd0`; SciPy remains unchanged from `cb22bc1`.
The complete data is in [public-measurements.json](public-measurements.json).

### Original and recovered ordinary-stdout hashes

Each pair was also compared as buffers; matching hashes are not the sole check.

| Capture | Original = recovered SHA-256 |
| --- | --- |
| SciPy | `34446898e64e33dc1629a29764bc2088c0879e84e814884d6966c5c0d8fc8e5e` |
| Lean large and attempt 1 | `79f882f535b1de4534e85b9c94a8d475fd3c82b7da80261c89a99c080093e545` |
| CLI successful | `ca23653c3f335a4c44c4ef7ab528771c3d418dbc72f9f8f32a0e8698c15e1063` |
| CLI mixed | `f977f0b7c154544179b8a9d702e59d6ede470995e1d5d8adfcabcd3b02e4fe6e` |
| CLI failed-only | `23010aa45f1f2fedcf35b710e83691cf5b077a37f22a2264016f3dc23568a3d6` |
| Earlier jq holdout | `1cf4e4deb7959804b626dd0c3d592f3f3f1c3c7c2b175b9afd74f6b2155452ae` |
| jq mixed | `fabeff3083b980433c39cfd3e75f8ba580972d4e53fdd40d0fb9939338e872b9` |

### Installed same-invocation terminal recovery

The independent observer reconstructs the Ruby collector's PTY-master reads from
syscalls; recall of the printed receipt must equal that stream exactly. Native
progress can differ between invocations, so these hashes are not substituted for
the ordinary stdout hashes above.

| Case | Original bytes | Original = recalled SHA-256 |
| --- | ---: | --- |
| CLI mixed | 435,050 | `d78857ed8d97f47785b8463d6fe049756b9b2d080dbbf8ba783dce41c7718ef3` |
| Lean large | 6,143,981 | `6e54cb847a8dc8dddb192b619b0d6c71eaf359093d02fea7ada6892e225465bc` |
| CLI failed-only | 79,578 | `df7725eaa222821dbcc0aab4c40f48991c827c1ad183b44ebf69df2f0f5ac77c` |
| CLI successful | 464,433 | `dac67e0cf53600c92465cbcad7aa1b9e8b8bf41b63b189b9d50c8f4d86b20738` |
| Earlier jq holdout | 4,302,971 | `be2b72ce53e532ac7aae92d366317f459b995091cb0ae7466440f43babeea217` |
| jq mixed | 5,079,372 | `f2fb7592d6fe1168e4d3d7e6e178d886506737d13c9e3d3aac20f1843c6f583f` |
| SciPy mixed | 1,480,121 | `bedb4850a2c3f03e0c91c5f6034ed8fb232617cd4caa975baa6b7e4b28ed4037` |
| Reordered attempt flags | 435,067 | `0919e2427d1dcdf6b40e02f8263043fbfccccc61a2df5819f600adfb236403c9` |
| Job equals / job separate | 79,561 each | `552ae6bdaf540a7ae5a78ddc2dbf2452a0898a177429ca3e678f9c16e8eb9997` |

See [native-terminal-measurements.json](native-terminal-measurements.json) for
the exact argv, execution counts, process lineage, progress boundaries, raw modes,
warning ordering, separate pipe/redirect comparisons and every semantic proof.

## First-view observation and scope

The two fresh readers used the same prompt, one input read each, no recall and
no outside evidence. The native 16-KiB prefix led to a correctly incomplete answer
in 23,539.411 ms. The 8,455-byte installed view exposed the six pinned corresponding
jobs, test and exact source locations in 29,670.990 ms. The reader explicitly
declined to extend those PASS results to the other Linux blocks or to infer steps
and job conclusions. It did not claim all 24 blocks' test results were available.

The [full observation](../../../../fixtures/gh-actions/readability-jq-run-script.json)
preserves both answers and clock endpoints; the
[readability report](../../../benchmark/gh-actions-matrix-readability.md#complete-observed-run-script-six-job-comparison)
explains grading. These single agent observations demonstrate evidence availability,
not a human speedup or a statistical comparison.

The native reader started at **20:09:51 UTC**, before this candidate and its
recapture existed. It read the earlier native prefix, subsequently confirmed
byte-identical to the retained e5d2a47 prefix. The compact reader started at
**20:15:30 UTC** and read this candidate's installed view. The common six-job
expectation was already present before either judgment.

## Installed package, process and native harness

The candidate was packaged and installed before qualification. The
**291,013-byte** `hugr-lean-0.7.0.tgz` has SHA-256
`51bc2f663dd92a9e98e2d2683ea9cb64ef35d2bbbe08d89e58bbd6730c0c35b4`.
[package-provenance.json](package-provenance.json) binds it to this source/tree
and workflow. This tarball was tested, not published as a release.

[process-proof.json](process-proof.json) records **44 checks** using a controlled
producer, separate from real-gh compatibility. It covers Bash 5.3.9 and Zsh 5.9,
one activation, exact argv and one native execution per call, separate pipe and
redirect streams, native failures, safe ANSI display with exact recovery, BOM/CRLF,
invalid encoding, unknown boundaries, capacity/save/expiry faults and oversize.
SIGINT/Ctrl-C and SIGTERM retain the native signal result. Killing only Node
during capture or before readback leaves the independent collector and terminal
alive, delivering all original bytes exactly once; an incomplete replacement
frame also cannot suppress the original.

The separate **7,209,048-byte controlled** log produces **12,460 bytes**, with
installed active elapsed time **790.983 ms**. Its original and recalled SHA-256
are `500f32523c4c89ad887ea1dcc547cd90263b18f58692def47282a72bad7cef89`.
This is a measured process-scale case, distinct from pure-view timings and from
both public captures. The [curl regression](curl-regression.txt) separately
preserves 324,501 bytes through collector death, pipe and redirect cases.

The real **OpenCode 1.18.17**, source
`02546dfc2e4515a4f90aaf9ceb3890df2ac2b479`, used its normal `bash` tool and
`opencode/big-pickle` after one activation. The unchanged command was
`gh run view --job 145738785274 --repo cli/cli --log`. The tool's **19,565 bytes**,
ordinary pipe and redirection share SHA-256
`64afdce89d70c4f90bb7052ba0d33c5ad2ed9cfa95405ea5abe8c2c9d3f7aaff`.
A subsequent distinct assistant message correctly reproduced the observed job
`dispatch`, literal step `UNKNOWN STEP` and runner version `2.338.2` from that
output. [opencode-native-receipt.json](opencode-native-receipt.json) records the
tool/message identities and byte equality. No adapter, plugin, shell override or
provider change was used; provider wire traffic was not captured.

That native harness tool uses pipes, so it correctly retains native output.
**Compact model-visible harness output remains pending.** The
[route investigation](../harness-terminal-route.json) also records the inspected
OpenCode 2.4.5 pipe route and unqualified Codex PTY capability. Neither source
inspection nor an `isatty` result alone is treated as an executed compact route.

[mutation-preservation.json](mutation-preservation.json) records all eight
mutants killed and every source hash restored. The separate
[gh-bench measurement](gh-bench-measurements.json) retains its 452-byte / 147-token
native baseline in 1,628.022 ms; earlier isolated first-view observations remain
bound to their own inputs and candidate snapshots.

## Bounds and retained evidence

The historical **7,198,130-byte** research capture, SHA-256
`b8d5e477b2cd42b5135556f1a6d52e2646f0aed47348cc0c052ac8bbd4b56803`,
remains unavailable. The current public **6,143,797-byte** capture and the separate
**7,209,048-byte controlled** process case are not relabeled as those missing bytes.
MacOS/Windows host execution, compact model-visible harness output and live picker
selection remain outside the qualification.

The early artifact `15951368484` contains bounded views and receipts, **38,513 bytes**,
SHA-256 `f0ee65677008927c163b8df44f76e8e8831e78c4f926f0c75eb021173f6aeece`.
The complete artifact
[`15952045191`](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47563951003/artifacts/15952045191)
is **92,997 bytes**, SHA-256
`6002963c33e09015091dd7ed5a97354232fb9f49342e75cc332b7bc871a3da48`.
Both ZIP digests were verified before extraction; the 16 retained early files
are byte-identical in the complete artifact.
Full captures, raw-store entries and downloaded ZIP bodies are excluded from Git
and uploaded artifacts. [manifest.json](manifest.json) fingerprints the retained
files without changing native whitespace or control bytes in the baseline views.
