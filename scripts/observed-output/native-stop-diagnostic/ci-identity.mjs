#!/usr/bin/env node
// Prospective local-fixture qualification. Historical P12 remains terminal STOP.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { observationStatus } from "../contract-v11/accounting.mjs";

const SELF = fileURLToPath(import.meta.url), ROOT = resolve(dirname(SELF), "../../..");
const BASE = "80c272530e37173669b3d5192e2d7b6d383e447d";
const WORKFLOW = ".github/workflows/native-stop-diagnostic.yml";
const NODE_SHA256 = "a7ec1b37e6ff9d187e4198c5b6df9a4eb1c74dd31804fb3bac55cc4ceca1ac01";
const EXPECTED_ANSWER = '{"answer":{"evidence":"local synthetic fixture"},"limitations":[]}';
const EXPECTED_USAGE = Object.freeze({ inputTokens: 42, outputTokens: 7, primaryTokens: 49, reportedCost: 0 });
const hash = bytes => createHash("sha256").update(bytes).digest("hex");
const gitRaw = (...args) => execFileSync("git", args, { cwd: ROOT, encoding: "utf8", timeout: 10000 });
const git = (...args) => gitRaw(...args).trim();
const CAPABILITIES = ["CapInh", "CapPrm", "CapEff", "CapBnd", "CapAmb"];

function checkUnprivilegedIdentity(identity, uid, gid) {
  assert(Number.isSafeInteger(uid) && uid > 0 && Number.isSafeInteger(gid) && gid > 0);
  assert.deepEqual(identity.uid, [uid, uid, uid, uid]);
  assert.deepEqual(identity.gid, [gid, gid, gid, gid]);
  assert.deepEqual(identity.groups, []);
  assert.deepEqual(Object.keys(identity.capabilities).sort(), [...CAPABILITIES].sort());
  for (const name of CAPABILITIES) assert.match(identity.capabilities[name], /^0+$/, `${name} was not cleared`);
  assert.equal(identity.noNewPrivs, 1);
}

