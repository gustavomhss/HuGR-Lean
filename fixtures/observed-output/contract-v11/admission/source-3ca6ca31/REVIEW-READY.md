# Protocol 11 concrete package for final admission review

Status: **prepared and independently reviewable; not yet admitted**. No real Protocol 11 model submission, provider probe, new native capture, remote publication, approval receipt or execution directory was created during this preparation. The reserved output is `/tmp/louis100-p11-execution-20261206`.

## Immutable identities

| Item | Identity |
|---|---|
| Qualified source | `3ca6ca31fd295cd8d313da84e31062392cf8b7be` |
| Historical reducer source tree | `78ee9ba04ac329c27ca20937eb1373f949d84be1` |
| Exact-source Linux CI | `47709155193`, push, attempt 1, success |
| CI artifact | `16012128732`, 664,790 bytes, 386 files |
| CI ZIP SHA-256 | `35ce1672392fb76dbac0248ec8dfff2e06433aa99c18280e191f6c83982e9300` |
| Qualification SHA-256 | `343826f43f4b11fe08b83baa3cada2862cb66b30658840df1e8c5f1905ee6d5e` |
| Pins SHA-256 | `7c8c0b87740d7d015d0818c1101e2aa4ae7ecf0494393476295f27d5cc117ba9` |
| Manifest SHA-256 | `69441567b3e488a5db4fb942b4c028e0dcb8769fef47908a5ce56c330e8f66c5` |
| Original native corpus manifest | `1c5ec5b8d65ba8923032a1a47c855a94ef80bc02c2e0542c9b27770773aef2f2` |
| Prospective task revision | `156bfdd4360adc2afd8d869912a89e20587360d66469cebd72493f5a959e8173` |
| Prepared ZIP SHA-256 | `ba140c67fcf76f3111b9f8bbf45c63a6ea19166d6a964188b2df77273ff86862` |

The prepared archive is 807,944 bytes and has 251 files: the 248 manifest-bound assets plus `manifest.json`, `manifest.sha256` and `report.json`. Its 32 slots preserve the four-condition, four-case, two-trial order. The retained 70 source hashes and 97 built JavaScript files match the qualified commit and CI build.

## Evidence to inspect

`ci-run.json` and `artifact.json` are the retained GitHub service responses. `ci-proof.zip` contains the unabridged qualification artifact; `ci-index.json` indexes every actual member. `qualification.json` is byte-identical to its `native/report.json` member. The package retains the controls for normal current and explicit system delivery, malformed final text with known usage, and forced backend cleanup with the remaining matrix stopped. The four requests in qualification are local synthetic controls, not model inference.

`prepared.zip` is the complete frozen bundle; `prepared-index.json` indexes every file. `pins.json`, `manifest.json` and their digest files are convenient byte-identical copies of the bundle members. `preparation-verification.json` records successful validation through the unchanged bundle, ZIP, CI-identity and raw-control validators. `review-input.json` fixes the exact bindings and output location for the reviewers. It is not an admission file and contains no approvals.

The existing official Node 24.22.3 runtime and qualified local native dependency installation were reused. The local build reproduced the CI JavaScript inventory. Preparation validated all 3,649 native dependency files and retained the resulting local validation in the bundle. `local-installation-source/` retains the original installation report and its supporting output/termination receipts; this is separate from CI's own installation evidence.

## Required independent final reviews

Each reviewer must inspect the exact source, successful qualification, retained archive and controls, revised questions/rubric, immutable captures, complete prepared prompts and public systems. Inspect the documented controlled-corpus semantic-cue limitation; do not treat the common task revision as a change to the fixed system contracts or replace the corpus. Administrative blinding is limited because delivered notation and system text may identify the condition.

If approval is justified, the reviewer must independently author an actual JSON receipt with schema `contract-v11-method-review-1`. The runner requires `reviewer`, `independent`, `decision`, `manifestSHA256`, `pinsSHA256`, `candidateSHA`, `qualificationSHA256`, `artifactSHA256`, `taskRevisionSHA256`, `outputDirectory`, `ciRunID` and `runAttempt`, bound exactly to `review-input.json`. A preliminary review or a digest without its actual receipt bytes cannot qualify. Rejections and requested corrections must be retained truthfully. The preparer has authored no such receipt.

Only after both final receipts and their byte hashes exist may the operator construct and validate the real admission, publish the freeze, and consider execution under the existing authorization. A remaining semantic error, incomplete observation, unknown usage or stop condition must never be repaired by replacing a slot or repeating the holdout.

## Local preparation and reconstruction

Preparation used the unchanged `contract-v11/runner.mjs` offline mode, which is its default when `--run` is absent. The implementation has no `--prepare` flag. Source HEAD was the exact qualified commit; no tracked candidate file was modified. `prepare.log` records the result. The first local construction of pins was rejected before any file write because the preparation script referenced a nonexistent model-property name; the accepted pins use the already observed, unchanged P10 response identity `nvidia/nemotron-3-ultra-550b-a55b:free` / `Nvidia`. This did not alter harness source, captured evidence or model configuration.

The local `prepared/` and `ci-unpacked/` directories are exact expansions for review and validation. The publishable package can retain the archives and indexes, then reconstruct those two directories byte-for-byte before running the unchanged validators. Reject absolute/traversing paths, duplicate members, symlinks or any indexed size/hash mismatch when extracting. Do not put extra files in either expanded directory. The admission evidence root and its members must not traverse symlinks.

The final delivery integration is a separate candidate: historical study evidence stays pinned to this source while experimental Kafka reducers remain inactive in the delivery registry. No npm/tag release is included.
