# 3a52f67 integrated fresh-source qualification — review checkpoint

Candidate `3a52f67aec44a631487a3a0b8b814c6e0f953fbb`, tree `01b0b7163e78dc07b468476e4a1ea5e2ffad10c9`. [Exact-head hosted matrix 47907258706/1](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47907258706/attempts/1). This checkpoint is intentionally not a passing aggregate: two independent lanes completed with failure. The deterministic regression/mutation lane was still running at the last observed status.

## Engineering review of integration

Compared against 45aa445, the ten changed paths contain only fresh source pins, the preserved old source manifest, source-selection provenance, attribution documentation, and the public-source workflow order. All four source pins and both manifests are byte-identical to the independently tested 80d4865 source-only candidate. Git object identity proves `src/`, `scripts/`, `tests/`, `package.json` and `package-lock.json` unchanged. All non-public lane definitions and the strict aggregate are textually identical to 45aa445. No new model prompt, renderer, recovery code, acceptance waiver, or dependency change. The named capture is performed before other public baselines. Packaged source attribution changed, so the new package is distinct from the previous package even though executable sources are identical.

The four completed lanes' package-provenance receipts are byte-identical: 295,456 bytes, SHA-256 `96c705066637fd42f1533eb0ea357d78daeea77900849bfd44f79f5157186909`, provenance bound to the candidate, run and attempt. This review concerns the integration diff and observed evidence, not an independent security audit of the entire repository.

| Lane | Job | Observed outcome |
| --- | --- | --- |
| OpenCode | 146934970552 | Success, native boundary only |
| Codex | 146934971053 | Success, native accepted-write boundary only |
| OpenHands | 146934971069 | Failure; nativeDelivery passed, modelAnswer rejected |
| Public-source | 146934970972 | Failure; named source unavailable before rendering; eight public and 18 other installed cases passed |
| Deterministic | 146934970982 | In progress at checkpoint; typecheck/build/package and preceding controlled process/signal steps passed |
| Aggregate | — | Not yet complete; strict requirement cannot be satisfied by the two completed failures |

## Source availability is not a renderer failure

The same manifest and expectation digests were used in the passing 80d4865 source-only round and the integrated 3a52f67 round. The previous captured SciPy source contained both literal named rows; the new capture has different bytes and neither required named row. The selector recorded no-eligible-source, selected=null, rendererInvoked=false, qualification=false. All four sources executed once with native exit zero; the three in-bound sources lacked the expected named pair and the fourth was rejected by the unchanged 16 MiB source limit. No labels were invented.

| Repository | Prior bytes | Current bytes | Prior named failure/sibling | Current named failure/sibling |
| --- | ---: | ---: | --- | --- |
| jq | 3,576,139 | 3,576,700 | 0 / 1 | 0 / 0 |
| SciPy | 1,527,581 | 1,430,876 | 1 / 1 | 0 / 0 |
| pandas | 11,899,448 | 9,483,271 | 0 / 0 | 0 / 0 |
| Rollup | 17,119,640 | 17,119,640 | size-rejected | size-rejected |

SciPy prior SHA-256: `4a504135ba8f40cfa2ff65bd0b16558e45bf52ec23facee36a76502a79bf4f11`; current SHA-256: `d9ec100aecd332cded090c7dc2744035f12c576fc82abb2cec7b42fbe02e5bcf`. The previous positive named proof is separately attributed and not reclassified. The current named renderer was never invoked. The public baselines have eight exact recoveries, one successful native invocation each; all 18 executed installed scenarios have byteExact=true, status zero, one native and one activated invocation. The installed aggregate correctly rejected missingBaselineCases=[public-named]. The gh-bench baseline completed. No source availability failure was converted to a passing check.

## Native harnesses

OpenCode 1.18.17 / Big Pickle: native and tool output both 19,565 bytes, matching SHA-256, one native and one shim execution, ordinary pipe/redirection byte equality. Compact support on this non-PTY route remains pending.

