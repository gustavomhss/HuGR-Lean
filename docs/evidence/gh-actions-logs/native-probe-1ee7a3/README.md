# OpenHands native probe: 1ee7a3

**Outcome: FAILED.** Run [47845443780, attempt 1](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47845443780) reached `model_answer` and rejected the answer with `model job attribution differs`. This snapshot does not qualify the candidate.

The native protocol passed with six event files and two successful model completions. The model's recovery receipt and original SHA-256 matched exactly. These observations do not establish that the model attributed the source rows to the correct jobs.

The first answer group, Windows, returned three rows whose source text matched without their job labels. All three were marker-only source rows; the diagnostic reported three missing expected jobs and three unexpected unique labels. **Sibling answer validation was not reached**, because validation stopped at that first group. No result for all answer groups is inferred.

The three bounded JSON members under `openhands/` are byte-for-byte copies from artifact `16071941964`. Its 8,322-byte ZIP was verified against SHA-256 `3bce86591aaa27832b6ae9119e6f5747ec595586e13bb2eb4949f98ac2f09db5`. `metadata.json` binds the run, job, candidate and tree; `manifest.json` records the committed files' sizes and hashes. Raw logs, model answer values and the ZIP are not included.
