// Independent House terminal audit of retained P13 raw evidence.
// Reads frozen evidence only; no native client, provider, CI, credential, remote mutation, or semantic grading.
import assert from 'node:assert/strict';
import { readFile, writeFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { analyze } from '/workspace/scratch/0bf89586e39f/p13-integration/scripts/observed-output/utility-client-evidence.mjs';
import { sseDecoder } from '/workspace/scratch/0bf89586e39f/p13-integration/scripts/observed-output/utility-client-native-events.mjs';
import { lifecycleProblems } from '/workspace/scratch/0bf89586e39f/p13-integration/scripts/observed-output/utility-client-lifecycle.mjs';
import { observationStatus, finalAnswerValid } from '/workspace/scratch/0bf89586e39f/p13-integration/scripts/observed-output/contract-v11/accounting.mjs';
import { deliveredMessages } from '/workspace/scratch/0bf89586e39f/p13-integration/scripts/observed-output/contract-v11/qualification-checks.mjs';
import { validateBundle } from '/workspace/scratch/0bf89586e39f/p13-integration/scripts/observed-output/contract-v11/bundle.mjs';
import { checkedPublicEndpoints, validateSetupReceipt } from '/workspace/scratch/0bf89586e39f/p13-integration/scripts/observed-output/contract-v11/plan.mjs';
import { validateCurrentInstallationEvidence, validateAdmissionClaims, admissionBinding } from '/workspace/scratch/0bf89586e39f/p13-integration/scripts/observed-output/contract-p13/admission.mjs';
import { terminalEvidence } from '/workspace/scratch/0bf89586e39f/p13-integration/scripts/observed-output/contract-p13/runner.mjs';
import { MODEL, OPENROUTER_BODY, validateConfiguration, validateModel } from '/workspace/scratch/0bf89586e39f/p13-integration/scripts/observed-output/utility-client.mjs';
import { CAMPAIGN_ID, P13_POLICY, INPUT_BUNDLE, SOURCE_FILES, validateSources, prospectiveEvidence, gatewayConfig, hash, json } from '/workspace/scratch/0bf89586e39f/p13-integration/scripts/observed-output/contract-p13/plan.mjs';

const root = '/workspace/scratch/0bf89586e39f/p13-integration';
const base = '/tmp/louis100-p13-live-ci-47738843724', artifactRoot = path.join(base, 'artifact');
const out = '/tmp/louis100-p13-execution-20261206', bundle = '/tmp/louis100-p13-qualification-bundle-20261207';
const executionCommit = '42484dabc7c7411603714bc763e97bf464e21bbf', qualificationCommit = '37e636076609d6274d9b4edcfa7e4b56fd7197af';
const archiveSHA256 = 'd589b69913ad7c5675d51415894c2014a0986f8196ff7448e3ff9960e2cec33d';
const terminalReportSHA256 = 'ef9aedac1c3dfc1ad96b294712f17458927c7612dde5e6d9980e410cbde71d39';
const bytes = file => readFile(path.join(out, file));
const load = async file => JSON.parse(await bytes(file));
const lines = async file => (await bytes(file)).toString('utf8').trim().split('\n').filter(Boolean).map(line => JSON.parse(line));
const normalize = value => JSON.parse(JSON.stringify(value));
const omit = (value, keys) => Object.fromEntries(Object.entries(value).filter(([key]) => !keys.includes(key)));
async function filesUnder(directory) {
  const result = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    assert(!entry.isSymbolicLink(), 'Evidence contains a symbolic link');
    if (entry.isDirectory()) for (const file of await filesUnder(path.join(directory, entry.name))) result.push(entry.name + '/' + file);
    else { assert(entry.isFile()); result.push(entry.name); }
  }
  return result.sort();
}
function providerSSE(raw) {
  // Parse without changing the retained raw bytes. Comments are preserved in the original capture.
  const text = new TextDecoder('utf-8', { fatal: true }).decode(raw).replaceAll('\r\n', '\n').replaceAll('\r', '\n');
  assert(text.endsWith('\n\n'), 'Incomplete provider SSE frame');
  const chunks = []; let comments = 0, done = 0;
  for (const frame of text.split('\n\n')) {
    const data = [];
    for (const line of frame.split('\n')) {
      if (!line) continue;
      if (line.startsWith(':')) { comments++; continue; }
      assert(line.startsWith('data:'), 'Unexpected provider SSE field');
      data.push(line.slice(5).replace(/^ /, ''));
    }
    if (!data.length) continue;
    assert.equal(done, 0, 'Provider data after DONE');
    const value = data.join('\n');
    if (value === '[DONE]') done++; else { const item = JSON.parse(value); assert(!item.error, 'Provider SSE error'); chunks.push(item); }
  }
  assert.equal(done, 1); assert(chunks.length > 0);
  return { chunks, comments };
}

