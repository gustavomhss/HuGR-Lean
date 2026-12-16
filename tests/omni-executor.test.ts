import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { once } from "node:events";
import { existsSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test, type TestContext } from "node:test";
import { fileURLToPath } from "node:url";
import { bounded, ownershipChannel } from "./process-readiness.js";

const cli = fileURLToPath(new URL("../src/cli/index.ts", import.meta.url));
const loader = new URL("../node_modules/tsx/dist/loader.mjs", import.meta.url).href;

function sandbox(t: TestContext) {
  const cwd = realpathSync.native(mkdtempSync(join(tmpdir(), "lean omni ")));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const env = { ...process.env, HOME: cwd, USERPROFILE: cwd, XDG_CACHE_HOME: cwd,
    NODE_TEST_CONTEXT: undefined, NODE_OPTIONS: undefined, NO_COLOR: "1", FORCE_COLOR: undefined,
    HUGR_OMNI_ADDON: undefined, HUGR_OMNI_SUPERVISOR: undefined, HUGR_LEAN_RAW_TTL_HOURS: undefined };
  const invoke = (args: string[], extra: NodeJS.ProcessEnv = {}, input = "") => {
    const result = spawnSync(process.execPath, ["--import", loader, cli, ...args], {
      cwd, env: { ...env, ...extra }, input, timeout: 30_000, killSignal: "SIGKILL", maxBuffer: 24 * 1024 * 1024,
    });
    assert.ifError(result.error);
    return result;
  };
  const run = (args: string[], extra?: NodeJS.ProcessEnv, input?: string) =>
    invoke(["run", "--", ...args], extra, input);
  const read = (args: string[]) => {
    const result = invoke(args);
    assert.equal(result.status, 0, result.stderr.toString());
    assert.equal(result.stderr.length, 0);
    return result.stdout;
  };
  return { cwd, run, read, env };
}

test("run passes literal argv, cwd and environment once through the supervisor with closed stdin", t => {
  const { cwd, run } = sandbox(t);
  const args = ["a b", "", "--", "$HOME", "*", "a&b", "x;echo nope", 'a"b', "café 👋", "tail\\"];
  const probe = `
    const fs = require("node:fs");
    fs.appendFileSync("count", "x");
    console.log(JSON.stringify({ args: process.argv.slice(1), cwd: fs.realpathSync.native("."),
      marker: process.env.LEAN_PROBE, stdin: fs.readFileSync(0, "utf8"), parent: process.ppid }));
  `;
  const result = run([process.execPath, "-e", probe, "--", ...args], { LEAN_PROBE: "one + two" }, "not forwarded");
  assert.equal(result.status, 0, result.stderr.toString());
  assert.equal(result.stderr.length, 0);
  const { parent, ...facts } = JSON.parse(result.stdout.toString());
  assert.ok(Number.isInteger(parent) && parent > 0);
  assert.notEqual(parent, result.pid, "the launched program must be a child of the Omni supervisor");
  assert.deepEqual(facts, { args, cwd, marker: "one + two", stdin: "" });
  assert.equal(readFileSync(join(cwd, "count"), "utf8"), "x");
});

test("run preserves separate binary streams and failing status without replay", t => {
  const { cwd, run } = sandbox(t);
  const result = run([process.execPath, "-e", `
    require("node:fs").appendFileSync("count", "x");
    process.stdout.write(Buffer.from([255, 0, 13, 10]));
    process.stderr.write(Buffer.from([0, 128, 254]));
    process.exitCode = 37;
  `]);
  assert.equal(result.status, 37, result.stderr.toString());
  assert.deepEqual(result.stdout, Buffer.from([255, 0, 13, 10]));
  assert.deepEqual(result.stderr, Buffer.from([0, 128, 254]));
  assert.equal(readFileSync(join(cwd, "count"), "utf8"), "x");
});