/** Importable for a local baseline check; importing this module needs no CI environment. */
export function checkLocalResult(directory, { expectedObserver = "diagnostic", expectedIsolation = "ci-network-only" } = {}) {
  assert(["baseline", "diagnostic"].includes(expectedObserver), "Unknown observer expectation");
  assert(["user-net", "ci-network-only"].includes(expectedIsolation), "Unknown isolation expectation");
  const artifacts = {};
  const load = name => {
    const bytes = readFileSync(resolve(directory, name));
    artifacts[name] = { bytes: bytes.length, sha256: hash(bytes) };
    return JSON.parse(bytes);
  };
  const lines = name => {
    const bytes = readFileSync(resolve(directory, name));
    artifacts[name] = { bytes: bytes.length, sha256: hash(bytes) };
    const text = bytes.toString("utf8"); assert(text.endsWith("\n"), `Truncated ${name}`);
    return text.trimEnd().split("\n").map(line => JSON.parse(line));
  };
  const report = load("report.json"), owner = load("supervision/descendants.json");
  const isolation = load("network-isolation.json"), launch = load("launch-intent.json");
  assert.equal(report.schema, "p12-offline-native-diagnostic-1");
  assert.equal(report.campaignState, "P12 remains STOP");
  assert.equal(report.observerChoice, expectedObserver);
  assert.equal(report.passed, true, "The local diagnostic did not pass");
  assert.equal(report.failure, null); assert.deepEqual(report.failures, []); assert.deepEqual(report.signals, []);
  const runtimePreparation = load("runtime-preparation.json"), runtime = load("runtime.json");
  const nativeSession = load("native-session.json"), exported = load("session.json");
  const runtimeRoot = runtimePreparation.runtimeRoot;
  assert.match(runtimeRoot, /^\/tmp\/louis100-native-stop-[^/]+$/);
  const expectedCwd = `${runtimeRoot}/native-runtime/cwd`;
  assert.equal(runtime.runtimeRoot, runtimeRoot); assert.equal(report.runtimeRoot, runtimeRoot);
  assert.deepEqual(runtime.runtimePreparation, runtimePreparation);
  assert.equal(runtime.cwd, expectedCwd);
  assert.equal(nativeSession.created?.directory, expectedCwd); assert.equal(exported.info?.directory, expectedCwd);
  assert.equal(nativeSession.created?.projectID, "global"); assert.equal(exported.info?.projectID, "global");
  assert.equal(report.expectedNativeProjectID, "global"); assert.equal(report.observedNativeProjectID, "global");
  assert.deepEqual(report.neutralCwdAncestry, runtime.neutralCwdAncestry);
  assert.deepEqual(runtime.neutralCwdAncestry, {
    checkedAncestors: [expectedCwd, `${runtimeRoot}/native-runtime`, runtimeRoot, "/tmp", "/"], gitMarkersFound: [] });
  const helpers = ["launch-one.py", "run-one.mjs", "owned-process-probe.mjs", "resource-sampler.mjs", "runtime_guard.py",
    "ci_network_bootstrap.py", "ci-network-identity.mjs"];
  const helperSHA256 = Object.fromEntries(helpers.map(name => [name, hash(readFileSync(resolve(ROOT, "diagnostics/native-stop-repro", name)))]));
  assert.deepEqual(report.helperSHA256, helperSHA256); assert.deepEqual(runtime.helperSHA256, helperSHA256);
  assert.deepEqual(launch.helperSHA256, helperSHA256);
  const modules = expectedObserver === "diagnostic"
    ? { observer: "native-stop-diagnostic/observer.mjs", process: "native-stop-diagnostic/process.mjs" }
    : { observer: "utility-client-lifecycle.mjs", process: "utility-client-lifecycle-process.mjs" };
  for (const [name, relative] of Object.entries(modules)) {
    const file = resolve(ROOT, "scripts/observed-output", relative);
    assert.equal(report.effectiveSources[name]?.sha256, hash(readFileSync(file)));
  }
  assert.deepEqual(runtime.effectiveSources, report.effectiveSources);
  assert.equal(report.requests, 1); assert.equal(report.observation?.complete, true);
  assert.deepEqual(report.observation.problems, []);
  assert.deepEqual(report.observation, observationStatus(report.observed), "Observation receipt does not match the retained checks");
  assert.deepEqual(report.syntheticChecks, { valid: true, problems: [] });
  assert.equal(report.expectedSyntheticAnswer, EXPECTED_ANSWER);
  assert.deepEqual(report.expectedSyntheticUsage, EXPECTED_USAGE);
  assert.deepEqual(report.observedSyntheticUsage, EXPECTED_USAGE);
  const analysis = report.observed?.analysis;
  assert.equal(analysis?.structuralSuccess, true); assert.equal(analysis.policyViolation, false);
  assert.deepEqual(analysis.problems, []); assert.deepEqual(analysis.accountingProblems, []);
  assert.equal(analysis.answer, EXPECTED_ANSWER);
  assert.equal(analysis.observedModelCalls, 1); assert.equal(analysis.nativeRetries, 0);
  assert.equal(analysis.attempts?.length, 1); assert.equal(analysis.usage?.primaryTokens, 49);
  const attempt = analysis.attempts[0];
  const actualUsage = { inputTokens: attempt.usage?.inputTokens, outputTokens: attempt.usage?.outputTokens,
    primaryTokens: attempt.usage?.primaryTokens, reportedCost: attempt.reportedCost };
  assert.deepEqual(actualUsage, EXPECTED_USAGE, "Observed SDK usage differs from the local fixture");
  assert.equal(attempt.failed, false);
  assert.equal(attempt.responseModel, "offline-fixture-response"); assert.equal(attempt.responseProvider, "Offline fixture provider");
  if (expectedObserver === "diagnostic") {
    const backend = report.observed.backendReceipt, request = backend.stopRequest;
    assert(request && typeof request === "object", "The prospective observer did not retain its JS stop request");
    assert.equal(request.reason, "owned-backend-close"); assert.equal(request.requestedSignal, "SIGTERM");
    assert.equal(request.supervisorPID, backend.supervisor.pid);
    assert.equal(typeof request.supervisorExitObserved, "boolean");
    assert.equal(typeof request.killReturnValue, "boolean"); assert.equal(request.killErrorCode, null);
    const requestedAt = Date.parse(request.requestedAt);
    assert(Number.isFinite(requestedAt));
    assert(requestedAt >= Date.parse(report.observed.evidenceReadyAt), "JS stop preceded the evidence barrier");
    assert(requestedAt >= Date.parse(report.observed.lifecycle.backendCloseRequestedAt));
    assert(requestedAt <= Date.parse(backend.closedAt));
    assert(Number.isFinite(request.requestedElapsedMilliseconds) && request.requestedElapsedMilliseconds >= 0 &&
      request.requestedElapsedMilliseconds <= backend.elapsedMilliseconds);
    // This metadata proves the recorded request path, not external signal delivery.
    // The original worker/supervisor outcomes remain required by observationStatus.
  }
  assert.equal(owner.mechanism, "linux-prctl-child-subreaper"); assert.equal(owner.subreaper, true);
  assert.equal(owner.workerReturnCode, 0); assert.equal(owner.timedOut, false); assert.equal(owner.requestedSignal, null);
  assert.deepEqual(owner.killedPids, []); assert.deepEqual(owner.remainingChildren, []); assert.equal(owner.cleanupComplete, true);
  if (Object.hasOwn(owner, "remainingProcessGroupObserved")) assert.equal(owner.remainingProcessGroupObserved, false);
  assert.equal(owner.capMilliseconds, 75000);
  const resources = lines("resources.ndjson"), signals = lines("owned-process-signals.ndjson");
  const environments = resources.filter(row => row.kind === "resource-environment");
  const samples = resources.filter(row => ["resource-initial", "resource-sample", "resource-final"].includes(row.kind));
  assert(environments.length >= 2, "Initial and final resource environment records are required");
  assert.equal(resources[0].kind, "resource-environment"); assert.equal(resources.at(-1).kind, "resource-environment");
  assert(samples.some(row => row.kind === "resource-initial") && samples.some(row => row.kind === "resource-final"));
  assert(samples.some(row => row.kind === "resource-sample"), "No resource interval was observed");
  assert(resources.every(row => row.kind !== "resource-sampler-error"), "Resource sampling failed");
  assert(resources.every(row => Number.isFinite(Date.parse(row.observedAtUtc)) && Number.isFinite(row.monotonicMs)));
  assert(samples.every(row => Array.isArray(row.ownedProcesses) && row.ownedProcesses.length > 0));
  assert(signals.length >= 2 && signals.every(row => Array.isArray(row.processes) && row.processes.length > 0));
  assert(signals.every(row => Number.isFinite(Date.parse(row.observedAtUtc)) && Number.isFinite(row.monotonicMs)));
  const observerPID = environments[0].observerPid;
  assert(Number.isSafeInteger(observerPID) && observerPID > 0);
  assert.equal(owner.workerPid, observerPID, "Resource probes do not belong to the supervised diagnostic worker");
  assert(resources.every(row => row.observerPid === observerPID));
  assert(signals.every(row => row.observerPID === observerPID), "Resource and process probes must share the observer");
  assert.deepEqual(report.networkIsolation, isolation);
  assert.equal(isolation.isolation, expectedIsolation); assert.equal(launch.isolation, expectedIsolation);
  assert.deepEqual(isolation.interfaces, ["lo"]); assert.deepEqual(isolation.externalInterfaces, []);
  assert.equal(isolation.loopbackFlags & 9, 9, "Loopback must be UP and marked LOOPBACK");
  assert.match(isolation.netns, /^net:\[\d+\]$/); assert.match(launch.parentNetns, /^net:\[\d+\]$/);
  assert.notEqual(isolation.netns, launch.parentNetns, "The fixture did not enter a new network namespace");
  assert.match(isolation.userns, /^user:\[\d+\]$/); assert.match(launch.parentUserns, /^user:\[\d+\]$/);
  if (expectedIsolation === "user-net") {
    assert.equal(isolation.mechanism, "fresh user and network namespaces; only loopback UP; no external interface or route");
    assert.notEqual(isolation.userns, launch.parentUserns, "The fixture did not enter a new user namespace");
  } else {
    assert.equal(isolation.mechanism, "fresh network namespace; original user, mount and PID namespaces; runner identity with zero capabilities and no_new_privs; loopback only");
    assert.equal(isolation.userns, launch.parentUserns);
    const bootstrap = load("ci-network-bootstrap.json"), node = load("node-identity.json");
    assert.deepEqual(runtime.nodeIdentity, node);
    assert.equal(bootstrap.schema, "native-stop-ci-network-bootstrap-1");
    assert.equal(node.schema, "native-stop-ci-node-identity-1");
    assert.equal(bootstrap.isolation, expectedIsolation); assert.equal(node.isolation, expectedIsolation);
    assert.deepEqual(bootstrap.pythonInitialization, { isolated: 1, noSite: 1, bytecodeDisabled: true, optimize: 0 });
    assert.equal(bootstrap.bootstrapSHA256, helperSHA256["ci_network_bootstrap.py"]);
    assert.equal(isolation.bootstrapSHA256, bootstrap.bootstrapSHA256);
    assert.equal(node.bootstrapSHA256, bootstrap.bootstrapSHA256);
    assert.equal(bootstrap.mechanism, isolation.mechanism);
    assert.deepEqual(bootstrap.originalIdentity, launch.originalIdentity);
    const original = launch.originalIdentity, uid = runtimePreparation.identity.uid, gid = runtimePreparation.identity.gid;
    assert.deepEqual(original.uid, [uid, uid, uid, uid]); assert.deepEqual(original.gid, [gid, gid, gid, gid]);
    assert.equal(original.namespaces.net, launch.parentNetns); assert.equal(original.namespaces.user, launch.parentUserns);
    assert.equal(original.namespaces.mnt, launch.parentMntns); assert.equal(original.namespaces.pid, launch.parentPidns);
    for (const name of ["net", "user", "mnt", "pid"]) assert.match(original.namespaces[name], new RegExp(`^${name}:\\[\\d+\\]$`));
    for (const identity of [bootstrap.droppedIdentity, isolation.launcherIdentity, node.identity]) {
      checkUnprivilegedIdentity(identity, uid, gid);
      assert(Number.isSafeInteger(identity.pid) && identity.pid > 0);
      assert.equal(identity.namespaces.net, isolation.netns);
      for (const name of ["user", "mnt", "pid"]) assert.equal(identity.namespaces[name], original.namespaces[name]);
    }
    assert.equal(isolation.pidns, original.namespaces.pid);
    assert.equal(isolation.mntns, original.namespaces.mnt);
    assert.equal(bootstrap.droppedIdentity.pid, isolation.launcherIdentity.pid);
    assert.equal(node.identity.pid, observerPID);
    assert.equal(bootstrap.inheritedFDsClosed, true);
    for (const descriptors of [bootstrap.standardFDs, node.standardFDs]) {
      assert.deepEqual(Object.keys(descriptors).sort(), ["0", "1", "2"]);
      for (const descriptor of Object.values(descriptors))
        assert(["pipe", "regular", "devnull"].includes(descriptor.kind), "Inherited standard descriptor is outside this isolation contract");
      assert.equal(descriptors["0"].kind, "devnull");
    }
    assert.deepEqual(bootstrap.network, { interfaces: isolation.interfaces, loopbackFlags: isolation.loopbackFlags,
      routesIPv4: isolation.routesIPv4, routesIPv6: isolation.routesIPv6 });
    const times = [bootstrap.startedAtUtc, bootstrap.completedAtUtc, node.observedAtUtc].map(Date.parse);
    assert(times.every(Number.isFinite) && times[0] <= times[1] && times[1] <= times[2]);
    const available = samples.flatMap(row => row.ownedProcesses).filter(row => row.status && !Object.hasOwn(row.status, "ok"));
    for (const row of available) {
      const status = row.status;
      for (const name of ["Uid", "Gid"]) assert.match(status[name], /^\d+(?:\s+\d+){3}$/);
      assert.equal(status.Groups, "");
      checkUnprivilegedIdentity({ uid: status.Uid.split(/\s+/).map(Number), gid: status.Gid.split(/\s+/).map(Number),
        groups: [], capabilities: Object.fromEntries(CAPABILITIES.map(name => [name, status[name]])),
        noNewPrivs: Number(status.NoNewPrivs) }, uid, gid);
    }
    assert(available.some(row => row.pid === observerPID), "No unprivileged controller sample was retained");
    const backend = report.observed.backendReceipt.worker;
    assert(available.some(row => row.pid === backend.pid && row.starttimeClockTicks === backend.starttime),
      "No unprivileged native backend sample with matching process-start identity was retained");
  }
  assert.equal(launch.providerCredentialsForwarded, false);
  assert(isolation.routesIPv4.split("\n").every(line => !line.trim() || line.startsWith("Iface") || line.trim().split(/\s+/)[0] === "lo"));
  assert(isolation.routesIPv6.split("\n").every(line => !line.trim() || line.trim().split(/\s+/).at(-1) === "lo"));
  return { status: "verified", scope: "One synthetic local workflow; no real-provider or historical-cause claim",
    observer: expectedObserver, isolation: expectedIsolation, requests: 1, observedModelCalls: analysis.observedModelCalls,
    expectedSyntheticUsage: EXPECTED_USAGE, observedSyntheticUsage: actualUsage, cleanupComplete: owner.cleanupComplete,
    capture: { resourceEnvironments: environments.length, resourceSamples: samples.length, processSamples: signals.length, observerPID }, artifacts };
}