const archive = await readFile(path.join(base, 'artifact.zip'));
assert.equal(archive.length, 3602187); assert.equal(hash(archive), archiveSHA256);
const upload = JSON.parse(await readFile(path.join(artifactRoot, 'upload-manifest.json')));
assert.deepEqual(upload.sensitiveFilesWithheld, []);
const uploadFiles = ['upload-manifest.json'];
for (const item of upload.files) {
  if (item.excluded) continue;
  const file = item.root + '/' + item.path, raw = await readFile(path.join(artifactRoot, file));
  assert.equal(raw.length, item.bytes); assert.equal(hash(raw), item.sha256); uploadFiles.push(file);
}
assert.deepEqual(await filesUnder(artifactRoot), uploadFiles.sort()); assert.equal(uploadFiles.length, 1307);
const files = await filesUnder(out), originalFiles = await filesUnder(path.join(artifactRoot, 'live'));
assert.deepEqual(files, originalFiles); assert.equal(files.length, 1277);
for (const file of files) assert.deepEqual(await bytes(file), await readFile(path.join(artifactRoot, 'live', file)));
const origin = JSON.parse(await readFile('/tmp/louis100-p13-execution-20261206-origin.json'));
assert.equal(origin.sourceArchiveSHA256, archiveSHA256); assert.equal(origin.replayDirectory, out); assert.equal(origin.executionPerformed, false);
assert.deepEqual(origin.files.map(item => item.file).sort(), files);
for (const item of origin.files) { const raw = await bytes(item.file); assert.equal(raw.length, item.bytes); assert.equal(hash(raw), item.sha256); }

const reportBytes = await bytes('report.json'), report = JSON.parse(reportBytes), admissionBytes = await bytes('admission.json');
assert.equal(hash(reportBytes), terminalReportSHA256);
const admission = validateAdmissionClaims(JSON.parse(admissionBytes), out);
assert.equal(admission.freezeCommit, qualificationCommit); assert.equal(hash(admissionBytes), report.admissionSHA256);
const executionPlan = JSON.parse(await readFile(path.join(root, 'fixtures/observed-output/contract-p13/planning/execution-plan.json')));
assert.equal(executionPlan.admissionSHA256, hash(admissionBytes)); assert.equal(executionPlan.outputDirectory, out);
assert.deepEqual(admissionBytes, await readFile(path.join(root, executionPlan.admissionFile)));
const ownApproval = JSON.parse(await readFile('/tmp/louis100-p13-house-final-method-review.json'));
assert.equal(ownApproval.reviewer, 'House'); assert.equal(ownApproval.decision, 'approved');
assert.deepEqual(admissionBinding(admission), ownApproval.binding);
assert.equal(admission.qualification.report.sha256, ownApproval.qualificationSHA256);
assert.equal(admission.authorization.sha256, ownApproval.authorizationSHA256); assert.equal(admission.campaign.sha256, ownApproval.campaignSHA256);
// Intentionally do not open another review. Root separately runs the complete frozen admission verifier.
const sourceIdentity = await validateSources({ expectedHead: executionCommit, freezeCommit: qualificationCommit, expectedHashes: admission.sourceSHA256 });
assert.deepEqual(report.sourceIdentity, sourceIdentity); assert.deepEqual(report.policy, P13_POLICY); assert.deepEqual(report.inputBundle, INPUT_BUNDLE);
assert.equal(report.campaignID, CAMPAIGN_ID);
const checked = await validateBundle(bundle, INPUT_BUNDLE.manifestSHA256, INPUT_BUNDLE.pinsSHA256), { manifest, pins } = checked;
assert.equal(Object.keys(pins.sourcesSHA256).length, 70); assert.equal(manifest.workflows.length, 32);
assert.deepEqual(await bytes('manifest.json'), checked.raw);
const runtime = await load('runtime.json'), gateway = await load('gateway-final.json');
const installBytes = await bytes('native-dependencies/current-installation.json');
assert.deepEqual(installBytes, await readFile(path.join(artifactRoot, 'ci/native-dependency-installation/report.json')));
const installation = validateCurrentInstallationEvidence({ report, runtime, installationBytes: installBytes, pins });
assert.equal(runtime.identity.uid, 1001); assert.equal(runtime.identity.gid, 1001); assert.equal(runtime.expectedNativeProjectID, 'global');
assert.deepEqual(runtime.ancestry.gitMarkersFound, []); assert.equal(runtime.ancestry.directory, runtime.cwd);
assert(runtime.runtimeRoot.startsWith('/tmp/louis100-p13-')); assert.equal(runtime.cwd, path.join(runtime.runtimeRoot, 'cwd'));
assert.equal(runtime.inheritedProviderCredentials, false);
assert.deepEqual(await load('signals.json'), []); assert.deepEqual(report.signals, []); assert.equal(report.failure, null); assert.deepEqual(report.failures, []);
checkedPublicEndpoints(await bytes('public-endpoints/models.json'), await bytes('public-endpoints/receipt.json'));
assert.deepEqual(await bytes('public-endpoints/models.json'), await readFile(path.join(artifactRoot, 'ci/public-endpoints/models.json')));
assert.deepEqual(await bytes('public-endpoints/receipt.json'), await readFile(path.join(artifactRoot, 'ci/public-endpoints/receipt.json')));

