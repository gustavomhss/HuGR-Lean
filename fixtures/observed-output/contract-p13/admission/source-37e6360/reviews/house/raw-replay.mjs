// House independent read-only replay of retained P13 qualification evidence.
// No native client, provider transport, CI launch, credential read, or original-file mutation.
import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { analyze } from '/workspace/scratch/0bf89586e39f/p13-integration/scripts/observed-output/utility-client-evidence.mjs';
import { sseDecoder } from '/workspace/scratch/0bf89586e39f/p13-integration/scripts/observed-output/utility-client-native-events.mjs';
import { lifecycleProblems } from '/workspace/scratch/0bf89586e39f/p13-integration/scripts/observed-output/utility-client-lifecycle.mjs';
import { observationStatus } from '/workspace/scratch/0bf89586e39f/p13-integration/scripts/observed-output/contract-v11/accounting.mjs';
import { deliveredMessages } from '/workspace/scratch/0bf89586e39f/p13-integration/scripts/observed-output/contract-v11/qualification-checks.mjs';
import { validateBundle } from '/workspace/scratch/0bf89586e39f/p13-integration/scripts/observed-output/contract-v11/bundle.mjs';
import { checkQualification, validateAuthorization, validateCurrentInstallationEvidence } from '/workspace/scratch/0bf89586e39f/p13-integration/scripts/observed-output/contract-p13/admission.mjs';
import { MODEL, OPENROUTER_BODY } from '/workspace/scratch/0bf89586e39f/p13-integration/scripts/observed-output/utility-client.mjs';
import { CAMPAIGN_ID, P13_POLICY, INPUT_BUNDLE, SOURCE_FILES, SYNTHETIC_ANSWER, selectedSlots, validateSources, prospectiveEvidence, hash, json } from '/workspace/scratch/0bf89586e39f/p13-integration/scripts/observed-output/contract-p13/plan.mjs';

const requestFile = '/tmp/louis100-p13-method-review-request-37e6360.json';
const request = JSON.parse(await readFile(requestFile));
const source = request.binding.freezeCommit, out = request.fixtureRoot;
assert.equal(source, '37e636076609d6274d9b4edcfa7e4b56fd7197af');
const artifactRoot = path.dirname(out), base = path.dirname(artifactRoot);
const load = async file => JSON.parse(await readFile(path.join(out, file)));
const bytes = file => readFile(path.join(out, file));
const lines = async file => (await bytes(file)).toString('utf8').trim().split('\n').filter(Boolean).map(line => JSON.parse(line));
const normalize = value => JSON.parse(JSON.stringify(value));
const omit = (value, keys) => Object.fromEntries(Object.entries(value).filter(([key]) => !keys.includes(key)));
const qualification = await load('qualification.json');
assert.equal(hash(await bytes('qualification.json')), request.qualificationSHA256);
for (const asset of Object.values(request.assets)) {
  const b = await readFile(asset.sourceFile); assert.equal(b.length, asset.bytes); assert.equal(hash(b), asset.sha256);
}
const authorization = JSON.parse(await readFile(request.assets.authorization.sourceFile));
validateAuthorization(authorization);
assert.equal(request.authorizationSHA256, request.assets.authorization.sha256);
assert.equal(request.campaignSHA256, request.assets.campaign.sha256);
assert.equal(JSON.parse(await readFile(request.assets.campaign.sourceFile)).campaignID, CAMPAIGN_ID);
assert.equal(request.binding.campaignID, CAMPAIGN_ID);
assert.equal(request.binding.outputDirectory, '/tmp/louis100-p13-execution-20261206');
assert.deepEqual(request.binding.inputBundle, INPUT_BUNDLE);
assert.deepEqual(request.binding.policy, P13_POLICY);
assert.deepEqual(Object.keys(request.binding.sourceSHA256).sort(), [...SOURCE_FILES].sort());
const identity = await validateSources({ expectedHead: source, freezeCommit: source, expectedHashes: request.binding.sourceSHA256 });
assert.deepEqual(identity, qualification.sourceIdentity);
const checked = await validateBundle(request.historicalBundle, INPUT_BUNDLE.manifestSHA256, INPUT_BUNDLE.pinsSHA256);
const { manifest, pins } = checked;
assert.equal(Object.keys(pins.sourcesSHA256).length, 70);
const verified = await checkQualification({ out, bundle: request.historicalBundle, expectedHead: source });
const runtime = await load('runtime.json'), gateway = await load('gateway-final.json');
const installBytes = await bytes('native-dependencies/current-installation.json');
assert.deepEqual(installBytes, await readFile(path.join(artifactRoot, 'ci/native-dependency-installation/report.json')));
const installation = validateCurrentInstallationEvidence({ report: qualification, runtime, installationBytes: installBytes, pins });
assert.deepEqual(await bytes('manifest.json'), checked.raw);
assert.deepEqual(await load('signals.json'), []);
assert.deepEqual(qualification.controls.map(c => c.slotID), selectedSlots(manifest, 'fixture').map(s => s.id));