function main() {
  const { values } = parseArgs({ options: { "check-local-result": { type: "string" } } });
  const env = process.env, errors = [];
  const report = { schema: "native-stop-ci-identity-1", status: "rejected",
    scope: "Prospective local instrumentation qualification; P12 remains STOP; no 32-workflow provider qualification",
    baseSHA: BASE, candidateSHA: env.CANDIDATE_SHA ?? null, githubSHA: env.GITHUB_SHA ?? null,
    workflowSHA: env.GITHUB_WORKFLOW_SHA ?? null, workflowRef: env.GITHUB_WORKFLOW_REF ?? null,
    repository: env.GITHUB_REPOSITORY ?? null, event: env.GITHUB_EVENT_NAME ?? null, ref: env.GITHUB_REF ?? null,
    runId: env.GITHUB_RUN_ID ?? null, runAttempt: env.GITHUB_RUN_ATTEMPT ?? null,
    platform: process.platform, arch: process.arch, node: process.version, nodeSHA256: hash(readFileSync(process.execPath)),
    recordedAt: new Date().toISOString(), errors };
  const verify = (name, action) => { try { action(); } catch (error) { errors.push({ check: name, message: error.message }); } };
  verify("exact candidate and workflow", () => {
    for (const value of [report.candidateSHA, report.githubSHA, report.workflowSHA]) assert.match(value ?? "", /^[0-9a-f]{40}$/);
    report.checkoutSHA = git("rev-parse", "HEAD"); report.tree = git("rev-parse", "HEAD^{tree}");
    assert.equal(report.candidateSHA, report.githubSHA); assert.equal(report.candidateSHA, report.workflowSHA);
    assert.equal(report.candidateSHA, report.checkoutSHA);
    assert.equal(git("diff", "--name-only", "HEAD"), "", "Tracked candidate files changed in the checkout");
    report.workflowBlob = git("rev-parse", `HEAD:${WORKFLOW}`);
    report.workflowSHA256 = hash(readFileSync(resolve(ROOT, WORKFLOW)));
  });
  verify("qualified execution context", () => {
    assert.equal(report.repository, "gustavomhss/HuGR-Lean");
    assert.equal(process.platform, "linux"); assert.equal(process.arch, "x64"); assert.equal(env.RUNNER_OS, "Linux");
    assert.equal(report.node, "v24.22.3"); assert.equal(report.nodeSHA256, NODE_SHA256);
    assert(["push", "workflow_dispatch"].includes(report.event));
    assert.match(report.ref ?? "", /^refs\/heads\/codex\/lean-native-stop-followup-.+/);
    assert.equal(report.workflowRef, `gustavomhss/HuGR-Lean/${WORKFLOW}@${report.ref}`);
  });
  verify("base ancestry and additions only", () => {
    git("merge-base", "--is-ancestor", BASE, "HEAD");
    report.changedHistoricalPaths = git("diff", "--no-renames", "--name-only", "--diff-filter=MDT", BASE, "HEAD");
    assert.equal(report.changedHistoricalPaths, "", "An existing file was modified, deleted or changed type");
    const fields = gitRaw("diff", "--no-renames", "--name-status", "-z", BASE, "HEAD").split("\0").filter(Boolean);
    assert.equal(fields.length % 2, 0);
    report.additions = [];
    for (let index = 0; index < fields.length; index += 2) {
      assert.equal(fields[index], "A", `Only additions are allowed: ${fields[index + 1]}`);
      report.additions.push(fields[index + 1]);
    }
    assert(report.additions.includes(WORKFLOW), "The prospective workflow must be an addition to the base");
  });
  verify("unchanged production and dependency identity", () => {
    report.preservedObjects = {};
    for (const name of ["src", "package.json", "package-lock.json", "scripts/observed-output/native-dependencies"]) {
      const base = git("rev-parse", `${BASE}:${name}`), candidate = git("rev-parse", `HEAD:${name}`);
      report.preservedObjects[name] = { base, candidate }; assert.equal(candidate, base, `Changed ${name}`);
    }
    report.sourceTree = report.preservedObjects.src.candidate;
    assert.equal(git("diff", "--name-only", BASE, "HEAD", "--", ".npmrc", "npm-shrinkwrap.json", "yarn.lock", "pnpm-lock.yaml", "bun.lock", "bun.lockb"), "",
      "Additional package-manager configuration or lockfiles are outside this diagnostic");
  });
  if (values["check-local-result"]) verify("complete local fixture and owned cleanup", () => {
    const directory = resolve(values["check-local-result"]);
    assert.equal(directory, resolve(ROOT, "diagnostics/native-stop-repro/run-1"), "Unexpected diagnostic evidence directory");
    report.localResult = checkLocalResult(directory);
  });
  report.status = errors.length ? "rejected" : "verified";
  assert(env.NATIVE_STOP_IDENTITY_PATH, "NATIVE_STOP_IDENTITY_PATH is required");
  mkdirSync(dirname(resolve(env.NATIVE_STOP_IDENTITY_PATH)), { recursive: true });
  writeFileSync(env.NATIVE_STOP_IDENTITY_PATH, JSON.stringify(report, null, 2) + "\n", { flag: "wx" });
  assert.equal(errors.length, 0, JSON.stringify(errors));
  console.log(`Native diagnostic candidate verified: ${report.checkoutSHA}; local fixture checked: ${!!report.localResult}`);
}

if (process.argv[1] && resolve(process.argv[1]) === SELF) main();
