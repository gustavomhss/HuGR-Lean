import assert from "node:assert/strict";
import test from "node:test";
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
// @ts-expect-error Prospective research helpers do not ship declarations.
import { executeStudy, campaignSummary, terminalEvidence, stoppedRows, main } from "../scripts/observed-output/contract-p13/runner.mjs";
// @ts-expect-error Prospective research helpers do not ship declarations.
import { CAMPAIGN_ID, INPUT_BUNDLE, P13_POLICY, SOURCE_FILES, SYNTHETIC_ANSWER, hash, json, selectedSlots, gatewayConfig, nativeEnvironment, requireNeutralDirectory, prospectiveEvidence, validateEndpointFiles, currentNetworkReceipt, currentNativeInstallation, CURRENT_INSTALLATION_FILE } from "../scripts/observed-output/contract-p13/plan.mjs";
// @ts-expect-error Prospective research helpers do not ship declarations.
import { validateAdmissionClaims, validateAuthorization, validateCurrentInstallationEvidence } from "../scripts/observed-output/contract-p13/admission.mjs";
// @ts-expect-error Prospective research helpers do not ship declarations.
import { captureCurrentNetwork } from "../scripts/observed-output/contract-p13/native-run.mjs";
// @ts-expect-error Research helpers do not ship declarations.
import { observationStatus } from "../scripts/observed-output/contract-v11/accounting.mjs";
// @ts-expect-error Research-only validators do not ship declarations. Import starts no installation or native process.
import { INSTALL_CAP, NPM_CI_ARGUMENTS } from "../scripts/observed-output/codemode-native-dependencies-install.mjs";
// @ts-expect-error Research-only dependency specification does not ship declarations.
import { NATIVE_DEPENDENCIES_SPEC } from "../scripts/observed-output/utility-client-dependencies.mjs";
import { observed, plan, type Data } from "./contract-v11-fixtures.js";