const ci = JSON.parse(await readFile(request.assets.ciRecord.sourceFile));
for (const [key, value] of Object.entries({ id: 47736516807, head_sha: source, status: 'completed', conclusion: 'success', run_attempt: 1, event: 'push', path: '.github/workflows/contract-p13-replication.yml' })) assert.equal(ci[key], value);
assert.equal(ci.repository.full_name, 'gustavomhss/HuGR-Lean');
const jobs = JSON.parse(await readFile(path.join(base, 'actions-jobs.json'))).jobs;
assert.equal(jobs.length, 1); assert.equal(jobs[0].id, 146357719898); assert.equal(jobs[0].run_id, ci.id); assert.equal(jobs[0].conclusion, 'success');
assert(jobs[0].steps.filter(s => [10, 11].includes(s.number)).every(s => s.conclusion === 'success'));
assert(jobs[0].steps.filter(s => [12, 13, 14].includes(s.number)).every(s => s.conclusion === 'skipped'));
const archive = await readFile(request.archive.file);
assert.equal(archive.length, request.archive.bytes); assert.equal(hash(archive), request.archive.sha256);
const artifacts = JSON.parse(await readFile(path.join(base, 'actions-artifacts.json'))).artifacts;
assert.equal(artifacts.length, 1); assert.equal(artifacts[0].digest, 'sha256:' + hash(archive));
assert.equal(artifacts[0].workflow_run.head_sha, source); assert.equal(artifacts[0].workflow_run.id, ci.id);
const bootstrap = await load('isolation.json'), node = await load('node-identity.json');
assert.equal(node.identity.noNewPrivs, 1); assert.deepEqual(node.network.interfaces, ['lo']);
assert.equal(node.identity.namespaces.net, bootstrap.droppedIdentity.namespaces.net);
assert.notEqual(node.identity.namespaces.net, bootstrap.originalIdentity.namespaces.net);