const ci = JSON.parse(await readFile(path.join(base, 'actions-run.json')));
for (const [key, expected] of Object.entries({ id: 47738843724, head_sha: executionCommit, status: 'completed', conclusion: 'success', run_attempt: 1, event: 'push', path: '.github/workflows/contract-p13-replication.yml', head_branch: 'codex/lean-contract-p13-live-20261206' })) assert.equal(ci[key], expected);
assert.equal(ci.repository.full_name, 'gustavomhss/HuGR-Lean');
const jobs = JSON.parse(await readFile(path.join(base, 'actions-jobs.json'))).jobs;
assert.equal(jobs.length, 1); assert.equal(jobs[0].id, 146365105038); assert.equal(jobs[0].run_id, ci.id); assert.equal(jobs[0].conclusion, 'success');
assert(jobs[0].steps.filter(s => [12, 13, 14].includes(s.number)).every(s => s.conclusion === 'success'));
assert(jobs[0].steps.filter(s => [9, 10, 11].includes(s.number)).every(s => s.conclusion === 'skipped'));
const artifacts = JSON.parse(await readFile(path.join(base, 'actions-artifacts.json'))).artifacts;
assert.equal(artifacts.length, 1); assert.equal(artifacts[0].digest, 'sha256:' + archiveSHA256); assert.equal(artifacts[0].workflow_run.id, ci.id); assert.equal(artifacts[0].workflow_run.head_sha, executionCommit);
const launch = JSON.parse(await readFile(path.join(artifactRoot, 'live-launch/launcher.json'))), precheck = JSON.parse(await readFile(path.join(artifactRoot, 'check-launch/launcher.json')));
for (const receipt of [launch, precheck]) { assert.equal(receipt.publishedHead, executionCommit); assert.equal(receipt.sourceFreezeCommit, qualificationCommit); assert.equal(receipt.exitCode, 0); assert.equal(receipt.state, 'finished'); assert.equal(receipt.timedOut, false); assert.equal(receipt.forcedKill, false); assert.equal(receipt.relaunchAttempted, false); assert.deepEqual(receipt.requestedSignals, []); assert.equal(receipt.credentialPersisted, false); }
assert.equal(launch.mode, 'real'); assert.equal(launch.credentialTransport, 'private-pipe'); assert.equal(precheck.mode, 'check'); assert.equal(precheck.credentialTransport, 'none');
assert(Date.parse(precheck.finishedAt) <= Date.parse(launch.startedAt));
assert.equal(runtime.nodeRuntime.version, 'v24.22.3');

