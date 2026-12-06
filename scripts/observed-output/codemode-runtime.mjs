// Research adapter: invokes the published official browser factory/executor without copying it.
// Donor: cloudflare/agents fdaa297333fd51877eedd91eca9d4590e7f3a990,
// packages/codemode/src/{browser-tool,iframe-executor,run-code}.ts; MIT, Cloudflare 2025.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { createCapturedCopyReader, HISTORICAL_READER, readCapturedCopyWire } from "./codemode-replay.mjs";
import { decodeReplayValue } from "./codemode-delivery.mjs";

const PINNED = Object.freeze({ "@cloudflare/codemode": "0.5.7", acorn: "8.17.0", esbuild: "0.28.2", playwright: "1.62.1" });
const sha256 = bytes => createHash("sha256").update(bytes).digest("hex");
const errorRecord = error => ({ name: error?.name ?? "Error", message: error?.message ?? String(error) });
const descriptorOf = ({ name, description, inputSchema, outputSchema }) => ({ name, description, inputSchema, outputSchema });
const hashPin = (actual, expected, label) => {
  assert(typeof expected === "string" && /^[0-9a-f]{64}$/.test(expected), label + " SHA256 pin is required");
  assert.equal(actual, expected, label + " SHA256 pin mismatch");
};

async function dependencies(dependenciesRoot, expectedRuntime) {
  assert.equal(typeof dependenciesRoot, "string", "An explicitly installed, reviewed dependenciesRoot is required");
  if (expectedRuntime !== undefined) assert(expectedRuntime && typeof expectedRuntime === "object" && !Array.isArray(expectedRuntime), "Invalid expectedRuntime");
  const root = resolve(dependenciesRoot), require = createRequire(join(root, "package.json")), versions = {};
  for (const [name, expected] of Object.entries(PINNED)) {
    const metadata = JSON.parse(await readFile(join(root, "node_modules", name, "package.json"), "utf8"));
    assert.equal(metadata.version, expected, "Unpinned research dependency: " + name);
    versions[name] = metadata.version;
  }
  const entry = require.resolve("@cloudflare/codemode/browser");
  const officialEntrySha256 = sha256(await readFile(entry));
  if (expectedRuntime !== undefined) {
    assert.deepEqual(versions, expectedRuntime.versions, "Research dependency versions pin mismatch");
    hashPin(sha256(await readFile(join(root, "package-lock.json"))), expectedRuntime.packageLockSHA256, "Package lock");
    hashPin(officialEntrySha256, expectedRuntime.officialEntrySha256, "Official entry");
  }
  const official = await import(pathToFileURL(entry).href);
  return { root, require, official, versions, officialEntrySha256 };
}

/** Pin omission is reserved for technical bootstrap descriptor discovery, never an execution. */
export async function describeCodeMode({ dependenciesRoot, expectedRuntime }) {
  const { official } = await dependencies(dependenciesRoot, expectedRuntime === undefined ? undefined : structuredClone(expectedRuntime));
  return descriptorOf(official.createBrowserCodeTool({ tools: [{ ...HISTORICAL_READER,
    execute: () => { throw new Error("Descriptor-only reader cannot execute"); },
  }], executor: new official.IframeSandboxExecutor() }));
}

async function bounded(promise, milliseconds) {
  let timer;
  try {
    return await Promise.race([
      promise.then(value => ({ value }), error => ({ error })),
      new Promise(resolve => { timer = setTimeout(() => resolve({ timedOut: true }), milliseconds); }),
    ]);
  } finally { clearTimeout(timer); }
}

/**
 * One fresh real Chromium, one original read-only receipt, arbitrary code through the official tool.
 * The Node wall watchdog covers launch/connect/setup/execution. The caller must also supervise the
 * whole process (including preparation and unresolved native shutdown); cleanupComplete is evidence,
 * never assumed. No browser installation, producer call, provider credential or oracle is supplied.
 */
