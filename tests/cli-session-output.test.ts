import assert from "node:assert/strict";
import { once } from "node:events";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { RawStore } from "../src/raw/index.js";
import { SessionOutput } from "../src/cli/session-output.js";

type Capture = { name: string; command: string; output: string; expected?: string };
const captures = JSON.parse(readFileSync(new URL("../fixtures/bun-terminal/captures.json", import.meta.url), "utf8")) as Capture[];
const marker = (body: string) => `\x1b]777;hugr-lean;test-token;${body}\x07`;
const begin = (id: number, command: string, context = "") => marker(`begin;${id};${context};${command}`);
const end = (id: number, code = 0) => marker(`end;${id};${code}`);

async function render(input: string | Buffer, chunkSize: number, admitted?: () => boolean): Promise<Buffer> {
  const output = new SessionOutput("test-token", admitted);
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
    assert.deepEqual(await render(frame, 1, () => false), Buffer.from(output));
    assert.deepEqual(await render("native\r\n" + frame + "$ ", 1), Buffer.from("native\r\n" + expected + "$ "));
    assert.deepEqual(await render(begin(1, command) + output + end(1, 1), 47), Buffer.from(output));
    assert.deepEqual(await render(begin(1, command) + output + end(2), 47), Buffer.from(output));
    assert.deepEqual(await render(begin(1, command) + output, 47), Buffer.from(output));
  }
});

test("session replays the original before the next prompt on a failed readback", async t => {
  const { command, output } = captures.find(c => c.name === "test")!;
  let attempted: string | undefined;
  t.mock.method(RawStore.prototype, "putVerified", async (text: string) => {
    attempted = text;
    await new Promise(resolve => setImmediate(resolve));
    throw new Error("readback failed");
  });
  const frame = begin(1, command) + output + end(1) + "$ ";
  assert.deepEqual(await render(frame, frame.length * 4), Buffer.from(output + "$ "));
  assert.equal(attempted, output);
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

test("session preserves systemd context around a reduced Bash report", async () => {
  const { command, output, expected } = captures.find(capture => capture.name === "test")!;
  const job = "09127a94-6b82-4b88-9d43-c65b7113d644";
  const shell = "4ffcfe92-d613-4342-9cd2-40f2285e2384";
  const start = `\x1b]3008;start=${job};type=command;cwd=/test\\x3bworkspace\x1b\\`;
  const finish = `\x1b]3008;end=${job};exit=success\x1b\\\x1b]3008;start=${shell};type=shell;pid=10\x1b\\`;
  const frame = begin(1, command, job);
  assert.deepEqual(await render(frame + start + output + finish + end(1), 3),
    Buffer.from(start + expected + finish));
  assert.deepEqual(await render(frame + output + finish + end(1), 3), Buffer.from(expected + finish));
  const failed = finish.replace("exit=success", "exit=failure;status=1");
  assert.deepEqual(await render(frame + start + output + failed + end(1), 3),
    Buffer.from(start + output + failed));
  assert.deepEqual(await render(frame + start + output + end(1), 3), Buffer.from(start + output));
  assert.deepEqual(await render(begin(1, command) + output + finish + end(1), 3), Buffer.from(output + finish));
  assert.deepEqual(await render(begin(1, command, shell) + start + output + finish + end(1), 3),
    Buffer.from(start + output + finish));
});
