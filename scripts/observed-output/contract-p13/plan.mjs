// P13 prospective policy. Importing this module starts no process or network service.
// Donors: HuGR-Lean (MIT), contract-v11/plan.mjs at 3ca6ca31fd295cd8d313da84e31062392cf8b7be;
// diagnostics/native-stop-repro/{run-one.mjs,runtime_guard.py} at 4ca959b3d8a8412f4db32ca960e7ec945eaad31c.
// Changes: separate campaign/source identity, one-dispatch transport overlay, fresh neutral runtime and current installation binding.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { lstat, mkdir, mkdtemp, readFile, realpath } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { CLIENT, MODEL, ENVIRONMENT, clientConfig } from "../utility-client.mjs";
import { CONTROLS, hash, json, checkedPublicEndpoints, validateMatrix, validateNativeDependencySource } from "../contract-v11/plan.mjs";
export { CLIENT, MODEL, CONTROLS, hash, json, validateMatrix };
export const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(HERE, "../../..");
export const CAMPAIGN_ID = "P13-20261206-contract-replication-1";
export const WORKFLOW = "contract-p13-replication.yml";
export const DELIVERED_SOURCE_TREE = "af7d9732e7d5cc8890c848cff57591f463bd7b37";
export const INPUT_BUNDLE = Object.freeze({
  manifestSHA256: "69441567b3e488a5db4fb942b4c028e0dcb8769fef47908a5ce56c330e8f66c5",
  pinsSHA256: "7c8c0b87740d7d015d0818c1101e2aa4ae7ecf0494393476295f27d5cc117ba9",
  methodSourceSHA: "3ca6ca31fd295cd8d313da84e31062392cf8b7be",
  historicalSourceTree: "78ee9ba04ac329c27ca20937eb1373f949d84be1",
});
export const P13_POLICY = Object.freeze({
  schema: "contract-p13-policy-1", plannedSlots: 32, maximumDispatchAttempts: 32, maximumDispatchAttemptsPerSlot: 1,
  operatorRetries: 0, replacementSlots: 0, modelRepairs: 0, availabilityModelProbes: 0, fallback: false,
  workflowMilliseconds: 300000, cleanupReserveMilliseconds: 10000, minimumIntervalAfterFinishMilliseconds: 10000,
  outputTokens: 4096, temperature: 0, resourceSampleMilliseconds: 100,
  hostRetries: "Pinned native policy unchanged; subsequent dispatches rejected locally and campaign stopped",
  transport: "One fixed OpenRouter POST per slot, budget consumed durably before dispatch; no forwarding retry or redirect",
  nativeCredential: "Synthetic per-slot credential only; real credential held by gateway, never native environment or configuration",
  configOverlay: { baseURL: "per-slot owned loopback gateway", apiKey: "per-slot synthetic credential", small_model: MODEL.native, lsp: false, formatter: false },
  unknownUsage: "Unknown remains unknown; independently observed unique SDK attempt usage retained",
});
export const SYNTHETIC_ANSWER = '{"answer":{"synthetic":true},"limitations":[]}';
export const SYNTHETIC_USAGE = Object.freeze({ inputTokens: 42, outputTokens: 7, primaryTokens: 49, reportedCost: 0 });
// Planning/admission/review receipts bind separately: adding admission cannot change the qualified executable list.
export const SOURCE_FILES = Object.freeze([
  ...["plan", "admission", "native-run", "runner", "gateway"].map(name => `scripts/observed-output/contract-p13/${name}.mjs`),
  "scripts/observed-output/contract-p13/ci_network_bootstrap.py", "scripts/observed-output/contract-p13/test_ci_network_bootstrap.py",
  "fixtures/observed-output/contract-p13/planning/launch.py", "fixtures/observed-output/contract-p13/planning/test_launch.py",
  ".github/workflows/contract-p13-replication.yml", "tests/contract-p13-driver.test.ts", "tests/contract-p13-gateway.test.ts",
  "tests/observed-output-native-stop-diagnostic.test.ts",
  "scripts/observed-output/native-stop-diagnostic/observer.mjs", "scripts/observed-output/native-stop-diagnostic/process.mjs",
  "diagnostics/native-stop-repro/resource-sampler.mjs", "diagnostics/native-stop-repro/owned-process-probe.mjs",
  "diagnostics/native-stop-repro/ci-network-identity.mjs", "scripts/observed-output/integration-runtime.sh",
]);
export const digest = value => typeof value === "string" && /^[0-9a-f]{64}$/.test(value);
export const commit = value => typeof value === "string" && /^[0-9a-f]{40}$/.test(value);
export const CURRENT_INSTALLATION_FILE = "native-dependencies/current-installation.json";
// The historical bundle validates its own installation. This separate binding validates the current host's actual receipt.
export function currentNativeInstallation({ pins, installationBytes, dependencies, directory, sourceFile }) {
  assert(Buffer.isBuffer(installationBytes), "Current installation must retain the original bytes");
  assert(typeof sourceFile === "string" && path.isAbsolute(sourceFile) && path.resolve(sourceFile) === sourceFile, "Absolute current installation receipt path required");
  assert(typeof directory === "string" && path.isAbsolute(directory) && path.resolve(directory) === directory, "Absolute current dependency source required");
  validateNativeDependencySource(pins, JSON.parse(installationBytes), dependencies, directory);
  return { schema: "contract-p13-current-native-installation-1", sourceFile, directory,
    installation: { file: CURRENT_INSTALLATION_FILE, bytes: installationBytes.length, sha256: hash(installationBytes) },
    validationSHA256: hash(json(dependencies)) };
}
export async function sourceHashes(root = ROOT) {
  const entries = [];
  for (const file of SOURCE_FILES) { assert((await lstat(path.join(root, file))).isFile(), `Source must be a regular file: ${file}`); entries.push([file, hash(await readFile(path.join(root, file)))]); }
  return Object.fromEntries(entries);
}
export async function validateSources({ expectedHead, freezeCommit = expectedHead, expectedHashes, root = ROOT }) {
  assert(commit(expectedHead) && commit(freezeCommit), "Full execution and qualification source commit IDs are required");
  const git = (...args) => execFileSync("git", args, { cwd: root, encoding: "utf8", maxBuffer: 4 * 1024 * 1024 }).trim();
  assert.equal(git("rev-parse", "HEAD"), expectedHead, "Execution checkout differs from published execution freeze");
  assert.equal(git("rev-parse", "HEAD:src"), DELIVERED_SOURCE_TREE, "Delivered production source changed");
  assert.equal(git("rev-parse", `${freezeCommit}:src`), DELIVERED_SOURCE_TREE, "Qualification production source differs");
  const actual = await sourceHashes(root);
  if (expectedHashes) assert.deepEqual(actual, expectedHashes, "Prospective P13 sources changed");
  for (const [file, sha] of Object.entries(actual)) {
    assert.equal(hash(execFileSync("git", ["show", `${freezeCommit}:${file}`], { cwd: root })), sha, `Source differs from qualified commit: ${file}`);
    assert.equal(hash(execFileSync("git", ["show", `HEAD:${file}`], { cwd: root })), sha, `Uncommitted execution source: ${file}`);
  }
  return { executionFreezeCommit: expectedHead, qualificationSourceCommit: freezeCommit, deliveredSourceTree: DELIVERED_SOURCE_TREE, sourceSHA256: actual };
}
export function selectedSlots(manifest, mode) {
  validateMatrix(manifest); assert(["real", "fixture"].includes(mode));
  if (mode === "real") return manifest.workflows;
  return ["current", "explicit"].map(contract => {
    const slot = manifest.workflows.find(item => item.representation === "native" && item.contract === contract && item.trial === 1);
    assert(slot); return slot;
  });
}
export function gatewayConfig(original, system, lease) {
  assert.deepEqual(original, clientConfig(system), "Historical original configuration changed before gateway overlay");
  const endpoint = new URL(lease.baseURL);
  assert(endpoint.protocol === "http:" && endpoint.hostname === "127.0.0.1" && Number(endpoint.port) > 0 &&
    endpoint.pathname === "/api/v1" && !endpoint.username && !endpoint.password && !endpoint.search && !endpoint.hash, "Gateway must be the owned loopback endpoint");
  assert(typeof lease.apiKey === "string" && lease.apiKey.length >= 16 && !lease.apiKey.startsWith("sk-or-"), "Native auth must be synthetic");
  const config = structuredClone(original);
  Object.assign(config, { small_model: MODEL.native, lsp: false, formatter: false });
  Object.assign(config.provider.openrouter.options, { baseURL: lease.baseURL, apiKey: lease.apiKey });
  return config;
}
export function nativeEnvironment({ runtimeRoot, contextRoot, cwd, config }) {
  // No spread of process.env: no provider key, proxy, global data/config, agent socket or arbitrary host option reaches native children.
  return { ...ENVIRONMENT, PATH: `${path.dirname(process.execPath)}:/usr/local/bin:/usr/bin:/bin`, LANG: "C.UTF-8", LC_ALL: "C.UTF-8", TZ: "UTC",
    TMPDIR: path.join(runtimeRoot, "tmp"), PWD: cwd, XDG_CONFIG_HOME: path.join(contextRoot, "config"),
    OPENCODE_CONFIG_DIR: path.join(contextRoot, "config/opencode"), XDG_DATA_HOME: path.join(contextRoot, "data"),
    XDG_CACHE_HOME: path.join(contextRoot, "cache"), XDG_STATE_HOME: path.join(contextRoot, "state"), HOME: path.join(contextRoot, "home"),
    OPENCODE_TEST_HOME: path.join(contextRoot, "home"), OPENCODE_CONFIG_CONTENT: json(config), OTEL_EXPORTER_OTLP_ENDPOINT: "" };
}
export async function requireNeutralDirectory(directory) {
  const actual = await realpath(directory), checkedAncestors = []; assert((await lstat(actual)).isDirectory());
  for (let ancestor = actual;; ancestor = path.dirname(ancestor)) {
    try { await lstat(path.join(ancestor, ".git")); throw new Error("Git ancestry makes the runtime non-neutral"); }
    catch (error) { if (error.code !== "ENOENT") throw error; }
    checkedAncestors.push(ancestor); if (path.dirname(ancestor) === ancestor) break;
  }
  return { directory: actual, checkedAncestors, gitMarkersFound: [] };
}
export async function createRuntime() {
  const parent = await realpath("/tmp"); await requireNeutralDirectory(parent);
  const runtimeRoot = await mkdtemp(path.join(parent, "louis100-p13-")), cwd = path.join(runtimeRoot, "cwd");
  assert.equal(path.dirname(runtimeRoot), parent); await mkdir(cwd); await mkdir(path.join(runtimeRoot, "tmp"));
  const stat = await lstat(runtimeRoot), ancestry = await requireNeutralDirectory(cwd);
  return { schema: "contract-p13-runtime-1", runtimeRoot, cwd, identity: { device: stat.dev, inode: stat.ino, uid: stat.uid, gid: stat.gid, mode: stat.mode & 0o777 },
    ancestry, creation: "mkdtemp under explicit /tmp; never ambient TMPDIR", expectedNativeProjectID: "global", disposition: "fresh runtime retained; never reused" };
}
export async function validateEndpointFiles(metadataFile, receiptFile, now = Date.now()) {
  const bytes = await readFile(metadataFile), receiptBytes = await readFile(receiptFile), receipt = JSON.parse(receiptBytes);
  checkedPublicEndpoints(bytes, receiptBytes);
  const age = now - Date.parse(receipt.retrievedAt);
  assert(Number.isFinite(age) && age >= -300000 && age <= 86400000, "Public endpoint metadata must be captured within 24 hours before execution");
  return { bytes, receiptBytes, receipt, metadataSHA256: hash(bytes), receiptSHA256: hash(receiptBytes), validatedAt: new Date(now).toISOString(), modelRequests: 0 };
}
// Prospective correction after CI47733266116: a shared sysfs mount is not an inventory of the caller's new network namespace.
// /proc/self/net includes interfaces without addresses. The address query is complementary, never its replacement.
export function currentNetworkReceipt({ networkNamespaceBefore, networkNamespaceAfter, networkDevices, addresses, routesIPv4, routesIPv6 }, expectedNamespace) {
  assert.match(expectedNamespace, /^net:\[\d+\]$/);
  assert.equal(networkNamespaceBefore, expectedNamespace, "Network inventory belongs to another namespace");
  assert.equal(networkNamespaceAfter, networkNamespaceBefore, "Network namespace changed during inventory");
  assert.equal(typeof networkDevices, "string");
  const lines = networkDevices.trimEnd().split("\n");
  assert.equal(lines[0]?.trim().replace(/\s+/g, " "), "Inter-| Receive | Transmit", "Unknown current-network inventory header");
  assert.equal(lines[1]?.trim().replace(/\s+/g, " "), "face |bytes packets errs drop fifo frame compressed multicast|bytes packets errs drop fifo colls carrier compressed", "Unknown current-network inventory columns");
  const interfaces = lines.slice(2).map(line => {
    const match = /^\s*([A-Za-z0-9_.-]+):\s+(\d+(?:\s+\d+){15})\s*$/.exec(line);
    assert(match, "Malformed current-network interface inventory"); return match[1];
  }).sort();
  assert.deepEqual(interfaces, ["lo"], "Current network namespace contains a non-loopback or duplicate interface");
  assert(addresses && typeof addresses === "object" && !Array.isArray(addresses));
  assert.deepEqual(Object.keys(addresses).sort(), ["lo"], "Current address query contains another interface");
  assert(Array.isArray(addresses.lo) && addresses.lo.some(item => item.family === "IPv4" && item.address === "127.0.0.1"), "Current loopback IPv4 address is missing");
  assert(addresses.lo.every(item => item.internal === true && ((item.family === "IPv4" && item.address === "127.0.0.1") ||
    (item.family === "IPv6" && item.address === "::1"))), "Current address query does not describe loopback only");
  assert.equal(typeof routesIPv4, "string"); assert.equal(typeof routesIPv6, "string");
  assert(routesIPv4.split("\n").every(line => !line.trim() || line.startsWith("Iface") || line.trim().split(/\s+/)[0] === "lo"), "External IPv4 route in current network namespace");
  assert(routesIPv6.split("\n").every(line => !line.trim() || line.trim().split(/\s+/).at(-1) === "lo"), "External IPv6 route in current network namespace");
  return { schema: "contract-p13-current-network-1", sources: { interfaces: "/proc/self/net/dev", addresses: "node:os.networkInterfaces()",
    routesIPv4: "/proc/self/net/route", routesIPv6: "/proc/self/net/ipv6_route", namespace: "/proc/self/ns/net before and after inventory" },
    networkNamespaceBefore, networkNamespaceAfter, networkDevices, networkDevicesSHA256: hash(networkDevices), interfaces,
    addresses: structuredClone(addresses), addressesSHA256: hash(json(addresses)), routesIPv4, routesIPv4SHA256: hash(routesIPv4), routesIPv6, routesIPv6SHA256: hash(routesIPv6) };
}
export function prospectiveEvidence({ observed, resources = [], processSamples = [], scope, gateway, expectedAnswer }) {
  const problems = [], check = (condition, message) => { if (!condition) problems.push(message); };
  const analysis = observed?.analysis, backend = observed?.backendReceipt;
  check(analysis?.observedModelCalls === 1 && analysis?.nativeRetries === 0, "Exactly one complete SDK attempt without native retry must be observed");
  check(analysis?.attempts?.length === 1 && analysis.attempts[0].reportedCost === 0, "A single zero-cost SDK attempt must be observed");
  check(scope?.created === "global" && scope?.exported === "global", "Native session/export must use the neutral global project");
  const request = backend?.stopRequest;
  check(request?.reason === "owned-backend-close" && request.requestedSignal === "SIGTERM" && request.supervisorPID === backend?.supervisor?.pid &&
    request.killReturnValue === true && request.killErrorCode === null && request.supervisorExitObserved === false &&
    Number.isFinite(Date.parse(request.requestedAt)) && Number.isFinite(request.requestedElapsedMilliseconds), "Normal backend stop-request evidence is incomplete");
  check(Number.isFinite(Date.parse(observed?.evidenceReadyAt)) && Number.isFinite(Date.parse(observed?.lifecycle?.backendCloseRequestedAt)) &&
    Number.isFinite(Date.parse(backend?.closedAt)) && Date.parse(request?.requestedAt) >= Date.parse(observed?.evidenceReadyAt) &&
    Date.parse(request?.requestedAt) >= Date.parse(observed?.lifecycle?.backendCloseRequestedAt) && Date.parse(request?.requestedAt) <= Date.parse(backend?.closedAt) &&
    request?.requestedElapsedMilliseconds >= 0 && request.requestedElapsedMilliseconds <= backend?.elapsedMilliseconds,
  "Backend stop-request timing is inconsistent with the original lifecycle");
  for (const key of ["execution", "exportReceipt"]) check(observed?.[key]?.stopRequest === null, `Unexpected ${key} stop request`);
  const samples = resources.filter(row => ["resource-initial", "resource-sample", "resource-final"].includes(row.kind));
  check(resources[0]?.kind === "resource-environment" && resources.at(-1)?.kind === "resource-environment", "Initial/final resource environment evidence is missing");
  for (const kind of ["resource-initial", "resource-sample", "resource-final"]) check(samples.some(row => row.kind === kind), `Missing ${kind}`);
  check(resources.every(row => row.kind !== "resource-sampler-error"), "Resource capture failed");
  check(resources.every(row => Number.isFinite(Date.parse(row.observedAtUtc)) && Number.isFinite(row.monotonicMs)), "Resource timestamp evidence is incomplete");
  const observerPID = resources[0]?.observerPid;
  check(Number.isSafeInteger(observerPID) && observerPID > 0 && resources.every(row => row.observerPid === observerPID), "Resource observer identity differs");
  check(processSamples.length > 0 && processSamples.every(row => row.observerPID === observerPID), "Owned process samples are missing or belong to another observer");
  check(processSamples.every(row => Number.isFinite(Date.parse(row.observedAtUtc)) && Number.isFinite(row.monotonicMs)), "Owned process timestamps are incomplete");
  const pid = backend?.worker?.pid, starttime = backend?.worker?.starttime;
  check(Number.isSafeInteger(pid) && typeof starttime === "string" && samples.some(row => row.ownedProcesses?.some(item => item.pid === pid && item.starttimeClockTicks === starttime)), "No resource sample matches the owned backend identity");
  check(processSamples.some(row => row.processes?.some(item => item.pid === pid && item.starttime === starttime)), "No process sample matches the owned backend identity");
  check(gateway?.dispatchAttempts === 1 && gateway.forwardedRequests === 1 && gateway.rejectedRequests === 0 &&
    gateway.requestBodyComplete === true && gateway.upstreamHeadersReceived === true && gateway.upstreamComplete === true &&
    gateway.upstreamTransportClosed === true && gateway.closed === true && gateway.violations?.length === 0 && gateway.response?.complete === true &&
    gateway.response.rawByteExact === true && gateway.response.credentialRedacted === false && gateway.response.statusCode === 200,
  "Gateway did not prove exactly one complete permitted forwarding attempt");
  // Gateway usageUnknown is not converted to model usage. SDK/provider evidence is retained separately.
  check(gateway?.usageUnknown === true, "Gateway must not claim provider acceptance, usage or billing");
  let observedSyntheticUsage = null;
  if (expectedAnswer !== undefined) {
    check(analysis?.answer === expectedAnswer, "Synthetic native answer differs");
    const usage = analysis?.attempts?.[0]?.usage;
    if (usage) observedSyntheticUsage = { inputTokens: usage.inputTokens, outputTokens: usage.outputTokens, primaryTokens: usage.primaryTokens, reportedCost: analysis.attempts[0].reportedCost };
    check(JSON.stringify(observedSyntheticUsage) === JSON.stringify(SYNTHETIC_USAGE), "Synthetic usage differs from the expected fixture");
  }
  return { schema: "contract-p13-prospective-evidence-1", valid: problems.length === 0, problems, scope, gateway,
    observerPID: observerPID ?? null, resourceSamples: samples.length, processSamples: processSamples.length,
    observedSyntheticUsage, expectedSyntheticUsage: expectedAnswer === undefined ? null : SYNTHETIC_USAGE };
}
