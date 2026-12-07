// Independent Lamport review of retained evidence only. No native, installer, server, provider or credential calls.
import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
const root = '/workspace/scratch/0bf89586e39f/p13-integration';
const requestFile = '/tmp/louis100-p13-method-review-request-37e6360.json';
const read = file => readFile(file);
const text = async file => (await read(file)).toString('utf8');
const load = async file => JSON.parse(await read(file));
const norm = value => JSON.parse(JSON.stringify(value));
const ndjson = async file => (await text(file)).trim().split('\n').filter(Boolean).map(line => JSON.parse(line));
const mod = file => import(pathToFileURL(path.join(root, file)).href);
const p = await mod('scripts/observed-output/contract-p13/plan.mjs');
const a = await mod('scripts/observed-output/contract-p13/admission.mjs');
const { validateBundle } = await mod('scripts/observed-output/contract-v11/bundle.mjs');
const { analyze } = await mod('scripts/observed-output/utility-client-evidence.mjs');
const { sseDecoder } = await mod('scripts/observed-output/utility-client-native-events.mjs');
const { observationStatus } = await mod('scripts/observed-output/contract-v11/accounting.mjs');
const { lifecycleProblems } = await mod('scripts/observed-output/utility-client-lifecycle.mjs');
const { deliveredMessages } = await mod('scripts/observed-output/contract-v11/qualification-checks.mjs');
const { OPENROUTER_BODY, validateConfiguration, validateModel } = await mod('scripts/observed-output/utility-client.mjs');
const { validateSetupReceipt } = await mod('scripts/observed-output/contract-v11/plan.mjs');
const { validateNativeDependencyReceipt } = await mod('scripts/observed-output/utility-client-dependencies.mjs');
const { requireUnprivilegedIdentity } = await mod('diagnostics/native-stop-repro/ci-network-identity.mjs');
const request = await load(requestFile), { binding } = request;
assert.deepEqual(binding.policy, p.P13_POLICY); assert.deepEqual(binding.inputBundle, p.INPUT_BUNDLE);
assert.equal(binding.campaignID, p.CAMPAIGN_ID);
assert.equal(binding.outputDirectory, '/tmp/louis100-p13-execution-20261206');
const identity = await p.validateSources({ expectedHead: binding.freezeCommit, expectedHashes: binding.sourceSHA256 });
const { manifest, pins, modelBytes } = await validateBundle(request.historicalBundle, binding.inputBundle.manifestSHA256, binding.inputBundle.pinsSHA256);
const fixture = request.fixtureRoot, artifact = path.dirname(fixture);
const f = name => path.join(fixture, name);
const qualification = await load(f('qualification.json'));
assert.equal(p.hash(await read(f('qualification.json'))), request.qualificationSHA256);
assert.deepEqual(qualification.sourceIdentity, identity);
assert.deepEqual(qualification.policy, binding.policy);
assert.deepEqual(qualification.inputBundle, binding.inputBundle);
assert.deepEqual(qualification.controls.map(x => x.slotID), p.selectedSlots(manifest, 'fixture').map(x => x.id));
assert.equal(p.hash(await read(request.assets.authorization.sourceFile)), request.authorizationSHA256);
assert.equal(p.hash(await read(request.assets.campaign.sourceFile)), request.campaignSHA256);
a.validateAuthorization(await load(request.assets.authorization.sourceFile));
const canonicalReplay = await a.checkQualification({ out: fixture, bundle: request.historicalBundle, expectedHead: binding.freezeCommit });
assert.equal(canonicalReplay.passed, true);
const runtime = await load(f('runtime.json'));
const installationBytes = await read(f(p.CURRENT_INSTALLATION_FILE));
assert.deepEqual(installationBytes, await read(path.join(artifact, 'ci/native-dependency-installation/report.json')));
const installation = a.validateCurrentInstallationEvidence({ report: qualification, runtime, installationBytes, pins });
assert.equal(installation.sourceFile, '/tmp/louis100-p13-evidence-47736516807-1/native-dependency-installation/report.json');
assert.equal(installation.directory, '/tmp/louis100-p13-dependencies-47736516807-1');
const installed = JSON.parse(installationBytes);
for (const item of installed.artifacts) {
  const bytes = await read(path.join(artifact, 'ci/native-dependency-installation', item.file));
  assert.equal(bytes.length, item.bytes); assert.equal(p.hash(bytes), item.sha256);
}
assert.deepEqual(await load(path.join(artifact, 'ci/native-dependency-installation/descendants.json')), installed.ownership);
const installCommand = await load(path.join(artifact, 'ci/native-dependency-installation/command.json'));
for (const key of ['command', 'environment', 'proxyEnvironment', 'configuration']) assert.deepEqual(installCommand[key], installed[key]);
assert.throws(() => p.currentNativeInstallation({ pins, installationBytes: Buffer.from(awaitNever()), dependencies: runtime.nativeDependencies,
  directory: installation.directory, sourceFile: installation.sourceFile }));
