# Nemotron 3 Ultra utility — evidence and review

The user selected Nemotron 3 Ultra explicitly. The [protocol 6](CLIENT-UTILITY-NEMOTRON-PROTOCOL.md)
keeps the original questions, 34 physical sessions, 40 logical cells and criteria.
The [Gemma arm](CLIENT-UTILITY-OPENROUTER-EVIDENCE.md) remains blocked with zero
corpus trials. The Big Pickle history also remains unchanged. This continuation
changes evaluation tooling and model selection, not production reducers.

## Reviewed source and local qualification

Dr. House and Leslie Lamport approved the narrow Nemotron delta as agents. They
verified the exact ID/canonical spellings, provider `Nvidia`, free route,
metadata pin, inherited protocol and complete-preflight requirement. The six
affected offline checks and typecheck passed. The previously reviewed SDK
accounting, native ledger and cleanup helpers remain byte-identical. These agent
names are review roles, not endorsements by the real people or formal GitHub
approvals.

| Artifact | SHA-256 |
| --- | --- |
| Runner | `1f037f1ea7920c02fc327dcedb9395d56685269a4323121070f87da55e3f177b` |
| Evidence helper | `bebe72862faf62e181289bc2d3b8bf465fa6ee0a22b043f2c3b5ed8d452f79cf` |
| Native event helper | `be4798bcd6150967bb4346f1008cfef759cecf6cf805ba542ece270b64f94ed1` |
| Native smoke | `8966cc670165620769f225755086f9664841ff3cbb29de8730fccad2a591d071` |
| Protocol 6 | `5d2f40ef6a3320648e0c21098f61854adecb95744d7f86733bc628731ec95e4b` |
| Native model metadata | `d06218b492ad6f775d0919fc9c0944490f3161a485eaab3580d3b4b7626e4431` |

The [local fixture](../../../fixtures/observed-output/utility-client/nemotron/native-fixture/manifest.json)
uses the selected Nemotron configuration and actual native OpenRouter adapter,
with only a clearly labeled local endpoint/key and synthetic response. Exactly
one request had the intended model, Nvidia-only route, no fallback, zero maximum
prices, temperature 0, cap 4096 and reasoning disabled. The literal native
stream contained 15,004 bytes / 72 events, reconciled with the real session
export and one SDK attempt plus its parent. Its 42 input + 7 output = 49 tokens
are synthetic. House independently audited the serialized request, original
SSE, ledger, export, inclusive cache/reasoning counts and bounded cleanup.
Report SHA-256:
`985499a1625afeff88459e034e8c279faaf137dbe9929c18e56765b13d3faf99`.

## One successful real availability preflight

The [preflight capture](../../../fixtures/observed-output/utility-client/nemotron/access-preflight/report.json)
used the pinned unmodified OpenCode binary, the approved entrypoint and the
authorized environment credential through the ordinary builtin OpenRouter
provider. All four read-only configuration checks passed. One fresh neutral
session returned exactly `{"answer":"OK","limitations":[]}`.

| Actual observation | Result |
| --- | --- |
| SDK attempts / native retries | 1 / 0 |
| Returned model | `nvidia/nemotron-3-ultra-550b-a55b:free` |
| Returned provider | `Nvidia` |
| Inclusive input / output | 233 / 11 tokens |
| Primary total | **244 tokens** |
| Reported reasoning / cached input | 0 / 0 |
| Reported monetary cost | 0 |
| Original native event stream | 16,004 bytes / 76 events |
| Observation problems | None |
| Corpus trials during preflight | 0 |
| Provider HTTP request count | Unknown (`null`); SDK count is not HTTP count |

All 28 emitted files, including the original evidence manifest and exact
entrypoint, are preserved. Report SHA-256:
`7d75f6aa319e39e8af5c20b46af607ce4d828ff0a7c9de93a3a7229a6396e49f`.
Entrypoint SHA-256:
`c911e40d2889d897463d52b0f22527d37fc38ea9e76ac2f2544156f08f2df737`.
Lamport independently checked all indexed hashes, transcript/SDK reconciliation,
usage and cleanup ordering and reproduced the complete saved analysis offline.
Only this complete preflight releases the literal expected identities; neither
the local fixture nor the failed Gemma preflight can do so.

## Frozen corpus bundle and CI boundary

The [prepared bundle](../../../fixtures/observed-output/utility-client/nemotron/prepared/client-bundle.tar.gz)
has 119 indexed files plus three wrappers, 122 total. It preserves all 77 original
files, every prompt and the exact inherited protocol 5. Both expected identities
are frozen to the successful preflight values above. Preparation makes no
provider request.

| Frozen artifact | SHA-256 |
| --- | --- |
| Manifest | `dee2a3dedfee0ae64b8607478da3de07480c795e63eb6aa0c8d1856fc5440e25` |
| Archive | `188604f8e4e827823290c0293e8d2eff5a8e919685c19f8d29fb818f7173c311` |

The Linux workflow checks the pinned Big Pickle, Gemma and Nemotron bundles,
including actual historical manifest bytes, all 77 source hashes and all 34
prompts/case/cell/session records. The active archive's harness, protocol and
model metadata must also equal current source. It runs deterministic tests and
the native local fixture with no real API credential or inference.

The exact-SHA CI receipt and subsequent corpus/agent grading results are recorded
separately when observed. A successful availability preflight is not a utility
result. No corpus total, accuracy, token reduction or competitive advantage is
claimed at this checkpoint. W1/W3 remain experimental, W2 remains HOLD, and no
merge or publication is authorized.