const timestamp = "2026-12-06T21:40:00.000Z";
function completeObservation(id: number) {
  const result = observed(id, SYNTHETIC_ANSWER);
  result.execution.stopRequest = result.exportReceipt.stopRequest = null;
  result.backendReceipt.elapsedMilliseconds = 10;
  result.backendReceipt.stopRequest = { reason: "owned-backend-close", requestedAt: timestamp, requestedElapsedMilliseconds: 5,
    supervisorPID: result.backendReceipt.supervisor.pid, supervisorExitObserved: false, requestedSignal: "SIGTERM", killReturnValue: true, killErrorCode: null };
  return result;
}
function proofInputs(result: Data, slotID = "slot") {
  const base = { observedAtUtc: timestamp, monotonicMs: 1, observerPid: 10001 };
  return { observed: result, scope: { created: "global", exported: "global" }, expectedAnswer: SYNTHETIC_ANSWER,
    resources: [{ ...base, kind: "resource-environment" }, ...["resource-initial", "resource-sample", "resource-final"].map(kind => ({ ...base, kind,
      ownedProcesses: [{ pid: result.backendReceipt.worker.pid, starttimeClockTicks: result.backendReceipt.worker.starttime }] })), { ...base, kind: "resource-environment" }],
    processSamples: [{ observedAtUtc: timestamp, monotonicMs: 1, observerPID: 10001, processes: [{ pid: result.backendReceipt.worker.pid, starttime: result.backendReceipt.worker.starttime }] }],
    gateway: { slotID, ordinal: 1, dispatchAttempts: 1, forwardedRequests: 1, rejectedRequests: 0, requestBodyComplete: true,
      upstreamHeadersReceived: true, upstreamComplete: true, upstreamTransportClosed: true, violations: [],
      response: { statusCode: 200, contentType: "text/event-stream", bytes: 1, sha256: "a".repeat(64), complete: true, rawByteExact: true, credentialRedacted: false },
      usageUnknown: true, closed: true } };
}
async function fakeRun({ mode = "real", mutate, finalizationFailure = false, transportFailure = false, preflightFailure = false }: Data = {}) {
  const setup = await plan(), saved = new Map<string, string>(), delivered: Data[] = []; let time = 0, calls = 0, finalized = 0, guards = 0;
  const rows = await executeStudy({ manifest: setup.manifest, mode, now: () => time, sleep: async (milliseconds: number) => { time += milliseconds; },
    save: async (file: string, bytes: Buffer | string) => { assert(!saved.has(file)); saved.set(file, bytes.toString()); },
    loadPrompt: async (slot: Data) => setup.fixed.prompts.get(slot.prompt.file).toString(),
    beforeSubmission: async (args: Data) => { guards++; if (preflightFailure) throw new Error("Changed source before submission"); return { original: args.config }; },
    observe: async (args: Data) => {
      calls++; delivered.push({ slot: args.slot, system: args.system, timeout: args.timeout, start: time }); time += 25;
      if (transportFailure) throw new Error("Original transport failure");
      const result = completeObservation(calls); mutate?.(result, calls); return result;
    },
    finalizeSlot: async ({ slot, result }: Data) => {
      finalized++; time += 7; if (finalizationFailure) throw new Error("Resource read failed during finalization");
      if (!result) return { problems: ["No returned native observation"] };
      result.prospective = prospectiveEvidence(proofInputs(result, slot.id)); return { problems: result.prospective.problems };
    },
  });
  return { ...setup, rows, calls, finalized, guards, saved, delivered };
}
test("P13 preserves all 32 frozen positions, finalization and 10s-after-finish spacing", async () => {
  const run = await fakeRun(); assert.equal(run.calls, 32); assert.equal(run.finalized, 32); assert.equal(run.guards, 32);
  assert(run.rows.every((row: Data) => row.observationComplete)); assert.equal(run.rows.length, 32);
  for (const [index, entry] of run.delivered.entries()) {
    assert.equal(entry.system, run.manifest.systems[entry.slot.contract]); assert(entry.timeout <= 290000);
    if (index) assert(entry.start - run.delivered[index - 1]!.start >= 10000 + 25 + 7);
  }
  const final = { mode: "live", stopped: false, closed: true, storageFailed: false, violations: [], totals: { dispatchAttempts: 32, forwardedRequests: 32, rejectedRequests: 0 } };
  const report = campaignSummary(run.manifest, run.rows, final);
  assert.equal(report.protocol, 11); assert.equal(report.campaignProtocol, 13); assert.equal(report.qualificationComplete, true);
  assert.equal(report.primaryTokens, 1568); assert.equal(report.knownPhysicalSubtotal, 1568); assert.equal(report.providerRequestCount, null);
  const terminal = campaignSummary(run.manifest, run.rows, { ...final, closed: false });
  assert.equal(terminal.qualificationComplete, false); assert.match(terminal.status, /^STOP/); assert.equal(terminal.knownPhysicalSubtotal, 1568);
});
test("P13 fixture selects only current and explicit native controls through the same runner", async () => {
  const run = await fakeRun({ mode: "fixture" }); assert.equal(run.calls, 2); assert.equal(run.finalized, 2);
  assert.deepEqual(run.delivered.map(item => item.slot.condition), ["native-current", "native-explicit"]);
  assert.deepEqual(run.delivered.map(item => item.slot.id), selectedSlots(run.manifest, "fixture").map((slot: Data) => slot.id));
  assert(run.rows.every((row: Data) => row.observationComplete));
});
test("P13 terminal STOP verification preserves null counts, known partial usage and final cleanup failure", async () => {
  const { manifest } = await plan(), empty = stoppedRows(manifest);
  const ledger = (count: number): Data => ({ mode: "live", stopped: false, closed: true, storageFailed: false, violations: [],
    totals: { dispatchAttempts: count, forwardedRequests: count, rejectedRequests: 0 },
    slots: manifest.workflows.map((slot: Data, index: number) => ({ slotID: slot.id, ordinal: index + 1,
      dispatchAttempts: index < count ? 1 : 0, forwardedRequests: index < count ? 1 : 0, rejectedRequests: 0 })) });
  const beforeGateway = terminalEvidence(manifest, empty, null).expected;
  assert.equal(beforeGateway.qualificationComplete, false); assert.equal(beforeGateway.gatewayDispatchAttempts, null);
  assert.equal(beforeGateway.providerRequestCount, null); assert.equal(beforeGateway.primaryTokens, null);
  const beforeNative = terminalEvidence(manifest, empty, ledger(0)).expected;
  assert.equal(beforeNative.gatewayDispatchAttempts, 0); assert.equal(beforeNative.primaryTokens, null);
  const partial = structuredClone(empty); Object.assign(partial[0], completeObservation(1).analysis, { attempted: true, observationComplete: false, usage: { primaryTokens: null } });
  const one = ledger(1); one.stopped = true;
  const mid = terminalEvidence(manifest, partial, one).expected;
  assert.equal(mid.knownPhysicalSubtotal, 49); assert.equal(mid.primaryTokens, null); assert.equal(mid.gatewayDispatchAttempts, 1); assert.match(mid.status, /^STOP/);
  const complete = manifest.workflows.map((slot: Data, index: number) => ({ ...completeObservation(index + 1).analysis, id: slot.id, attempted: true,
    observationComplete: true, finalAnswerValid: true }));
  const tail = ledger(32); tail.closed = false;
  const terminal = terminalEvidence(manifest, complete, tail).expected;
  assert.equal(terminal.knownPhysicalSubtotal, 1568); assert.equal(terminal.qualificationComplete, false); assert.match(terminal.status, /^STOP/);
  const illegalNative = structuredClone(partial); illegalNative[1].attempted = true;
  assert.throws(() => terminalEvidence(manifest, illegalNative, one), /later native/);
  const illegalDispatch = ledger(2); assert.throws(() => terminalEvidence(manifest, partial, illegalDispatch), /later gateway/);
  const corrupt = ledger(1); corrupt.totals.forwardedRequests = 0; assert.throws(() => terminalEvidence(manifest, partial, corrupt));
});
test("P13 incomplete SDK accounting and a second native attempt stop later positions without replacing usage", async () => {
  for (const mutate of [
    (result: Data) => { result.analysis.usage.primaryTokens = null; },
    (result: Data) => { result.analysis.observedModelCalls = 2; result.analysis.nativeRetries = 1; },
    (result: Data) => { result.backendReceipt.signal = "SIGKILL"; result.backendReceipt.forced = true; },
  ]) {
    const run = await fakeRun({ mutate }); assert.equal(run.calls, 1); assert.equal(run.rows[0].observationComplete, false);
    assert(run.rows.slice(1).every((row: Data) => row.attempted === false)); assert.equal(run.rows.length, 32);
    const report = campaignSummary(run.manifest, run.rows, null);
    assert.equal(report.primaryTokens, null); assert.equal(report.knownPhysicalSubtotal, 49); assert.equal(report.providerRequestCount, null);
  }
});
test("P13 finalization failure cannot mask original transport failure or start a replacement", async () => {
  const capture = await fakeRun({ finalizationFailure: true });
  assert.equal(capture.calls, 1); assert.equal(capture.rows[0].observationComplete, false);
  assert(capture.rows.slice(1).every((row: Data) => row.attempted === false));
  assert.equal(campaignSummary(capture.manifest, capture.rows, null).knownPhysicalSubtotal, 49);
  const run = await fakeRun({ transportFailure: true, finalizationFailure: true });
  assert.equal(run.calls, 1); assert.equal(run.finalized, 1); assert.equal(run.rows[0].attempted, null);
  assert.equal(run.rows[0].error, "Original transport failure"); assert.match(run.rows[0].observationProblems[0], /Resource read failed/);
  assert(run.rows.slice(1).every((row: Data) => row.attempted === false));
  const before = await fakeRun({ preflightFailure: true }); assert.equal(before.calls, 0); assert.equal(before.finalized, 1);
  assert.equal(before.rows[0].error, "Changed source before submission");
});
test("P13 requires complete resource, gateway, neutral project and original stop timing evidence", () => {
  const base = proofInputs(completeObservation(1)); assert.equal(prospectiveEvidence(base).valid, true);
  const mutations = [
    (p: Data) => { p.gateway.dispatchAttempts = 2; }, (p: Data) => { p.gateway.forwardedRequests = 0; },
    (p: Data) => { p.gateway.usageUnknown = false; }, (p: Data) => { p.gateway.upstreamComplete = false; },
    (p: Data) => { p.gateway.violations = [{ code: "budget", at: timestamp }]; },
    (p: Data) => { p.scope.exported = "repository-project"; }, (p: Data) => { p.resources.splice(2, 0, { kind: "resource-sampler-error" }); },
    (p: Data) => { p.processSamples[0].processes[0].starttime = "reused-pid"; },
    (p: Data) => { p.processSamples[0].monotonicMs = null; }, (p: Data) => { p.processSamples[0].observerPID++; },
    (p: Data) => { p.observed.backendReceipt.stopRequest.requestedAt = "2026-12-06T21:39:59.999Z"; },
    (p: Data) => { p.observed.backendReceipt.stopRequest.requestedElapsedMilliseconds = 11; },
    (p: Data) => { p.observed.backendReceipt.stopRequest.killReturnValue = false; },
    (p: Data) => { p.observed.execution.stopRequest = { reason: "process-timeout" }; },
  ];
  for (const mutate of mutations) { const p = structuredClone(base); mutate(p); assert.equal(prospectiveEvidence(p).valid, false); }
  const killed = completeObservation(1); killed.backendReceipt.signal = "SIGKILL";
  assert.equal(observationStatus(killed).complete, false, "stop intent must never replace the original worker outcome");
});
test("P13 overlays only closed gateway fields and cannot forward an ambient credential through native environment", async () => {
  const { manifest } = await plan(), original = structuredClone(manifest.configs.current);
  const lease = { baseURL: "http://127.0.0.1:32123/api/v1", apiKey: "p13-synthetic-lease-value" };
  const config = gatewayConfig(original, manifest.systems.current, lease); assert.deepEqual(original, manifest.configs.current);
  const restored = structuredClone(config); delete restored.small_model; delete restored.lsp; delete restored.formatter;
  delete restored.provider.openrouter.options.baseURL; delete restored.provider.openrouter.options.apiKey; assert.deepEqual(restored, original);
  const env = nativeEnvironment({ runtimeRoot: "/tmp/p13-owned", contextRoot: "/tmp/p13-owned/current", cwd: "/tmp/p13-owned/cwd", config });
  for (const key of ["OPENROUTER_API_KEY", "HTTP_PROXY", "HTTPS_PROXY", "ALL_PROXY", "SSH_AUTH_SOCK", "NODE_OPTIONS"]) assert(!Object.hasOwn(env, key));
  assert.equal(JSON.parse(env.OPENCODE_CONFIG_CONTENT).provider.openrouter.options.apiKey, lease.apiKey);
  assert.throws(() => gatewayConfig(original, manifest.systems.current, { ...lease, baseURL: "https://openrouter.ai/api/v1" }));
  assert.throws(() => gatewayConfig(original, manifest.systems.current, { ...lease, apiKey: "sk-or-forbidden" }));
  assert.throws(() => gatewayConfig(original, manifest.systems.explicit, lease));
});
test("P13 rejects a runtime under a Git ancestor without starting a process", async () => {
  const directory = await mkdtemp("/tmp/p13-neutral-guard-test-");
  try {
    const nested = path.join(directory, "runtime", "cwd"); await mkdir(nested, { recursive: true });
    assert.equal((await requireNeutralDirectory(nested)).directory, nested);
    await writeFile(path.join(directory, ".git"), "gitdir: synthetic-only\n");
    await assert.rejects(() => requireNeutralDirectory(nested), /Git ancestry/);
  } finally { await rm(directory, { recursive: true, force: true }); }
});
function currentNetworkFixture() {
  const header = "Inter-|   Receive                                                |  Transmit\n" +
    " face |bytes    packets errs drop fifo frame compressed multicast|bytes    packets errs drop fifo colls carrier compressed\n";
  const row = (name: string) => `  ${name}: ${Array(16).fill("0").join(" ")}\n`;
  const input = { networkNamespaceBefore: "net:[4026532311]", networkNamespaceAfter: "net:[4026532311]", networkDevices: header + row("lo"),
    addresses: { lo: [{ address: "127.0.0.1", netmask: "255.0.0.0", family: "IPv4", mac: "00:00:00:00:00:00", internal: true, cidr: "127.0.0.1/8" }] },
    routesIPv4: "Iface\tDestination\tGateway\tFlags\tRefCnt\tUse\tMetric\tMask\tMTU\tWindow\tIRTT\n",
    routesIPv6: "00000000000000000000000000000001 80 00000000000000000000000000000000 00 00000000000000000000000000000000 00000000 00000002 00000000 80200001 lo\n" };
  const identity = { pid: 900, parentPID: 800, uid: [1001, 1001, 1001, 1001], gid: [1001, 1001, 1001, 1001], groups: [], noNewPrivs: 1,
    capabilities: Object.fromEntries(["CapInh", "CapPrm", "CapEff", "CapBnd", "CapAmb"].map(key => [key, "0000000000000000"])),
    namespaces: { net: input.networkNamespaceBefore, mnt: "mnt:[4026531832]", user: "user:[4026531837]", pid: "pid:[4026531836]" } };
  return { input, identity, row };
}
test("P13 network gate uses current proc inventory despite a retained host sysfs mount", async () => {
  const { input, identity, row } = currentNetworkFixture(), reads: string[] = [];
  // CI47733266116: the shared mount listed these host interfaces, while the new network namespace contained only lo.
  const sysfsMountView = ["docker0", "enP14596s1", "eth0", "lo"];
  assert.notDeepEqual(sysfsMountView, ["lo"]);
  const capture = (networkDevices: string, after = identity) => captureCurrentNetwork(identity, identity.namespaces.net, {
    readText: async (file: string) => {
      reads.push(file); assert(!file.startsWith("/sys/"), "Mounted sysfs must not identify the current network namespace");
      const values: Record<string, string> = { "/proc/self/net/dev": networkDevices, "/proc/self/net/route": input.routesIPv4, "/proc/self/net/ipv6_route": input.routesIPv6 };
      assert(Object.hasOwn(values, file), "Only current-process network proc files are allowed"); return values[file];
    }, getAddresses: () => input.addresses, getIdentity: () => after,
  });
  const captured = await capture(input.networkDevices);
  assert.deepEqual(reads, ["/proc/self/net/dev", "/proc/self/net/route", "/proc/self/net/ipv6_route"]);
  assert.deepEqual(captured.network.interfaces, ["lo"]); assert.equal(captured.network.sources.interfaces, "/proc/self/net/dev");
  assert.equal(captured.network.networkDevicesSHA256, hash(input.networkDevices)); assert.deepEqual(captured.identityAfter, identity);
  assert(!Object.hasOwn(captured.network, "loopbackFlags"), "Bootstrap ioctl flags must not be relabeled as a Node measurement");
  // An interface with no address is absent from getifaddrs output but present in /proc: it must still stop qualification.
  await assert.rejects(() => capture(input.networkDevices + row("eth0")), /non-loopback/);
  const switched = structuredClone(identity); switched.namespaces.net = "net:[4026531833]";
  await assert.rejects(() => capture(input.networkDevices, switched), /changed during the network inventory/);
  const privileged = structuredClone(identity); privileged.capabilities.CapEff = "0000000000000001";
  await assert.rejects(() => capture(input.networkDevices, privileged), /changed during the network inventory/);
});
test("P13 current-network receipt rejects stale identity, outside routes, malformed inventory and altered provenance", () => {
  const { input, row } = currentNetworkFixture(), expected = input.networkNamespaceBefore;
  const receipt = currentNetworkReceipt(input, expected);
  assert.deepEqual(currentNetworkReceipt(receipt, expected), receipt);
  const mutations = [
    (value: Data) => { value.networkNamespaceBefore = "net:[4026531833]"; },
    (value: Data) => { value.networkNamespaceAfter = "net:[4026531833]"; },
    (value: Data) => { value.networkDevices += row("lo"); },
    (value: Data) => { value.networkDevices += "  eth0: broken counters\n"; },
    (value: Data) => { value.addresses.lo[0].internal = false; },
    (value: Data) => { value.addresses.lo = []; },
    (value: Data) => { value.routesIPv4 += "eth0 00000000 0100007F 0003 0 0 0 00000000 0 0 0\n"; },
    (value: Data) => { value.routesIPv6 = value.routesIPv6.replace(/lo\n$/, "eth0\n"); },
  ];
  for (const mutate of mutations) { const value = structuredClone(input); mutate(value); assert.throws(() => currentNetworkReceipt(value, expected)); }
  const stale = structuredClone(receipt); stale.sources.interfaces = "/sys/class/net";
  assert.notDeepEqual(currentNetworkReceipt(stale, expected), stale);
  const corrupt = structuredClone(receipt); corrupt.networkDevicesSHA256 = "0".repeat(64);
  assert.notDeepEqual(currentNetworkReceipt(corrupt, expected), corrupt);
});
test("P13 public endpoint proof is rejected when stale, even with unchanged zero-price bytes", async () => {
  const directory = await mkdtemp("/tmp/p13-endpoint-proof-test-");
  try {
    const base = new URL("../fixtures/observed-output/contract-v11/planning/", import.meta.url);
    const bytes = await readFile(new URL("model-endpoints.json", base)), original = JSON.parse(await readFile(new URL("model-endpoints-source.json", base), "utf8"));
    const receipt = { ...original, retrievedAt: timestamp }, metadataFile = path.join(directory, "models.json"), receiptFile = path.join(directory, "receipt.json");
    await writeFile(metadataFile, bytes); await writeFile(receiptFile, json(receipt));
    assert.equal((await validateEndpointFiles(metadataFile, receiptFile, Date.parse(timestamp) + 1)).modelRequests, 0);
    await assert.rejects(() => validateEndpointFiles(metadataFile, receiptFile, Date.parse(timestamp) + 86400001), /24 hours/);
  } finally { await rm(directory, { recursive: true, force: true }); }
});
test("P13 admission separates the unchanged historical input pins from the new executable freeze", () => {
  const source = Object.fromEntries(SOURCE_FILES.map((file: string) => [file, "b".repeat(64)]));
  const asset = (file: string) => ({ file, bytes: 1, sha256: "a".repeat(64) });
  const admission = { schema: "contract-p13-admission-1", campaignID: CAMPAIGN_ID, mode: "real", decision: "admitted", freezeCommit: "c".repeat(40),
    sourceSHA256: source, inputBundle: INPUT_BUNDLE, outputDirectory: "/tmp/p13-fixed-output", policy: P13_POLICY,
    authorization: asset("authorization.json"), campaign: asset("campaign.json"),
    qualification: { report: asset("qualified/qualification.json"), ciRecord: asset("ci-run.json"), ci: { id: 1, head_sha: "c".repeat(40), workflow_sha: "c".repeat(40),
      status: "completed", conclusion: "success", run_attempt: 1, platform: "linux", workflow: "contract-p13-replication.yml" } },
    reviews: [{ reviewer: "House", receipt: asset("house.json") }, { reviewer: "Lamport", receipt: asset("lamport.json") }] };
  assert.equal(validateAdmissionClaims(admission, "/tmp/p13-fixed-output"), admission);
  assert.throws(() => validateAdmissionClaims(admission, "/tmp/different-output"));
  for (const mutate of [(x: Data) => { x.inputBundle.manifestSHA256 = "d".repeat(64); },
    (x: Data) => { x.policy.maximumDispatchAttemptsPerSlot = 2; }, (x: Data) => { delete x.sourceSHA256[SOURCE_FILES[0]]; },
    (x: Data) => { x.qualification.ci.workflow_sha = "e".repeat(40); }, (x: Data) => { x.reviews[1].reviewer = "House"; }]) {
    const changed = structuredClone(admission); mutate(changed); assert.throws(() => validateAdmissionClaims(changed, "/tmp/p13-fixed-output"));
  }
});
// Donor: tests/observed-output-native-dependencies-install.test.ts at 3ca6ca31fd295cd8d313da84e31062392cf8b7be (MIT).
// Independently constructed synthetic installation records, never modified historical/admitted receipts or actual installations.
function installationFixture(name: string, at: string): Data {
  const spec = structuredClone(NATIVE_DEPENDENCIES_SPEC), directory = `/tmp/synthetic-${name}-dependencies`, evidenceDirectory = `/tmp/synthetic-${name}-installer`;
  const nodeExecutable = "/synthetic/node/bin/node", npmCLI = "/synthetic/node/lib/node_modules/npm/bin/npm-cli.js";
  const validation = { schema: "native-dependency-validation-1", stage: "source", validatedAt: at, directory, spec: structuredClone(spec), isolation: null,
    ...Object.fromEntries(["packageJSONSHA256", "packageLockSHA256", "treeSHA256", "treeFiles", "treeDirectories", "treeLinks", "treeBytes"].map(key => [key, spec[key]])) };
  return { schema: "native-dependency-installation-1", status: "qualified", startedAt: at, finishedAt: at, spec, directory, evidenceDirectory,
    nodeExecutable, nodeRuntime: structuredClone(spec.nodeRuntime),
    npm: { schema: "native-npm-runtime-validation-1", validatedAt: at, npmCLI, packageRoot: "/synthetic/node/lib/node_modules/npm", version: spec.npmVersion,
      cliSHA256: spec.npmCLI_SHA256, packageJSONSHA256: spec.npmPackageJSONSHA256, treeSHA256: spec.npmTreeSHA256,
      treeFiles: spec.npmTreeFiles, treeDirectories: spec.npmTreeDirectories, treeLinks: spec.npmTreeLinks, treeBytes: spec.npmTreeBytes, treeAlgorithm: spec.treeAlgorithm },
    command: { executable: nodeExecutable, arguments: [npmCLI, ...NPM_CI_ARGUMENTS, `--userconfig=${evidenceDirectory}/npm-userconfig`,
      `--globalconfig=${evidenceDirectory}/npm-globalconfig`, `--cache=${evidenceDirectory}/cache`], cwd: directory },
    configuration: { userConfig: { file: `${evidenceDirectory}/npm-userconfig`, bytes: 0, sha256: hash("") },
      globalConfig: { file: `${evidenceDirectory}/npm-globalconfig`, bytes: 0, sha256: hash("") }, cacheDirectory: `${evidenceDirectory}/cache` },
    environment: { HOME: "/synthetic/home", PATH: "/synthetic/node/bin:/usr/bin:/bin", LANG: "C.UTF-8", LC_ALL: "C.UTF-8" },
    proxyEnvironment: Object.fromEntries(["HTTP_PROXY", "HTTPS_PROXY", "ALL_PROXY", "NO_PROXY", "http_proxy", "https_proxy", "all_proxy", "no_proxy"]
      .map(key => [key, { present: false, bytes: null, sha256: null }])),
    sourceSHA256: { installer: hash("synthetic installer"), supervisor: hash("synthetic supervisor"), dependencyHelper: hash("synthetic dependency helper") },
    process: { startedAt: at, finishedAt: at, elapsedMilliseconds: 0, externalTimeoutMilliseconds: INSTALL_CAP.externalMilliseconds,
      pid: 101, exitCode: 0, signalCode: null, spawnError: null, requestedSignal: null, timedOut: false, forcedKill: false,
      closeObserved: true, remainingProcessGroupObserved: false, cleanupComplete: true },
    ownership: { mechanism: "linux-prctl-child-subreaper", subreaper: true, pid: 101, workerPid: 102, workerReturnCode: 0,
      timedOut: false, requestedSignal: null, capMilliseconds: INSTALL_CAP.ownerMilliseconds, executionReserveMilliseconds: 5000,
      elapsedMilliseconds: 0, descendantsBeforeCleanup: [], killedPids: [], reapedPids: [], remainingChildren: [], cleanupComplete: true },
    validation, artifacts: ["stdout.log", "stderr.log", "descendants.json"].map(file => ({ file, bytes: 0, sha256: hash("") })),
    installationAttempts: 1, modelRequests: 0, failure: null };
}
function currentInstallationFixture(): Data {
  const installation = installationFixture("current", "2026-12-07T02:20:12.715Z");
  const dependencies = { ...structuredClone(installation.validation), validatedAt: "2026-12-07T02:20:13.000Z" };
  const pins = { nativeDependencies: structuredClone(NATIVE_DEPENDENCIES_SPEC), sourcesSHA256: { "synthetic-source.mjs": hash("synthetic source") },
    harnessSHA256: Object.fromEntries([["installer", "codemode-native-dependencies-install.mjs"], ["supervisor", "codemode-process-supervisor.py"],
      ["dependencyHelper", "utility-client-dependencies.mjs"]].map(([key, file]) => [file, installation.sourceSHA256[key!]])) };
  return { pins, installationBytes: Buffer.from(json(installation)), dependencies, directory: installation.directory, sourceFile: `${installation.evidenceDirectory}/report.json` };
}
test("P13 current installation rejects historical paths and accepts the current receipt without rewriting either record", () => {
  const current = currentInstallationFixture(), historicalBytes = Buffer.from(json(installationFixture("historical", "2026-12-06T00:00:00.000Z")));
  const historicalBefore = Buffer.from(historicalBytes), currentBefore = Buffer.from(current.installationBytes);
  assert.throws(() => currentNativeInstallation({ ...current, installationBytes: historicalBytes }), /installation and qualified source directories differ/);
  const binding = currentNativeInstallation(current);
  assert.deepEqual(binding.installation, { file: CURRENT_INSTALLATION_FILE, bytes: currentBefore.length, sha256: hash(currentBefore) });
  assert.equal(binding.directory, current.dependencies.directory); assert.equal(binding.validationSHA256, hash(json(current.dependencies)));
  assert.deepEqual(historicalBytes, historicalBefore); assert.deepEqual(current.installationBytes, currentBefore);
});
test("P13 current installation keeps strict timestamp, spec, harness, source, tree and directory checks", () => {
  for (const mutate of [
    (v: Data) => { const r = JSON.parse(v.installationBytes); r.npm.validatedAt = "2026-12-08T00:00:00.000Z"; v.installationBytes = Buffer.from(json(r)); },
    (v: Data) => { v.dependencies.validatedAt = "2026-12-07T02:20:12.714Z"; },
    (v: Data) => { v.pins.nativeDependencies.package.version = "other-version"; },
    (v: Data) => { v.pins.harnessSHA256["codemode-native-dependencies-install.mjs"] = "0".repeat(64); },
    (v: Data) => { const r = JSON.parse(v.installationBytes); r.sourceSHA256.dependencyHelper = "0".repeat(64); v.installationBytes = Buffer.from(json(r)); },
    (v: Data) => { v.dependencies.treeSHA256 = "0".repeat(64); },
    (v: Data) => { v.dependencies.packageLockSHA256 = "0".repeat(64); },
    (v: Data) => { v.directory = "/tmp/another-current-source"; },
    (v: Data) => { v.sourceFile = "relative-report.json"; },
  ]) { const value = currentInstallationFixture(); mutate(value); assert.throws(() => currentNativeInstallation(value)); }
});
test("P13 archived installation replay binds exact bytes, fresh source validation and report/runtime identity without filesystem access", () => {
  const input = currentInstallationFixture(), binding = currentNativeInstallation(input);
  const runtime = { sourceIdentity: { executionFreezeCommit: "c".repeat(40) }, inputBundle: INPUT_BUNDLE,
    historicalSourcesSHA256: input.pins.sourcesSHA256, nativeDependencies: input.dependencies, currentNativeInstallation: binding };
  const report = { sourceIdentity: runtime.sourceIdentity, inputBundle: INPUT_BUNDLE, currentNativeInstallation: binding };
  const valid = () => ({ report: structuredClone(report), runtime: structuredClone(runtime), installationBytes: Buffer.from(input.installationBytes), pins: structuredClone(input.pins) });
  assert.deepEqual(validateCurrentInstallationEvidence(valid()), binding);
  for (const mutate of [
    (v: Data) => { v.installationBytes = Buffer.concat([v.installationBytes, Buffer.from("\n")]); },
    (v: Data) => { v.runtime.nativeDependencies.validatedAt = "2026-12-07T02:20:14.000Z"; },
    (v: Data) => { v.runtime.currentNativeInstallation.installation.file = "native-dependencies/local-installation.json"; },
    (v: Data) => { v.runtime.currentNativeInstallation.installation.sha256 = "0".repeat(64); },
    (v: Data) => { v.report.currentNativeInstallation.sourceFile = "/tmp/other/report.json"; },
    (v: Data) => { v.report.sourceIdentity.executionFreezeCommit = "d".repeat(40); },
    (v: Data) => { v.runtime.historicalSourcesSHA256 = {}; },
  ]) { const value = valid(); mutate(value); assert.throws(() => validateCurrentInstallationEvidence(value)); }
});
test("P13 runtime modes require the current installer receipt before opening any supplied path", async () => {
  for (const mode of ["check", "fixture", "real"]) await assert.rejects(() => main(["--mode", mode, "--expected-head", "a".repeat(40),
    "--bundle", "/nonexistent/frozen", "--out", "/nonexistent/out", "--opencode", "/nonexistent/native", "--native-dependencies-root", "/nonexistent/dependencies"]), /Missing --native-installation-receipt/);
});
test("P13 verify modes reject credential/native arguments before opening any supplied path", async () => {
  const common = ["--mode", "verify-fixture", "--expected-head", "a".repeat(40), "--bundle", "/nonexistent/frozen", "--out", "/nonexistent/retained"];
  await assert.rejects(() => main([...common, "--credential-fd", "3"]), /Verification forbids/);
  await assert.rejects(() => main([...common, "--opencode", "/nonexistent/native"]), /Verification forbids/);
  await assert.rejects(() => main([...common, "--native-installation-receipt", "/nonexistent/report.json"]), /Verification forbids/);
  assert.throws(() => validateAuthorization({ schema: "contract-p13-user-authorization-1", campaignID: CAMPAIGN_ID, scope: {} }));
});