assert.equal(gateway.mode, 'live'); assert.equal(gateway.stopped, false); assert.equal(gateway.closed, true); assert.equal(gateway.storageFailed, false); assert.deepEqual(gateway.violations, []);
assert.deepEqual(gateway.totals, { dispatchAttempts: 32, forwardedRequests: 32, rejectedRequests: 0 });
assert.deepEqual(gateway.slots.map(s => s.slotID), manifest.workflows.map(s => s.id));
assert.deepEqual(await load('gateway/gateway-summary.json'), gateway);
const journal = await lines('gateway/gateway-events.ndjson'); journal.forEach((e, i) => assert.equal(e.sequence, i));
for (const kind of ['slot_reserved', 'dispatch_intent', 'request_body_complete', 'response_headers', 'transport_finished', 'slot_closed']) assert.equal(journal.filter(e => e.kind === kind).length, 32);
assert.equal(journal.filter(e => e.kind === 'gateway_closed').length, 1); assert.equal(journal.length, 193);
assert.deepEqual(journal.at(-1).receipt, gateway);
const controls = [], recomputedRows = [], sessions = new Set(), attempts = new Set(), leaseTokens = new Set(), responses = new Set();
const conditionTotals = {}, primaryTotals = {}, inputTotals = {}, outputTotals = {}, rawUsageTotals = { inputTokens: 0, outputTokens: 0, primaryTokens: 0, reportedCost: 0 };
const privilegeReadings = { uid: 1001, gid: 1001, availableReadings: 0, unavailableReadings: 0, boundingCapabilitySets: new Set(), noNewPrivsValues: new Set() };
let previousFinalMonotonic, previousFinalUTC, minPreparationGap = Infinity, minSubmissionGap = Infinity;
for (const [index, slot] of manifest.workflows.entries()) {
  const id = slot.id, prefix = id + '/', observed = await load(prefix + 'observed.json'), row = await load(prefix + 'result.json');
  assert.equal(row.id, id); assert.equal(row.attempted, true); assert.equal(row.observationComplete, true); assert(!files.includes(prefix + 'workflow-cap.json')); assert(row.elapsedMilliseconds <= 300000);
  const spans = await load(prefix + 'sdk-spans.json'), records = await lines(prefix + 'native-events.ndjson'), rawNativeSSE = await bytes(prefix + 'native-events.sse');
  const nativeSession = await load(prefix + 'native-session.json'), exported = await load(prefix + 'session.json');
  const processReceipt = await load(prefix + 'process.json'), telemetry = await load(prefix + 'telemetry-status.json'), eventStatus = await load(prefix + 'native-events-status.json');
  const decodedEvents = [], decoder = sseDecoder(event => decodedEvents.push(event)); decoder.push(rawNativeSSE); decoder.finish();
  assert.deepEqual(decodedEvents, records.map(record => record.event)); assert.equal(rawNativeSSE.length, eventStatus.bytes); assert.equal(records.length, eventStatus.records);
  assert.deepEqual(telemetry.errors, []); assert.deepEqual(telemetry.accessBlocks, []); assert.deepEqual(eventStatus.errors, []);
  assert.deepEqual(eventStatus, observed.nativeEventsStatus); assert.deepEqual(processReceipt, omit(observed.execution, ['stdout', 'stderr']));
  assert.equal((await bytes(prefix + 'stdout.jsonl')).toString(), observed.execution.stdout); assert.equal((await bytes(prefix + 'stderr.txt')).toString(), observed.execution.stderr);
  assert.deepEqual(await load(prefix + 'export-process.json'), observed.exportReceipt);
  assert.deepEqual(await load(prefix + 'backend-process.json'), { ...omit(observed.backendReceipt, ['stdout', 'stderr']), evidenceReadyAt: observed.evidenceReadyAt });
  assert.equal((await bytes(prefix + 'backend.stdout')).toString(), observed.backendReceipt.stdout); assert.equal((await bytes(prefix + 'backend.stderr')).toString(), observed.backendReceipt.stderr);
  assert.deepEqual(await load(prefix + 'native-lifecycle.json'), { ...observed.lifecycle, evidenceReadyAt: observed.evidenceReadyAt });
  const faults = lifecycleProblems({ backendReceipt: observed.backendReceipt, backendURL: observed.backendReceipt.url, eventsStatus: eventStatus, lifecycle: observed.lifecycle });
  assert.deepEqual(faults, []); assert(!observed.error);
  const user = (await bytes(prefix + 'prompt.txt')).toString(), system = (await bytes(prefix + 'system.txt')).toString();
  assert.equal(hash(user), slot.prompt.sha256); assert.equal(hash(system), slot.systemSHA256); assert.equal(system, manifest.systems[slot.contract]);
  const replay = normalize(analyze({ spans, nativeEvents: { records, sessionID: nativeSession.sessionID }, exported, user, system, cwd: runtime.cwd,
    exitCode: processReceipt.exitCode, signal: processReceipt.signal, collectorErrors: [...telemetry.errors, ...eventStatus.errors, ...faults],
    expectedModel: { providerID: MODEL.providerID, modelID: MODEL.modelID }, expectedResponseModel: pins.expectedResponseModel,
    expectedResponseProvider: pins.expectedResponseProvider, allowedResponseModels: MODEL.allowedResponseModels }));
  assert.deepEqual(replay, observed.analysis, id + ': independent raw analysis differs'); assert.equal(replay.structuralSuccess, true); assert.deepEqual(replay.accountingProblems, []);
  assert.equal(replay.observedModelCalls, 1); assert.equal(replay.nativeRetries, 0); assert.equal(replay.providerRequestCount, null); assert.equal(replay.attempts.length, 1);
  const attempt = replay.attempts[0]; assert.equal(attempt.reportedCost, 0); assert.equal(attempt.finishReason, 'stop');
  const attemptID = attempt.traceId + '/' + attempt.spanId; assert(!attempts.has(attemptID)); attempts.add(attemptID);
  assert(!sessions.has(nativeSession.sessionID)); sessions.add(nativeSession.sessionID); assert(!responses.has(attempt.responseID)); responses.add(attempt.responseID);
  assert.equal(nativeSession.created.projectID, 'global'); assert.equal(exported.info.projectID, 'global'); assert.deepEqual(nativeSession.initialMessages, []); assert.equal(nativeSession.submitted, true);
  assert.equal(nativeSession.created.directory, runtime.cwd); assert.equal(exported.info.directory, runtime.cwd);
  assert.equal(observationStatus({ ...observed, analysis: replay }).complete, true); assert.equal(finalAnswerValid(replay), row.finalAnswerValid);
  for (const key of ['attempts', 'observedModelCalls', 'nativeRetries', 'usage', 'answer']) assert.deepEqual(row[key], replay[key]);
  recomputedRows.push({ ...row, ...replay });

  const configuration = await load(prefix + 'configuration.json'); assert.deepEqual(configuration.original, manifest.configs[slot.contract]);
  assert.equal(configuration.originalSHA256, hash(json(configuration.original))); assert.equal(configuration.effectiveSHA256, hash(json(configuration.effective)));
  const local = configuration.effective.provider.openrouter.options; assert(local.apiKey.startsWith('p13-local-')); assert(!leaseTokens.has(local.apiKey)); leaseTokens.add(local.apiKey);
  assert.deepEqual(gatewayConfig(configuration.original, system, { baseURL: local.baseURL, apiKey: local.apiKey }), configuration.effective);
  assert.equal(configuration.inheritedProviderCredentials, false);
  for (const forbidden of ['OPENROUTER_API_KEY', 'P13_OPENROUTER_KEY', 'HTTP_PROXY', 'HTTPS_PROXY', 'ALL_PROXY', 'SSH_AUTH_SOCK', 'NODE_OPTIONS']) assert(!configuration.environmentKeys.includes(forbidden));
  const cfg = JSON.parse((await bytes(prefix + 'preflight/config.stdout')).toString()), agent = JSON.parse((await bytes(prefix + 'preflight/agent.stdout')).toString());
  validateConfiguration(cfg, agent, configuration.effective); assert.equal(agent.prompt, system);
  const configProof = await load(prefix + 'configuration-validation.json'); assert.equal(configProof.valid, true); assert.equal(configProof.systemSHA256, hash(system));
  assert.equal(configProof.effectiveConfigSHA256, hash(json(cfg))); assert.equal(configProof.resolvedAgentSHA256, hash(json(agent)));
  for (const setup of ['version', 'models', 'config', 'agent']) if (files.includes(prefix + 'preflight/' + setup + '.json')) validateSetupReceipt(await load(prefix + 'preflight/' + setup + '.json'));
  if (files.includes(prefix + 'preflight/models.stdout')) validateModel((await bytes(prefix + 'preflight/models.stdout')).toString(), JSON.parse(checked.modelBytes));

  const g = gateway.slots[index]; assert.equal(g.ordinal, index + 1); assert.equal(g.slotID, id);
  const resources = await lines(prefix + 'resources.ndjson'), processSamples = await lines(prefix + 'owned-process-signals.ndjson');
  const proof = prospectiveEvidence({ observed: { ...observed, analysis: replay }, resources, processSamples,
    scope: { created: nativeSession.created.projectID, exported: exported.info.projectID }, gateway: g });
  assert.equal(proof.valid, true); assert.deepEqual(proof, await load(prefix + 'prospective-policy-validation.json')); assert.deepEqual(proof, row.prospective);
  let availableStatus = 0, unavailableStatus = 0, matchedBackendStatus = false;
  for (const resource of resources) for (const p of resource.ownedProcesses ?? []) {
    if (!p.status?.Uid) { unavailableStatus++; continue; }
    availableStatus++; assert(p.status.Uid.split(/\s+/).every(v => Number(v) === 1001)); assert(p.status.Gid.split(/\s+/).every(v => Number(v) === 1001));
    for (const cap of ['CapInh', 'CapPrm', 'CapEff', 'CapAmb']) assert.equal(BigInt('0x' + p.status[cap]), 0n);
    privilegeReadings.boundingCapabilitySets.add(p.status.CapBnd); privilegeReadings.noNewPrivsValues.add(Number(p.status.NoNewPrivs));
    if (p.pid === observed.backendReceipt.worker.pid && p.starttimeClockTicks === observed.backendReceipt.worker.starttime) matchedBackendStatus = true;
  }
  assert(availableStatus > 0 && matchedBackendStatus); privilegeReadings.availableReadings += availableStatus; privilegeReadings.unavailableReadings += unavailableStatus;
  for (let i = 1; i < resources.length; i++) assert(resources[i].monotonicMs >= resources[i-1].monotonicMs);
  for (let i = 1; i < processSamples.length; i++) assert(processSamples[i].monotonicMs >= processSamples[i-1].monotonicMs);
  let preparationGap = null, submissionGap = null;
  if (previousFinalMonotonic !== undefined) {
    preparationGap = resources[0].monotonicMs - previousFinalMonotonic; assert(preparationGap >= 10000, 'Preparation began before retained cooldown bound');
    submissionGap = Date.parse(row.startedAt) - Date.parse(previousFinalUTC); assert(submissionGap >= 10000);
    minPreparationGap = Math.min(minPreparationGap, preparationGap); minSubmissionGap = Math.min(minSubmissionGap, submissionGap);
  }
  previousFinalMonotonic = resources.at(-1).monotonicMs; previousFinalUTC = resources.at(-1).observedAtUtc;

  const gwPrefix = `gateway/${String(g.ordinal).padStart(2, '0')}-${id}/`, requestBytes = await bytes(gwPrefix + 'request-body.bin'), responseBytes = await bytes(gwPrefix + 'response-body.bin');
  assert.equal(requestBytes.length, g.request.bytes); assert.equal(hash(requestBytes), g.request.sha256); assert.equal(responseBytes.length, g.response.bytes); assert.equal(hash(responseBytes), g.response.sha256);
  const body = JSON.parse(requestBytes); assert.deepEqual(requestBytes, Buffer.from(JSON.stringify(body)));
  assert.deepEqual(Object.keys(body).sort(), ['max_tokens','messages','model','provider','reasoning','stream','temperature','usage']);
  assert.equal(body.model, MODEL.modelID); assert.equal(body.max_tokens, 4096); assert.equal(body.temperature, 0); assert.equal(body.stream, true);
  assert.deepEqual(body.provider, OPENROUTER_BODY.provider); assert.deepEqual(body.reasoning, OPENROUTER_BODY.reasoning); assert.deepEqual(body.usage, { include: true });
  const delivery = deliveredMessages(body.messages, user, system, manifest.systems); assert.deepEqual(delivery, g.request.delivery);
  const sdkCall = spans.find(s => s.name === 'ai.streamText.doStream'); assert.deepEqual(deliveredMessages(JSON.parse(sdkCall.attributes['ai.prompt.messages']), user, system, manifest.systems), delivery);
  const sdkDelivery = await load(prefix + 'sdk-system-delivery.json'); assert.equal(sdkDelivery.valid, true); assert.equal(sdkDelivery.delivery.length, 1);
  const response = providerSSE(responseBytes), chunks = response.chunks;
  assert(chunks.every(c => c.model === pins.expectedResponseModel && c.provider === pins.expectedResponseProvider && c.id === attempt.responseID));
  const choices = chunks.flatMap(c => c.choices ?? []); assert(choices.every(c => c.index === 0));
  assert(choices.every(c => c.delta?.tool_calls === undefined || c.delta.tool_calls.length === 0));
  assert.equal(choices.map(c => c.delta?.content ?? '').join(''), replay.answer); assert.deepEqual([...new Set(choices.map(c => c.finish_reason).filter(Boolean))], ['stop']);
  const usages = chunks.filter(c => c.usage && typeof c.usage === 'object').map(c => c.usage); assert.equal(usages.length, 1); const usage = usages[0];
  assert.equal(usage.prompt_tokens, attempt.usage.inputTokens); assert.equal(usage.completion_tokens, attempt.usage.outputTokens); assert.equal(usage.total_tokens, attempt.usage.primaryTokens);
  assert.equal(usage.total_tokens, replay.usage.primaryTokens); assert.equal(usage.cost, 0); assert.equal(usage.cost_details.upstream_inference_cost, 0);
  assert.equal(usage.completion_tokens_details.reasoning_tokens, 0);
  rawUsageTotals.inputTokens += usage.prompt_tokens; rawUsageTotals.outputTokens += usage.completion_tokens; rawUsageTotals.primaryTokens += usage.total_tokens; rawUsageTotals.reportedCost += usage.cost;
  const events = journal.filter(e => e.slotID === id); assert.equal(events.length, 6);
  const at = name => events.find(e => e.kind === name); assert(at('slot_reserved').sequence < at('dispatch_intent').sequence);
  assert(at('dispatch_intent').sequence < at('request_body_complete').sequence); assert(at('dispatch_intent').sequence < at('response_headers').sequence);
  assert(at('response_headers').sequence < at('transport_finished').sequence); assert(at('transport_finished').sequence < at('slot_closed').sequence);
  assert.deepEqual(at('dispatch_intent').request, g.request); assert.deepEqual(at('slot_closed').receipt, g);
  assert(Date.parse(at('dispatch_intent').at) >= Date.parse(row.startedAt), 'Gateway dispatched before native submission');
  assert.equal(at('slot_reserved').promptSHA256, slot.prompt.sha256); assert.equal(at('slot_reserved').systemSHA256, slot.systemSHA256);
  assert.equal(at('response_headers').statusCode, 200);
  const condition = conditionTotals[slot.condition] ??= { workflows: 0, inputTokens: 0, outputTokens: 0, primaryTokens: 0, reportedCost: 0 };
  condition.workflows++; condition.inputTokens += attempt.usage.inputTokens; condition.outputTokens += attempt.usage.outputTokens; condition.primaryTokens += attempt.usage.primaryTokens; condition.reportedCost += attempt.reportedCost;
  controls.push({ slotID: id, ordinal: index + 1, condition: slot.condition, case: slot.case, trial: slot.trial, nativeSessionID: nativeSession.sessionID,
    nativeSSEBytes: rawNativeSSE.length, nativeEvents: records.length, sdkSpans: spans.length, sdkAttempts: 1, nativeRetries: 0,
    rawNativeSSEMatchesNDJSON: true, analysisMatchesRawReplay: true, analysisSHA256: hash(json(replay)), answerSHA256: hash(replay.answer),
    usage: { inputTokens: usage.prompt_tokens, outputTokens: usage.completion_tokens, primaryTokens: usage.total_tokens, reportedCost: usage.cost },
    providerResponseModel: pins.expectedResponseModel, providerResponseProvider: pins.expectedResponseProvider, responseID: attempt.responseID,
    requestSHA256: hash(requestBytes), responseSHA256: hash(responseBytes), requestBytes: requestBytes.length, responseBytes: responseBytes.length,
    providerSSEChunks: chunks.length, providerSSEComments: response.comments, providerDONECount: 1, rawUsageMatchesSDK: true,
    gatewayDispatchAttempts: g.dispatchAttempts, gatewayForwardedRequests: g.forwardedRequests, gatewayRejections: g.rejectedRequests,
    resourceRows: resources.length, processSamples: processSamples.length, availableStatus, unavailableStatus, backendIdentityMatched: matchedBackendStatus,
    backendSignal: observed.backendReceipt.signal, backendForced: observed.backendReceipt.forced, cleanupComplete: observed.backendReceipt.cleanupComplete,
    stopRequest: observed.backendReceipt.stopRequest, evidenceReadyAt: observed.evidenceReadyAt, lifecycleErrors: faults,
    elapsedMilliseconds: row.elapsedMilliseconds, preparationGapFromPriorFinalResourceMilliseconds: preparationGap, submissionGapFromPriorFinalResourceMilliseconds: submissionGap });
}
const terminal = terminalEvidence(manifest, recomputedRows, gateway, { failure: report.failure, failures: report.failures, signals: report.signals });
for (const [key, expected] of Object.entries(terminal.expected)) assert.deepEqual(report[key], expected, 'Recomputed terminal summary differs: ' + key);
assert.equal(terminal.firstIncompleteSlot, null); assert.equal(report.qualificationComplete, true);
for (const [condition, totals] of Object.entries(conditionTotals)) {
  assert.equal(totals.workflows, 8); primaryTotals[condition] = totals.primaryTokens; inputTotals[condition] = totals.inputTokens; outputTotals[condition] = totals.outputTokens;
}
assert.deepEqual(primaryTotals, report.primaryTotals); assert.deepEqual(inputTotals, report.inputTotals); assert.deepEqual(outputTotals, report.outputTotals);
assert.equal(rawUsageTotals.primaryTokens, 117598); assert.equal(rawUsageTotals.primaryTokens, report.primaryTokens);
assert.equal(rawUsageTotals.inputTokens, report.knownInputTokenSubtotal); assert.equal(rawUsageTotals.outputTokens, report.knownOutputTokenSubtotal);
assert.equal(rawUsageTotals.reportedCost, 0); assert.equal(report.providerRequestCount, null); assert.equal(report.allCriticalAnswersCorrect, null); assert.equal(report.taskCredit, null);
const singletons = controls.filter(c => c.case === 'case-4-no-gain');
const singletonRequestPairs = [];
for (const contract of ['current', 'explicit']) for (const trial of [1, 2]) {
  const native = singletons.find(c => c.condition === 'native-' + contract && c.trial === trial), lean = singletons.find(c => c.condition === 'lean-' + contract && c.trial === trial);
  assert(native && lean); assert.equal(native.requestSHA256, lean.requestSHA256); assert.equal(native.usage.inputTokens, lean.usage.inputTokens);
  singletonRequestPairs.push({ contract, trial, requestSHA256: native.requestSHA256, inputTokensEach: native.usage.inputTokens, includedInTotals: true });
}
const audit = { schema: 'contract-p13-house-terminal-audit-1', reviewer: 'House', independent: true, auditedAtUTC: new Date().toISOString(), decision: 'raw evidence and complete accounting verified',
  executionCommit, qualificationCommit, sourceFiles: SOURCE_FILES.length, historicalPins: 70, admissionSHA256: hash(admissionBytes), reportSHA256: hash(reportBytes),
  ciRunID: ci.id, ciAttempt: 1, ciConclusion: ci.conclusion, ciJobID: jobs[0].id, archiveSHA256, archiveBytes: archive.length,
  uploadFilesVerified: uploadFiles.length, liveFilesVerified: files.length, offlineCopyByteExact: true, sensitiveFilesWithheld: [],
  currentInstallation: installation, currentInstallationEqualsCIInstallerBytes: true,
  scope: 'Integrity, source/method compliance, raw native/gateway reconciliation, lifecycle/resources and complete observed cost only. No semantic grading.',
  totals: { workflows: controls.length, uniqueNativeSessions: sessions.size, sdkAttempts: attempts.size, nativeRetries: 0, gatewayDispatchAttempts: gateway.totals.dispatchAttempts,
    gatewayForwardedRequests: gateway.totals.forwardedRequests, gatewayRejectedRequests: gateway.totals.rejectedRequests, ...rawUsageTotals,
    providerInternalRequestCount: null, independentBilledAmount: null },
  conditionTotals, reductionLeanVsNative: report.reductionLeanVsNative, tokenReductionIsDescriptiveOnly: true, singletonRequestPairs,
  timing: { minimumGapBetweenRetainedFinalResourceAndNextPreparationMilliseconds: minPreparationGap, minimumGapBetweenRetainedFinalResourceAndNextSubmissionMilliseconds: minSubmissionGap,
    maximumWorkflowElapsedMilliseconds: Math.max(...controls.map(c => c.elapsedMilliseconds)), allWorkflowCapsPassed: true, allOriginalCleanupReceiptsComplete: true },
  liveIdentityObservations: { ...privilegeReadings, boundingCapabilitySets: [...privilegeReadings.boundingCapabilitySets], noNewPrivsValues: [...privilegeReadings.noNewPrivsValues],
    effectivePermittedInheritableAmbientCapabilitiesZero: true, interpretation: 'Live used the ordinary unprivileged runner, not the offline fixture bootstrap. Bounding capabilities and NNP are retained as observed.' },
  controls, semanticGradingPerformed: false, otherReviewRead: false, originalEvidenceModified: false, nativeClientExecutionsByReviewer: 0, providerRequestsByReviewer: 0, credentialsRead: false,
  limitations: ['SDK attempt counts, gateway dispatch/local transport completion, reported raw provider usage and remote internal requests/billing are distinct. The latter remain unknown.',
    'The 32 controlled known-corpus workflows and their observed cost do not establish semantic correctness, statistical population effects, promotion or default activation.',
    'Both terminal P11/P12 histories and prior failed P13 qualifications remain unchanged. No retry, replacement, repair or resume was performed by this audit.'] };
await writeFile('/tmp/louis100-p13-house-terminal-audit.json', json(audit), { flag: 'wx', mode: 0o600 });
console.log(json({ decision: audit.decision, executionCommit, ciRunID: ci.id, totals: audit.totals, conditionTotals, timing: audit.timing, identity: audit.liveIdentityObservations, rawReplayRows: controls.length }));
