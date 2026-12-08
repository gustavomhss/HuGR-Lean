import assert from "node:assert/strict";
import { test } from "node:test";
import path from "node:path";
import { tmpdir } from "node:os";
import { spawn } from "node:child_process";
import { mkdir, mkdtemp, readFile, rm } from "node:fs/promises";
import { setTimeout as delay } from "node:timers/promises";
const proof = await import(new URL("../scripts/automatic-host-proof.mjs", import.meta.url).href);
const producer = await import(new URL("../scripts/automatic-proof-server.mjs", import.meta.url).href);
const boundary = await import(new URL("../scripts/opencode-boundary.mjs", import.meta.url).href);
const temporary = tmpdir();

async function assertProcessGone(pid: number, timeout = 2000): Promise<void> {
  const deadline = performance.now() + timeout;
  while (true) {
    try { process.kill(pid, 0); }
    catch (error) { if ((error as NodeJS.ErrnoException).code === "ESRCH") return; throw error; }
    const remaining = deadline - performance.now();
    if (remaining <= 0) break;
    await delay(Math.min(10, remaining));
  }
  assert.throws(() => process.kill(pid, 0), { code: "ESRCH" }, "Owned process or group still exists after the teardown deadline");
}

test("bounded process-exit observation rejects a live PID without terminating it", async () => {
  await assert.rejects(assertProcessGone(process.pid, 20), { code: "ERR_ASSERTION" });
  process.kill(process.pid, 0);
});

test("whole-case deadline bounds setup and refuses late process launch", async () => {
  const root = await mkdtemp(path.join(temporary, "automatic-deadline-test-")); let success = false;
  try {
    const control = path.join(root, "control"); await mkdir(control);
    const result = await proof.hostProcess(process.execPath, ["-e", 'console.log("OWNED_CONTROL")'], { cwd: root, timeout: 10000 }, control);
    assert.equal(result.stdout, "OWNED_CONTROL\n"); assert.ok(JSON.parse(await readFile(path.join(control, "process-start.json"), "utf8")).pid > 0);
    let finished = false;
    await assert.rejects(proof.caseDeadline(root, 30, async (signal: AbortSignal) => {
      await delay(100);
      try { await proof.hostProcess(process.execPath, ["-e", 'console.log("LATE_LAUNCH")'], { cwd: root, timeout: 10000, signal }, root); }
      finally { finished = true; }
    }), /Case deadline 30 ms/);
    const deadline = Date.now() + 10000; while (!finished && Date.now() < deadline) await delay(10);
    assert.equal(finished, true, "Aborted setup stayed pending");
    await assert.rejects(readFile(path.join(root, "process-start.json")), { code: "ENOENT" });
    assert.match(await readFile(path.join(root, "deadline.json"), "utf8"), /Case deadline/); success = true;
  } finally { if (success) await rm(root, { recursive: true, force: true }); else console.error(`Deadline test artifacts: ${root}`); }
});

