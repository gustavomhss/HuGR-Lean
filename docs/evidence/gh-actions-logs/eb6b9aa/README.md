# eb6b9aa continuation: public collection passed; Windows named holdout rejected

Candidate `eb6b9aab9f7a83d221950474fc070437e57e6ea8`, isolated run [47888276348/1](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47888276348/attempts/1), job 146871223201. **Overall failure**, because the strict named holdout rejected its native rows. Earlier isolated runs [47887962560](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47887962560) and [47888175200](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47888175200) failed strict TypeScript checking in the new tests; they remain negative history.

- Typecheck, build and installed candidate packaging passed; 25 focused tests, 25 passes, zero failures/skips.
- All eight public baselines passed pure-view and exact RawStore verification. Each native baseline had one successful invocation; no actual HTTP 502 retry occurred in this run. The retry and sample-isolation cases passed controlled tests only.
- Large Lean log: 6,143,797 bytes / 2,326,189 tokens to 6,579 bytes / 2,687 tokens, exact recovery. Tokenizer: @dqbd/tiktoken 1.0.22 o200k_base, not provider billing. All eight exact recovery flags were checked in the downloaded receipt.
- New OpenHands source-result diagnostic passed controlled tests. No model call, installed native Bash/Zsh proof, full regression, or native harness qualification was performed in this isolated run.
- Package: 293,941 bytes, SHA-256 `24744e59c4604a3854533bfc8e3218fc0eba1c4387e804c8dd6a18d6fb68f851`. The changed packaged SOURCES attribution explains why this is not the old package identity.

## New source observation

Pinned SciPy Windows run 47866922283/1. Exact native stdout was 2,292,535 bytes, SHA-256 `f1074c52009bb65eedd0e2169f4d1a783ecf00dbdbe0185dd3cab26fe453d356`; all 13,713 parsed records had UNKNOWN STEP. The unchanged named proof rejected the missing named failure. It did not reach named exact recovery qualification. The original selected bodies remain in `fixtures/gh-actions/public-named-step-expectation.scipy-47866922283.json`.

The cache archive inventory reports 35 entries: four job files, 27 step files, four other files, no omitted entries. Archive SHA-256 `566910afebdc7d5138a10e652c88d9a587616549c4cd7dfe7b5a6faa3bf5ce8d`. This is materially different from the preceding Vite archive with zero step-shaped entries.

## Independent filename-matcher analysis

The [official gh 2.79.0 source, logs.go at 6b19a85](https://github.com/cli/cli/blob/6b19a854710ff2c81070f109f35434cd20e40115/pkg/cmd/run/view/logs.go) removes slash and colon from job labels before matching archive names, truncates to 90 UTF-16 units and trims. It uses a whole-job API fallback when neither matching step files nor a matching job file is found. The [display code](https://github.com/cli/cli/blob/6b19a854710ff2c81070f109f35434cd20e40115/pkg/cmd/run/view/view.go) emits UNKNOWN STEP if the segment has no step.

Using separately retrieved pinned attempt job metadata and the exact inventory entries, an independent offline match counted the following. All four labels are ASCII and shorter than 90 units, so truncation does not affect the result.

| Job ID | API label | gh expected folder | Actual archive folder | matching job files | matching step files |
|---|---|---|---|---:|---:|
| 146795643697 | Get commit message / Check for skips | Get commit message  Check for skips | Get commit message _ Check for skips | 0 | 0 |
| 146823585503 | fast, py3.12/npAny, spin (Win-ARM64), no pythran | fast, py3.12npAny, spin (Win-ARM64), no pythran | fast, py3.12_npAny, spin (Win-ARM64), no pythran | 0 | 0 |
| 146823585566 | full, py3.12/npMin, spin | full, py3.12npMin, spin | full, py3.12_npMin, spin | 0 | 0 |
| 146823585698 | fast, py3.12/npAny, spin | fast, py3.12npAny, spin | fast, py3.12_npAny, spin | 0 | 0 |

The original matching rule explains why the named archive entries are not available to gh's step matcher. This is a source/inventory/metadata reconciliation, not a network trace proving each API fallback; no server-side transformation or actual HTTP sequence is inferred beyond those observations. A hypothetical slash-to-underscore match locates all 27 numbered step files, but **is not used to modify gh, the logs or acceptance**. No production code or source oracle changes.

## Retained artifact

[Artifact 16089887687](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47888276348/artifacts/16089887687), 66,241 bytes, SHA-256 `ec13a63aebac1050f5a3b625f4e959b8678c1d512edb30e28022a4d2db11c422`; downloaded ZIP hash and size verified against GitHub metadata. 29 bounded members; the named receipt, archive inventory, package provenance and public measurements were inspected directly. No full raw capture is included. The next independently pinned source is a recent public mixed SciPy BLAS run with compatible job labels, chosen before rendering. Its result must remain separately attributed.
