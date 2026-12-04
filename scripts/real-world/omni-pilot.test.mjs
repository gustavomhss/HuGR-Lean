import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer } from "node:net";
import { test } from "node:test";
import { runOwnedProcess } from "./owned-process.mjs";

const binaryCommand = [
  "-e", "const fs = require('node:fs'); fs.writeSync(1, Buffer.from([0, 255, 65])); fs.writeSync(2, Buffer.from([128, 0])); process.exit(7);",
];
const descendant = `
  const socket = require("node:net").connect(Number(process.argv[1]), "127.0.0.1");
  socket.on("data", (data) => socket.write(data));
  socket.on("end", () => socket.end());
  socket.setTimeout(15_000, () => socket.end());
`;
const leader = `
  const { spawn } = require("node:child_process");
  spawn(process.execPath, ["-e", process.argv[2], process.argv[1]], { stdio: ["ignore", "inherit", "inherit"] });
  setTimeout(() => {}, 15_000);
`;

function withDeadline(promise, message) {
  let timer;
  return Promise.race([promise, new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(message)), 5_000);
  })]).finally(() => clearTimeout(timer));
}

async function checkExecutor(omni) {
  process.env.HUGR_LEAN_WINDOWS_OMNI = omni ? "1" : "0";
  const stdout = [], stderr = [];
  const binary = await runOwnedProcess(process.execPath, binaryCommand, {
    timeout: 5_000, onStdout: (chunk) => stdout.push(chunk), onStderr: (chunk) => stderr.push(chunk),
  });
  assert.deepEqual(Buffer.concat(stdout), Buffer.from([0, 255, 65]));
  assert.deepEqual(Buffer.concat(stderr), Buffer.from([128, 0]));
  assert.equal(binary.code, 7);
  assert.equal(binary.timedOut, false);
  assert.deepEqual(binary.killErrors, []);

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
    const record = await runOwnedProcess(process.execPath, ["-e", leader, String(server.address().port), descendant], {
      timeout: 3_000,
    });
    assert.ok(socket, "descendant never connected");
    assert.equal(record.nativeSpawned, true);
    assert.equal(record.timedOut, true);
    if (omni) {
      assert.deepEqual(record.killErrors, []);
      assert.equal(record.nativeExitObserved, true);
      await withDeadline(closed, "Omni returned while the descendant still held its connection");
    } else {
      assert.match(record.killErrors[0], /^SETUP_TREE_CLEANUP_UNSUPPORTED:/);
      const echoed = once(socket, "data");
      socket.write("still alive");
      const [data] = await withDeadline(echoed, "legacy descendant did not answer after timeout");
      assert.equal(data.toString(), "still alive");
    }
  } finally {
    socket?.end();
    await new Promise((resolve) => server.close(resolve));
  }
}

test("Lean Windows setup preserves bytes and Omni cleans the full tree on timeout", {
  skip: process.platform !== "win32", timeout: 36_000,
}, async () => {
  const previous = process.env.HUGR_LEAN_WINDOWS_OMNI;
  try {
    await checkExecutor(false);
    await checkExecutor(true);
  } finally {
    if (previous === undefined) delete process.env.HUGR_LEAN_WINDOWS_OMNI;
    else process.env.HUGR_LEAN_WINDOWS_OMNI = previous;
  }
});
