# Protocol 11 — independently constructed native corpus

## Capture identity

These four cases were first captured on Ubuntu 24.04 in [GitHub Actions run 47705392574](https://github.com/gustavomhss/HuGR-Lean/actions/runs/47705392574), attempt 1, at published source `e98af7997b1394f6ef3ed6ecdcc2771f6d657a59`. The run completed successfully. There was no failed capture replacement and no model submission during construction.

The exact producer is the unmodified [kafka-mcp v0.2.8 release](https://github.com/denizgursoy/kafka-mcp/releases/tag/v0.2.8), source commit `0988c0c220d909d40643632ef875c4a568a0f089`, under MIT. Its downloaded release archive SHA-256 is `f679151efe8761f7716b945112b1a0aa0c1ad54a089a2eb52d9c5cfe52dd85bd`; its executable SHA-256 is `cb7d22ccc14dbf48e5a5635b6ae9dddda75aca8fcf865ba83774e987cb697332`. No upstream source is copied or modified by this capture. Native `tools/list` output is retained in the archive, including the actual copy-message grammar.

Kafka is the unmodified [Apache Kafka 4.1.2 distribution](https://downloads.apache.org/kafka/4.1.2/kafka_2.13-4.1.2.tgz), under Apache-2.0, archive SHA-256 `18795e0b9a89de0ed8443ad83365e26f6407813afec4fe139c1acb0c3364e6dc`. The existing checksum-verifying `scripts/observed-output/setup-native.py` installed both pinned distributions. The actual runtime receipt is retained; old illustrative environment fields inside the shared pin document are not descriptions of these new brokers.

Two separately formatted disposable Kafka processes used distinct cluster IDs and separate loopback ports. Their configured producer labels were `north-origin` and `south-archive`; these labels are the cluster values returned in the native case receipts. The actual storage cluster IDs are setup evidence, not facts available to the answer model. Both producer processes closed their streams and exited with code zero without forced signals. Both Kafka process groups shut down on the planned SIGTERM and were observed gone, with no SIGKILL. `capture-supervision.json` and `native/capture.json` retain those observations.

## Full evidence and direct case files

`ci/artifact.zip` is the unchanged GitHub Actions artifact, 182,885 bytes, SHA-256 `4ffc8e012e891c76b2da873884501618c77b5bec43ed0021bc4643ead1872608`. `ci/index.json` binds every one of its 90 files to exact bytes and SHA-256. `ci/artifact.json` retains the service-reported digest and source run; `ci/ci-run.json` retains the observed completed workflow record. `ci/source-identity.json` is an exact copy of the identity recorded inside that artifact before capture.

The archive retains all setup calls, actual sent JSON-RPC packets, raw response lines, exact decoded text blocks, complete producer stdin/stdout/stderr, native tool schemas, broker configuration and format logs, broker logs, runtime identity and process termination evidence. The archive is indexed in place to avoid duplicating all logs. The four selected case requests, actual sends, RPC responses and text blocks are also copied verbatim into `native/` so the runner and independent reviewers can read them directly. Tests check these copies against the archived originals.

## New relationships and evidence boundary

- **Versions/provenance:** eight current copies span three payload revisions and two states. Both setup copy order and case request order differ from source offset order. The current source cluster is the archive, the current destination cluster is the origin, and preserved historical headers name the origin. Current partition/offset coordinates are numbers; historical coordinates are strings. Current writes and historical provenance therefore cannot be read interchangeably.
- **Partial fanout:** errors at indices 0 and 3 flank two successful copies of one observed source occurrence. One successful destination is local to the current source cluster; the other is on the other cluster. Failed items expose errors and indices, with no returned source/write receipt. Matching request arguments remain intentions.
- **Equal payloads:** five successful copies represent three distinct source occurrences across source partitions 1 and 2. Two source addresses recur at different destinations, and all five payload values are equal. Distinct source occurrences and distinct destination writes remain separate.
- **Singleton preview:** the source has already been copied and carries historical provenance. The new call crosses cluster labels but is a preview. It returns numeric zero written coordinates alongside applied false and an explicit no-write note. It cannot establish a current destination record.

Only each case's native request and completed returned text are supplied as task evidence. Setup inventories, first-hop setup receipts, actual storage cluster IDs, process logs, this document and expected facts are withheld from the model. The oracle reads the matching request/result, preserves absence and present-null distinctly, and does not fill missing returned components with setup knowledge. Questions and the common critical rubric are in `manifest.json`; expected facts are separate grader evidence in the same manifest and must never enter model prompts.

## Prospective fixation and checks

The current and explicit response contract bytes were fixed before new construction. The fixed contract metadata SHA-256 is `4c2a6f8a1b0ca42f212d63d1d86d4ef252696e71f706fb2ac6acd6b52832a86d`; the system string SHA-256 values are `d15b8a36d5de61e1b41bd4b5166b79515f78892391b5b57ae5891703c05172a3` and `09124cb8b8cd1f6fcc027b61990ba48a11eab08ef753f226557806d09a0a4788`. No fresh corpus values or model outcomes changed either contract or the frozen reducer source tree `78ee9ba04ac329c27ca20937eb1373f949d84be1`.

`tests/contract-v11-capture-oracle.mjs` derives expected facts only from allowed native evidence. `tests/contract-v11-capture.test.ts` checks request/receipt/history separation, typed absence, source grouping, corruption rejection, raw wire preservation, failure retention and cleanup reporting using explicitly synthetic controls. Its load-bearing mutation replaces current returned source evidence with request intentions; the boundary regression fails, exact restoration passes, and the logs are retained in `qualification/`.

Native preservation checks use the unchanged candidate and the independent whole-string copy reconstruction oracle. The singleton must pass through byte-identically. Preservation is a representation property; it does not claim a semantic model success. Questions and rubrics require independent pre-inference review under Protocol 11.
