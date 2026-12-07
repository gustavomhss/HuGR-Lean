#!/usr/bin/env node
/**
 * Real OpenCode shell-tool transport, with a loopback deterministic provider.
 * The provider requests the normal tool; it never executes or replaces its output.
 * Helpers reused from HuGR-Lean@4e0e8755857bfd28c5ff0d43704a90ff0cc1c14f,
 * scripts/automatic-host-proof.mjs and opencode-boundary.mjs (MIT).
 * This is installed transport evidence, not a new model-quality campaign.
 */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { access, mkdir, readFile, realpath, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { assertNextRequest, caseDeadline, createProvider, hostProcess } from "./automatic-host-proof.mjs";
import { copySdkDependencies, isolatedEnvironment } from "./opencode-boundary.mjs";

const VERSION = "1.18.17";
const SOURCE = "02546dfc2e4515a4f90aaf9ceb3890df2ac2b479";
const digest = value => createHash("sha256").update(value).digest("hex");
const json = async (file, value) => writeFile(file, JSON.stringify(value, null, 2) + "\n");

function localURL(value) {
  const url = new URL(value);
  assert.equal(url.protocol, "http:");
  assert.equal(url.hostname, "127.0.0.1");
  assert.ok(!url.username && !url.password && !url.search && !url.hash);
  return url.origin;
}

async function api(base, endpoint, body) {
  const response = await fetch(localURL(base) + endpoint, {
    method: body === undefined ? "GET" : "POST",
    ...(body === undefined ? {} : { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }),
    signal: AbortSignal.timeout(10000),
  });
  assert.equal(response.status, 200, `Local proof API failed: ${endpoint}`);
  return await response.json();
}

function configuredProvider(url) {
  return {
    model: "hugr-transport/boundary", small_model: "hugr-transport/boundary",
    enabled_providers: ["hugr-transport"], autoupdate: false, snapshot: false, share: "disabled",
    permission: { "*": "deny", bash: "allow" }, compaction: { auto: false }, lsp: false, formatter: false,
    agent: { title: { disable: true }, summary: { disable: true } }, plugin: [], mcp: {},
    provider: { "hugr-transport": {
      npm: "@ai-sdk/openai-compatible", options: { baseURL: url + "/v1", apiKey: "local-only" },
      models: { boundary: { tool_call: true, modalities: { input: ["text"], output: ["text"] },
        limit: { context: 128000, output: 4096 } } },
    } },
  };
}

async function hostCase(input, env, sample, modules, root) {
  assert.match(sample.id, /^[a-z0-9-]+$/u);
  assert.ok(["cart", "dispatch"].includes(sample.case));
  const command = `kubectl get pods -n ${sample.case} -l app=${sample.case} -o json`;
  assert.equal(sample.command, command, "Only the recorded literal native command is issued");
  const area = path.join(root, sample.id);
  await mkdir(area);
  const original = await readFile(sample.originalFile);
  const source = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(original);
  const view = modules.prototypeKubectlPodsJsonV2(source);
  assert.ok(view && view.pods.length >= 2 && view.outputBytes < original.length);
  assert.equal(modules.decodeKubectlPodsJsonV2(view.text), source);
  // These are the pinned host's defaults, not an override in its configuration.
  assert.ok(Buffer.byteLength(view.text) <= 50 * 1024 && view.text.split("\n").length <= 2000,
    "This observation does not fit the host's default complete-output boundary");
  await writeFile(path.join(area, "original.bin"), original);
  await writeFile(path.join(area, "expected-view.txt"), view.text);
  return await caseDeadline(area, 120000, async signal => {
    let provider;
    try {
      await rm(path.join(env.HOME, ".kube", "cache"), { recursive: true, force: true });
      await api(input.apiBaseURL, "/_proof/configure", { case: sample.case, mode: "success", hold: false });
      const toolArgs = { command, description: "Read the observed pod JSON once" };
      provider = await createProvider("bash", toolArgs, area, area);
      provider.call.id = `kubectl_transport_${sample.id}`;
      const config = configuredProvider(provider.url);
      assert.equal(config.shell, undefined, "The host must inherit the activated SHELL");
      assert.equal(config.tool_output, undefined, "Do not increase the host's clipping limits");
      const configFile = path.join(area, "opencode.json");
      await json(configFile, config);
      const hostEnv = { ...env, OPENCODE_CONFIG: configFile };
      const argv = ["--log-level", "INFO", "run", "--format", "json", "--model", "hugr-transport/boundary",
        "--title", "Native kubectl transport", "Execute the requested native shell tool once, then finish."];
      const execution = await hostProcess(input.opencode, argv,
        { cwd: area, env: hostEnv, timeout: 110000, signal, label: "opencode" }, area);
      assert.equal(execution.code, 0, execution.stderr);
      assert.equal(execution.signal, null);
      assert.deepEqual(provider.errors, []);
      assert.equal(provider.arrivals, 2, "Exactly one tool round trip must reach the local provider");
      assert.equal(provider.active, false);
      const bound = assertNextRequest(provider.requests[1], provider.call);
      assert.equal(bound.content, view.text, "The next host request must contain the complete installed view");
      const events = execution.stdout.split("\n").filter(row => row.startsWith("{")).map(row => JSON.parse(row));
      assert.equal(events.filter(event => event.type === "error").length, 0);
      const calls = events.filter(event => event.type === "tool_use");
      assert.equal(calls.length, 1, "The real host must execute exactly one tool");
      const tool = calls[0].part;
      assert.equal(tool.tool, "bash");
      assert.equal(tool.callID, provider.call.id);
      assert.equal(tool.state.status, "completed");
      assert.deepEqual(tool.state.input, toolArgs);
      assert.equal(tool.state.metadata.exit, 0);
      assert.equal(tool.state.metadata.truncated, false);
      assert.ok(!tool.state.time?.compacted);
      assert.equal(tool.state.output, bound.content, "Live completion and subsequent request must agree");
      const recovered = execFileSync(input.lean, ["recover", "kubectl-pods-json-v2"], {
        input: Buffer.from(bound.content), env: hostEnv, timeout: 15000, maxBuffer: 2 * 1024 * 1024,
        stdio: ["pipe", "pipe", "pipe"],
      });
      assert.deepEqual(recovered, original, "Installed recovery of model-bound bytes must be exact");
      await writeFile(path.join(area, "model-bound-view.txt"), bound.content);
      await writeFile(path.join(area, "recovered.bin"), recovered);
      const journal = await api(input.apiBaseURL, "/_proof/journal");
      await json(path.join(area, "api-journal.json"), journal);
      assert.ok(Array.isArray(journal.requests));
      const podPath = `/api/v1/namespaces/${sample.case}/pods`;
      assert.equal(journal.requests.filter(request => request.path === podPath).length, 1,
        "The host's tool must issue one PodList read");
      assert.ok(journal.requests.every(request => request.method === "GET" &&
        ["/api", "/apis", "/api/v1", podPath].includes(request.path)), "Unexpected feature API lookup");
      const receipt = { id: sample.id, status: "passed", command, toolCallID: tool.callID,
        hostTool: tool, originalBytes: original.length, originalSha256: digest(original),
        modelBoundBytes: Buffer.byteLength(bound.content), modelBoundSha256: digest(Buffer.from(bound.content)),
        recoveredSha256: digest(recovered), exactInstalledRecovery: true, completeNextHostRequest: true,
        localDeterministicProviderRequests: provider.arrivals, externalModelRequests: 0,
        defaultHostClippingUnchanged: true, pluginOrAdapter: false, shellOverride: false,
        modelQualityEvaluation: false };
      await json(path.join(area, "receipt.json"), receipt);
      return receipt;
    } catch (error) {
      await json(path.join(area, "failure.json"), { message: error.message, stack: error.stack,
        requests: provider?.arrivals, errors: provider?.errors });
      throw error;
    } finally { if (provider) await provider.close(); }
  });
}

export async function qualifyNativeHost(input) {
  assert.equal(input.schema, "hugr-lean/kubectl-native-host-input/1");
  assert.equal(input.onActivations, 1, "Reuse one existing activation; this script never activates again");
  assert.ok(Array.isArray(input.cases) && input.cases.length === 2);
  assert.deepEqual(input.cases.map(sample => sample.case).sort(), ["cart", "dispatch"]);
  for (const key of ["lean", "opencode", "dependencies", "output", "isolatedRoot"]) assert.ok(path.isAbsolute(input[key]));
  const root = await realpath(input.isolatedRoot);
  assert.notEqual(root, "/");
  const supplied = input.environment;
  const env = isolatedEnvironment(input.output);
  for (const key of ["HOME", "XDG_CONFIG_HOME", "XDG_DATA_HOME", "XDG_CACHE_HOME", "XDG_STATE_HOME"]) {
    assert.ok((await realpath(supplied[key])).startsWith(root + path.sep), `Non-isolated ${key}`);
    env[key] = supplied[key];
  }
  for (const key of ["PATH", "SHELL", "KUBECONFIG", "LANG", "LC_ALL", "TERM"]) {
    if (supplied[key] !== undefined) { assert.equal(typeof supplied[key], "string"); env[key] = supplied[key]; }
  }
  const global = path.join(env.XDG_CONFIG_HOME, "hugr-lean", "global");
  assert.equal(env.SHELL, path.join(global, "shell", "bash"), "Use the SHELL actually advertised by activation");
  await access(path.join(global, "enabled"));
  const native = JSON.parse(await readFile(path.join(global, "shell.json"), "utf8"));
  assert.equal(native.program, "bash");
  await mkdir(input.output, { recursive: false });
  env.OPENCODE_CONFIG_DIR = path.join(env.XDG_CONFIG_HOME, "opencode-transport");
  await mkdir(env.OPENCODE_CONFIG_DIR, { recursive: true });
  const sdk = JSON.parse(await readFile(path.join(input.dependencies, "node_modules/@opencode-ai/plugin/package.json"), "utf8"));
  assert.equal(sdk.version, VERSION);
  await copySdkDependencies(input.dependencies, env.OPENCODE_CONFIG_DIR);
  await json(path.join(input.output, "launch-environment.json"), env);
  const installed = await realpath(input.lean);
  const modules = await import(pathToFileURL(path.join(path.dirname(installed), "..", "profiles", "kubectl-pods-json-v2.js")).href);
  const report = { schema: "hugr-lean/kubectl-native-host-transport/1", status: "running",
    candidateSha: input.candidateSha, hostVersion: VERSION, hostSource: SOURCE,
    hostBinarySha256: digest(await readFile(input.opencode)), installedCliSha256: digest(await readFile(installed)),
    onActivations: 1, environmentSource: input.environmentSource, cases: [], externalModelRequests: 0,
    scope: "Real installed OpenCode normal bash tool to its subsequent model-bound request; loopback deterministic provider, no external inference or new accuracy measurement." };
  const save = () => json(path.join(input.output, "receipt.json"), report);
  await save();
  try {
    const version = await hostProcess(input.opencode, ["--version"],
      { cwd: input.output, env, timeout: 30000, label: "version" }, input.output);
    assert.equal(version.code, 0);
    assert.equal(version.stdout.trim(), VERSION);
    for (const sample of input.cases) report.cases.push(await hostCase(input, env, sample, modules, input.output));
    report.status = "passed";
    return report;
  } catch (error) { report.status = "failed"; report.failure = error.message; throw error; }
  finally { await save(); }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    assert.equal(process.argv.length, 3, "Usage: kubectl-native-host.mjs CONFIG_JSON");
    const result = await qualifyNativeHost(JSON.parse(await readFile(process.argv[2], "utf8")));
    console.log(JSON.stringify({ status: result.status, cases: result.cases.length, externalModelRequests: 0 }));
  } catch (error) { console.error(error.stack); process.exitCode = 1; }
}