const journal = await lines('gateway/gateway-events.ndjson');
journal.forEach((entry, i) => assert.equal(entry.sequence, i));
assert.equal(journal.filter(e => e.kind === 'dispatch_intent').length, 2);
assert.equal(journal.filter(e => e.kind === 'request_body_complete').length, 2);
assert.deepEqual(await load('gateway/gateway-summary.json'), gateway);
const upstream = await load('fixture-upstream-requests.json'); assert.equal(upstream.length, 2);
const controls = [], sessions = new Set(), attemptIDs = new Set();
let previousClosedAt;
for (const control of qualification.controls) {
  const id = control.slotID, prefix = id + '/', observed = await load(prefix + 'observed.json'), row = await load(prefix + 'result.json');
  const spans = await load(prefix + 'sdk-spans.json'), records = await lines(prefix + 'native-events.ndjson');
  const nativeSession = await load(prefix + 'native-session.json'), exported = await load(prefix + 'session.json');
  const processReceipt = await load(prefix + 'process.json'), telemetry = await load(prefix + 'telemetry-status.json');
  const eventStatus = await load(prefix + 'native-events-status.json'), rawSSE = await bytes(prefix + 'native-events.sse');
  const nativeEvents = [], decoder = sseDecoder(event => nativeEvents.push(event)); decoder.push(rawSSE); decoder.finish();
  assert.deepEqual(nativeEvents, records.map(record => record.event), 'Raw native SSE differs from the retained parsed event stream');
  assert.equal(rawSSE.length, eventStatus.bytes); assert.equal(records.length, eventStatus.records);
  assert.deepEqual(telemetry.errors, []); assert.deepEqual(telemetry.accessBlocks, []); assert.deepEqual(eventStatus.errors, []);
  assert.deepEqual(eventStatus, observed.nativeEventsStatus);
  assert.deepEqual(processReceipt, omit(observed.execution, ['stdout', 'stderr']));
  assert.equal((await bytes(prefix + 'stdout.jsonl')).toString(), observed.execution.stdout);
  assert.equal((await bytes(prefix + 'stderr.txt')).toString(), observed.execution.stderr);
  assert.deepEqual(await load(prefix + 'export-process.json'), observed.exportReceipt);
  assert.deepEqual(await load(prefix + 'backend-process.json'), { ...omit(observed.backendReceipt, ['stdout', 'stderr']), evidenceReadyAt: observed.evidenceReadyAt });
  assert.equal((await bytes(prefix + 'backend.stdout')).toString(), observed.backendReceipt.stdout);
  assert.equal((await bytes(prefix + 'backend.stderr')).toString(), observed.backendReceipt.stderr);
  assert.deepEqual(await load(prefix + 'native-lifecycle.json'), { ...observed.lifecycle, evidenceReadyAt: observed.evidenceReadyAt });
  const lifecycleFaults = lifecycleProblems({ backendReceipt: observed.backendReceipt, backendURL: observed.backendReceipt.url, eventsStatus: eventStatus, lifecycle: observed.lifecycle });
  assert.deepEqual(lifecycleFaults, []); assert(!observed.error);
  const user = (await bytes(prefix + 'prompt.txt')).toString(), system = (await bytes(prefix + 'system.txt')).toString();
  const slot = manifest.workflows.find(s => s.id === id);
  assert.equal(hash(user), slot.prompt.sha256); assert.equal(hash(system), slot.systemSHA256);
  assert.equal(system, manifest.systems[control.contract]);
  const input = { spans, nativeEvents: { records, sessionID: nativeSession.sessionID }, exported, user, system,
    cwd: runtime.cwd, exitCode: processReceipt.exitCode, signal: processReceipt.signal, collectorErrors: [...telemetry.errors, ...eventStatus.errors, ...lifecycleFaults],
    expectedModel: { providerID: MODEL.providerID, modelID: MODEL.modelID }, expectedResponseModel: pins.expectedResponseModel,
    expectedResponseProvider: pins.expectedResponseProvider, allowedResponseModels: MODEL.allowedResponseModels };
  const replay = normalize(analyze(input));
  assert.deepEqual(replay, observed.analysis, 'Independent analyze() differs from retained analysis');
  assert.equal(replay.structuralSuccess, true); assert.deepEqual(replay.accountingProblems, []); assert.equal(replay.observedModelCalls, 1);
  assert.equal(replay.nativeRetries, 0); assert.equal(replay.providerRequestCount, null); assert.equal(replay.answer, SYNTHETIC_ANSWER);
  assert.equal(replay.usage.primaryTokens, 49);
  assert.equal(replay.attempts.length, 1);
  const attempt = replay.attempts[0]; assert.equal(attempt.usage.inputTokens, 42); assert.equal(attempt.usage.outputTokens, 7); assert.equal(attempt.reportedCost, 0);
  assert(!sessions.has(nativeSession.sessionID)); sessions.add(nativeSession.sessionID);
  const attemptID = attempt.traceId + '/' + attempt.spanId; assert(!attemptIDs.has(attemptID)); attemptIDs.add(attemptID);
  assert.equal(nativeSession.created.projectID, 'global'); assert.equal(exported.info.projectID, 'global');
  assert.deepEqual(nativeSession.initialMessages, []); assert.equal(nativeSession.submitted, true);
  assert.equal(nativeSession.created.directory, runtime.cwd); assert.equal(exported.info.directory, runtime.cwd);
  assert.equal(observationStatus({ ...observed, analysis: replay }).complete, true);
  for (const key of ['attempts', 'observedModelCalls', 'nativeRetries', 'usage', 'answer']) assert.deepEqual(row[key], replay[key]);

  const g = gateway.slots.find(s => s.slotID === id), resources = await lines(prefix + 'resources.ndjson'), samples = await lines(prefix + 'owned-process-signals.ndjson');
  const proof = prospectiveEvidence({ observed: { ...observed, analysis: replay }, resources, processSamples: samples,
    scope: { created: nativeSession.created.projectID, exported: exported.info.projectID }, gateway: g, expectedAnswer: SYNTHETIC_ANSWER });
  assert.equal(proof.valid, true); assert.deepEqual(proof, await load(prefix + 'prospective-policy-validation.json'));
  let statusReadings = 0, unavailableStatus = 0, matchedBackendStatus = false;
  for (const sample of resources) for (const p of sample.ownedProcesses ?? []) {
    if (!p.status?.Uid) { unavailableStatus++; continue; }
    statusReadings++;
    assert(p.status.Uid.split(/\s+/).every(v => Number(v) === 1001)); assert(p.status.Gid.split(/\s+/).every(v => Number(v) === 1001));
    for (const cap of ['CapInh', 'CapPrm', 'CapEff', 'CapBnd', 'CapAmb']) assert.equal(BigInt('0x' + p.status[cap]), 0n);
    assert.equal(Number(p.status.NoNewPrivs), 1);
    if (p.pid === observed.backendReceipt.worker.pid && p.starttimeClockTicks === observed.backendReceipt.worker.starttime) matchedBackendStatus = true;
  }
  assert(statusReadings > 0 && matchedBackendStatus);
  const gwPrefix = `gateway/${String(g.ordinal).padStart(2, '0')}-${id}/`;
  const requestBytes = await bytes(gwPrefix + 'request-body.bin'), responseBytes = await bytes(gwPrefix + 'response-body.bin');
  assert.equal(requestBytes.length, g.request.bytes); assert.equal(hash(requestBytes), g.request.sha256);
  assert.equal(responseBytes.length, g.response.bytes); assert.equal(hash(responseBytes), g.response.sha256);
  const body = JSON.parse(requestBytes); assert.deepEqual(requestBytes, Buffer.from(JSON.stringify(body)));
  assert.deepEqual(Object.keys(body).sort(), ['max_tokens','messages','model','provider','reasoning','stream','temperature','usage']);
  assert.equal(body.model, MODEL.modelID); assert.equal(body.max_tokens, 4096); assert.equal(body.temperature, 0); assert.equal(body.stream, true);
  assert.deepEqual(body.provider, OPENROUTER_BODY.provider); assert.deepEqual(body.reasoning, OPENROUTER_BODY.reasoning); assert.deepEqual(body.usage, { include: true });
  const delivery = deliveredMessages(body.messages, user, system, manifest.systems); assert.deepEqual(delivery, g.request.delivery);
  const sdkDelivery = await load(prefix + 'sdk-system-delivery.json'); assert.equal(sdkDelivery.valid, true); assert.equal(sdkDelivery.delivery.length, 1);
  const sdkCall = spans.find(s => s.name === 'ai.streamText.doStream');
  assert.deepEqual(deliveredMessages(JSON.parse(sdkCall.attributes['ai.prompt.messages']), user, system, manifest.systems), delivery);
  const remoteReceipt = upstream[g.ordinal - 1]; assert.equal(remoteReceipt.method, 'POST'); assert.equal(remoteReceipt.url, '/api/v1/chat/completions');
  assert.equal(remoteReceipt.bytes, requestBytes.length); assert.equal(remoteReceipt.sha256, hash(requestBytes));
  const dataLines = responseBytes.toString().trim().split('\n').filter(l => l.startsWith('data: ')).map(l => l.slice(6));
  assert.equal(dataLines.pop(), '[DONE]'); const chunks = dataLines.map(line => JSON.parse(line));
  assert(chunks.every(chunk => chunk.model === MODEL.modelID && chunk.provider === MODEL.responseProvider));
  assert.equal(chunks.flatMap(c => c.choices ?? []).map(c => c.delta?.content ?? '').join(''), SYNTHETIC_ANSWER);
  assert.deepEqual(omit(chunks.at(-1).usage, ['prompt_tokens_details','completion_tokens_details']), { prompt_tokens: 42, completion_tokens: 7, total_tokens: 49, cost: 0 });
  const events = journal.filter(e => e.slotID === id), intent = events.find(e => e.kind === 'dispatch_intent'), closed = events.find(e => e.kind === 'slot_closed');
  assert(intent && closed); assert.equal(events.filter(e => e.kind === 'dispatch_intent').length, 1);
  assert(intent.sequence < events.find(e => e.kind === 'request_body_complete').sequence);
  if (previousClosedAt) assert(Date.parse(row.startedAt) - Date.parse(previousClosedAt) >= 10000);
  previousClosedAt = closed.at;

  // Negative audit on a memory-only copy: raw usage contradiction must not inherit the saved passing analysis.
  const corruptedSpans = structuredClone(spans);
  corruptedSpans.find(s => s.name === 'ai.streamText.doStream').attributes['ai.usage.inputTokens'] = 43;
  const negative = analyze({ ...input, spans: corruptedSpans });
  assert.equal(negative.structuralSuccess, false); assert.equal(negative.usage.primaryTokens, null); assert(negative.accountingProblems.length > 0);
  controls.push({ slotID: id, nativeSessionID: nativeSession.sessionID, sdkSpans: spans.length, nativeSSEBytes: rawSSE.length, nativeEvents: records.length,
    rawSSEMatchesNDJSON: true, independentAnalysisMatches: true, analysisSHA256: hash(json(replay)), usage: { inputTokens: 42, outputTokens: 7, primaryTokens: 49, reportedCost: 0 },
    sdkAttempts: 1, nativeRetries: 0, gatewayDispatchAttempts: g.dispatchAttempts, gatewayForwardedRequests: g.forwardedRequests,
    requestSHA256: hash(requestBytes), responseSHA256: hash(responseBytes), requestBytes: requestBytes.length, responseBytes: responseBytes.length,
    resourceRows: resources.length, processSamples: samples.length, statusReadings, unavailableStatus, backendIdentityMatched: matchedBackendStatus,
    backendSignal: observed.backendReceipt.signal, backendForced: observed.backendReceipt.forced, cleanupComplete: observed.backendReceipt.cleanupComplete,
    stopRequest: observed.backendReceipt.stopRequest, evidenceReadyAt: observed.evidenceReadyAt, lifecycleErrors: lifecycleFaults,
    elapsedMilliseconds: row.elapsedMilliseconds, negativeContradictorySDKUsageRejected: true, negativeAccountingProblems: negative.accountingProblems });
}
const audit = { schema: 'contract-p13-house-independent-replay-1', reviewer: 'House', reviewedAtUTC: new Date().toISOString(), decision: 'passed',
  qualificationSHA256: request.qualificationSHA256, sourceCommit: source, sourceFiles: SOURCE_FILES.length, historicalPins: 70,
  ciRunID: ci.id, ciAttempt: 1, ciConclusion: 'success', archiveSHA256: hash(archive), archiveBytes: archive.length,
  archivedQualificationFiles: qualification.artifacts.length, fixtureVerifier: verified, currentInstallation: installation,
  currentInstallationEqualsCIInstallerBytes: true, networkNamespace: node.identity.namespaces.net, originalNetworkNamespace: bootstrap.originalIdentity.namespaces.net,
  uid: 1001, gid: 1001, allCapabilitiesZero: true, noNewPrivs: 1, interfaces: ['lo'], liveStepsSkipped: true,
  syntheticDispatchAttempts: 2, realProviderDispatchAttemptsInQualification: 0, gatewayViolations: gateway.violations,
  independentNativeExecutions: 0, independentProviderRequests: 0, credentialsRead: false, originalEvidenceModified: false,
  controls, limitation: 'Two synthetic native controls qualify orchestration and observation. They establish no real-provider acceptance, internal request count, billing, semantic result or token-saving conclusion. Previous terminal failures and unknown usage remain unchanged.' };
await writeFile('/tmp/louis100-p13-house-independent-replay.json', json(audit), { flag: 'wx', mode: 0o600 });
console.log(json(audit));
