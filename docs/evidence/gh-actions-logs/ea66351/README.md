# ea66351 isolated continuation: public collection passed; BLAS named-step evidence unavailable

Candidate `ea6635178f14f2df816f41eb71d32bcb9cba6bc5`, [run 47889205913/1](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47889205913/attempts/1), job 146874511921. **Overall failure**, not full-matrix approval. Typecheck, build, package installation, 25 focused tests (zero failures/skips) and all eight public baseline captures passed. Each baseline completed on its first native invocation, so the HTTP 502 retry has only controlled-test coverage. No model call, installed Bash/Zsh qualification, native harness qualification or full regression was performed in this isolated workflow.

The second package is 294,337 bytes, SHA-256 `cecf9c97fcb57cfa02024adf8cdef59bb18258f7f9646dd35016a568f59c40ae`. Product source remains unchanged; packaged SOURCES attribution changed.

## BLAS source

SciPy run 47869432195/1 was independently pinned before rendering. The captured native stdout contained 2,905,342 bytes and 1,085,611 tokenizer tokens, SHA-256 `5d35fb47beb1d87a3aab73777a006ed505a896cd5677e84e0fe4f3541303b249`. Native gh exited zero. The receipt records 18,513 native rows, including 9,551 UNKNOWN STEP rows and 8,962 rows bearing actual native step labels. The independently selected OpenBLAS failure row is present in the compact view at original L4838, but its literal native label is UNKNOWN STEP. The required native step `Test linalg ILP64 downstream test package` is absent from the native step-count map. The named gate correctly rejected "capture lacks the expected native named-step failure"; named exact recovery did not qualify.

The source ZIP inventory has 27 entries: five job files, 17 step files, five other files. All 17 step-shaped entries belong only to **MKL ILP64 (cython-blas LP64)** (9) and **MKL LP64** (8). The selected failed **scipy-openblas ILP64** and successful **MKL ILP64 (cython-blas ILP64)** have no numbered step entries in this observed archive, even though their API labels are compatible with gh's filename sanitization. This is a distinct failure mechanism from the previous Windows source; no server-side cause or actual API sequence is asserted.

The [prior Windows capture](https://github.com/gustavomhss/HuGR-Lean/blob/ea6635178f14f2df816f41eb71d32bcb9cba6bc5/docs/evidence/gh-actions-logs/eb6b9aa/README.md) is retained and demonstrated the separate slash-to-underscore mismatch. Neither source is reclassified as qualified. No missing native labels were synthesized.

## Evidence and next scope

[Artifact 16089279843](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47889205913/artifacts/16089279843), 66,467 bytes, SHA-256 `a86dd669f8529f0437be43a4b8850ee4a73dd0f48f53fbb7508ea49a02411a6e`. Downloaded size and SHA-256 match the GitHub metadata; the public-measurements, named-holdout receipt, archive inventory and package provenance were inspected. The bounded compact first view was checked for the selected original result.

Do not repeatedly select holdouts based on a rendered view. The next qualification should first check source availability against a bounded, independently declared candidate set: complete run/attempt/job metadata, compatible unique labels, native named rows for both independently pinned result bodies. Retain each source-unavailable outcome. Freeze the selected source before rendering; then run the unchanged source/view and exact recovery oracles. Selection based on output quality is prohibited. A missing native label must remain UNKNOWN STEP. Run installed PTY and model qualification separately at the exact delivery candidate. The current OpenHands result-field observer is not yet exercised on a real model rejection.

The isolated implementation branch remains `ea6635178f14f2df816f41eb71d32bcb9cba6bc5`. Delivery PR #193 remains on 8ea2a73 and in draft, without merge or release. No model rerun was made to seek a green result.
