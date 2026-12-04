import assert from "node:assert/strict";
import { once } from "node:events";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { isolatedEnv, setupRunner } from "./setup.mjs";

const binaryCommand = [
  "-e", `const fs = require("node:fs");
  if (process.env.LEAN_PILOT_MARKER !== "present" || process.env.LEAN_PILOT_AMBIENT) process.exit(8);
  fs.writeFileSync("cwd-marker", "working directory");
  fs.writeSync(1, Buffer.from([0, 255, 65])); fs.writeSync(2, Buffer.from([128, 0])); process.exit(7);`,
];
const descendant = `
  const socket = require("node:net").connect(Number(process.argv[1]), "127.0.0.1");
  socket.on("data", (data) => socket.write(data));
  socket.on("end", () => socket.end());
  socket.setTimeout(25_000, () => socket.end());
`;
const leader = `
  const { spawn } = require("node:child_process");
  // libuv already terminates its non-detached children when their parent exits.
  spawn(process.execPath, ["-e", process.argv[2], process.argv[1]], { detached: true, stdio: "ignore" }).unref();
  setTimeout(() => {}, 25_000);
`;

function withDeadline(promise, message) {
  let timer;
  return Promise.race([promise, new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(message)), 5_000);
  })]).finally(() => clearTimeout(timer));
}

async function failureRecord(invoke, message) {
  let record;
  await assert.rejects(invoke, (error) => {
    assert.match(error.message, message);
    record = error.record;
    return true;
  });
  assert.equal(record.state, "finished");
  return record;
}

async function checkExecutor(root, omni) {
  process.env.HUGR_LEAN_WINDOWS_OMNI = omni ? "1" : "0";
  const run = setupRunner(root, { ...isolatedEnv(root), LEAN_PILOT_MARKER: "present" });
  const binary = await failureRecord(() => run("binary", process.execPath, binaryCommand, {
    timeout: 5_000,
  }), /SETUP_FAILED: binary: exit=7/);
  assert.deepEqual(await readFile(binary.stdout), Buffer.from([0, 255, 65]));
  assert.deepEqual(await readFile(binary.stderr), Buffer.from([128, 0]));
  assert.equal(await readFile(path.join(root, "cwd-marker"), "utf8"), "working directory");
  assert.equal(binary.code, 7);
  assert.equal(binary.timedOut, false);
  assert.equal(binary.killErrors, undefined);

  const server = createServer();
  let socket, closed;
  server.once("connection", (connection) => {
    socket = connection;
    // Killing the descendant may close the connection with either FIN or RST.
    socket.on("error", () => {});
    closed = new Promise((resolve) => socket.once("close", resolve));
  });
  try {
    server.listen(0, "127.0.0.1");
    await once(server, "listening");
    const record = await failureRecord(() => run("timeout", process.execPath, [
      "-e", leader, String(server.address().port), descendant,
    ], { timeout: 5_000 }), /SETUP_FAILED: timeout: timeout/);
    assert.ok(socket, "descendant never connected");
    assert.equal(record.nativeSpawned, true);
    assert.equal(record.timedOut, true);
    if (omni) {
      assert.equal(record.killErrors, undefined);
      assert.equal(record.nativeExitObserved, true);
      await withDeadline(closed, "Omni returned while the descendant still held its connection");
    } else {
      assert.match(record.killErrors[0], /^SETUP_TREE_CLEANUP_UNSUPPORTED:/);
      const echoed = Promise.race([
        once(socket, "data"),
        closed.then(() => { throw new Error("legacy detached descendant closed before the probe"); }),
      ]);
      socket.write("?");
      const [data] = await withDeadline(echoed, "legacy descendant did not answer after timeout");
      assert.equal(data.toString(), "?");
    }
  } finally {
    socket?.end();
    await new Promise((resolve) => server.close(resolve));
  }
}

test("Lean Windows setup preserves bytes and Omni cleans the full tree on timeout", {
  skip: process.platform !== "win32", timeout: 45_000,
}, async () => {
  const previous = process.env.HUGR_LEAN_WINDOWS_OMNI;
  const previousAmbient = process.env.LEAN_PILOT_AMBIENT;
  const root = await mkdtemp(path.join(tmpdir(), "lean omni pilot "));
  try {
    process.env.LEAN_PILOT_AMBIENT = "must not enter the child";
    await checkExecutor(await mkdtemp(path.join(root, "baseline-")), false);
    await checkExecutor(await mkdtemp(path.join(root, "omni-")), true);
  } finally {
    if (previous === undefined) delete process.env.HUGR_LEAN_WINDOWS_OMNI;
    else process.env.HUGR_LEAN_WINDOWS_OMNI = previous;
    if (previousAmbient === undefined) delete process.env.LEAN_PILOT_AMBIENT;
    else process.env.LEAN_PILOT_AMBIENT = previousAmbient;
    await rm(root, { recursive: true });
  }
});