test("SIGTERM records failure streams and kills only owned live host group",
  { skip: process.platform === "win32" ? "POSIX signal handlers and process groups; host proof runs on macOS/Linux" : false }, async () => {
  const root = await mkdtemp(path.join(temporary, "automatic-signal-test-")); let success = false, reaped = false, pid = 0;
  const moduleURL = new URL("../scripts/automatic-host-proof.mjs", import.meta.url).href;
  const childCode = 'console.log("OWNED_STDOUT"); console.error("OWNED_STDERR"); setInterval(()=>{},1000);';
  // A caller may exit as soon as caseDeadline settles; cleanup must already be complete.
  const script = `import {caseDeadline,hostProcess} from ${JSON.stringify(moduleURL)}; try { await caseDeadline(${JSON.stringify(root)}, 30000, signal => hostProcess(process.execPath, ["-e", ${JSON.stringify(childCode)}], {cwd:${JSON.stringify(root)},timeout:30000,signal}, ${JSON.stringify(root)})); } catch(e) { console.error(e.message); process.exit(process.exitCode); }`;
  const runner = spawn(process.execPath, ["--input-type=module", "-e", script], { detached: true, env: boundary.isolatedEnvironment(root), stdio: ["ignore", "pipe", "pipe"] });
  const unrelated = spawn(process.execPath, ["-e", 'process.on("message", () => process.send("UNRELATED_ALIVE"));'], { detached: true, env: boundary.isolatedEnvironment(root), stdio: ["ignore", "ignore", "ignore", "ipc"] });
  let unrelatedError: Error | undefined;
  const unrelatedExited = new Promise<void>((resolve) => {
    unrelated.once("close", () => resolve()); unrelated.on("error", (error) => { unrelatedError ??= error; });
  });
  let stderr = ""; runner.stderr.on("data", (chunk: Buffer) => { stderr += chunk; }); runner.stdout.resume();
  const exited = new Promise<number | null>((resolve, reject) => { runner.once("close", resolve); runner.once("error", reject); });
  const watchdog = setTimeout(() => runner.kill("SIGKILL"), 20000);
  try {
    const deadline = Date.now() + 12000; let ready = false;
    while (!ready && Date.now() < deadline) { try { ready = await readFile(path.join(root, "process-stdout"), "utf8") === "OWNED_STDOUT\n" && await readFile(path.join(root, "process-stderr"), "utf8") === "OWNED_STDERR\n"; } catch (e) { if ((e as NodeJS.ErrnoException).code !== "ENOENT") throw e; } if (!ready) await delay(10); }
    assert.equal(ready, true, "Owned process streams never became ready");
    const record = JSON.parse(await readFile(path.join(root, "process-start.json"), "utf8")); pid = record.pid;
    assert.deepEqual(record.args, ["-e", childCode]); assert.equal(record.binary, process.execPath); process.kill(pid, 0);
    runner.kill("SIGTERM"); assert.equal(await exited, 143, stderr);
    assert.match(stderr, /Harness received SIGTERM/);
    assert.throws(() => process.kill(pid, 0), { code: "ESRCH" }); reaped = true;
    await assertProcessGone(-pid);
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error("Unrelated process did not answer after owned-group teardown")), 2000);
      unrelated.once("message", (message) => {
        clearTimeout(timer);
        try { assert.equal(message, "UNRELATED_ALIVE"); resolve(); } catch (error) { reject(error); }
      });
      unrelated.send("check", (error) => { if (error) { clearTimeout(timer); reject(error); } });
    });
    const completion = JSON.parse(await readFile(path.join(root, "process.json"), "utf8"));
    assert.deepEqual({ pid: completion.pid, code: completion.code, signal: completion.signal,
      exitObserved: completion.exitObserved, closed: completion.closed, streamsComplete: completion.streamsComplete,
      terminationRequested: completion.terminationRequested, groupSignalSent: completion.groupSignalSent },
    { pid, code: null, signal: "SIGKILL", exitObserved: true, closed: true, streamsComplete: true,
      terminationRequested: true, groupSignalSent: true });
    assert.equal(await readFile(path.join(root, "process-stdout"), "utf8"), "OWNED_STDOUT\n");
    assert.equal(await readFile(path.join(root, "process-stderr"), "utf8"), "OWNED_STDERR\n"); success = true;
  } finally {
    clearTimeout(watchdog);
    try {
      if (pid && !reaped) { try { process.kill(-pid, "SIGKILL"); } catch (e) { if ((e as NodeJS.ErrnoException).code !== "ESRCH") throw e; } }
      if (runner.pid && runner.exitCode === null && runner.signalCode === null) { try { process.kill(-runner.pid, "SIGKILL"); } catch (e) { if ((e as NodeJS.ErrnoException).code !== "ESRCH") throw e; } }
    } finally {
      let closeTimer: NodeJS.Timeout | undefined;
      try {
        unrelated.kill("SIGKILL");
        await Promise.race([unrelatedExited, new Promise<never>((_, reject) => {
          closeTimer = setTimeout(() => reject(new Error("Unrelated process cleanup exceeded 2000 ms")), 2000);
        })]);
        if (unrelatedError) throw unrelatedError;
      } finally {
        clearTimeout(closeTimer); unrelated.unref(); if (unrelated.connected) unrelated.disconnect();
      }
    }
    if (success) await rm(root, { recursive: true, force: true }); else console.error(`Signal test artifacts: ${root}`);
  }
});