export async function runCodeModeReplay({ dependenciesRoot, expectedRuntime, call, text, code, executablePath,
  executorTimeoutMilliseconds = 30000, wallTimeoutMilliseconds = 45000, shutdownGraceMilliseconds = 5000 }) {
  assert.equal(typeof code, "string");
  for (const value of [executorTimeoutMilliseconds, wallTimeoutMilliseconds, shutdownGraceMilliseconds])
    assert(Number.isSafeInteger(value) && value > 0 && value <= 300000, "Timeout must be an integer in 1..300000 ms");
  assert(executorTimeoutMilliseconds < wallTimeoutMilliseconds, "Wall timeout must allow the official timeout to settle");
  if (executablePath !== undefined) assert.equal(typeof executablePath, "string");
  const reader = createCapturedCopyReader({ call, text });
  assert(expectedRuntime && typeof expectedRuntime === "object" && !Array.isArray(expectedRuntime), "expectedRuntime is required for execution");
  const pins = structuredClone(expectedRuntime);
  assert.equal(typeof executablePath, "string", "A pinned executablePath is required for execution");
  assert(typeof pins.bundleSha256 === "string" && /^[0-9a-f]{64}$/.test(pins.bundleSha256), "Bundle SHA256 pin is required");
  assert(typeof pins.browserVersion === "string" && pins.browserVersion.length > 0, "Browser version pin is required");
  hashPin(sha256(await readFile(executablePath)), pins.browserExecutableSHA256, "Browser executable");
  const deps = await dependencies(dependenciesRoot, pins);
  const descriptor = descriptorOf(deps.official.createBrowserCodeTool({ tools: [{ ...HISTORICAL_READER,
    execute: () => { throw new Error("Node descriptor cannot execute"); },
  }], executor: new deps.official.IframeSandboxExecutor() }));
  const { build } = deps.require("esbuild");
  // Inline the exact shared module into a fixed virtual sourcefile: no checkout path enters bundle comments.
  const deliverySource = await readFile(new URL("./codemode-delivery.mjs", import.meta.url), "utf8");
  const bundle = await build({ absWorkingDir: deps.root, stdin: {
    contents: 'export { createBrowserCodeTool, IframeSandboxExecutor } from "@cloudflare/codemode/browser";\n' + deliverySource,
    resolveDir: deps.root, sourcefile: "official-codemode-entry.mjs", loader: "js",
  }, bundle: true, platform: "browser", format: "iife", globalName: "CodeModeReplay", write: false, logLevel: "silent" });
  assert.equal(bundle.outputFiles.length, 1);
  const script = bundle.outputFiles[0].text;
  const runtime = { versions: deps.versions, officialEntrySha256: deps.officialEntrySha256, bundleSha256: sha256(script), browserVersion: null };
  hashPin(runtime.bundleSha256, pins.bundleSha256, "Bundle");
  const { chromium } = deps.require("playwright");
  const lifecycle = { startedAt: new Date().toISOString(), finishedAt: null, wallTimedOut: false, iframeTimedOut: false,
    browserPid: null, launchPending: false, cleanupComplete: false, forcedKill: false, exitCode: null, signalCode: null,
    cleanupErrors: [], networkRequests: [], browserConsole: [], pageErrors: [] };
  let server, launchPromise, browserProcess, deadlineTimer, stopped = false, active = false;
  let observation = { officialExecution: null, output: null, error: null, toolCalls: null, resultPresence: null,
    programDeliveryError: null, retainedOfficialMetadata: null }, browserDeliveryWire = null;
  const checkActive = () => { if (stopped) throw Object.assign(new Error("Code Mode wall deadline reached"), { name: "CodeModeWallTimeout" }); };
  const adoptServer = value => {
    server = value; lifecycle.launchPending = false;
    browserProcess = server.process(); lifecycle.browserPid = browserProcess.pid ?? null;
    browserProcess.once("exit", (code, signal) => { lifecycle.exitCode = code; lifecycle.signalCode = signal; });
    if (stopped) {
      lifecycle.forcedKill = true;
      void server.kill().catch(error => lifecycle.cleanupErrors.push(errorRecord(error)));
    }
    return server;
  };
  const work = async () => {
    lifecycle.launchPending = true;
    // Only these ordinary process variables reach Chromium; no inherited API/provider environment.
    launchPromise = chromium.launchServer({ headless: true, host: "127.0.0.1", timeout: wallTimeoutMilliseconds,
      ...(executablePath === undefined ? {} : { executablePath }),
      env: { PATH: process.env.PATH ?? "/usr/bin:/bin", LANG: "C.UTF-8", LC_ALL: "C.UTF-8" },
    }).then(adoptServer, error => { lifecycle.launchPending = false; throw error; });
    await launchPromise; checkActive();
    const browser = await chromium.connect(server.wsEndpoint(), { timeout: wallTimeoutMilliseconds }); checkActive();
    runtime.browserVersion = browser.version();
    assert.equal(runtime.browserVersion, pins.browserVersion, "Browser version pin mismatch");
    const context = await browser.newContext({ serviceWorkers: "block", acceptDownloads: false }); checkActive();
    await context.route("**/*", async route => {
      lifecycle.networkRequests.push({ url: route.request().url(), method: route.request().method() });
      await route.abort("blockedbyclient");
    });
    await context.routeWebSocket("**/*", socket => {
      lifecycle.networkRequests.push({ url: socket.url(), method: "WEBSOCKET" }); socket.close({ code: 1008, reason: "Historical replay has no network access" });
    });
    const page = await context.newPage(); checkActive();
    page.on("console", message => lifecycle.browserConsole.push({ type: message.type(), text: message.text() }));
    page.on("pageerror", error => lifecycle.pageErrors.push(errorRecord(error)));
    await page.exposeBinding("__readCapturedCopy", (source, wire) => {
      if (source.page !== page || source.frame !== page.mainFrame()) return reader.reject("foreign_frame");
      if (!active) return reader.reject("outside_execution");
      return readCapturedCopyWire(reader, wire);
    });
    await page.setContent("<!doctype html><html><head><title>Historical Code Mode replay</title></head><body></body></html>");
    await page.addScriptTag({ content: script }); checkActive();
    const browserDescriptor = await page.evaluate(({ readerSpec, timeout }) => {
      const { createBrowserCodeTool, IframeSandboxExecutor, encodeReplayOutcome, encodeReplayArguments } = globalThis.CodeModeReplay;
      const actualExecutor = new IframeSandboxExecutor({ timeout });
      const toolCalls = []; let officialExecution = null;
      // Observe only messages from the actual live official iframe; the official dispatcher is unchanged.
      const audit = event => {
        if (event.data?.type !== "tool-call" || ![...document.querySelectorAll("iframe")].some(frame => frame.contentWindow === event.source)) return;
        const data = event.data;
        toolCalls.push({ id: data.id, provider: data.provider, name: data.name,
          positionalArguments: Array.isArray(data.args) ? data.args.length : null,
          expectedTool: data.provider === "codemode" && data.name === readerSpec.name && Array.isArray(data.args) && data.args.length === 1 });
      };
      const executor = { execute: async (...args) => {
        officialExecution = await actualExecutor.execute(...args);
        return officialExecution;
      } };
      const tool = createBrowserCodeTool({ tools: [{ ...readerSpec,
        execute: (...args) => globalThis.__readCapturedCopy(encodeReplayArguments(args)),
      }], executor });
      globalThis.__runOfficialCodeMode = async code => {
        let output = null, error = null;
        window.addEventListener("message", audit);
        try { output = await tool.execute({ code }); }
        catch (caught) { error = { name: caught?.name ?? "Error", message: caught?.message ?? String(caught) }; }
        finally { window.removeEventListener("message", audit); }
        const presence = value => value === null ? "unavailable" : !Object.hasOwn(value, "result") ? "absent" : value.result === undefined ? "undefined" : "present";
        return encodeReplayOutcome({ officialExecution, output, error, toolCalls,
          resultPresence: { officialExecution: presence(officialExecution), output: presence(output) } });
      };
      return { name: tool.name, description: tool.description, inputSchema: tool.inputSchema, outputSchema: tool.outputSchema };
    }, { readerSpec: HISTORICAL_READER, timeout: executorTimeoutMilliseconds });
    assert.deepEqual(browserDescriptor, descriptor, "Browser and Node must generate the same official descriptor"); checkActive();
    active = true;
    const completedWire = await page.evaluate(code => globalThis.__runOfficialCodeMode(code), code); checkActive();
    assert.equal(typeof completedWire, "string", "The browser must return an encoded wire string");
    observation = decodeReplayValue(JSON.parse(completedWire)); browserDeliveryWire = completedWire;
    active = false;
  };
  try {
    await Promise.race([work(), new Promise((_, reject) => {
      deadlineTimer = setTimeout(() => {
        stopped = true; active = false; lifecycle.wallTimedOut = true; reader.close("wall_deadline");
        reject(Object.assign(new Error("Code Mode wall deadline reached"), { name: "CodeModeWallTimeout" }));
      }, wallTimeoutMilliseconds);
    })]);
  } catch (error) { observation.error = errorRecord(error); }
  finally {
    clearTimeout(deadlineTimer); stopped = true; active = false; reader.close("execution_finished");
    // A launch that completes after the deadline is still owned and killed by adoptServer.
    if (lifecycle.launchPending) {
      const pending = await bounded(launchPromise, shutdownGraceMilliseconds);
      if (pending.timedOut) lifecycle.cleanupErrors.push({ name: "CleanupTimeout", message: "Browser launch remains unresolved" });
    }
    if (server) {
      const graceful = await bounded(server.close(), shutdownGraceMilliseconds);
      if (graceful.error) lifecycle.cleanupErrors.push(errorRecord(graceful.error));
      if (graceful.error || graceful.timedOut) {
        lifecycle.forcedKill = true;
        const forced = await bounded(server.kill(), shutdownGraceMilliseconds);
        if (forced.error) lifecycle.cleanupErrors.push(errorRecord(forced.error));
        if (forced.timedOut) lifecycle.cleanupErrors.push({ name: "CleanupTimeout", message: "Browser termination remains unresolved" });
      }
      lifecycle.exitCode = browserProcess.exitCode; lifecycle.signalCode = browserProcess.signalCode;
      lifecycle.cleanupComplete = lifecycle.exitCode !== null || lifecycle.signalCode !== null;
    } else lifecycle.cleanupComplete = false; // No acquired process handle means termination was not observed.
    lifecycle.finishedAt = new Date().toISOString();
  }
  lifecycle.iframeTimedOut = observation.officialExecution?.error === "Execution timed out";
  const snapshot = reader.snapshot();
  const policyViolation = snapshot.policyViolation || snapshot.acceptedReads !== 1 || lifecycle.networkRequests.length > 0 ||
    (observation.toolCalls !== null && (observation.toolCalls.length !== 1 || observation.toolCalls.some(call => !call.expectedTool)));
  return { runtime, descriptor, ...observation, browserDeliveryWire, reader: snapshot, policyViolation, lifecycle };
}
