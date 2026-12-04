import assert from "node:assert/strict";
import { once } from "node:events";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { SessionOutput } from "../src/cli/session-output.js";

type Capture = { name: string; command: string; output: string; expected?: string };
const captures = JSON.parse(readFileSync(new URL("../fixtures/bun-terminal/captures.json", import.meta.url), "utf8")) as Capture[];
const marker = (body: string) => `\x1b]777;hugr-lean;test-token;${body}\x07`;
const begin = (id: number, command: string) => marker(`begin;${id};${command}`);
const end = (id: number, code = 0) => marker(`end;${id};${code}`);

async function render(input: string | Buffer, chunkSize: number): Promise<Buffer> {
  const output = new SessionOutput("test-token");
  const result: Buffer[] = [];
  output.on("data", (chunk: Buffer) => result.push(chunk));
  const done = once(output, "end");
  const bytes = Buffer.from(input);
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    output.write(bytes.subarray(offset, offset + chunkSize));
  }
  output.end();
  await done;
  return Buffer.concat(result);
}

test("session projects only complete Bun reports following their own successful status", async () => {
  for (const { command, output, expected } of captures.filter(capture => capture.expected)) {
    const frame = begin(1, command) + output + end(1);
    assert.deepEqual(await render("native\r\n" + frame + "$ ", 1), Buffer.from("native\r\n" + expected + "$ "));
    assert.deepEqual(await render(begin(1, command) + output + end(1, 1), 47), Buffer.from(output));
    assert.deepEqual(await render(begin(1, command) + output + end(2), 47), Buffer.from(output));
    assert.deepEqual(await render(begin(1, command) + output, 47), Buffer.from(output));
  }
});

test("session preserves opaque bytes, malformed controls and interleaved observations", async () => {
  const report = captures.find(capture => capture.name === "test")!;
  const bad = Buffer.from([0x80, 0x0a]);
  const malformed = marker("end;1;-1");
  const unrelated = marker("begin;*;bun test");
  const input = Buffer.concat([Buffer.from(begin(1, report.command) + report.output), bad, Buffer.from(end(1) + malformed + unrelated)]);
  assert.deepEqual(await render(input, 1), Buffer.concat([Buffer.from(report.output), bad, Buffer.from(malformed + unrelated)]));
  assert.deepEqual(await render(begin(1, report.command) + begin(2, report.command) + report.output + end(2), 1), Buffer.from(report.output));
  assert.deepEqual(await render("\x1b]777;hugr-lean;someone-else;end;1;0\x07", 1),
    Buffer.from("\x1b]777;hugr-lean;someone-else;end;1;0\x07"));
});

test("session forwards a default Zsh prompt sweep after the reduced report", async () => {
  const { command, output, expected } = captures.find(capture => capture.name === "test")!;
  const sweep = "\x1b[1m\x1b[7m%\x1b[27m\x1b[1m\x1b[0m" + " ".repeat(119) + "\r \r";
  assert.deepEqual(await render(begin(1, command) + output + sweep + end(1), 3), Buffer.from(expected + sweep));
});
