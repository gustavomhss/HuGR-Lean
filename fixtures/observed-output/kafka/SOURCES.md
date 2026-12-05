# Kafka observed-output provenance

These fixtures are real responses from the unmodified `denizgursoy/kafka-mcp`
v0.2.8 Linux x86_64 release, tag/commit
`0988c0c220d909d40643632ef875c4a568a0f089`, talking to a disposable local Apache
Kafka 4.1.2 KRaft broker. The setup data is original HuGR-Lean qualification data.
No message, source, result envelope, completeness flag or producer identity was
added to a producer result. Kafka MCP's own `produce_message` provenance headers
remain in the captured records.

## Pins and source inspection

- Repository: <https://github.com/denizgursoy/kafka-mcp>.
- Native release: <https://github.com/denizgursoy/kafka-mcp/releases/tag/v0.2.8>.
- Archive SHA-256: `f679151efe8761f7716b945112b1a0aa0c1ad54a089a2eb52d9c5cfe52dd85bd`.
- Executable SHA-256: `cb7d22ccc14dbf48e5a5635b6ae9dddda75aca8fcf865ba83774e987cb697332`.
- MIT license: [producer-LICENSE.txt](producer-LICENSE.txt), copied verbatim from
  `LICENSE` at that commit. The native tool schema is copied from `tools/list`;
  capture/setup/oracle scripts are original HuGR-Lean code. No donor source code
  was copied into production or modified.
- Inspected exact source paths: `internal/tools/searchmessages/searchmessages.go`,
  `internal/domain/records/records.go`, `internal/tools/compareclusters/compareclusters.go`,
  `internal/domain/batch/batch.go`, `internal/tools/producemessage/producemessage.go`,
  `internal/tools/createtopic/createtopic.go`, `cmd/server/main.go`,
  `internal/domain/config/config.go`, `go.mod`, and `.goreleaser.yaml`.
- Kafka distribution: <https://downloads.apache.org/kafka/4.1.2/kafka_2.13-4.1.2.tgz>.
  Its SHA-512 matched the adjacent published `.sha512` file. All hashes, broker
  build ID, Java/Node/OS versions and configuration are in [environment.json](environment.json).
  Kafka's Apache-2.0 distribution remains a runtime dependency; no Kafka code is
  vendored here.

## Captured files and boundaries

- `native/producer-stdout.jsonl` is the exact stdout byte stream, including the
  initialization, tool listing, setup writes, four searches and a native grouped
  search. `native/client-stdin.jsonl` is the exact outgoing protocol stream.
  `native/producer-stderr.log` is the separate native log stream. Successful
  native shutdown was exit 0 without a signal.
- `native/*.response.json` contains the exact individual JSON-RPC stdout line,
  including its LF. Both `content` and `structuredContent` are retained.
- `native/{difference,identities,limited,no-gain}.text.json` extracts the native
  `content[0].text` string verbatim, without a new LF, formatting or normalization.
  Adjacent `.arguments.json` files are the actual request parameters, serialized
  for review. `search_messages.tool.json` is the live descriptor selected from
  the successful native `tools/list` response, formatted for review.
- `initial-connection-failure/` retains the first failed setup request, native
  initialization, response and stderr. The broker had been started in another
  isolated exec namespace, so every setup item reported connection refused and
  `applied` remained 0. The later successful capture ran both processes inside
  one exec namespace. This failed setup is evidence, not a successful search or
  a fifth utility case. The redundant full tool-list stdout from the failed
  attempt is not part of the corpus.
- The corpus is four finite independent calls. No result blocks or calls were
  joined. Every current Lean baseline is the actual existing after-hook replay
  with `mode: "lossless", automatic: true, raw: false`; this replay is separate
  from the integrator's installed-host proof.

[SHA256SUMS](SHA256SUMS) pins every data file. [corpus.json](corpus.json) fixes the
case order, questions and answers independently of any future reducer. Its
SHA-256 is `ff7d078a7fa190dad0532690414a48e841ae40440094fd73098d753dfe479c1f`.
The four native text files total **9,356 UTF-8 bytes**. These are byte measurements,
not tokenizer or model-utility results.

## Reproduction

Build Lean first with `npm ci --offline && npm run build`. Obtain and checksum the
pinned native producer and Kafka distribution. In one shell/exec namespace, start
[kafka-broker.sh](../../../../scripts/observed-output/kafka-broker.sh) with the
distribution directory and a new, empty state directory. Start it in the
background, wait for loopback port 19092, and run:

```sh
node scripts/observed-output/kafka-capture.mjs \
  /absolute/path/to/kafka-mcp \
  fixtures/observed-output/kafka/setup/kafka-mcp.yaml \
  /absolute/path/to/new-capture-directory
```

Stop that broker child after capture. The script refuses to replace its output
directory, and topic creation refuses existing topics. Use a fresh broker state
for each capture; no automatic retries or extra writes occur. A new capture has
new native timestamps and a new broker cluster ID. The tracked fixtures are
immutable observations, not an assertion that a new run has identical timestamps.

The runtime-only broker state used for these fixtures was
`/workspace/scratch/4a5060ca59f0/kafka-w0-runtime/capture-broker-state`. Its
`server.properties` can be restarted for installed-host qualification of the
same seeded data. That path and the setup's formatted cluster ID are environment
evidence; neither is inserted into `search_messages` output.
