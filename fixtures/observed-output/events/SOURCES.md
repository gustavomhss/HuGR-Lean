# Native events qualification sources

These are real tool results from two unmodified Chrome DevTools MCP producers
against an original disposable local traffic fixture. They are qualification
evidence for a held event/lifecycle objective, not synthetic producer output,
implemented reducers or model-utility trials. See
[the W0 decision](../../../docs/plans/observed-output/qualification/events.md).

## Provenance

| Producer | Exact source | License / preparation |
| --- | --- | --- |
| Released `chrome-devtools-mcp@1.15.0` | [ChromeDevTools/chrome-devtools-mcp](https://github.com/ChromeDevTools/chrome-devtools-mcp/tree/73a2583e5c78860e73e3ec23f30a75463643a307), commit `73a2583e5c78860e73e3ec23f30a75463643a307`, tag `chrome-devtools-mcp-v1.15.0`; pinned npm tarball | [Apache-2.0](https://github.com/ChromeDevTools/chrome-devtools-mcp/blob/73a2583e5c78860e73e3ec23f30a75463643a307/LICENSE). Unpacked and executed without changes. |
| WebSocket alternative | [johan-gorter/chrome-devtools-mcp](https://github.com/johan-gorter/chrome-devtools-mcp/tree/78148ee9603ece58103653fd4e39a3e95e748203), commit `78148ee9603ece58103653fd4e39a3e95e748203`, branch `feat/websocket-inspection`, package/server version 1.6.0 | [Apache-2.0](https://github.com/johan-gorter/chrome-devtools-mcp/blob/78148ee9603ece58103653fd4e39a3e95e748203/LICENSE). Original lockfile, `npm ci` and `npm run build`; producer sources unchanged. |

The alternative is the fork linked in
[upstream WebSocket feature request #1172](https://github.com/ChromeDevTools/chrome-devtools-mcp/issues/1172).
Only these two producers were investigated. The released producer's relevant
paths are `src/tools/network.ts`, `src/formatters/NetworkFormatter.ts`,
`src/collectors/PageCollector.ts` and `src/ToolHandler.ts`. The alternative's
paths are `src/WebSocketCollector.ts`, `src/tools/websockets.ts`,
`src/McpResponse.ts` and `src/ToolHandler.ts`. Exact source hashes are in
`manifest.json`. Donor source code was not copied into this package.

The traffic service and MCP byte recorder are original HuGR-Lean test scripts,
under the repository MIT license. They configure disposable local traffic and
record native results. They do not subscribe to CDP, implement an MCP producer
or insert a new result wrapper. The service uses the fork's already-installed
`ws` dependency to send WebSocket traffic; no package dependency was added here.

## Artifact boundaries

- `producer.stdin.jsonl`: exact UTF-8 JSON-RPC bytes sent to that producer.
- `producer.stdout.jsonl`: exact bytes read from stdout, including initialization,
  native tool inventory, setup calls, windows, failure control and final ping.
- `producer.stderr.txt`: exact captured diagnostic bytes, separate from stdout.
- `*.text-0.txt`: exact UTF-8 encoding of native result `content[0].text`, decoded
  from the corresponding response line. No trailing newline was added. The full
  original JSON escaping and packet metadata remain in the stdout transcript.
- `capture-metadata.json`: recorder receipts, argv, version/binary/script hashes,
  source SHA, native parameters and producer liveness facts. Receipt timestamps
  are recorder facts, not producer-declared event-window bounds.
- `hook-replay.json`: in-process replay through the existing conservative adapter
  at the recorded Lean base. It is explicitly not native OpenCode/model proof.
- `manifest.json` and `SHA256SUMS`: versions, decisions, selected response IDs,
  capture integrity and the unchanged-before/after-closure comparison.

All traffic used local loopback URLs and disposable payloads. Result text and
raw transcripts were not edited or redacted. Random port numbers, native IDs
and collector receipt times are retained. The producer was pinged successfully
after all windows and only then received stdin EOF for cleanup. EOF is not used
as a completeness, loss or lifecycle fact about captured traffic.

## Reproduction

Use Node 24.22.3, npm 11.19.1 and a compatible isolated Chromium executable.
The capture used `/tmp/chromium` 158.0.8127.0, whose SHA-256 is recorded in each
capture's metadata. `/usr/bin/chromium` in this environment was a wrapper with a
missing executable and was not used. No Docker service or user browser is
needed. The browser is used with its normal remote debugging interface by the
native producers; `--no-sandbox` is limited to the disposable capture process.

Prepare the exact producers in an operator-selected scratch directory. Substitute
absolute paths for the capitalized path placeholders below; they are not
environment-variable names.

```sh
git clone https://github.com/johan-gorter/chrome-devtools-mcp.git FORK_DIR
git -C FORK_DIR checkout --detach 78148ee9603ece58103653fd4e39a3e95e748203
```

From `FORK_DIR`:

```sh
PUPPETEER_SKIP_DOWNLOAD=true npm ci --no-audit --no-fund
npm run build
```

From a separate release directory:

```sh
npm pack chrome-devtools-mcp@1.15.0
tar -xzf chrome-devtools-mcp-1.15.0.tgz
```

Verify the tarball against the SHA-256 and npm integrity value in `manifest.json`.
From the HuGR-Lean checkout:

```sh
node scripts/observed-output/events-capture.mjs --producer=upstream --entry=RELEASE_DIR/package/out/Default/gen/src/bin/chrome-devtools-mcp.js --browser=CHROMIUM_PATH --ws-package-json=FORK_DIR/package.json --source-sha=73a2583e5c78860e73e3ec23f30a75463643a307 --out=NEW_CAPTURE_DIR/upstream
node scripts/observed-output/events-capture.mjs --producer=fork --entry=FORK_DIR/build/src/bin/chrome-devtools-mcp.js --browser=CHROMIUM_PATH --ws-package-json=FORK_DIR/package.json --source-sha=78148ee9603ece58103653fd4e39a3e95e748203 --out=NEW_CAPTURE_DIR/fork
```

The script writes fresh evidence rather than trying to reproduce random port or
clock bytes. Use a new output directory to retain the original evidence. It
does not start Lean or claim a fresh host/model consumer between windows.

For the checked-in captures, run from `fixtures/observed-output/events`:

```sh
sha256sum --check SHA256SUMS
cmp fork-78148ee/window-2-ws-order.text-0.txt fork-78148ee/window-3-ws-interrupted.text-0.txt
```

The equality check is a negative capability result: a message window alone
cannot distinguish the actual socket closure captured by the separate native
connection result. It is not evidence that no interruption occurred.
