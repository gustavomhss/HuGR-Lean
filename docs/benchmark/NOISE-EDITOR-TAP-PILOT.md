# Noise editor: first test-suite pilot

Owner direction: reduce noise and agent work, not maximize encodings. See [#247 alignment](https://github.com/gustavomhss/HuGR-Lean/pull/247#issuecomment-7642902917). Preserve existing release and research heads. The [#252](https://github.com/gustavomhss/HuGR-Lean/pull/252) composition/utility lane and [#241](https://github.com/gustavomhss/HuGR-Lean/pull/241) exact structured test report research are separate; this pilot changes neither.

## Inventory and first gap

Pinned published base: `624da70d48e601b9e602790db987ecf7e57284d3`. Cargo, Go, pytest and Node TAP already have narrow success reducers. The conservative core filter rejects nonzero exits before profile execution; Jest/Vitest text profiles retain source rows to avoid reporter ambiguity. Generic shell summarization is a separate contract and is not represented by the strict filter baseline. CI and build families have existing specialized profiles. Do not replace those with new generic regexes.

Node TAP was selected as a first targeted diagnostic because one normal test can generate six repetitive lines and the repository's own test runner uses Node. The pilot reads a complete, flat native report with verified counts and known exit status. Remove only complete silent successful blocks; preserve failed/skipped/todo tests, diagnostics and footer literally. For ambiguous, incomplete, unsupported or storage-failure cases, return the original. Nonempty stderr is currently an explicit bypass. Use RawStore and its existing recovery line with byte-exact readback before a smaller candidate can be returned. The 70–90% target is not an admission gate.

## Evidence planned

Eight fixed native Node test invocations on Linux, including 1,000 cases with three actual assertion failures, an all-success suite, all-failed, diagnostic/skip/TODO, nested, stderr and tiny controls. These are generated synthetic workloads executed by the real reporter, not an external production sample. Preserve original stdout/stderr, source, strict core-filter baseline, candidate, exact raw records and sizes. Confirm that deleting only verified whole routine-pass blocks reproduces the candidate after removing its explicit summary header and raw locator. Include malformed, truncated, wrong-exit/count and storage refusal controls.

No model calls, no token-cost claims, no runtime or activation changes, no command rewriting, no universal percentage floor. Byte reduction is a preliminary engineering measurement; successful task resolution with a real agent remains a separate gate. The pilot does not authorize merging or releasing anything.

Run in a clean Linux checkout with Node 22.17.1: npm ci; npm run structure; npm run typecheck; npm run build; node scripts/noise-editor/node-tap-pilot.mjs NEW_OUTPUT_DIRECTORY.

## First execution: partial evidence retained

[Run 48923190755](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48923190755) passed structure/typecheck/build and the first five cases. Mixed: 121,025 → 2,928 stdout bytes, 997 routine passes omitted, all three failure blocks retained and exact RawStore readback. All-success: 118,720 → 252 bytes (existing strict core baseline: 128 bytes); all-failed and nested were unchanged by this prototype; diagnostic/skip/TODO: 12,054 → 631 bytes. The sixth case exited unexpectedly with 99 instead of 0 before capture files were written, so its cause cannot be established from this artifact. The run failed; remaining controls did not execute. [Partial evidence](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48923190755/artifacts/16594127805).

The revised harness separates test-child warnings (which can appear as TAP comments rather than parent stderr) from a real parent-stderr witness using an explicit preload in the synthetic test invocation. It now saves each native capture and status before assertions, including failed controls. This changes only research fixtures and accounting; the projection implementation is unchanged. The next run must complete all eight cases and all controls. The first failing run remains part of the record.


## Second execution: complete

[Run 48923568122](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48923568122) on `cf155831bc2c74eb9b1c88b64c1689f41d848cd9`, Node 22.17.1 Linux, passed structure, typecheck, build, eight native report cases and ten refusal/storage controls. [Artifact 16593783538](https://github.com/gustavomhss/HuGR-Lean/actions/runs/48923568122/artifacts/16593783538), 94,414 ZIP bytes, 55 entries, SHA-256 `4dbc06a5d5b058f00051c7b06a4a949a87e87e2db5182e91be61886cc62ee478`.

| Case | Original stdout bytes | Published strict filter bytes | Candidate stdout bytes | Routine pass blocks omitted | Reduction vs original |
| --- | ---: | ---: | ---: | ---: | ---: |
| large-mixed | 121,049 | 121,049 | 2,928 | 997 | 97.58% |
| large-success | 118,714 | 128 | 252 | 1,000 | 99.79% |
| all-failed | 2,605 | 2,605 | 2,605 | 0 | 0% |
| diagnostic-and-skip | 12,068 | 12,068 | 630 | 100 | 94.78% |
| nested | 313 | 209 | 313 | 0 | 0% |
| warning-comment | 11,802 | 11,802 | 474 | 99 | 95.98% |
| stderr | 11,715 | 11,715 | 11,715 | 0 | 0% |
| tiny | 230 | 117 | 230 | 0 | 0% |

The stderr control retains an additional 25 stderr bytes outside the stdout measure. Four candidate substitutions have successful exact raw readback; four refusals retain identical stdout. Author-side independent Python inspection of the ZIP checked CRC, all eight capture receipts, recorded hashes/sizes, each actual raw record and the ordered retained sections. Every omitted section is exactly a complete silent passing block; every retained section, including the failure bodies and footer, is unchanged. The old successful-suite/nested/tiny reducers remain useful: this does not justify replacing them or weakening the exact nonzero-exit contract globally. The new view is explicitly not TAP and must not be sent to a machine parser expecting TAP.

**Technical pilot PASS; product admission and agent-task economy remain untested.** No model calls, no new runtime behavior, no merge/release. Synthetic generated assertions are native executions, not real production incidents or a representative workload. Next work must evaluate a genuine source-code fix with an unchanged test oracle and ordinary access to the original; do not optimize this already adequate byte ratio further. The separate #252 lane is preparing the broader task-execution methodology.
