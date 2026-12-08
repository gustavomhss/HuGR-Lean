import assert from "node:assert/strict";
import cp from "node:child_process";
import { EventEmitter } from "node:events";
import fs from "node:fs";
import { syncBuiltinESMExports } from "node:module";
import { Duplex, PassThrough } from "node:stream";
import { test } from "node:test";
import tty from "node:tty";
import { runForegroundTerminal } from "../src/cli/foreground-terminal.js";

// Exercise the production collector with independently scheduled stdout/fd3
// transports. No Ruby, real subprocess, native signal or terminal is required.
const original = "complete original document with every byte retained\n";
const nextTurn = () => new Promise<void>(resolve => setImmediate(resolve));
type Exit = { code: number | null; signal: NodeJS.Signals | null };
type Transport = {
  output: PassThrough;
  control: Duplex;
  send(line: string): void;
  deliver(options?: { message?: "done" | "late" | null; close?: boolean }): void;
  state: { starts: number; reductions: number; returned: boolean; delivered: boolean; handoffs: number };
};
type Scenario = {
  start(transport: Transport): void | Promise<void>;
  reduce?(transport: Transport): string | undefined | Promise<string | undefined>;
  beforeReady?: string[];
  replyMs?: number;
  nativeExit?: Exit;
};

async function scenario(options: Scenario) {
  const saved = { spawn: cp.spawn, spawnSync: cp.spawnSync, access: fs.accessSync, stat: fs.fstatSync, isatty: tty.isatty };
  const rows = Object.getOwnPropertyDescriptor(process.stdout, "rows");
  const columns = Object.getOwnPropertyDescriptor(process.stdout, "columns");
  const state = { starts: 0, reductions: 0, returned: false, delivered: false, handoffs: 0 };
  const nativeExit = options.nativeExit ?? { code: 0, signal: null };
  const output = new PassThrough(), frames: Buffer[] = [];
  let transport: Transport;
  let startFinished: () => void = () => {}, startFailed: (error: unknown) => void = () => {};
  const started = new Promise<void>((resolve, reject) => { startFinished = resolve; startFailed = reject; });
  const control = new Duplex({ read() {}, write(chunk: Buffer, _encoding, callback) {
    if (chunk.toString() === "start\n") {
      state.starts++;
      void Promise.resolve().then(() => options.start(transport)).then(startFinished, startFailed);
    }
    if (chunk.toString() === "handoff\n") state.handoffs++;
    callback();
  } });
  const reply = new Duplex({ read() {}, write(chunk: Buffer, _encoding, callback) {
    frames.push(Buffer.from(chunk)); callback();
  }, final(callback) {
    setImmediate(() => transport.deliver());
    callback();
  } });
  const broker = Object.assign(new EventEmitter(), {
    stdout: output, stdio: [null, output, null, control, null, reply], kill: () => true, unref: () => {},
  });
  transport = {
    output, control, state,
    send: line => { control.push(line + "\n"); },
    deliver({ message = "done", close = true } = {}) {
      if (state.delivered) return;
      state.delivered = true;
      if (message && !control.destroyed && !control.readableEnded) {
        const number = nativeExit.signal === "SIGTERM" ? 15 : nativeExit.signal === "SIGINT" ? 2 : "-";
        control.push(`${message} ${nativeExit.code ?? "-"} ${number}\n`);
      }
      if (close) broker.emit("close", 0, null);
    },
  };
  let timeout: NodeJS.Timeout | undefined;
  try {
    cp.spawnSync = (() => ({ status: 0, stdout: "100 100 R\n" })) as unknown as typeof cp.spawnSync;
    cp.spawn = (() => {
      process.nextTick(() => {
        for (const line of options.beforeReady ?? []) transport.send(line);
        transport.send("ready");
      });
      return broker;
    }) as unknown as typeof cp.spawn;
    fs.accessSync = () => {};
    fs.fstatSync = (() => ({ dev: 1n, ino: 1n, rdev: 1n })) as unknown as typeof fs.fstatSync;
    tty.isatty = () => true;
    Object.defineProperty(process.stdout, "rows", { value: 24, configurable: true });
    Object.defineProperty(process.stdout, "columns", { value: 80, configurable: true });
    syncBuiltinESMExports();
    const running = runForegroundTerminal("/controlled/native", [], {
      document: { maxBytes: 1024, idleMs: 500, replyMs: options.replyMs ?? 2000 },
      reduce(value) {
        state.reductions++;
        assert.equal(value, original);
        return options.reduce?.(transport) ?? "short\n";
      },
    }).then(value => { state.returned = true; return value; });
    const [outcome] = await Promise.race([
      Promise.all([running, started]),
      new Promise<never>((_, reject) => { timeout = setTimeout(() => reject(new Error("protocol did not finish")), 2500); }),
    ]);
    return { outcome, state, frame: Buffer.concat(frames) };
  } finally {
    clearTimeout(timeout);
    output.destroy(); control.destroy(); reply.destroy();
    broker.emit("close", 125, null);
    cp.spawn = saved.spawn; cp.spawnSync = saved.spawnSync;
    fs.accessSync = saved.access; fs.fstatSync = saved.stat; tty.isatty = saved.isatty;
    if (rows) Object.defineProperty(process.stdout, "rows", rows); else Reflect.deleteProperty(process.stdout, "rows");
    if (columns) Object.defineProperty(process.stdout, "columns", columns); else Reflect.deleteProperty(process.stdout, "columns");
    syncBuiltinESMExports();
  }
}

