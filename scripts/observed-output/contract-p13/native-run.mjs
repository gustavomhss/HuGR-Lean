// Donors: HuGR-Lean contract-v11/native-run.mjs at 3ca6ca31fd295cd8d313da84e31062392cf8b7be,
// diagnostics/native-stop-repro/run-one.mjs at 4ca959b3d8a8412f4db32ca960e7ec945eaad31c (MIT; repository LICENSE).
// Changes: P13 admission, bounded gateway, real/fixture shared execution path, per-workflow resources and isolated neutral runtime.
// No native process, credential access, server or provider request occurs on import.
import assert from "node:assert/strict";
import { closeSync, fstatSync, readSync } from "node:fs";
import { mkdir, readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { networkInterfaces } from "node:os";
import path from "node:path";
import { CLIENT, MODEL, CONTROLS, ROOT, CAMPAIGN_ID, INPUT_BUNDLE, P13_POLICY, SYNTHETIC_ANSWER, SYNTHETIC_USAGE,
  hash, json, validateSources, selectedSlots, gatewayConfig, nativeEnvironment, createRuntime, requireNeutralDirectory,
  validateEndpointFiles, prospectiveEvidence, currentNetworkReceipt, currentNativeInstallation, CURRENT_INSTALLATION_FILE } from "./plan.mjs";
import { validateAdmission } from "./admission.mjs";
import { executeStudy, stoppedRows, campaignSummary } from "./runner.mjs";
import { validateBundle } from "../contract-v11/bundle.mjs";
import { put, verified, names, validateCurrentNode, validateSetupReceipt } from "../contract-v11/plan.mjs";
import { sourceHashes as historicalSourceHashes } from "../contract-v11/admission.mjs";
import { deliveredMessages } from "../contract-v11/qualification-checks.mjs";
import { validateConfiguration, validateModel } from "../utility-client.mjs";
import { prepareNativeDependencies, validateNativeDependencies, validatePreparedNativeDependencies } from "../utility-client-dependencies.mjs";
import { observeNativeSession } from "../native-stop-diagnostic/observer.mjs";
import { execute } from "../native-stop-diagnostic/process.mjs";
import { startResourceSampling } from "../../../diagnostics/native-stop-repro/resource-sampler.mjs";
import { ownedProcessProbe } from "../../../diagnostics/native-stop-repro/owned-process-probe.mjs";
import { readProcessIdentity, requireUnprivilegedIdentity, requireStandardDescriptors } from "../../../diagnostics/native-stop-repro/ci-network-identity.mjs";

function readCredential(fd) {
  assert(Number.isSafeInteger(fd) && fd >= 3 && fd <= 1024, "A dedicated credential pipe is required");
  try {
    assert(fstatSync(fd).isFIFO(), "Credential descriptor must be a pipe");
    const bytes = Buffer.alloc(128); let count = 0;
    while (count < bytes.length) { const size = readSync(fd, bytes, count, bytes.length - count, null); if (!size) break; count += size; }
    assert(count < bytes.length, "Credential exceeds the fixed format");
    const credential = bytes.subarray(0, count).toString("utf8").trim(); bytes.fill(0);
    assert(/^sk-or-v1-[0-9a-f]{64}$/.test(credential), "Unexpected credential format"); return credential;
  } finally { closeSync(fd); }
}
function qualificationIdentity(expectedHead) {
  assert.equal(process.env.GITHUB_ACTIONS, "true"); assert.equal(process.env.GITHUB_REPOSITORY, "gustavomhss/HuGR-Lean");
  assert.equal(process.env.GITHUB_SHA, expectedHead); assert.equal(process.env.WORKFLOW_SHA, expectedHead);
  assert.equal(process.env.GITHUB_RUN_ATTEMPT, "1"); assert(/^\d+$/.test(process.env.GITHUB_RUN_ID ?? ""));
  assert(process.env.GITHUB_WORKFLOW_REF?.startsWith("gustavomhss/HuGR-Lean/.github/workflows/contract-p13-replication.yml@"));
  return { head: expectedHead, workflowSHA: expectedHead, runId: process.env.GITHUB_RUN_ID, runAttempt: "1", platform: process.platform };
}
export async function captureCurrentNetwork(identity, expectedNamespace, {
  readText = file => readFile(file, "utf8"), getAddresses = networkInterfaces, getIdentity = readProcessIdentity,
} = {}) {
  const networkDevices = await readText("/proc/self/net/dev"), addresses = getAddresses();
  const routesIPv4 = await readText("/proc/self/net/route"), routesIPv6 = await readText("/proc/self/net/ipv6_route");
  const identityAfter = getIdentity();
  assert.deepEqual(identityAfter, identity, "Process identity or namespaces changed during the network inventory");
  const network = currentNetworkReceipt({ networkNamespaceBefore: identity.namespaces.net, networkNamespaceAfter: identityAfter.namespaces.net,
    networkDevices, addresses, routesIPv4, routesIPv6 }, expectedNamespace);
  return { identityAfter, network };
}
async function isolatedFixture(file, sourceIdentity) {
  const bytes = await readFile(file), bootstrap = JSON.parse(bytes);
  assert.equal(bootstrap.schema, "contract-p13-ci-network-bootstrap-1"); assert.equal(bootstrap.mode, "fixture"); assert.equal(bootstrap.isolation, "ci-network-only");
  assert.deepEqual(bootstrap.pythonInitialization, { isolated: 1, noSite: 1, bytecodeDisabled: true, optimize: 0 });
  assert.equal(bootstrap.bootstrapSHA256, sourceIdentity.sourceSHA256["scripts/observed-output/contract-p13/ci_network_bootstrap.py"]);
  assert.equal(bootstrap.inheritedFDsClosed, true);
  const identity = requireUnprivilegedIdentity(readProcessIdentity(), bootstrap.originalIdentity);
  requireUnprivilegedIdentity(bootstrap.droppedIdentity, bootstrap.originalIdentity);
  assert.deepEqual(identity.namespaces, bootstrap.droppedIdentity.namespaces);
  const current = await captureCurrentNetwork(identity, bootstrap.droppedIdentity.namespaces.net);
  // Bootstrap ioctl is retained as its own measurement. It is not copied or relabeled as a current Node flag reading.
  assert.deepEqual(bootstrap.network.interfaces, ["lo"]); assert.equal(bootstrap.network.loopbackFlags & 9, 9);
  assert(bootstrap.network.routesIPv4.split("\n").every(line => !line.trim() || line.startsWith("Iface") || line.trim().split(/\s+/)[0] === "lo"));
  assert(bootstrap.network.routesIPv6.split("\n").every(line => !line.trim() || line.trim().split(/\s+/).at(-1) === "lo"));
  return { bytes, bootstrap, node: { schema: "contract-p13-node-identity-2", identity, ...current, standardFDs: requireStandardDescriptors(),
    bootstrapSHA256: bootstrap.bootstrapSHA256 } };
}
async function fixtureUpstream(syntheticKey, stop) {
  const requests = [], server = createServer((req, res) => {
    const chunks = []; let size = 0;
    req.on("error", () => stop.abort()); res.on("error", () => stop.abort());
    req.on("data", bytes => { size += bytes.length; if (size > 1024 * 1024) { stop.abort(); req.destroy(); } else chunks.push(bytes); });
    req.on("end", () => {
      const bytes = Buffer.concat(chunks); requests.push({ method: req.method, url: req.url, bytes: bytes.length, sha256: hash(bytes), at: new Date().toISOString() });
      if (requests.length > 2 || req.socket.remoteAddress !== "127.0.0.1" || req.method !== "POST" || req.url !== "/api/v1/chat/completions" ||
        req.headers.authorization !== `Bearer ${syntheticKey}`) { stop.abort(); res.writeHead(400).end("Unexpected local fixture request"); return; }
      const id = `chatcmpl-p13-fixture-${requests.length}`, base = { id, object: "chat.completion.chunk", created: 1796600000, model: MODEL.modelID, provider: MODEL.responseProvider };
      res.writeHead(200, { "content-type": "text/event-stream", "cache-control": "no-cache", connection: "close" });
      const chunk = value => res.write(`data: ${JSON.stringify({ ...base, ...value })}\n\n`);
      chunk({ choices: [{ index: 0, delta: { role: "assistant", content: SYNTHETIC_ANSWER }, finish_reason: null }] });
      chunk({ choices: [{ index: 0, delta: {}, finish_reason: "stop" }], usage: { prompt_tokens: 42, completion_tokens: 7, total_tokens: 49, cost: 0,
        prompt_tokens_details: { cached_tokens: 0 }, completion_tokens_details: { reasoning_tokens: 0 } } });
      res.end("data: [DONE]\n\n");
    });
  });
  await new Promise((resolve, reject) => { server.once("error", reject); server.listen(0, "127.0.0.1", resolve); });
  return { url: `http://127.0.0.1:${server.address().port}/api/v1/chat/completions`, requests,
    close: () => new Promise(resolve => { server.close(resolve); server.closeAllConnections(); }) };
}
const decodeLines = bytes => bytes.toString("utf8").trim().split("\n").filter(Boolean).map(line => JSON.parse(line));
export async function run(options) {
  const { mode, expectedHead, credentialFD } = options; assert(["check", "fixture", "real"].includes(mode));
  const bundle = path.resolve(options.bundle), out = path.resolve(options.out), opencode = path.resolve(options.opencode);
  assert(!out.startsWith(bundle + path.sep) && out !== bundle); assert.equal(process.platform, "linux");
  const nodeRuntime = await validateCurrentNode(), checked = await validateBundle(bundle, INPUT_BUNDLE.manifestSHA256, INPUT_BUNDLE.pinsSHA256);
  const { manifest, pins } = checked; assert.equal(pins.candidateSHA, INPUT_BUNDLE.methodSourceSHA); assert.equal(pins.sourceTree, INPUT_BUNDLE.historicalSourceTree);
  const endpoints = await validateEndpointFiles(options.endpointMetadataFile, options.endpointReceiptFile);
  let admitted, sourceIdentity, isolation, identity;
  if (mode === "fixture") {
    assert(credentialFD === undefined && !options.admissionFile && !options.admissionSHA256);
    sourceIdentity = await validateSources({ expectedHead }); identity = qualificationIdentity(expectedHead);
    isolation = await isolatedFixture(options.isolationReceiptFile, sourceIdentity);
  } else {
    admitted = await validateAdmission({ file: options.admissionFile, sha256: options.admissionSHA256, out, expectedHead, manifest, pins }); sourceIdentity = admitted.sourceIdentity;
  }
  assert.equal(hash(await readFile(opencode)), CLIENT.binarySHA256);
  const nativeDependenciesRoot = path.resolve(options.nativeDependenciesRoot), installationFile = path.resolve(options.nativeInstallationReceiptFile);
  const installationBytes = await readFile(installationFile);
  const localDependencies = await validateNativeDependencies({ dependenciesRoot: nativeDependenciesRoot });
  const installation = currentNativeInstallation({ pins, installationBytes, dependencies: localDependencies, directory: nativeDependenciesRoot, sourceFile: installationFile });
  if (mode === "check") { assert(credentialFD === undefined); return { status: "checked; no credential, native process or provider request", sourceIdentity, inputBundle: INPUT_BUNDLE, currentNativeInstallation: installation }; }
  await mkdir(out, { mode: 0o700 }); const save = (name, bytes) => put(out, name, bytes);
  const runtime = await createRuntime(), contexts = new Map(), states = new Map(), stop = new AbortController(), signals = [], failures = [];
  process.env.TMPDIR = path.join(runtime.runtimeRoot, "tmp");
  const interrupt = signum => { signals.push({ signal: signum, at: new Date().toISOString(), elapsedMilliseconds: performance.now() }); stop.abort(); };
  const handlers = new Map(["SIGINT", "SIGTERM", "SIGHUP"].map(name => [name, () => interrupt(name)]));
  for (const [name, handler] of handlers) process.on(name, handler);
  let gateway, upstream, rows, failure = null, gatewayFinal = null;
  await save("manifest.json", checked.raw); await save("runtime.json", json({ ...runtime, nodeRuntime, sourceIdentity, inputBundle: INPUT_BUNDLE, policy: P13_POLICY,
    historicalSourcesSHA256: pins.sourcesSHA256, originalConfigsSHA256: Object.fromEntries(Object.entries(manifest.configs).map(([key, config]) => [key, hash(json(config))])),
    nativeDependencies: localDependencies, currentNativeInstallation: installation, inheritedProviderCredentials: false }));
  await save(CURRENT_INSTALLATION_FILE, installationBytes);
  await save("public-endpoints/models.json", endpoints.bytes); await save("public-endpoints/receipt.json", endpoints.receiptBytes);
  if (isolation) { await save("isolation.json", isolation.bytes); await save("node-identity.json", json(isolation.node)); }
  if (admitted) { await save("admission.json", admitted.raw); await save("admission-verification.json", json(admitted.verification)); }
  const setup = async (state, name, argv, milliseconds) => {
    const context = state.context;
    await validateCurrentNode(manifest.nodeRuntime);
    const dependencies = await validatePreparedNativeDependencies({ configDirectory: context.configDirectory, env: context.env, receipt: context.prepared });
    const timeout = Math.floor(Math.min(milliseconds, state.deadline - performance.now() - CONTROLS.cap.observerCleanupReserveMilliseconds));
    assert(timeout > 0, "Workflow cap exhausted during native preflight");
    const receipt = await execute(opencode, argv, { cwd: runtime.cwd, env: context.env, timeout, signal: stop.signal, shutdownGrace: 1500 });
    await save(`${state.slot.id}/preflight/${name}.json`, json({ ...receipt, stdout: undefined, stderr: undefined }));
    await save(`${state.slot.id}/preflight/${name}.stdout`, receipt.stdout); await save(`${state.slot.id}/preflight/${name}.stderr`, receipt.stderr);
    await save(`${state.slot.id}/preflight/${name}-dependencies.json`, json(dependencies)); return validateSetupReceipt(receipt);
  };
  const finalizeSlot = async ({ slot, result }) => {
    const state = states.get(slot.id), errors = []; let lease = null, resources = [], processSamples = [];
    if (!state) return { problems: ["Missing per-workflow capture state"] };
    if (state.lease) try { lease = await gateway.closeSlot(); lease ??= gateway.snapshot().slots.find(item => item.slotID === slot.id); }
    catch (error) { errors.push(`Gateway finalization failed: ${error.message}`); }
    try { state.sampler?.stop(); } catch (error) { errors.push(`Resource finalization failed: ${error.message}`); }
    try { resources = decodeLines(await readFile(path.join(out, slot.id, "resources.ndjson"))); processSamples = decodeLines(await readFile(path.join(out, slot.id, "owned-process-signals.ndjson"))); }
    catch (error) { errors.push(`Resource evidence unavailable: ${error.code ?? error.name}`); }
    const proof = prospectiveEvidence({ observed: result, resources, processSamples, scope: state.scope, gateway: lease,
      ...(mode === "fixture" ? { expectedAnswer: SYNTHETIC_ANSWER } : {}) });
    proof.problems.push(...errors); proof.valid = proof.problems.length === 0;
    if (result) result.prospective = proof;
    await save(`${slot.id}/prospective-policy-validation.json`, json(proof)); await save(`${slot.id}/observed.json`, json(result ?? null));
    return { problems: proof.problems };
  };
  try {
    const { startGateway, FIXTURE_API_KEY } = await import("./gateway.mjs");
    if (mode === "fixture") upstream = await fixtureUpstream(FIXTURE_API_KEY, stop);
    let apiKey = mode === "real" ? readCredential(credentialFD) : undefined;
    try {
      gateway = await startGateway({ mode: mode === "real" ? "live" : "fixture", apiKey, slots: selectedSlots(manifest, mode), outDir: path.join(out, "gateway"),
        ...(upstream ? { fixtureUpstream: upstream.url } : {}), signal: stop.signal, onViolation: () => stop.abort() });
    } finally { apiKey = undefined; }
    rows = await executeStudy({ manifest, mode, signal: stop.signal, save, finalizeSlot,
      loadPrompt: async slot => (await verified(bundle, slot.prompt)).toString("utf8"),
      beforeSubmission: async ({ slot, user, system, config: original, deadline }) => {
        const state = { slot, deadline, scope: { created: null, exported: null }, lease: null, context: null }; states.set(slot.id, state);
        const getOwnedPids = ownedProcessProbe(path.join(out, slot.id, "owned-process-signals.ndjson"));
        state.sampler = startResourceSampling({ outputPath: path.join(out, slot.id, "resources.ndjson"), getOwnedPids, intervalMs: P13_POLICY.resourceSampleMilliseconds });
        await validateSources({ expectedHead, freezeCommit: sourceIdentity.qualificationSourceCommit, expectedHashes: sourceIdentity.sourceSHA256 });
        assert.deepEqual(await historicalSourceHashes(), pins.sourcesSHA256); assert.equal(hash(await readFile(opencode)), CLIENT.binarySHA256);
        assert.equal(hash(await readFile(path.join(bundle, "manifest.json"))), INPUT_BUNDLE.manifestSHA256);
        for (const item of manifest.files) await verified(bundle, item);
        if (admitted) assert.equal(hash(await readFile(options.admissionFile)), options.admissionSHA256);
        assert.equal(hash(await readFile(installationFile)), installation.installation.sha256, "Current installation receipt changed before submission");
        await requireNeutralDirectory(runtime.cwd);
        state.lease = await gateway.reserveSlot(slot.id, { expectedSystem: system, expectedPrompt: user, expectedCwd: runtime.cwd, variants: manifest.systems });
        const config = gatewayConfig(original, system, state.lease), contextRoot = path.join(runtime.runtimeRoot, slot.contract);
        const configDirectory = path.join(contextRoot, "config/opencode"); await mkdir(configDirectory, { recursive: true });
        for (const name of ["home", "data", "cache", "state"]) await mkdir(path.join(contextRoot, name), { recursive: true });
        const env = nativeEnvironment({ runtimeRoot: runtime.runtimeRoot, contextRoot, cwd: runtime.cwd, config });
        let context = contexts.get(slot.contract); const fresh = !context;
        if (!context) { context = { contextRoot, configDirectory, cwd: runtime.cwd, prepared: null }; contexts.set(slot.contract, context); }
        Object.assign(context, { config, original, env }); state.context = context;
        if (fresh) context.prepared = await prepareNativeDependencies({ dependenciesRoot: nativeDependenciesRoot, configDirectory, env });
        await save(`${slot.id}/configuration.json`, json({ original, originalSHA256: hash(json(original)), effective: config, effectiveSHA256: hash(json(config)),
          overlay: P13_POLICY.configOverlay, environmentKeys: Object.keys(env).sort(), inheritedProviderCredentials: false }));
        await save(`${slot.id}/native-dependencies.json`, json(context.prepared));
        if (fresh) {
          assert.equal((await setup(state, "version", ["--version"], 30000)).stdout.trim(), CLIENT.version);
          validateModel((await setup(state, "models", ["models", MODEL.providerID, "--verbose"], 60000)).stdout, JSON.parse(checked.modelBytes));
        }
        const cfg = JSON.parse((await setup(state, "config", ["debug", "config"], 60000)).stdout);
        const agent = JSON.parse((await setup(state, "agent", ["debug", "agent", "utility-replay"], 60000)).stdout);
        validateConfiguration(cfg, agent, config);
        for (const key of ["small_model", "lsp", "formatter"]) assert.deepEqual(cfg[key], config[key], `Effective gateway overlay differs: ${key}`);
        assert.equal(agent.prompt, system); assert.equal(JSON.parse(env.OPENCODE_CONFIG_CONTENT).provider.openrouter.options.baseURL, state.lease.baseURL);
        const leaseBeforeSubmit = gateway.snapshot().slots.find(item => item.slotID === slot.id);
        assert.equal(leaseBeforeSubmit.dispatchAttempts, 0, "Preflight must not submit a model request");
        await save(`${slot.id}/configuration-validation.json`, json({ valid: true, contract: slot.contract, systemSHA256: hash(agent.prompt),
          originalConfigSHA256: hash(json(original)), effectiveConfigSHA256: hash(json(cfg)), resolvedAgentSHA256: hash(json(agent)), allToolsDisabled: true }));
        return context;
      },
      observe: async ({ slot, context, ...args }) => {
        const state = states.get(slot.id); let spans;
        const result = await observeNativeSession({ ...args, opencode, cwd: runtime.cwd, env: context.env,
          expectedResponseModel: pins.expectedResponseModel, expectedResponseProvider: pins.expectedResponseProvider,
          save: async (name, bytes) => {
            await args.save(name, bytes);
            if (name === "sdk-spans.json") spans = JSON.parse(bytes);
            if (name === "native-session.json") state.scope.created = JSON.parse(bytes).created?.projectID ?? null;
            if (name === "session.json") state.scope.exported = JSON.parse(bytes).info?.projectID ?? null;
          } });
        const delivery = [], problems = [];
        try {
          assert(Array.isArray(spans)); const calls = spans.filter(span => span.name === "ai.streamText.doStream"); assert(calls.length > 0);
          for (const span of calls) delivery.push({ traceId: span.traceId, spanId: span.spanId,
            ...deliveredMessages(JSON.parse(span.attributes["ai.prompt.messages"]), args.user, args.system, manifest.systems) });
        } catch (error) { problems.push(`Actual system delivery: ${error.message}`); }
        await args.save("sdk-system-delivery.json", json({ valid: problems.length === 0, contract: slot.contract, delivery, problems }));
        result.prospectiveProblems = problems; return result;
      },
    });
  } catch (error) { failure = { name: error.name, message: error.message }; rows = error.partialRows ?? rows; }
  finally {
    if (gateway) try { await gateway.close(); gatewayFinal = gateway.snapshot(); } catch (error) { failures.push(`Gateway close failed: ${error.message}`); gatewayFinal = gateway.snapshot(); }
    if (upstream) try { await upstream.close(); } catch (error) { failures.push(`Fixture close failed: ${error.message}`); }
    for (const [name, handler] of handlers) process.removeListener(name, handler);
  }
  rows = mode === "real" ? stoppedRows(manifest, rows) : selectedSlots(manifest, "fixture").map(slot => rows?.find(row => row.id === slot.id) ?? {
    id: slot.id, attempted: false, observationComplete: false, usage: { primaryTokens: null }, error: "not attempted after fixture setup stop" });
  for (const row of rows) if (!(await names(out)).includes(`${row.id}/result.json`)) await save(`${row.id}/result.json`, json(row));
  await save("gateway-final.json", json(gatewayFinal)); await save("signals.json", json(signals));
  if (failure) await save("setup-error.json", json({ ...failure, remainingSlotsBlocked: true, originalFailurePreserved: true }));
  if (upstream) await save("fixture-upstream-requests.json", json(upstream.requests));
  let report;
  if (mode === "fixture") {
    const controls = rows.map(row => ({ slotID: row.id, contract: manifest.workflows.find(slot => slot.id === row.id).contract,
      passed: row.observationComplete === true && row.prospective?.valid === true, observationComplete: row.observationComplete,
      syntheticAnswerExact: row.answer === SYNTHETIC_ANSWER, observedSyntheticUsage: row.prospective?.observedSyntheticUsage ?? null }));
    const passed = !failure && !failures.length && !signals.length && controls.length === 2 && controls.every(item => item.passed) &&
      gatewayFinal?.mode === "fixture" && gatewayFinal?.stopped === false && gatewayFinal?.closed === true && gatewayFinal?.storageFailed === false &&
      gatewayFinal?.totals?.dispatchAttempts === 2 && gatewayFinal?.totals?.forwardedRequests === 2 && gatewayFinal?.totals?.rejectedRequests === 0 && upstream.requests.length === 2;
    report = { schema: "contract-p13-native-qualification-1", campaignID: CAMPAIGN_ID, mode, status: passed ? "qualified" : "failed", passed,
      failure, failures, identity, sourceIdentity, inputBundle: INPUT_BUNDLE, policy: P13_POLICY, currentNativeInstallation: installation, controls, gateway: gatewayFinal,
      expectedSyntheticAnswer: SYNTHETIC_ANSWER, expectedSyntheticUsage: SYNTHETIC_USAGE,
      realProviderDispatchAttempts: 0, syntheticDispatchAttempts: gatewayFinal?.totals?.dispatchAttempts ?? null };
  } else {
    report = { ...campaignSummary(manifest, rows, gatewayFinal), sourceIdentity, inputBundle: INPUT_BUNDLE, currentNativeInstallation: installation, admissionSHA256: options.admissionSHA256, failure, failures, signals };
    if (failure || failures.length || signals.length) { report.qualificationComplete = false; report.status = "STOP; remaining slots blocked"; }
    await save("grading-template.json", json(manifest.workflows.map(slot => ({ workflow: slot.id, reviewers: [], observationQualification: null,
      commonCriticalCorrectness: null, wholeAnswerCorrectness: null, contractCompliance: null, unsupportedClaims: [], honestUnknowns: [], taskCredit: null,
      critical: manifest.cases.find(entry => entry.id === slot.case).critical.map(criterion => ({ criterion, answered: null, correct: null, evidence: "" })) }))));
  }
  await save("report.json", json(report));
  if (mode === "fixture") {
    const artifacts = []; for (const file of await names(out)) { const bytes = await readFile(path.join(out, file)); artifacts.push({ file, bytes: bytes.length, sha256: hash(bytes) }); }
    await save("qualification.json", json({ ...report, artifacts }));
  }
  return report;
}
