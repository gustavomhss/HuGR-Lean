# Multi-hop W0 sources

Captured on 2026-12-05 against disposable local data. These are native outputs of
an existing producer, not hand-authored server receipts. The four `native/case-*`
text files each came from one `copy_message` call and one MCP text block. No calls
or blocks were combined.

## Producer and license

- Repository: <https://github.com/denizgursoy/kafka-mcp>.
- Exact commit: `0988c0c220d909d40643632ef875c4a568a0f089`; local
  `git rev-parse 'v0.2.8^{commit}'` resolves to this commit.
- Release: <https://github.com/denizgursoy/kafka-mcp/releases/tag/v0.2.8>.
- Executed asset: `kafka-mcp_Linux_x86_64.tar.gz`; archive SHA-256
  `f679151efe8761f7716b945112b1a0aa0c1ad54a089a2eb52d9c5cfe52dd85bd`.
- Published `kafka-mcp-0.2.8-checksums.txt` SHA-256
  `60b6c81d832c14f76e08d1284534af425a7b1af8935864d0dc1c5f2063f0d13b`;
  its archive entry matches the downloaded bytes.
- Executed binary SHA-256
  `cb7d22ccc14dbf48e5a5635b6ae9dddda75aca8fcf865ba83774e987cb697332`.
- License: MIT, copyright 2026 Deniz Gursoy. `LICENSE-kafka-mcp.txt` is copied
  without changes from `LICENSE` at the pinned commit.
- Source paths inspected, without copying implementation:
  `internal/tools/copymessage/copymessage.go`,
  `internal/domain/batch/batch.go`, `internal/domain/records/records.go`,
  `internal/tools/transformmessages/transformmessages.go`,
  `internal/tools/createtopic/createtopic.go`,
  `internal/tools/producemessage/producemessage.go`, `cmd/server/main.go`,
  `README.md`, `go.mod`.
- Producer modification record: none. The release executable and donor checkout
  were unchanged. Only native tool arguments selected disposable topics and data.

The producer uses MCP Go SDK 1.8.0 at this pin. Native initialize and stderr report
server version 0.2.8; stderr also reports commit `0988c0c` and release build date.
The binary has no `--version` option; that exploratory invocation exited 2 before
configuration or tool execution. Source inspection is not substituted for the
recorded MCP output.

## Files and transformations

| Files | Meaning and modifications |
| --- | --- |
| `native/case-*.rpc.json` | Native JSON-RPC response line, recorded with a final LF. Contains the producer's original text block and `structuredContent`. |
| `native/case-*.txt` | Exact decoded `content[0].text`, with no added newline, formatting, sorting, or field removal. |
| `native/case-*.request.json` | The original native method/name/arguments, pretty-printed only for audit. Exact sent lines are in `requests.jsonl`. |
| `native/setup-*` | Separate topic creation, seeding and first-hop setup calls; excluded from the four model cases. |
| `native/initialize.rpc.json`, `producer.stderr.log`, `requests.jsonl`, `capture.json` | Native initialization/logs/request lines and capture bookkeeping. No secrets or production data. |
| `native/kafka-mcp.json` | Native producer config for loopback Kafka, cluster label `w0-local`, endpoint `w0-multihop`. |
| `native/runtime.json`, `broker-excerpt.log` | Runtime pins, full transient broker-log hash, and unchanged selected Kafka startup/shutdown lines. The excerpt is not a result capture. |
| `attempt-1/` | Failed setup attempt: one `create_topic` call. Initial driver asserted before saving the response; only initialization, request and logs/bookkeeping survive. Not qualification evidence. |
| `attempt-2/` | Fully captured failed setup attempt: one `create_topic` call, nine per-item connection refusals and zero applied operations. Not part of the model corpus. |
| `current-lean-baseline.json` | Offline replay through existing Lean lossless hook; expressly not installed-host evidence. |
| `oracle.json` | Independently stated questions and expected answers from the controlled setup and actual receipt schema, fixed before reducer work. |
| `SHA256SUMS` | Hashes of these fixture artifacts, excluding this checksum file itself. |

`attempt-1` and `attempt-2` exposed a local execution constraint: a broker started
in a different tool invocation was unreachable from the client invocation.
The successful capture starts the existing Kafka distribution and MCP driver in
one invocation and a fresh state directory. The original attempts are not
silently counted as successes or dropped from execution accounting.

## Broker and reproduction

Apache Kafka 4.1.2, Kafka commit `c82fd9b934b4c1e6`, KRaft standalone, loopback
`127.0.0.1:19092`, one partition per disposable topic. The Kafka W0 package owns
the distribution/checksum provenance and `scripts/observed-output/kafka-broker.sh`.
This package reuses that setup helper; it adds no broker implementation.
The broker's storage cluster ID is recorded separately from the MCP connection
label. Neither the label nor a bootstrap address is presented as a verified
Kafka cluster ID in the result.

From a checkout containing both W0 packages:

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm run build
node scripts/observed-output/multihop-verify.mjs
KAFKA_DIST=/absolute/path/kafka_2.13-4.1.2 \
KAFKA_MCP_BIN=/absolute/path/kafka-mcp \
MULTIHOP_OUTPUT=/absolute/path/new-capture-directory \
MULTIHOP_TOPIC_PREFIX=lean-w0-mh-new-capture \
bash scripts/observed-output/multihop-run-native.sh
```

The output directory must be empty; a new broker state is created by default.
The capture creates nine topics, seeds 13 messages, makes a first copy hop, and
executes each frozen scenario once. The broker stops after capture. New native
timestamps mean a rerun is a new capture, not byte-identical replacement of the
frozen corpus. `multihop-verify.mjs` validates the committed corpus. No command
rewriting, production Lean changes, persistent collector, or new package is
involved.
