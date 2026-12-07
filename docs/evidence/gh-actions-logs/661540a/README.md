# 661540a — bounded native source selection and installed qualification

Candidate `661540a852047e174b465a2c4f2fad84ea253eb6`, tree `4dc1d0c6380c16996a37d88935c49f2c8af7af88`. [Isolated run 47892972400/1](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47892972400/attempts/1), job 146887865641. Overall **FAILURE**: no independently pinned source had both native named result rows. This is not a complete qualification or a successful full matrix.

## Verified independent gates

- Typecheck, build and exact installed package passed. **31/31 focused tests**, no failures, cancellations or skips.
- Eight public baseline captures, all exact original recoveries, all one native invocation. The bounded HTTP 502 retry was not exercised by a live failure in this run.
- All 18 other installed scenarios completed, with exact recovery in ten compact cases and byte-exact pipe, redirection, warning, help, summary and JSON controls in eight cases. The missing named baseline was not run or passed; the installed aggregate gate rejected its absence.
- Large Lean baseline: 6,143,797 bytes and 2,326,189 tokens to 6,579 bytes and 2,687 tokens; installed capture 6,143,998 bytes to 6,859 bytes. Tokens are measured with o200k_base, not provider billing.
- Source metadata predicates, native-row parser and scan, expectation validation and strict view checks were compared textually to ea66351 and remain identical. No production source change.

## Fixed-order source availability

Selection manifest SHA-256 `9f2e910d737e6b8d66666e2f3e676557356b9d21f7da9ea1d1c5793f6a584c2d`. All six commands succeeded with status zero and passed pinned run/job metadata, exact UTF-8 and source size checks, but each lacked both independently expected native named rows.

| Public source | Run / attempt | Captured bytes | Named failure rows | Named sibling rows |
| --- | --- | ---: | ---: | ---: |
| SciPy BLAS | 47869432195/1 | 2,760,103 | 0 | 0 |
| Vite | 47846054340/1 | 1,244,222 | 0 | 0 |
| Vite | 47829389137/2 | 1,196,486 | 0 | 0 |
| Vite | 47825827263/1 | 1,233,974 | 0 | 0 |
| Vite | 47810029436/1 | 1,236,246 | 0 | 0 |
| SciPy Windows | 47866922283/1 | 2,292,535 | 0 | 0 |

The receipt records `no-eligible-source`, `selected=null`, `rendererInvoked=false`, `qualification=false`. The strict named holdout renderer was never called; there is no named-source product view failure to diagnose from this run. No labels were manufactured and no alternative was selected based on rendering. The installed receipt records the missing `public-named` baseline while preserving all 18 independent outcomes. Prior successful named captures remain separately attributed, not substituted for this run.

## Retained artifacts

[Artifact 16093845582](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47892972400/artifacts/16093845582), 88,649 bytes, 39 members, SHA-256 `734d0482863814705f933eed7be9a8ef2fc9c48308f158dd2b9ea237061ce605`. Downloaded ZIP size and hash matched API metadata. Key exact member hashes:

- `named-source-selection.json`: `393211038f62c2d50d1b7648b7ff31b199ff55f3dde6bbefb4e1415367ea980c`.
- `native-terminal-measurements.json`: `d833a16384ab11ded94d4dc80145644c7022ca62be499993a7062922ccb7ad45`.
- `public-measurements.json`: `400502ba73e5c2fe5d6dd6b7cba56e3d7840155b1197079accacf701010d036d`.

Installed package 294,631 bytes, SHA-256 `9acad7fd76a64f84ba0e6987798d8e1f83efb9faf282f5bcae2158670dcf6af2`. Package provenance reports its own source and tree, and this package is byte-identical by reported digest to the separate ee9602d OpenHands observation. No full raw logs are uploaded. This isolated workflow did not run full regression or model consumption. Delivery remains draft on 8ea2a73.

The bounded source set is exhausted. Do not repeatedly switch benchmarks seeking a green output. A genuinely fresh independently selected external source can be considered when available; alternatively a separate genuine controlled native workflow can exercise named source handling without substituting for independent external qualification. No acceptance scope has been weakened.