test("run streams past both Lean and Omni capture budgets without losing a prefix or tail", t => {
  const { cwd, run } = sandbox(t);
  const size = 16 * 1024 * 1024 + 731;
  writeFileSync(join(cwd, "large.cjs"), `process.stdout.write(Buffer.alloc(${size}, "ab\\x00cd"))`);
  const result = run(["node", "large.cjs"]);
  assert.equal(result.status, 0, result.stderr.toString());
  assert.equal(result.stderr.length, 0);
  assert.equal(result.stdout.length, size);
  assert.ok(result.stdout.equals(Buffer.alloc(size, "ab\x00cd")));
});

test("run fails closed on missing program or native addon, without invoking a fallback", t => {
  const { cwd, run } = sandbox(t);
  const missing = run([join(cwd, "no such program")]);
  assert.equal(missing.status, 127, missing.stderr.toString());
  assert.equal(missing.stdout.length, 0);
  assert.ok(missing.stderr.length);
  const refused = run([process.execPath, "-e", "require('node:fs').writeFileSync('started', 'x')"],
    { HUGR_OMNI_ADDON: join(cwd, "absent.node") });
  assert.notEqual(refused.status, null);
  assert.notEqual(refused.status, 0);
  assert.equal(refused.stdout.length, 0);
  assert.match(refused.stderr.toString(), /absent\.node|hugr-omni/i);
  assert.equal(existsSync(join(cwd, "started")), false);
});

test("run preserves a child signal and final bytes on POSIX", { skip: process.platform === "win32" }, t => {
  const { run } = sandbox(t);
  const result = run([process.execPath, "-e",
    "require('node:fs').writeSync(1, 'final bytes'); process.kill(process.pid, 'SIGTERM')"]);
  assert.equal(result.status, null, result.stderr.toString());
  assert.equal(result.signal, "SIGTERM");
  assert.equal(result.stdout.toString(), "final bytes");
});

const progress = "✔ checkout (0.1ms)\r\n";
const footer = "ℹ tests 1\r\nℹ suites 0\r\nℹ pass 1\r\nℹ fail 0\r\nℹ cancelled 0\r\nℹ skipped 0\r\nℹ todo 0\r\nℹ duration_ms 1\r\n";
const report = ["node", "--test", "--test-reporter=spec", "orders.cjs"];

test("run reduces a real successful Node report only after saving its recoverable original", t => {
  const { cwd, run, read } = sandbox(t);
  writeFileSync(join(cwd, "orders.cjs"), `
    const test = require("node:test");
    for (let i = 1; i <= 12; i++) test("checkout order " + i, () => {});
  `);
  const result = run(report);
  assert.equal(result.status, 0, result.stderr.toString());
  assert.equal(result.stderr.length, 0);
  const entries = JSON.parse(read(["raw", "list"]).toString());
  assert.equal(entries.length, 1, result.stdout.toString());
  const original = read(["recall", entries[0].id]).toString();
  assert.match(original, /^✔ checkout order 1 /);
  assert.match(original, /✔ checkout order 12 /);
  assert.match(original, /ℹ tests 12\nℹ suites 0\nℹ pass 12\nℹ fail 0\n/);
  assert.equal(result.stdout.toString(), original.slice(original.indexOf("ℹ tests 12\n")));
});

test("run leaves a reducible report byte-exact on stderr, failure or unavailable recovery", t => {
  const { cwd, run, read } = sandbox(t);
  // Fix the producer's bytes independently of its exit status and stderr.
  // The preload acts only in the node --test child, never the Lean process.
  writeFileSync(join(cwd, "orders.cjs"), "throw Error('fixture preload missing')");
  writeFileSync(join(cwd, "report.cjs"), `
    if (process.execArgv.includes("--test")) {
      const fs = require("node:fs");
      fs.writeSync(1, ${JSON.stringify(progress + footer)});
      if (process.env.DIAGNOSTIC) fs.writeSync(2, "late warning");
      process.exit(Number(process.env.RESULT));
    }
  `);
  const fixture = { NODE_OPTIONS: "--require=./report.cjs" };
  for (const [status, diagnostics, ttl] of [[0, "late warning", "24"], [7, "", "24"], [0, "", "oops"]] as const) {
    const result = run(report, { ...fixture, RESULT: String(status), DIAGNOSTIC: diagnostics, HUGR_LEAN_RAW_TTL_HOURS: ttl });
    assert.equal(result.status, status, result.stderr.toString());
    assert.equal(result.stderr.toString(), diagnostics);
    assert.deepEqual(result.stdout, Buffer.from(progress + footer));
  }
  assert.equal(read(["raw", "list"]).toString(), "[]\n");
  const control = run(report, { ...fixture, RESULT: "0" });
  assert.equal(control.status, 0, control.stderr.toString());
  assert.equal(control.stdout.toString(), footer);
  const entries = JSON.parse(read(["raw", "list"]).toString());
  assert.equal(entries.length, 1);
  assert.deepEqual(read(["recall", entries[0].id]), Buffer.from(progress + footer));
});