test("document protocol waits for native success across independent control/stdout scheduling", async t => {
  for (const signal of ["SIGINT", "SIGTERM"] as const) {
    await t.test(`${signal} during readback remains interrupted when the exit callback follows stdout EOF`, async () => {
      let acknowledged = false, premature = false;
      const result = await scenario({
        async start({ output, send, state }) {
          output.end(original);
          await nextTurn();
          premature = state.reductions !== 0 || state.returned;
          acknowledged = true;
          send("exited 0 -");
        },
        async reduce() {
          assert.equal(acknowledged, true);
          process.emit(signal);
          await nextTurn();
          return "short\n";
        },
      });
      assert.equal(premature, false, "stdout EOF alone must not enter save/readback");
      assert.deepEqual(result.outcome, { code: null, signal });
      assert.equal(result.state.reductions, 1);
      assert.equal(result.frame.length, 0);
      assert.equal(result.state.starts, 1);
      assert.equal(result.state.delivered, true);
    });
    await t.test(`${signal} handled before acknowledgement preserves explicit native exit 0`, async () => {
      const result = await scenario({ start({ output, send }) {
        process.emit(signal);
        send("exited 0 -");
        output.end(original);
      } });
      assert.deepEqual(result.outcome, { code: 0, signal: null });
      assert.equal(result.state.reductions, 0);
      assert.equal(result.frame.length, 0);
    });
    await t.test(`${signal} while waiting for the control callback cancels readback admission`, async () => {
      let premature = false;
      const result = await scenario({ async start({ output, send, state }) {
        output.end(original);
        await nextTurn();
        premature = state.reductions !== 0;
        process.emit(signal);
        send("exited 0 -");
      } });
      assert.equal(premature, false);
      assert.deepEqual(result.outcome, { code: 0, signal: null });
      assert.equal(result.state.reductions, 0);
      assert.equal(result.frame.length, 0);
    });
  }
  await t.test("a later post-acknowledgement signal remains distinct from an earlier handled signal", async () => {
    const result = await scenario({ start({ output, send }) {
      process.emit("SIGTERM");
      send("exited 0 -");
      process.emit("SIGINT");
      output.end(original);
    } });
    assert.deepEqual(result.outcome, { code: null, signal: "SIGINT" });
    assert.equal(result.state.reductions, 0);
    assert.equal(result.frame.length, 0);
  });
  await t.test("successful acknowledgement alone cannot finish before terminal delivery", async () => {
    let returnedBeforeOutput = false;
    const result = await scenario({ async start({ output, send, state }) {
      send("exited 0 -");
      await nextTurn();
      returnedBeforeOutput = state.returned;
      output.end(original);
    } });
    assert.equal(returnedBeforeOutput, false);
    assert.deepEqual(result.outcome, { code: 0, signal: null });
    assert.equal(result.state.delivered, true);
    assert.equal(result.state.reductions, 1);
    assert.equal(result.frame.readUInt32BE(0), Buffer.byteLength("short\n"));
    assert.equal(result.frame.subarray(4).toString(), "short\n");
  });
  await t.test("missing acknowledgement exhausts the bounded reply budget without starting a reducer", async () => {
    const result = await scenario({ replyMs: 1000, start({ output }) { output.end(original); } });
    assert.deepEqual(result.outcome, { code: 0, signal: null });
    assert.equal(result.state.reductions, 0);
    assert.equal(result.frame.length, 0);
    assert.equal(result.state.delivered, true);
  });
  for (const ending of ["close", "error", "done", "late", "broker-close"] as const) {
    await t.test(`${ending} before acknowledgement releases the reply without reduction`, async () => {
      const result = await scenario({ start({ output, control, deliver }) {
        output.end(original);
        if (ending === "close") control.push(null);
        else if (ending === "error") control.destroy(new Error("controlled transport failure"));
        else deliver({ message: ending === "broker-close" ? null : ending, close: ending !== "late" });
      } });
      assert.equal(result.state.reductions, 0);
      assert.equal(result.frame.length, 0);
      assert.equal(result.state.delivered, true);
      assert.equal(result.outcome?.code, ending === "done" || ending === "late" ? 0 : 125);
      if (ending === "late") assert.equal(result.state.handoffs, 1);
    });
  }
  for (const acknowledgement of ["exited 7 -", "exited - 15", "exited - -", "exited 256 -", "exited 0 15", "exited 0 - extra"]) {
    await t.test(`${acknowledgement} cannot authorize a replacement`, async () => {
      const result = await scenario({ replyMs: 1000, beforeReady: ["exited 0 -"], start({ output, send }) {
        send(acknowledgement);
        output.end(original);
      } });
      assert.equal(result.state.reductions, 0);
      assert.equal(result.frame.length, 0);
      assert.equal(result.state.starts, 1);
    });
  }
});
