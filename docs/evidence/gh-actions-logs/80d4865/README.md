# Supplemental named-step source qualification — same frozen delivery package

Delivery remains `45aa4450f38bd6abd772caa85df75e53f08c5c74`, whose [integrated matrix 47896703513/1](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47896703513/attempts/1) passed deterministic, Codex, OpenCode and OpenHands but failed the public-source prerequisite. That run's aggregate result remains failure. The missing public-source lane has now passed twice on a separate, explicitly identified source-only continuation.

| Candidate | Hosted run / attempt | Job | Result |
| --- | --- | --- | --- |
| `8d7bf6b67c814383e09ede8dcb1ea51020905124` | [47900972900/1](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47900972900/attempts/1) | 146919666441 | Success |
| `aef4704a898a65485cee80cdcb10b585232f258e` | [47902900858/1](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47902900858/attempts/1) | 146920218118 | Failure: guard attempted to read absent delivery commit in shallow checkout; no source test executed |
| `80d4865086d429c6b8d2672b0a0803402a6ff22d` | [47902867159/1](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47902867159/attempts/1) | 146920113469 | Success, with exact package and Git object guards |

The original and guarded passing workflows ran the original strict public-source lane, changing only the source pins and moving named capture before the public baselines. The [predeclared selection](https://github.com/gustavomhss/HuGR-Lean/blob/80d4865086d429c6b8d2672b0a0803402a6ff22d/docs/evidence/gh-actions-logs/fresh-named-source/selection.json) records the independent original job-log evidence. No production, verification script, test, package manifest or packaged source attribution was changed. No new model call was performed.

## Identity of the qualified package

All five package-provenance receipts from delivery 45aa445 agree; the two successful isolated receipts and the failed-guard receipt report the same package filename, size, SHA-256 and SHA-512 integrity. The guarded live check explicitly compared the pinned product, scripts, tests, package manifests and packaged source attribution Git objects. The GitHub compare from delivery to 80d4865 shows only nine changed files (source pins, preserved old set, isolated workflow and two source-attribution reports). This establishes the same installed package and unchanged qualification logic, not identity of the commits or of their workflow results.

- File: `hugr-lean-0.7.0.tgz`, 294,631 bytes.
- SHA-256: `9acad7fd76a64f84ba0e6987798d8e1f83efb9faf282f5bcae2158670dcf6af2`.
- Product tree: `17876edfd554e8ec2481abb44f0de4c5c628799a`.
- Scripts tree: `48715140c08f0ef0c7cacd3bc32fe4c0a0487c08`; tests tree: `6001393d8d7be64ac43a18ee9a663b7282b758ab`.

## Source selection and exact named proof

The unchanged fixed-order selector observed all four declared sources before rendering. It selected SciPy in both rounds. The guarded receipt reports:

| Source | Run | Native stdout bytes | Named failure / sibling rows | Result |
| --- | --- | ---: | --- | --- |
| jq | 47893461811 | 3,576,139 | 0 / 1 | named-source-unavailable |
| SciPy | 47879438984 | 1,527,581 | 1 / 1 | eligible, selected |
| pandas | 47889273593 | 11,899,448 | 0 / 0 | named-source-unavailable |
| Rollup | 47890452760 | 17,119,640 | not inspected | rejected above 16 MiB |

The two pure captures of SciPy run 47879438984/1 (source head 0a891ddcf54d6674232fea2649bba67a50da03a3) were byte-identical and used the same independently pinned `Test` failure and sibling aggregate. The source label in both native rows is literally Test. The original/recovered SHA-256 was `4a504135ba8f40cfa2ff65bd0b16558e45bf52ec23facee36a76502a79bf4f11`, view SHA-256 `640fc8c2c100c1c7b3fa4b4ceff99c8536e9882976d8d45641466c9f5759aea8`. 1,527,581 bytes to 11,781 bytes; o200k_base 574,771 to 5,414 tokens (99.0581% reduction, not provider billing). Both original rows (L4704 and L7880) were outside the native first 16 KiB, and visible at compact display lines 7 and 21. This is an objective visibility result, not measured human reading time. The sibling JAX aggregate is not proof that the individual torch-specific failing test passed.

The installed Bash case independently verified the actual merged PTY capture, including the native progress prefix, and exact recall. Both rounds retained the original native labels and physical L4704/L7880, displayed at lines 8 and 22. In the guarded round 1,527,799 bytes became 11,969 bytes; same-invocation, original and recovered SHA-256 `a1a91170335d02a56f9e08be452d76b9860c5bf0cef724aad10fdfd20b8c685f`. The earlier installed round has its own digest `a4b194804a1de9624a12d0bff74fdd37918a2e8e835b59f2d85845821d25bc61`; progress bytes differ. Both passed without normalizing the original. In each passing round, all 19 installed scenarios completed with status zero, one native and one activated invocation per case, byteExact=true, no missing baselines. All eight public baseline recoveries passed, and the gh-bench comparison completed. No other external source was silently reclassified or selected based on rendering.

## Verified artifacts

Downloaded all five ZIPs and compared sizes, SHA-256 and CRC against the advertised archive data. Each passing full archive contains 46 members; each early archive's 22 members match their final counterparts byte-for-byte.

| Artifact | Bytes | SHA-256 |
| --- | ---: | --- |
| [16097756064, guarded full](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47902867159/artifacts/16097756064) | 103920 | `904df36b6b93b1c3433bdcc1a74d69c39e865d6f74c71f9d3ba7420aae4c90d8` |
| [16095734533, guarded early](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47902867159/artifacts/16095734533) | 53518 | `a0d018f65a0dfea6dfb30aa4d7f7b79c04c88725dd2618a678c24b888c92cd46` |
| [16096049058, first full](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47900972900/artifacts/16096049058) | 103861 | `240aee7f0ca0c3f7d3dd3b0b144fb452bc7fca4268eb5b0aac20473cd3652e03` |
| [16095804309, first early](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47900972900/artifacts/16095804309) | 53461 | `16a3198f2f728e78fd8353e1d1dd907c75aea07fd92d009dc0a811cdf0f9d15e` |
| [16095693518, failed guard](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47902900858/artifacts/16095693518) | 629 | `73f3fba8cbac0c98d2a38aac2e6b949b9ff5be732492c8ac9f18ee5ceed1d8f5` |

Guarded final receipt member digests: package-provenance.json `75322e8c396b1009e6e6f50b6d1636262b519484f41f145d07f5dca79064bfea`; named-source-selection.json `719f0cdb804e4325973ce3fa7c85d9a3a21484aab52621ef1acb596336e64249`; named-holdout-measurements.json `f57b908c47b25dfd0bb96b49daa50c84781e2eed265755e0440052656dc3100a`; native-terminal-measurements.json `e1e7f67b9539908ad16b24d5a15cb3f3313bbeb7a906ec1ca415b7349b5a8a6a`; public-measurements.json `374c5efcec3ccc7da73034d0980cc4eb1122586725e6e7f3c8a9488447920ceb`. Raw full logs remain outside Git and uploaded artifacts.

## Lead review handoff

All five qualification scopes now have successful evidence for the identical package and unchanged verification logic. The strict integrated acceptance on the actual delivery SHA has not passed, because its original six-source set was unavailable in its run. Do not misreport the four-plus-one evidence as a green exact-head aggregate, or change historical check conclusions. Codex and OpenCode compact delivery remain unqualified for their observed native fallback routes; OpenHands compact delivery and strict model response passed at the delivery head.

The requested lead-review draft is preserved. The next decision is whether to accept the supplemental same-package evidence as sufficient for review, or integrate the fresh source pins and require a new exact-head aggregate. The latter needs a new delivery CI matrix; the old four successes cannot automatically become check results for another commit. This record does not waive any requirement, approve a merge, or authorize publication.