test("run drains an inherited late write and refuses reduction if a writer holds the pipe", t => {
  const { cwd, run, read } = sandbox(t);
  writeFileSync(join(cwd, "orders.cjs"), "throw Error('fixture preload missing')");
  // Await the ready marker before allowing the test runner to start.
  writeFileSync(join(cwd, "root.mjs"), `
    import { spawn } from "node:child_process";
    import { once } from "node:events";
    import { writeSync } from "node:fs";
    if (process.execArgv.includes("--test")) {
      const writer = spawn(process.execPath, ["writer.cjs", String(process.pid)],
        { stdio: ["ignore", "inherit", "inherit", "ipc"] });
      const [message] = await once(writer, "message");
      if (message !== "ready") process.exit(90);
      writeSync(1, ${JSON.stringify(progress + footer)});
      process.exit(0);
    }
  `);
  // Synchronize on IPC close and actual root exit. In the held case only
  // supervisor teardown should close the inherited descriptors.
  writeFileSync(join(cwd, "writer.cjs"), `
    const fs = require("node:fs");
    const root = Number(process.argv[2]);
    setTimeout(() => { fs.writeSync(2, "writer exceeded deadline"); process.exit(91); }, 10000);
    process.once("disconnect", function afterRoot() {
      try { process.kill(root, 0); } catch (error) {
        if (error.code !== "ESRCH") throw error;
        fs.writeFileSync(process.env.WRITER_MODE, "root exited");
        if (process.env.WRITER_MODE === "late") {
          fs.writeSync(1, "late bytes");
          process.exit(0);
        }
        return;
      }
      setImmediate(afterRoot);
    });
    process.send("ready");
  `);
  for (const mode of ["late", "held"]) {
    const result = run(report, { NODE_OPTIONS: "--import=./root.mjs", WRITER_MODE: mode });
    assert.equal(result.status, 0, result.stderr.toString());
    assert.equal(result.stderr.length, 0, result.stderr.toString());
    assert.equal(readFileSync(join(cwd, mode), "utf8"), "root exited");
    assert.deepEqual(result.stdout, Buffer.from(progress + footer + (mode === "late" ? "late bytes" : "")));
  }
  assert.equal(read(["raw", "list"]).toString(), "[]\n");
});

test("SIGTERM to the wrapper stops its live tree and preserves preceding output",
  { skip: process.platform === "win32", timeout: 35_000 }, async t => {
    const { cwd, env } = sandbox(t);
    const peer = await ownershipChannel();
    writeFileSync(join(cwd, "peer.cjs"), peer.source);
    writeFileSync(join(cwd, "root.cjs"), `
      require("node:fs").writeSync(1, "before cancellation");
      require("node:child_process").spawn(process.execPath, ["peer.cjs"], { stdio: "inherit" });
    `);
    const wrapper = spawn(process.execPath, ["--import", loader, cli, "run", "--", "node", "root.cjs"],
      { cwd, env, stdio: ["ignore", "pipe", "pipe"], timeout: 20_000, killSignal: "SIGKILL" });
    const stdout: Buffer[] = [], stderr: Buffer[] = [];
    wrapper.stdout.on("data", (chunk: Buffer) => stdout.push(chunk));
    wrapper.stderr.on("data", (chunk: Buffer) => stderr.push(chunk));
    const closed = once(wrapper, "close");
    try {
      await peer.ping();
      assert.ok(wrapper.kill("SIGTERM"));
      assert.deepEqual(await bounded(closed, "wrapper ignored SIGTERM"), [null, "SIGTERM"], Buffer.concat(stderr).toString());
      await peer.closed();
      assert.equal(Buffer.concat(stdout).toString(), "before cancellation");
      assert.equal(Buffer.concat(stderr).length, 0);
    } finally {
      if (wrapper.exitCode === null && wrapper.signalCode === null) wrapper.kill("SIGKILL");
      await peer.stop();
    }
  });

