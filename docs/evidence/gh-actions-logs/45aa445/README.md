# 45aa445 — integrated independent qualification matrix

Candidate `45aa4450f38bd6abd772caa85df75e53f08c5c74`, tree `fc74994f9ee618e0d7e7a550401be7386a2b4f7f`. [GitHub Actions run 47896703513/1](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47896703513/attempts/1), completed **FAILURE**. Four of five independent qualification lanes passed; public-source and the aggregate acceptance check failed. The exact product `src` tree is `17876edfd554e8ec2481abb44f0de4c5c628799a`, identical to 8ea2a73. Draft PR #193 remains unmerged.

| Lane | Job | Observed result |
| --- | --- | --- |
| Deterministic | 146901106515 | Pass: 2,524 tests, 0 failures/cancellations/skips; build, typecheck, structure (346 files, 5 modules), installed package smoke, controlled process, session, handled-signal and curl proofs; 19/19 mutants detected and exact source restored |
| OpenHands | 146901106970 | Pass: both nativeDelivery and modelAnswer; 53 focused tests pass |
| OpenCode | 146901107021 | Pass: native boundary only |
| Codex | 146901107223 | Pass: native accepted-write boundary only; actual pre-exec pipe test 1/1 |
| Public-source | 146901107103 | Fail: 8 public captures passed, 18 installed scenarios passed, required named source unavailable before rendering |
| Aggregate acceptance | 146907501602 | Fail: strict conjunction, public-source did not pass |

All five package-provenance files agree byte for byte: 294,631-byte tarball, SHA-256 `9acad7fd76a64f84ba0e6987798d8e1f83efb9faf282f5bcae2158670dcf6af2`. Package smoke is not release qualification. No tag, release, merge or additional inference was requested in this reconciliation.

## Native harnesses

**OpenHands 1.16.0 / SDK 1.21.0** with Nemotron via OpenRouter passed the strict complete proof. A single native command and subsequent FinishAction yielded the correct original receipt, digest, two commands and six exact job/result records. Native delivery and exact model answer axis checks both passed; final installed distribution and host inventory (28,857 files) were unchanged. The view contains 8,703 bytes (116 lines), recovered original 5,079,423 bytes: 99.8287% byte reduction. Original and recovered SHA-256 `c61419d1ad8364902fc48e6ed6e53c3059b6f63cd506ff3ec62bc99960698acf`; view SHA-256 `3ce4e1ebed9bb417914bb9c94853ef6681b85bed6ea262fb118d7ca82ca79f0f`. This is a known case and an observed pass, not a model reliability estimate, or independent provider-wire proof. The independent source oracle verified six jobs and their literal UNKNOWN STEP labels. Native tool output trims the final LF; the stored complete first screen includes it.

**Codex 0.118.0** passed `passed_native_write_boundary`: one native invocation, zero broker invocations, stdout 5,079,086 bytes exactly equal to controls, native and interactive exit zero and unchanged installed distribution. The foreground topology had no controlling TTY; compact=false, modelVisible=false, physicalMergedPTYStreamProved=false. No compact consumption or native merged-PTY order claim. **OpenCode 1.18.17 / Big Pickle** passed `passed_native_boundary`: 19,565 original/tool bytes with identical digest, one shim and native execution, matching ordinary controls and a distinct subsequent correct answer. Its ordinary non-PTY compact route remains pending.

## Public acceptance

All eight pure-view public samples have byteExact=true and equal original/recovered digests; each baseline completed on its first invocation. The bounded HTTP 502 retry was not exercised by a live failure. Largest sample: 6,143,797 bytes / 2,326,189 tokens to 6,579 bytes / 2,687 tokens, measured with o200k_base (not provider billing). All 18 executed installed cases returned zero with byteExact=true: ten compact/recovery cases, four pipe/redirection controls and four other native controls. The live named case was not run because its baseline was missing. The competitor baseline completed.

The six-source manifest retained the same SHA-256 `9f2e910d737e6b8d66666e2f3e676557356b9d21f7da9ea1d1c5793f6a584c2d`. Each native command returned zero and passed its pinned metadata and encoding/size checks, but none had either independently expected native named result. Receipt: no-eligible-source, selected=null, rendererInvoked=false, qualification=false. No named view was generated. The later installed gate rejected missingBaselineCases=[public-named] after retaining all 18 independent passing scenarios. No missing native label was invented. This identifies a source-availability blocker, not a demonstrated named-view regression. The historical named-source pass remains separately attributed to its own candidate and capture.

## Artifact verification

All seven downloaded ZIPs matched GitHub-reported size and SHA-256, with bounded receipts inspected and archived members verified. The early holdout's 17 members and native diagnostic's single member match their counterparts in the final public-source ZIP. All five package-provenance records are identical.

| Artifact ID | Scope | Bytes | SHA-256 |
| --- | --- | ---: | --- |
| 16095477545 | Deterministic | 19186 | `5adcee81dc060cabde990fe044ef92c60b1cb3eae5b95b5d95252855de8b1f02` |
| 16094597561 | Public-source | 89520 | `b7bbfe7cbabee8ace7b7d19eafe5a84ac3ddccda5103eeaef442c216a5561e38` |
| 16093179755 | Early holdout | 39125 | `b64093bc0a6744718ce7cc7b99102cfd16aafaffd6cc878eb769f668786a6ded` |
| 16095805255 | Native diagnostic | 7309 | `5d554b934f8a3cc810bcac5f7b3d23d90f857a23b543ed759b400dc887c8d000` |
| 16093742855 | OpenCode | 2283 | `1b6cdeb140c253c063464a023a497ff93d5b729f92dbaa16ceea12d28159579c` |
| 16095690091 | Codex | 5985 | `409cd7d410d57e4b085f11223c0d951a13bd28ae8ecbe1ae97bae581b366e67d` |
| 16093688645 | OpenHands | 11911 | `6e89cdda8fa07b09b5565ca7b4562d1094dc99245a636a7eecc5a651671e7061` |

Key receipt digests: mutation-preservation.json `3252cac4f59dffabbbcf600b5975716a6c6ac5d3a70daeb120aaf83c9f370fa4`; named-source-selection.json `40e88194fea279836f47064ca10d96fb7be4735d50d13819de6d30738fc42b83`; native-terminal-measurements.json `decd015c6fd12bd98b94c9f0f9f6444326fab1c78abc984de120ff9d2b9ffbd5`; public-measurements.json `57f142776d05cb2ba0a42f6783407d6769b3a9cf0943a29d84bfa34ff6e6c4d7`. Raw original logs and credentials are not added to this report.

## Remaining scope

The delivery candidate is frozen for review. Do not repeat successful model observations just to get a green aggregate; the current failed prerequisite is an independently available genuine named-step external source. A subsequent source-only investigation should declare fresh source criteria before inspecting any compact view, retain all availability outcomes and keep the exact-source and installed oracles unchanged. If no source is available, the strict aggregate remains failed. No merge or publication is authorized by these partial passes.