Codex 0.118.0: passed_native_write_boundary, 5,079,086 stdout bytes matching its independent native controls; one native invocation, zero brokers, native exit zero, installed distribution unchanged, pipes and redirections exact. Foreground group mismatch remains unqualified for compact delivery; compact=false, modelVisible=false, physicalMergedPTYStreamProved=false.

OpenHands: 53 focused tests passed, zero failures or skips. Its delivery axis passed independently, including final host and distribution integrity. Exact recall of 5,079,406 original bytes from an 8,703-byte compact view (116 lines), original/recovered SHA-256 `fbc4b0de323d137b091e3b5d4f0d80fb0787239f4bed3807ed80a8f9612cc1a2`, view SHA-256 `4e805aee4db5d6dfcb6f6469a5109f1184e43427887b934ae20a856b3ab1c3c5`. The independent source oracle verified 38 displayed rows and 26 excerpts. Both model recovery identifier and digest were exact; the source-result observer identified the first returned Windows record as having the correct role, correct step, integer line type, but mismatched body and original line. The raw answer was not retained; the exact wrong values and cause cannot be inferred. Model-answer rejection and aggregate OpenHands failure remain intact. Compared with 45aa445's passing observation, prompt SHA-256, model, host version/source and SDK version/source are unchanged. This demonstrates a different answer outcome under the same declared protocol, not a general model reliability estimate. No additional inference was requested after this result.

## Downloaded evidence

All six available ZIP archives were downloaded and their sizes, SHA-256, CRCs and unique member names checked. The early holdout's 17 members and native diagnostic's single member match the final public-source archive byte-for-byte. Four package-provenance files match exactly.

| Artifact | Bytes | SHA-256 |
| --- | ---: | --- |
| 16100115260 (Codex) | 6004 | `162797f8a8d11b73bf07611c5c50bc332eeb6da8989c87ef68839389392c152f` |
| 16099760673 (OpenCode) | 2287 | `a6fce630ca518261bb786f3e14e2946a94c9d81f0d33fe09b4648eb019ab402b` |
| 16099527923 (public) | 89561 | `ee0f8c68984c8f43f60800272c8ccbe078065f623cb8c334bc9d5d3961e79d87` |
| 16099283569 (early holdout) | 39159 | `2497e531ce07d23313c5ba5139e619453524ad75c237f9aba58225c12d982a43` |
| 16099184059 (native diagnostic) | 7505 | `a1df81cd4d60492f189b9f4f3ccc46db10dfb4d3b5711132044beec482d02887` |
| 16098782813 (OpenHands) | 8451 | `10608db8450d3bc05a5a9c29ba3a916247e5bc26b8bb9bdc2e82fee91c80e72e` |

Verified member digests: named-source-selection.json `44fd358ffb87a83cde1d881966a322694a1071aeffeec2d97af2c5320f072783`; native-terminal-measurements.json `e27c80242f3859d5010ab364f38efbc7eb26dfb410ccafb173ae5078f10055ed`; public-measurements.json `267c2d443be3e3ab8c428533a1c4b7dd4c4f746ff485c9de195873c07095db7e`; OpenHands receipt `4a59246173a190e53ccc0b0fc2efb81b306837fbc8f8962c3fc1dd206b58e28e`; package-provenance.json `dfcd3d26d30c26f5795350bd27247b000eb20b229452f840046095e5d4a743e4`.

## Review disposition

No observed compact-output or exact-recovery regression in the completed proofs. Do not label the current candidate fully qualified, or rerun the same model/source inputs solely to obtain a green result. The original strict aggregate requires both volatile public source availability and strict model-answer acceptance, even when their underlying product evidence has passed. A durable alternative would require an explicit lead decision on separately attributed equivalent-product evidence or a revised, independently validated source admission design. That decision has not been made here. Draft PR #193 remains unmerged; no release or publication.