function awaitNever() { return 'invalid JSON for a negative offline control'; }
const historicalInstallation = await read(path.join(request.historicalBundle, 'native-dependencies/local-installation.json'));
assert.throws(() => p.currentNativeInstallation({ pins, installationBytes: historicalInstallation, dependencies: runtime.nativeDependencies,
  directory: installation.directory, sourceFile: installation.sourceFile }), /installation and qualified source directories differ/);
const bootstrap = await load(f('isolation.json')), node = await load(f('node-identity.json'));
requireUnprivilegedIdentity(node.identity, bootstrap.originalIdentity);
requireUnprivilegedIdentity(bootstrap.droppedIdentity, bootstrap.originalIdentity);
assert.deepEqual(node.identity, node.identityAfter);
assert.deepEqual(node.identity.namespaces, bootstrap.droppedIdentity.namespaces);
assert.deepEqual(p.currentNetworkReceipt(node.network, bootstrap.droppedIdentity.namespaces.net), node.network);
assert.deepEqual(bootstrap.network.interfaces, ['lo']); assert.equal(bootstrap.network.loopbackFlags & 9, 9);
assert.equal(node.schema, 'contract-p13-node-identity-2');
const badNetwork = structuredClone(node.network);
badNetwork.networkDevices += `eth0: ${Array(16).fill('0').join(' ')}\n`;
assert.throws(() => p.currentNetworkReceipt(badNetwork, node.identity.namespaces.net), /non-loopback/);
const gateway = await load(f('gateway-final.json'));
assert.deepEqual(gateway, await load(f('gateway/gateway-summary.json')));
assert.deepEqual(gateway, qualification.gateway);
assert.equal(gateway.mode, 'fixture'); assert.equal(gateway.stopped, false); assert.equal(gateway.closed, true);
assert.equal(gateway.storageFailed, false); assert.equal(gateway.usageUnknown, true); assert.deepEqual(gateway.violations, []);
assert.deepEqual(gateway.totals, { dispatchAttempts: 2, forwardedRequests: 2, rejectedRequests: 0 });
const journal = await ndjson(f('gateway/gateway-events.ndjson'));
journal.forEach((row, index) => assert.equal(row.sequence, index));
assert.deepEqual(journal.at(-1).receipt, gateway);
assert.equal(journal.filter(x => x.kind === 'dispatch_intent').length, 2);
const upstream = await load(f('fixture-upstream-requests.json')); assert.equal(upstream.length, 2);
const content = message => typeof message.content === 'string' ? message.content : message.content.map(x => x.text).join('');
const controls = [], sessions = new Set(), attempts = new Set();
let previousResourceFinish;
for (const [index, control] of qualification.controls.entries()) {
  const id = control.slotID, dir = path.join(fixture, id), s = file => path.join(dir, file);
  const slot = manifest.workflows.find(x => x.id === id); assert(slot);
  const user = await text(s('prompt.txt')), system = await text(s('system.txt'));
  assert.equal(p.hash(user), slot.prompt.sha256); assert.equal(p.hash(system), slot.systemSHA256);
  assert.equal(system, manifest.systems[slot.contract]);
  assert.equal(user, await text(path.join(request.historicalBundle, slot.prompt.file)));
  const exported = await load(s('session.json')), native = await load(s('native-session.json'));
  const spans = await load(s('sdk-spans.json')), records = await ndjson(s('native-events.ndjson'));
  const sse = await read(s('native-events.sse')), decoded = [];
  const decoder = sseDecoder(event => decoded.push(event));
  // Different chunk boundaries than the capture; decoding must still recover identical complete events.
  for (let offset = 0; offset < sse.length; offset += 137) decoder.push(sse.subarray(offset, offset + 137));
  decoder.finish(); assert.deepEqual(decoded, records.map(x => x.event));
  const cli = await load(s('process.json')), backendRaw = await load(s('backend-process.json'));
  const exportReceipt = await load(s('export-process.json')), nativeStatus = await load(s('native-events-status.json'));
  const lifecycleRaw = await load(s('native-lifecycle.json')), telemetry = await load(s('telemetry-status.json'));
  const barrier = await load(s('native-evidence-barrier.json'));
  assert.equal(sse.length, nativeStatus.bytes); assert.equal(records.length, nativeStatus.records);
  assert.deepEqual(telemetry.errors, []); assert.deepEqual(telemetry.accessBlocks, []); assert.deepEqual(nativeStatus.errors, []);
  assert.equal(nativeStatus.reconnects, 0); assert.equal(nativeStatus.termination.frameComplete, true);
  assert.equal(barrier.nativeSessionID, native.sessionID); assert.equal(exported.info.id, native.sessionID);
  assert.equal(native.created.projectID, 'global'); assert.equal(exported.info.projectID, 'global');
  assert.equal(native.created.directory, runtime.cwd); assert.equal(exported.info.directory, runtime.cwd);
  assert.deepEqual(native.initialMessages, []); assert.equal(native.submitted, true);
  assert(!sessions.has(native.sessionID)); sessions.add(native.sessionID);
  const backend = { ...backendRaw, stdout: await text(s('backend.stdout')), stderr: await text(s('backend.stderr')) };
  delete backend.evidenceReadyAt;
  const lifecycle = { ...lifecycleRaw }; delete lifecycle.evidenceReadyAt;
  assert.deepEqual(lifecycleProblems({ backendReceipt: backend, backendURL: backend.url, eventsStatus: nativeStatus, lifecycle }), []);
  const execution = { ...cli, stdout: await text(s('stdout.jsonl')), stderr: await text(s('stderr.txt')) };
  const [providerID, ...modelParts] = p.MODEL.native.split('/');
  const args = { spans, nativeEvents: { records, sessionID: native.sessionID }, exported, user, system, cwd: runtime.cwd,
    expectedModel: { providerID, modelID: modelParts.join('/') }, expectedResponseModel: pins.expectedResponseModel,
    expectedResponseProvider: pins.expectedResponseProvider, allowedResponseModels: p.MODEL.allowedResponseModels,
    exitCode: cli.exitCode, signal: cli.signal, collectorErrors: [...telemetry.errors, ...nativeStatus.errors] };
  const analysis = analyze(args);
  assert.equal(analysis.structuralSuccess, true); assert.equal(analysis.policyViolation, false);
  assert.deepEqual(analysis.problems, []); assert.deepEqual(analysis.accountingProblems, []);
  assert.equal(analysis.observedModelCalls, 1); assert.equal(analysis.nativeRetries, 0);
  assert.equal(analysis.answer, p.SYNTHETIC_ANSWER); assert.equal(analysis.usage.primaryTokens, 49);
  const attempt = analysis.attempts[0]; assert.equal(analysis.attempts.length, 1);
  assert.equal(attempt.usage.inputTokens, 42); assert.equal(attempt.usage.outputTokens, 7); assert.equal(attempt.reportedCost, 0);
  const aid = `${attempt.traceId}/${attempt.spanId}`; assert(!attempts.has(aid)); attempts.add(aid);
  const observed = await load(s('observed.json')), row = await load(s('result.json'));
  assert.deepEqual(norm(analysis), observed.analysis, 'Saved analysis differs from independent raw replay');
  assert.deepEqual(norm(execution), observed.execution); assert.deepEqual(norm(backend), observed.backendReceipt);
  assert.deepEqual(exportReceipt, observed.exportReceipt); assert.deepEqual(lifecycle, observed.lifecycle);
  assert.deepEqual(nativeStatus, observed.nativeEventsStatus); assert.equal(barrier.evidenceReadyAt, observed.evidenceReadyAt);
  for (const key of ['answer', 'usage', 'attempts', 'observedModelCalls', 'nativeRetries']) assert.deepEqual(norm(analysis[key]), row[key]);
  const reconstructed = { attempted: cli.spawned, execution, backendReceipt: backend, exportReceipt, nativeSessionID: native.sessionID,
    nativeEventsStatus: nativeStatus, lifecycle, analysis, evidenceReadyAt: barrier.evidenceReadyAt };
  assert.equal(observationStatus(reconstructed).complete, true);
  const resources = await ndjson(s('resources.ndjson')), processSamples = await ndjson(s('owned-process-signals.ndjson'));
  for (const rows of [resources, processSamples]) for (let i = 1; i < rows.length; i++) assert(rows[i].monotonicMs >= rows[i - 1].monotonicMs);
  const resourceStart = resources[0].monotonicMs, resourceFinish = resources.at(-1).monotonicMs;
  const spacing = previousResourceFinish === undefined ? null : resourceStart - previousResourceFinish;
  if (spacing !== null) assert(spacing >= 10000); previousResourceFinish = resourceFinish;
  const gate = gateway.slots[index]; assert.equal(gate.slotID, id); assert.equal(gate.ordinal, index + 1);
  const freshProof = p.prospectiveEvidence({ observed: reconstructed, resources, processSamples,
    scope: { created: native.created.projectID, exported: exported.info.projectID }, gateway: gate, expectedAnswer: p.SYNTHETIC_ANSWER });
  assert.equal(freshProof.valid, true); assert.deepEqual(freshProof, await load(s('prospective-policy-validation.json')));
  assert.deepEqual(freshProof, observed.prospective); assert.deepEqual(freshProof, row.prospective);
  const reqFile = f(`gateway/${String(index + 1).padStart(2, '0')}-${id}/request-body.bin`);
  const reqBytes = await read(reqFile), body = JSON.parse(reqBytes);
  assert.deepEqual(reqBytes, Buffer.from(JSON.stringify(body)));
  assert.deepEqual(Object.keys(body).sort(), ['max_tokens', 'messages', 'model', 'provider', 'reasoning', 'stream', 'temperature', 'usage']);
  assert.equal(body.model, p.MODEL.modelID); assert.equal(body.max_tokens, 4096); assert.equal(body.temperature, 0); assert.equal(body.stream, true);
  assert.deepEqual(body.provider, OPENROUTER_BODY.provider); assert.deepEqual(body.reasoning, OPENROUTER_BODY.reasoning); assert.deepEqual(body.usage, { include: true });
  const delivery = deliveredMessages(body.messages, user, system, manifest.systems);
  assert.deepEqual(delivery, gate.request.delivery); assert.equal(reqBytes.length, gate.request.bytes); assert.equal(p.hash(reqBytes), gate.request.sha256);
  assert.equal(upstream[index].method, 'POST'); assert.equal(upstream[index].url, '/api/v1/chat/completions');
  assert.equal(upstream[index].sha256, gate.request.sha256); assert.equal(upstream[index].bytes, reqBytes.length);
  const sdkCall = spans.filter(x => x.name === 'ai.streamText.doStream'); assert.equal(sdkCall.length, 1);
  const sdkMessages = JSON.parse(sdkCall[0].attributes['ai.prompt.messages']);
  assert.deepEqual(body.messages.map(x => ({ role: x.role, text: content(x) })), sdkMessages.map(x => ({ role: x.role, text: content(x) })));
  const sdkDelivery = await load(s('sdk-system-delivery.json'));
  assert.equal(sdkDelivery.valid, true); assert.deepEqual(sdkDelivery.problems, []);
  assert.deepEqual(sdkDelivery.delivery, [{ traceId: sdkCall[0].traceId, spanId: sdkCall[0].spanId, ...deliveredMessages(sdkMessages, user, system, manifest.systems) }]);
  const response = await read(f(`gateway/${String(index + 1).padStart(2, '0')}-${id}/response-body.bin`));
  assert.equal(response.length, gate.response.bytes); assert.equal(p.hash(response), gate.response.sha256);
  const responseFrames = response.toString('utf8').trim().split('\n\n').map(frame => { assert(frame.startsWith('data: ')); return frame.slice(6); });
  assert.equal(responseFrames.pop(), '[DONE]'); assert.equal(responseFrames.length, 2);
  const responseData = responseFrames.map(x => JSON.parse(x));
  assert(responseData.every(x => x.model === p.MODEL.modelID && x.provider === p.MODEL.responseProvider));
  assert.equal(responseData[0].choices[0].delta.content, p.SYNTHETIC_ANSWER);
  assert.equal(responseData[1].choices[0].finish_reason, 'stop');
  assert.equal(responseData[1].usage.prompt_tokens, 42); assert.equal(responseData[1].usage.completion_tokens, 7);
  assert.equal(responseData[1].usage.total_tokens, 49); assert.equal(responseData[1].usage.cost, 0);
  const events = journal.filter(x => x.slotID === id);
  assert.deepEqual(events.map(x => x.kind), ['slot_reserved', 'dispatch_intent', 'request_body_complete', 'response_headers', 'transport_finished', 'slot_closed']);
  assert(Date.parse(events[1].at) <= Date.parse(upstream[index].at)); assert.deepEqual(events.at(-1).receipt, gate);
  const configuration = await load(s('configuration.json'));
  assert.deepEqual(configuration.original, manifest.configs[slot.contract]); assert.equal(configuration.originalSHA256, p.hash(p.json(configuration.original)));
  assert.equal(configuration.effectiveSHA256, p.hash(p.json(configuration.effective)));
  const endpoint = new URL(configuration.effective.provider.openrouter.options.baseURL); assert.equal(endpoint.hostname, '127.0.0.1'); assert.equal(endpoint.protocol, 'http:');
  assert(!configuration.effective.provider.openrouter.options.apiKey.startsWith('sk-or-'));
  for (const phase of ['version', 'models', 'config', 'agent']) {
    validateSetupReceipt(await load(s(`preflight/${phase}.json`)));
    const deps = validateNativeDependencyReceipt(await load(s(`preflight/${phase}-dependencies.json`)), { stage: 'before-backend' });
    assert.equal(deps.sourceDirectory, installation.directory); assert(Date.parse(deps.validatedAt) <= Date.parse(backend.readyAt));
  }
  assert.equal((await text(s('preflight/version.stdout'))).trim(), p.CLIENT.version);
  validateModel(await text(s('preflight/models.stdout')), JSON.parse(modelBytes));
  validateConfiguration(await load(s('preflight/config.stdout')), await load(s('preflight/agent.stdout')), configuration.effective);
  assert.equal((await load(s('preflight/agent.stdout'))).prompt, system);
  const prepared = validateNativeDependencyReceipt(await load(s('native-dependencies.json')), { stage: 'prepared' });
  assert.equal(prepared.sourceDirectory, installation.directory);
  assert(Date.parse(runtime.nativeDependencies.validatedAt) <= Date.parse(prepared.validatedAt));
  const badSpans = structuredClone(spans); badSpans.find(x => x.name === 'ai.streamText.doStream').attributes['ai.usage.inputTokens']++;
  const badUsage = analyze({ ...args, spans: badSpans }); assert(badUsage.accountingProblems.length > 0); assert.equal(badUsage.usage.primaryTokens, null);
  const badExport = structuredClone(exported); badExport.messages.at(-1).parts.find(x => x.type === 'text').text = '__tampered_fixture_text__';
  assert.equal(analyze({ ...args, exported: badExport }).structuralSuccess, false);
  controls.push({ slotID: id, contract: slot.contract, sessionID: native.sessionID, sdkCalls: analysis.observedModelCalls, nativeRetries: analysis.nativeRetries,
    sdkSpans: spans.length, nativeEvents: records.length, nativeSSEBytes: sse.length, analysisByteEquivalentAfterJSONNormalization: true,
    syntheticAnswerExact: true, syntheticUsage: { inputTokens: 42, outputTokens: 7, primaryTokens: 49, reportedCost: 0 },
    resourceRecords: resources.length, ownedProcessRecords: processSamples.length, resourceDurationMilliseconds: resourceFinish - resourceStart,
    intervalAfterPreviousResourceFinishMilliseconds: spacing, resourceProofRecomputed: true,
    backend: { pid: backend.worker.pid, starttime: backend.worker.starttime, signal: backend.signal, forced: backend.forced,
      cleanupComplete: backend.cleanupComplete, stopReason: backend.stopRequest.reason, evidenceReadyAt: barrier.evidenceReadyAt,
      requestedAt: backend.stopRequest.requestedAt, closedAt: backend.closedAt },
    gateway: { dispatchAttempts: gate.dispatchAttempts, forwardedRequests: gate.forwardedRequests, rejectedRequests: gate.rejectedRequests,
      requestSHA256: gate.request.sha256, responseSHA256: gate.response.sha256, usageUnknown: gate.usageUnknown },
    currentDependenciesReconciled: true, negativeInMemoryControls: { contradictorySDKUsageRejected: true, tamperedExportTextRejected: true } });
}
assert.deepEqual(await load(f('signals.json')), []);
const result = { schema: 'contract-p13-lamport-raw-replay-1', status: 'passed', reviewer: 'Lamport',
  reviewedAtUTC: new Date().toISOString(), sourceCommit: binding.freezeCommit, reviewRequestSHA256: p.hash(await read(requestFile)),
  qualificationSHA256: request.qualificationSHA256, canonicalQualificationReplay: canonicalReplay,
  currentInstallation: installation, currentInstallationByteExactToCI: true, historicalInstallationSubstitutionRejected: true,
  addresslessExternalInterfaceRejected: true, originalFilesModified: false, providerRequests: 0, nativeClientExecutions: 0,
  credentialAccess: false, gatewayJournalEntries: journal.length, gatewayTotals: gateway.totals, realProviderDispatchAttemptsInFixture: 0,
  isolation: { originalNetwork: bootstrap.originalIdentity.namespaces.net, qualifiedNetwork: node.identity.namespaces.net,
    uid: node.identity.uid[0], groups: node.identity.groups, capabilities: node.identity.capabilities, noNewPrivs: node.identity.noNewPrivs,
    currentInterfaces: node.network.interfaces, bootstrapLoopbackFlags: bootstrap.network.loopbackFlags }, controls,
  limits: ['Synthetic qualification does not establish live provider availability, provider acceptance, billing, or semantic benchmark success.',
    'SDK and gateway observations retain their distinct meanings; gateway usage stays unknown.',
    'The published first-creation branch and attempt checks are not a durable lock against manual branch deletion and recreation.'] };
await writeFile('/tmp/louis100-p13-lamport-raw-replay.json', p.json(result), { flag: 'wx', mode: 0o600 });
console.log(p.json(result));
