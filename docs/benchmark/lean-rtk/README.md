# Lean 0.16.2 and RTK 1.4.0 on 15 saved test reports

RTK returned fewer tokens overall and started faster. Lean kept all three failures intact and let us fetch any of the eight reports it shortened. The practical difference shows up when an agent needs something the summary left out.

| Output sent to the reader | Tokens | Reduction | Median wall time per invocation |
|---|---:|---:|---:|
| Input reports | 5,324 | — | — |
| RTK pipe | 2,102 | 60.52% | 3.67 ms |
| Lean filter, stdout | 3,165 | 40.55% | 81.11 ms |
| Lean filter, stdout plus JSON receipts | 3,652 | 31.40% | same invocations |

The Lean command always produced receipts for shortened reports. The stdout row assumes a caller keeps receipts separately. The last row counts both streams separately, including 487 tokens of receipt metadata. RTK wrote no stderr. IDs vary between runs.

## What did the shorter answers leave out?

- **Cargo warning.** The [original](../../../fixtures/utility/cargo/warning/original.log) identified an unused function at src/lib.rs:2:4. RTK returned `cargo test: 1 passed (2 suites, 0.00s)`. Lean returned the original, including the warning.
- **pytest custom output.** Both showed a passing test. Only Lean retained the custom [terminal summary](../../../fixtures/utility/pytest/opaque-summary/original.log) in its first response.
- **Go cold run.** Lean returned 185 tokens plus a 60-token receipt. RTK returned all 746. An agent that needs every passing test name already has them in RTK's response.
- **Failure details.** Lean returned all three failures unchanged. RTK kept the Go failure intact and shortened the Cargo and pytest failures. A shorter failure can still identify the error. Exact bytes measure preservation, not debugging success.

## One follow-up

The full Cargo suite reported 15 passes. Did the test containing `passing_00_original_dependency` actually run? Neither summary included that name.

Lean returned 285 tokens, a 62-token receipt and a [77-token lookup](lookup.json) containing the passing test at line 8. Total with receipt and lookup was **424 tokens** versus 685 for the report. The lookup took 72 ms in a single observation. Full recall matched the input byte for byte.

RTK returned 20 tokens. In a fresh home per case, `rtk recall --list` reported no entries after each pipe replay. The caller can keep the input separately and search that copy. We did not charge RTK for a hypothetical rerun.

**RTK also supports recovery.** In a [separate control](wrapper.json), we put a fixture emitter named cargo on PATH and ran RTK's Cargo wrapper with each recorded argument list. It returned the original exit codes and a recall hint for the compile failure. `rtk recall HASH --full` reproduced all 642 bytes. The three successful wrappers emitted no hint. This control only tests the wrapper on recorded bytes. It does not compile Rust.

## All cases

Each row uses the same original byte stream for both filters. Times include process startup and default storage work. No time for running the underlying tests is included.

| Capture | Source exit | Raw | Lean | Receipt | RTK | Lean ms | RTK ms |
|---|---:|---:|---:|---:|---:|---:|---:|
| cargo-failure | 101 | 186 | 186 | 0 | 87 | 69.17 | 2.50 |
| cargo-full | 0 | 685 | 285 | 62 | 20 | 85.64 | 4.38 |
| cargo-lib | 0 | 310 | 146 | 62 | 20 | 83.61 | 4.34 |
| cargo-warning | 0 | 378 | 378 | 0 | 16 | 72.73 | 4.66 |
| go-cached | 0 | 742 | 181 | 60 | 742 | 82.62 | 2.85 |
| go-cold | 0 | 746 | 185 | 60 | 746 | 83.81 | 3.44 |
| go-diagnostic | 0 | 71 | 71 | 0 | 71 | 74.56 | 3.89 |
| go-failure | 1 | 83 | 83 | 0 | 83 | 70.80 | 2.93 |
| go-opaque | 0 | 79 | 79 | 0 | 79 | 75.02 | 3.67 |
| pytest-assertion-failure | 1 | 301 | 301 | 0 | 142 | 69.52 | 3.67 |
| pytest-default | 0 | 414 | 294 | 63 | 21 | 81.11 | 3.10 |
| pytest-doctest-path | 0 | 416 | 296 | 62 | 21 | 81.34 | 3.62 |
| pytest-literal-path | 0 | 414 | 294 | 60 | 21 | 82.43 | 3.92 |
| pytest-opaque-summary | 0 | 140 | 140 | 0 | 12 | 72.50 | 3.61 |
| pytest-quiet | 0 | 359 | 246 | 58 | 21 | 81.32 | 3.67 |

## Reproduce and audit

- [Measured run](https://github.com/gustavomhss/HuGR-Lean/actions/runs/51627799272) · [harness](replay.py) · [samples and input hashes](report.json) · [workflow](../../../.github/workflows/lean-rtk-replay.yml). The replay-output artifact includes both output streams. The [first run](https://github.com/gustavomhss/HuGR-Lean/actions/runs/51627338825) produced identical stdout for every case. The second run checks the first receipt and adds the wrapper control.
- Use the workflow's installation commands on Ubuntu 24.04 x86-64. They verify both release archives. From the repository root, set LEAN and RTK to the installed executables and run `python3 docs/benchmark/lean-rtk/replay.py` with tiktoken 0.13.0. Set RESULTS to a fresh directory for each run.
- Inputs are all original logs in the existing [Cargo](../../../fixtures/utility/cargo/), [Go](../../../fixtures/utility/go/) and [pytest](../../../fixtures/utility/pytest/) utility sets. These are small project fixtures with related variants, not an independent sample of developer workloads. Node TAP has no corresponding named filter in this RTK pipe version. No inference about other commands, native hooks, large builds, model quality, billing or typical savings follows from this sample.
- Lean receives the recorded command and exit code via `filter --receipt --complete`. RTK receives the named filter via `pipe --filter`, which takes no source exit code. This compares the two stdin interfaces, including their different metadata and persistence defaults.
- Each pair runs sequentially on one GitHub runner with Node 22.17.1. One warm-up per case precedes 11 alternating pairs of fresh processes. The headline is the median of case medians. Repeats share the case's home directory. Count UTF-8 text with o200k_base. Token totals sum reports, so larger reports carry more weight.