test("time spent waiting for a slow Lean output consumer cannot exhaust the post-root drain window", t => {
  const { cwd, env } = sandbox(t);
  // Require this preload in Lean alone. Forward the first byte immediately
  // but hold its completion callback until the descendant has written its tail.
  writeFileSync(join(cwd, "consumer.cjs"), `
    const fs = require("node:fs");
    const write = process.stdout.write.bind(process.stdout);
    process.stdout.write = (...args) => {
      if (Buffer.from(args[0]).toString() !== "H") return write(...args);
      process.stdout.write = write;
      const done = args.pop();
      if (typeof done !== "function") throw Error("missing consumer callback");
      return write(...args, error => {
        if (error) return done(error);
        const port = Number(fs.readFileSync("writer.port", "utf8"));
        const socket = require("node:net").connect(port, "127.0.0.1");
        const deadline = setTimeout(() => { throw Error("missing late writer acknowledgement"); }, 10000);
        socket.once("data", marker => {
          if (marker.toString() !== "R") throw Error("missing root exit");
          socket.once("data", ack => {
            if (ack.toString() !== "W") throw Error("tail not written");
            clearTimeout(deadline);
            socket.end();
            done();
          });
          // Both root exit and callback retention are established. This is
          // the test stimulus, longer than the one-second writer grace.
          setTimeout(() => socket.write("G"), 1500);
        });
      });
    };
  `);
  writeFileSync(join(cwd, "root.cjs"), `
    const writer = require("node:child_process").spawn(process.execPath, ["writer.cjs", String(process.pid)],
      { stdio: ["ignore", "inherit", "inherit", "ipc"] });
    writer.once("message", message => {
      if (message !== "ready") process.exit(90);
      require("node:fs").writeSync(1, "H");
      process.exit(0);
    });
  `);
  writeFileSync(join(cwd, "writer.cjs"), `
    const fs = require("node:fs");
    const server = require("node:net").createServer();
    const deadline = setTimeout(() => { throw Error("consumer failed to resume"); }, 10000);
    const root = Number(process.argv[2]);
    const disconnected = new Promise(resolve => process.once("disconnect", resolve));
    server.once("connection", socket => {
      server.close();
      socket.once("data", marker => {
        if (marker.toString() !== "G") throw Error("missing consumer release");
        fs.writeSync(1, Buffer.from([0, 255, 13, 10]));
        socket.end("W");
        clearTimeout(deadline);
      });
      disconnected.then(function afterRoot() {
        try { process.kill(root, 0); } catch (error) {
          if (error.code !== "ESRCH") throw error;
          socket.write("R");
          return;
        }
        setImmediate(afterRoot);
      });
    });
    server.listen(0, "127.0.0.1", () => {
      fs.writeFileSync("writer.port", String(server.address().port));
      process.send("ready");
    });
  `);
  // The last argument deliberately rules out literal command recognition,
  // so even the single-byte prefix reaches the streaming consumer immediately.
  const result = spawnSync(process.execPath, ["--require", "./consumer.cjs", "--import", loader, cli,
    "run", "--", "node", "root.cjs", "stream me"],
    { cwd, env, timeout: 25_000, killSignal: "SIGKILL" });
  assert.ifError(result.error);
  assert.equal(result.status, 0, result.stderr.toString());
  assert.equal(result.stderr.length, 0, result.stderr.toString());
  assert.deepEqual(result.stdout, Buffer.from([72, 0, 255, 13, 10]));
});