test("failed spawn closes its handles without inventing an observed child exit", async () => {
  const root = await mkdtemp(path.join(temporary, "automatic-spawn-error-test-"));
  try {
    await assert.rejects(proof.hostProcess(path.join(root, "does-not-exist"), [], { cwd: root, timeout: 5000 }, root),
      (error: unknown) => {
        assert.ok(error instanceof Error && "code" in error && error.code === "ENOENT");
        assert.ok("diagnostics" in error);
        const diagnostics = error.diagnostics as { closed: boolean; exitObserved: boolean; groupSignalSent: boolean };
        assert.equal(diagnostics.closed, true); assert.equal(diagnostics.exitObserved, false); assert.equal(diagnostics.groupSignalSent, false);
        return true;
      });
    const completion = JSON.parse(await readFile(path.join(root, "process.json"), "utf8"));
    assert.equal(completion.closed, true); assert.equal(completion.exitObserved, false);
    assert.equal(await readFile(path.join(root, "process-stdout"), "utf8"), "");
    assert.equal(await readFile(path.join(root, "process-stderr"), "utf8"), "");
  } finally { await rm(root, { recursive: true, force: true }); }
});

test("native view oracle reconstructs full paths and rejects changed prefix/order", () => {
  const before = { input: { tool: "glob", args: { path: "/owned" } }, output: { output: "/owned/a.txt\n/owned/b.txt" } };
  proof.assertNativePaths(before, "/owned/:\na.txt\nb.txt");
  assert.throws(() => proof.assertNativePaths(before, "/wrong/:\na.txt\nb.txt"), /absolute directory prefix/);
  assert.throws(() => proof.assertNativePaths(before, "/owned/:\nb.txt\na.txt"), /full paths\/order/);
});

test("directory oracle verifies actual display path/type/count and every exact entry", () => {
  const view = "<path>/owned</path>\n<type>directory</type>\na.txt\nsub/\n\n(2 entries)";
  const before = { input: { tool: "read", args: { filePath: "/owned" } }, output: { metadata: { display: { path: "/owned", type: "directory", totalEntries: 2, entries: ["a.txt", "sub/"] } } } };
  proof.assertNativePaths(before, view);
  for (const [changed, error] of [[view.replace("sub/\n", ""), /entries\/order/], [view.replace("directory", "file"), /changed type/], [view.replace("2 entries", "3 entries"), /changed count/], [view.replace("/owned", "/wrong"), /root path/]] as const) assert.throws(() => proof.assertNativePaths(before, changed), error);
});

test("snapshot oracle retains refs, indentation, complete payload and surrounding source", () => {
  const source = '### Page\n- URL: http://localhost/\n### Snapshot\n```yaml\n- main [ref=e1]\n  - button "[ref=e99] quoted" [ref=e2] [disabled]\n```\n### Events\nsource suffix\n';
  const view = '### Page\n- URL: http://localhost/\n### Snapshot\n```text\ne1 main \n  e2 button "[ref=e99] quoted"  [disabled]\n```\n### Events\nsource suffix\n';
  proof.assertSnapshot(source, view, "browser_browser_snapshot");
  for (const mutant of [view.replace("e2 button", "e3 button"), view.replace("  e2", "e2"), view.replace(" [disabled]", ""), view.replace("main \n", "main\n"), view.replace("source suffix", "lost"), view.replace("http://localhost/", "http://wrong/")]) assert.throws(() => proof.assertSnapshot(source, mutant, "browser_snapshot"), /Snapshot lost/);
  const cdp = '## Latest page snapshot\nuid=1_0 RootWebArea "source"\n  uid=1_1 button "Keep"\n';
  proof.assertSnapshot(cdp, cdp.replaceAll("uid=", ""), "devtools_take_snapshot");
  assert.throws(() => proof.assertSnapshot(cdp, cdp.replaceAll("uid=", "").replace('"Keep"', '"Lost"'), "take_snapshot"), /Snapshot lost/);
});

