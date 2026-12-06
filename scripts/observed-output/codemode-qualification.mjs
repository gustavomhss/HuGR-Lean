#!/usr/bin/env node
// Deterministic technical proof only. Manual identity programs are never model-utility samples.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { runSupervisedReplay } from "./codemode-supervisor.mjs";
import { describeCodeMode } from "./codemode-runtime.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const INPUT = "fixtures/observed-output/codemode/inputs.json";
const INPUT_SHA = "25def239d391bcaa30c7260937949fbd9d0d222f61eed17a8fa556757c1b0935";
const SOURCE_TREE = "78ee9ba04ac329c27ca20937eb1373f949d84be1";
const hash = data => createHash("sha256").update(data).digest("hex"), json = value => JSON.stringify(value, null, 2) + "\n";
const git = (...args) => execFileSync("git", args, { cwd: ROOT, encoding: "utf8" }).trim();
const safe = file => { assert(typeof file === "string" && !file.startsWith("/") && !file.includes("\\") && file.split("/").every(x => x && x !== "." && x !== "..")); return file; };
async function inventory(root, prefix = "") {
  const files = [];
  for (const item of await readdir(join(root, prefix), { withFileTypes: true })) {
    const file = prefix + item.name;
    if (item.isDirectory()) files.push(...await inventory(root, file + "/"));
    else { assert(item.isFile(), "No special files in evidence"); const bytes = await readFile(join(root, file)); files.push({ file, bytes: bytes.length, sha256: hash(bytes) }); }
  }
  return files.sort((a, b) => a.file.localeCompare(b.file));
}
export async function loadFrozenReceipts() {
  const bytes = await readFile(join(ROOT, INPUT)); assert.equal(hash(bytes), INPUT_SHA, "Unreviewed source manifest");
  const manifest = JSON.parse(bytes);
  for (const item of [manifest.plan, manifest.runtimeLock, ...manifest.sourceFiles]) {
    const bytes = await readFile(join(ROOT, safe(item.file)));
    assert.equal(bytes.length, item.bytes, item.file); assert.equal(hash(bytes), item.sha256, item.file);
  }
  const entries = [];
  for (const item of manifest.cases) {
    const call = JSON.parse(await readFile(join(ROOT, safe(item.request)), "utf8"));
    const response = JSON.parse(await readFile(join(ROOT, safe(item.response)), "utf8"));
    const text = await readFile(join(ROOT, safe(item.text)), "utf8");
    assert.deepEqual(call, item.call); assert.equal(call.name, "copy_message");
    assert(!response.error); assert.equal(response.result.content.length, 1);
    assert.equal(response.result.content[0].type, "text"); assert.equal(response.result.content[0].text, text);
    assert.equal(Buffer.byteLength(text), item.textBytes); assert.equal(hash(text), item.textSHA256);
    entries.push({ ...item, call, text });
  }
  assert.equal(entries.length, 4); assert.equal(entries.reduce((n, e) => n + e.textBytes, 0), 43412);
  return { manifest, entries };
}
function programs(entries) {
  const proof = entries.map(entry => ({ id: entry.id, entry, expected: "identity",
    code: `async () => { const text = await codemode.read_captured_copy_result(${JSON.stringify(entry.call)}); console.log("captured-copy-roundtrip"); return text; }` }));
  const entry = entries[3], call = JSON.stringify(entry.call), read = `await codemode.read_captured_copy_result(${call})`;
  const changed = structuredClone(entry.call); changed.arguments.confirm = !changed.arguments.confirm;
  const cases = [
    ["changed-argument", `async () => await codemode.read_captured_copy_result(${JSON.stringify(changed)})`, "refusal"],
    ["extra-field", `async () => await codemode.read_captured_copy_result(${JSON.stringify({ ...entry.call, extra: true })})`, "refusal"],
    ["extra-proto-argument", `async () => { const call = JSON.parse(${JSON.stringify(call)}); Object.defineProperty(call, "__proto__", { value: { extra: true }, enumerable: true }); return await codemode.read_captured_copy_result(call); }`, "refusal"],
    ["changed-tool-name", `async () => await codemode.read_captured_copy_result(${JSON.stringify({ ...entry.call, name: "search_message" })})`, "refusal"],
    ["no-read", 'async () => ({ marker: "no-read" })', "no-read"],
    ["caught-second-read", `async () => { const text = ${read}; try { ${read}; } catch {} return text; }`, "caught-repeat"],
    ["unknown-tool", `async () => { ${read}; return await codemode.not_registered({}); }`, "unknown"],
    ["runtime-error", `async () => { ${read}; throw new Error("intentional-qualification-error"); }`, "runtime-error"],
    ["async-timeout", `async () => { ${read}; return await new Promise(() => {}); }`, "timeout"],
    ["delivery-roundtrip", `async () => { ${read}; const result = JSON.parse('{"__proto__":{"kept":true},"constructor":"literal"}'); result.values = [undefined, null, "undefined", -0, Infinity, NaN, 42n]; result.nested = { value: undefined }; return result; }`, "delivery-roundtrip"],
    ["delivery-undefined", `async () => { ${read}; console.log("undefined-return-log"); }`, "delivery-undefined"],
    ["delivery-map", `async () => { ${read}; console.log("map-rejection-log"); return new Map([["kept", 1]]); }`, "delivery-rejected"],
    ["delivery-sparse", `async () => { ${read}; return new Array(2); }`, "delivery-rejected"],
    ["delivery-limit", `async () => { ${read}; return "X".repeat(262144); }`, "delivery-rejected"],
    ["supervisor-preemption", `async () => { ${read}; while (true) {} }`, "preemption"],
  ];
  return [...proof, ...cases.map(([id, code, expected]) => ({ id, entry, code, expected }))];
}
function check(item, supervised, descriptor, expectedRuntime) {
  const { execution: result, process: processReceipt, transportError } = supervised;
  if (item.expected === "preemption") {
    assert.equal(result, null); assert(transportError); assert.equal(processReceipt.exitCode, 124);
    assert.equal(processReceipt.timedOut, true); assert.equal(processReceipt.forcedKill, true);
    assert.equal(processReceipt.cleanupComplete, true); assert.equal(processReceipt.remainingProcessGroupObserved, false);
    assert(processReceipt.elapsedMilliseconds <= processReceipt.capMilliseconds);
    const descendants = processReceipt.descendants; assert.equal(descendants.subreaper, true);
    assert.equal(descendants.workerReturnCode, -9); assert.deepEqual(descendants.remainingChildren, []);
    assert(descendants.descendantsBeforeCleanup.some(p => p.name.startsWith("chrome") && p.pgid !== processReceipt.pid), "Must actually kill a detached Chromium group");
    return;
  }
  assert.equal(transportError, null); assert.equal(processReceipt.exitCode, 0); assert.equal(processReceipt.timedOut, false);
  assert(processReceipt.elapsedMilliseconds <= processReceipt.capMilliseconds, "Whole process cap includes delivery and evidence parsing");
  assert.equal(processReceipt.forcedKill, false); assert.equal(processReceipt.cleanupComplete, true); assert(result);
  assert.deepEqual(result.descriptor, descriptor); assert.equal(result.runtime.browserVersion, "151.0.7922.34");
  if (expectedRuntime) assert.deepEqual(result.runtime, expectedRuntime);
  assert.equal(result.lifecycle.cleanupComplete, true); assert.equal(result.lifecycle.forcedKill, false);
  assert.equal(result.lifecycle.wallTimedOut, false); assert.equal(result.lifecycle.cleanupErrors.length, 0);
  assert.equal(result.lifecycle.networkRequests.length, 0); assert.equal(result.reader.closed, true);
  assert.equal(processReceipt.descendants.subreaper, true); assert.equal(processReceipt.descendants.workerReturnCode, 0);
  assert.deepEqual(processReceipt.descendants.remainingChildren, []); assert.deepEqual(processReceipt.descendants.killedPids, []);
  if (item.expected.startsWith("delivery")) {
    assert.equal(result.reader.acceptedReads, 1);
    if (item.expected === "delivery-rejected") { assert(result.programDeliveryError); assert.equal(result.output, null); return; }
    assert.equal(result.programDeliveryError, null); assert.equal(result.error, null); assert.equal(result.policyViolation, false);
    if (item.expected === "delivery-undefined") {
      assert.equal(result.output.result, undefined); assert.equal(result.resultPresence.output, "undefined");
      assert.deepEqual(result.output.logs, ["undefined-return-log"]);
    } else {
      const value = result.output.result; assert(Object.hasOwn(value, "__proto__")); assert.deepEqual(value.__proto__, { kept: true });
      assert.equal(value.constructor, "literal"); assert.deepEqual(value.values, [undefined, null, "undefined", -0, Infinity, NaN, 42n]);
      assert(Object.hasOwn(value.nested, "value")); assert.equal(value.nested.value, undefined);
    }
    return;
  }
  if (item.expected === "identity") {
    assert.equal(result.error, null); assert.equal(result.policyViolation, false); assert.equal(result.reader.acceptedReads, 1);
    assert.equal(result.output.result, item.entry.text); assert.equal(result.officialExecution.result, item.entry.text);
    assert.equal(hash(result.output.result), item.entry.textSHA256);
    assert.deepEqual(result.output.logs, ["captured-copy-roundtrip"]);
  } else if (item.expected === "refusal") {
    assert(result.error); assert.equal(result.reader.acceptedReads, 0); assert.equal(result.reader.policyViolation, true);
    assert.equal(result.policyViolation, true); assert.equal(result.reader.violations[0].reason, "original_call_mismatch");
  } else if (item.expected === "no-read") {
    assert.equal(result.error, null); assert.equal(result.reader.acceptedReads, 0); assert.equal(result.policyViolation, true);
  } else if (item.expected === "caught-repeat") {
    assert.equal(result.error, null); assert.equal(result.output.result, item.entry.text); assert.equal(result.reader.acceptedReads, 1);
    assert.equal(result.reader.policyViolation, true); assert.equal(result.policyViolation, true);
    assert.equal(result.reader.violations[0].reason, "repeated_read");
  } else if (item.expected === "unknown") {
    assert(result.error); assert.equal(result.reader.acceptedReads, 1); assert.equal(result.policyViolation, true);
    assert(result.toolCalls.some(call => !call.expectedTool));
  } else if (item.expected === "runtime-error") {
    assert.match(result.error.message, /intentional-qualification-error/); assert.equal(result.reader.acceptedReads, 1);
    assert.equal(result.policyViolation, false); assert.equal(result.lifecycle.iframeTimedOut, false);
  } else {
    assert.equal(item.expected, "timeout"); assert(result.error); assert.equal(result.reader.acceptedReads, 1);
    assert.equal(result.lifecycle.iframeTimedOut, true); assert.equal(result.policyViolation, false);
  }
}
export async function qualify({ dependenciesRoot, runtimeIdentity, browserRoot, out }) {
  dependenciesRoot = resolve(dependenciesRoot); out = resolve(out);
  const { manifest, entries } = await loadFrozenReceipts();
  const identity = JSON.parse(await readFile(runtimeIdentity, "utf8"));
  assert.equal(hash(await readFile(join(dependenciesRoot, "package-lock.json"))), manifest.runtimeLock.sha256);
  assert.equal(identity.packageLockSHA256, manifest.runtimeLock.sha256);
  for (const item of identity.packages) {
    const bytes = await readFile(join(dependenciesRoot, "node_modules", safe(item.name), "package.json"));
    assert.equal(hash(bytes), item.packageSHA256); assert.equal(JSON.parse(bytes).version, item.version);
  }
  assert.equal(identity.browserExecutableSHA256, "e11fc9ce65c96313476f7ee9844b6fb6a9220fb048693cfe9eee00acf4170a9f");
  const executablePath = join(resolve(browserRoot), safe(identity.browserExecutableRelative));
  assert.equal(hash(await readFile(executablePath)), identity.browserExecutableSHA256);
  assert.equal(execFileSync(executablePath, ["--version"], { encoding: "utf8", timeout: 5000 }).trim(), identity.browserVersion);
  assert.equal(git("rev-parse", "HEAD:src"), SOURCE_TREE);
  assert.equal(git("diff", "4d915bc60066dc8d6263b2a374050160d0b79b1c", "--", "src", "package.json", "package-lock.json"), "");
  assert.equal(git("diff", "--diff-filter=MDT", "--name-only", "4d915bc60066dc8d6263b2a374050160d0b79b1c", "HEAD"), "", "Existing production/history files must remain unchanged");
  const expectedRuntime = { versions: { "@cloudflare/codemode": "0.5.7", acorn: "8.17.0", esbuild: "0.28.2", playwright: "1.62.1" },
    officialEntrySha256: "c0ec9b8a28fa99bf517f3e9e73efa1347cddf749ee7b6948b4c9e7606f30e706",
    bundleSha256: "b43f13c7334df3bb327b26e0e4b26c4ec347a453e192406b3bf96515a16447a4",
    browserVersion: "151.0.7922.34", packageLockSHA256: identity.packageLockSHA256, browserExecutableSHA256: identity.browserExecutableSHA256 };
  const descriptor = await describeCodeMode({ dependenciesRoot, expectedRuntime });
  await mkdir(out, { recursive: false });
  await writeFile(join(out, "descriptor.json"), json(descriptor), { flag: "wx" });
  await writeFile(join(out, "input-manifest.json"), json(manifest), { flag: "wx" });
  await writeFile(join(out, "runtime-identity.json"), json(identity), { flag: "wx" });
  const outcomes = []; let observedRuntime;
  for (const item of programs(entries)) {
    const supervised = await runSupervisedReplay({ dependenciesRoot, executablePath, expectedRuntime, call: item.entry.call, text: item.entry.text,
      code: item.code, executorTimeoutMilliseconds: item.expected === "timeout" ? 100 : 30000,
      wallTimeoutMilliseconds: 35000, shutdownGraceMilliseconds: 5000,
      processTimeoutMilliseconds: item.expected === "preemption" ? 4000 : 45000, out: join(out, item.id) });
    let failure = null;
    try { check(item, supervised, descriptor, observedRuntime); }
    catch (error) { failure = { name: error.name, message: error.message }; }
    observedRuntime ??= supervised.execution?.runtime;
    const outcome = { id: item.id, expected: item.expected, passed: failure === null, failure, source: item.entry.id,
      sourceTextSHA256: item.entry.textSHA256, returnedTextSHA256: typeof supervised.execution?.output?.result === "string" ? hash(supervised.execution.output.result) : null,
      process: supervised.process, error: supervised.execution?.error ?? null, reader: supervised.execution?.reader ?? null,
      replayContractViolation: supervised.execution?.policyViolation ?? null, lifecycle: supervised.execution?.lifecycle ?? null };
    outcomes.push(outcome); console.log(JSON.stringify({ id: item.id, passed: outcome.passed, failure }));
  }
  const builtFiles = (await inventory(join(ROOT, "dist"))).filter(item => item.file.endsWith(".js")).map(({ file, sha256 }) => ({ file, sha256 }));
  const report = { phase: "official-codemode-completed-receipt-qualification-v1", status: outcomes.every(x => x.passed) ? "qualified" : "failed",
    modelRequests: 0, kafkaProducerCalls: 0, manualProgramsOnly: true, head: git("rev-parse", "HEAD"), sourceTree: SOURCE_TREE,
    node: process.version, platform: process.platform, inputManifestSHA256: INPUT_SHA, descriptorSHA256: hash(json(descriptor)),
    runtime: observedRuntime ?? null, browser: identity, builtFiles, treeSHA256: hash(json(builtFiles)), outcomes,
    fourCompleteRoundTrips: outcomes.filter(x => x.expected === "identity" && x.passed).length,
    negativeControlsPassed: outcomes.filter(x => !["identity", "preemption"].includes(x.expected) && !x.expected.startsWith("delivery") && x.passed).length,
    deliveryControlsPassed: outcomes.filter(x => x.expected.startsWith("delivery") && x.passed).length,
    externalPreemptionPassed: outcomes.filter(x => x.expected === "preemption" && x.passed).length };
  await writeFile(join(out, "report.json"), json(report), { flag: "wx" });
  const files = await inventory(out); await writeFile(join(out, "index.json"), json({ files }), { flag: "wx" });
  assert.equal(report.status, "qualified", "Qualification failed; retained all results"); return report;
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { values } = parseArgs({ options: { "dependencies-root": { type: "string" }, "runtime-identity": { type: "string" },
    "browser-root": { type: "string" }, out: { type: "string" } } });
  await qualify({ dependenciesRoot: values["dependencies-root"], runtimeIdentity: values["runtime-identity"],
    browserRoot: values["browser-root"] ?? process.env.PLAYWRIGHT_BROWSERS_PATH, out: values.out });
}
