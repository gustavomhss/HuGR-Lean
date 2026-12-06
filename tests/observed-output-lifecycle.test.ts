import assert from "node:assert/strict";
import test from "node:test";
// @ts-expect-error Developer-only native observation tooling.
import { BACKEND_SHUTDOWN_GRACE, execute, startNativeServer } from "../scripts/observed-output/utility-client.mjs";

const options = { cwd: process.cwd(), env: process.env };
const linux = { skip: process.platform !== "linux" };

test("owned backend can finish normal shutdown after the old 1500ms cutoff", linux, async () => {
  const source = `
    process.on('SIGTERM', () => {
      console.log('term-received');
      setTimeout(() => { console.log('final-evidence'); process.exit(0); }, 2000);
    });
    console.log('opencode server listening on http://127.0.0.1:43657');
    setInterval(() => {}, 1000);
  `;
  const backend = await startNativeServer(process.execPath, { ...options,
    deadline: performance.now() + 15000, argv: ["-e", source] });
  const receipt = await backend.close();
  assert.equal(receipt.exitCode, 0); assert.equal(receipt.signal, null);
  assert.equal(receipt.forced, false); assert.equal(receipt.timedOut, false);
  assert.equal(receipt.cleanupRequested, true);
  assert.equal(receipt.shutdownGraceMilliseconds, BACKEND_SHUTDOWN_GRACE);
  assert.match(receipt.stdout, /term-received\nfinal-evidence\n/);
  assert(Number.isFinite(Date.parse(receipt.terminationRequestedAt)));
  assert(receipt.elapsedMilliseconds - receipt.terminationRequestedElapsedMilliseconds >= 1900);
  assert.equal(receipt.forceRequestedAt, null);
});

test("a backend ignoring SIGTERM still exhausts its bounded grace and is forced", linux, async () => {
  const backend = await startNativeServer(process.execPath, { ...options,
    deadline: performance.now() + 15000, argv: ["-e", `
      process.on('SIGTERM', () => console.log('ignored-term'));
      console.log('opencode server listening on http://127.0.0.1:43658');
      setInterval(() => {}, 1000);
    `] });
  const receipt = await backend.close();
  assert.equal(receipt.forced, true); assert.equal(receipt.signal, "SIGKILL");
  assert.equal(receipt.exitCode, null); assert.equal(receipt.timedOut, false);
  assert.equal(receipt.shutdownGraceMilliseconds, BACKEND_SHUTDOWN_GRACE);
  assert(Date.parse(receipt.forceRequestedAt) - Date.parse(receipt.terminationRequestedAt) >= BACKEND_SHUTDOWN_GRACE - 50);
  assert.match(receipt.stdout, /ignored-term/);
});

test("other native children retain the original termination bound", linux, async () => {
  const stop = new AbortController();
  const receipt = await execute(process.execPath, ["-e", `
    process.on('SIGTERM', () => {});
    console.log('ready'); setInterval(() => {}, 1000);
  `], { ...options, signal: stop.signal, onStdout: () => stop.abort() });
  assert.equal(receipt.shutdownGraceMilliseconds, 1500);
  assert.equal(receipt.forced, true); assert.equal(receipt.signal, "SIGKILL");
});

test("invalid shutdown bounds are rejected before a child can be spawned", async () => {
  for (const shutdownGrace of [0, -1, 1.5, Number.NaN, Infinity, 30001]) {
    await assert.rejects(execute(process.execPath, ["-e", "throw Error('spawned')"],
      { ...options, shutdownGrace }), /shutdown grace/);
  }
});