// Synthetic packets calibrate oracle teeth only; real host compatibility is executable proof.
test("next-model oracle rejects altered arguments, missing result and wrong IDs", () => {
  const call = { id: "native", type: "function", function: { name: "glob", arguments: '{"path":"/owned","pattern":"**/*"}' } };
  const body = { messages: [{ role: "assistant", tool_calls: [call] }, { role: "tool", tool_call_id: "native", content: "source" }] };
  assert.equal(proof.assertNextRequest(body, call).content, "source");
  const changed = structuredClone(body); changed.messages[0]!.tool_calls![0]!.function.arguments = '{"path":"/elsewhere"}';
  assert.throws(() => proof.assertNextRequest(changed, call), /changed arguments/);
  assert.throws(() => proof.assertNextRequest({ messages: [body.messages[0]] }, call), /missing unique result/);
  const wrong = structuredClone(body); wrong.messages[1]!.tool_call_id = "wrong";
  assert.throws(() => proof.assertNextRequest(wrong, call), /wrong call ID/);
});

test("preservation oracle detects metadata identity, refs, attachments and unknown data loss", async () => {
  const root = path.resolve("fixtures/automatic/host/inventory");
  const packet = await producer.packet(root, "attachments");
  const before = { input: { tool: "proof_inventory", args: { mode: "attachments" } }, output: packet };
  const after = { ...structuredClone(before), metadataSame: true, inputSame: true, untouchedBlocksSame: true };
  after.output.content[0].text = JSON.stringify(JSON.parse(packet.content[0].text));
  const joined = () => after.output.content.filter((b: { type: string }) => b.type === "text" || b.type === "resource").map((b: { text?: string; resource?: { text: string } }) => b.text ?? b.resource!.text).join("\n\n");
  proof.assertObservation(before, after, { content: joined() }, "json");
  assert.throws(() => proof.assertObservation(before, { ...after, metadataSame: false }, { content: joined() }, "json"), /metadata reference/);
  assert.throws(() => proof.assertObservation(before, { ...after, untouchedBlocksSame: false }, { content: joined() }, "json"), /attachment reference/);
  const lost = structuredClone(after); lost.output.content[1].resource.text = "lost source";
  assert.throws(() => proof.assertObservation(before, lost, { content: joined() }, "json"), /attachment source/);
  const value = JSON.parse(after.output.content[0].text); delete value.opaque.ref;
  const missingRef = structuredClone(after); missingRef.output.content[0].text = JSON.stringify(value);
  assert.throws(() => proof.assertObservation(before, missingRef, { content: missingRef.output.content.map((b: { text?: string; resource?: { text: string } }) => b.text ?? b.resource?.text).filter(Boolean).join("\n\n") }, "json"), /full source values\/refs/);
  assert.throws(() => proof.assertObservation(before, after, { content: joined() }, "preserved"), /Negative control changed output/);
});

test("JSON observation oracle checks every text block, not only the first", () => {
  const before = { input: { tool: "proof_inventory", args: {} }, output: { title: "", metadata: {}, content: [{ type: "text", text: '{ "a" : 1 }' }, { type: "text", text: '{ "b" : [ 1, 2 ] }' }] } };
  const view = (second: string) => ({ ...structuredClone(before), metadataSame: true, inputSame: true, untouchedBlocksSame: true,
    output: { ...structuredClone(before.output), content: [{ type: "text", text: '{"a":1}' }, { type: "text", text: second }] } });
  const content = (second: string) => `{"a":1}\n\n${second}`;
  proof.assertObservation(before, view('{"b":[1,2]}'), { content: content('{"b":[1,2]}') }, "json");
  assert.throws(() => proof.assertObservation(before, view('{"b":[1,3]}'), { content: content('{"b":[1,3]}') }, "json"), /JSON lost full source values\/refs/);
});
