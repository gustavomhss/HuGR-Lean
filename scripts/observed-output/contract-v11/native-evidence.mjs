// Reconcile raw retained HTTP request, SDK spans, native SSE/export and process receipts.
import assert from "node:assert/strict";
import { analyze } from "../utility-client-evidence.mjs";
import { sseDecoder } from "../utility-client-native-events.mjs";
import { lifecycleProblems } from "../utility-client-lifecycle.mjs";
import { MODEL, OPENROUTER_BODY } from "../utility-client.mjs";
import { hash, json } from "./plan.mjs";
import { deliveredMessages } from "./qualification-checks.mjs";
const normalized = value => JSON.parse(JSON.stringify(value));
export function verifyRawNativeControl(read, report, { user = report.user, system = report.system, variants = report.variants } = {}) {
  const parsed = name => JSON.parse(read(name)), observed = report.observed;
  assert.equal(read("prompt.txt").toString("utf8"), user); assert.equal(read("system.txt").toString("utf8"), system);
  assert.equal(hash(user), report.promptSHA256);
  const requests = parsed("requests.json"); assert.equal(requests.length, 1); const request = requests[0];
  assert.equal(request.model, MODEL.modelID); assert.equal(request.temperature, 0); assert.equal(request.max_tokens, 4096);
  assert.deepEqual(request.provider, OPENROUTER_BODY.provider); assert.deepEqual(request.reasoning, OPENROUTER_BODY.reasoning);
  assert.deepEqual(request.usage, { include: true }); assert.equal(request.stream, true); assert(!request.tools?.length);
  assert.equal(request.models, undefined); assert.equal(request.route, undefined);
  const delivery = deliveredMessages(request.messages, user, system, variants);
  if (report.requestMessages) assert.deepEqual(request.messages, report.requestMessages);
  if (report.delivery) assert.deepEqual(delivery, report.delivery);
  const records = read("native-events.ndjson").toString("utf8").trimEnd().split("\n").map(line => JSON.parse(line));
  const events = [], decoder = sseDecoder(event => events.push(event)); decoder.push(read("native-events.sse")); decoder.finish();
  assert.deepEqual(events, records.map(record => record.event), "Retained native SSE differs from parsed event records");
  const stream = parsed("native-events-status.json"); assert.deepEqual(stream, observed.nativeEventsStatus);
  const lifecycle = parsed("native-lifecycle.json"), backend = parsed("backend-process.json"), execution = parsed("process.json");
  assert.deepEqual(lifecycle, normalized({ ...observed.lifecycle, evidenceReadyAt: observed.evidenceReadyAt ?? null }));
  assert.deepEqual(backend, normalized({ ...observed.backendReceipt, stdout: undefined, stderr: undefined, evidenceReadyAt: observed.evidenceReadyAt }));
  assert.deepEqual(execution, normalized({ ...observed.execution, stdout: undefined, stderr: undefined }));
  assert.deepEqual(parsed("export-process.json"), observed.exportReceipt);
  assert.equal(read("stdout.jsonl").toString("utf8"), observed.execution.stdout); assert.equal(read("stderr.txt").toString("utf8"), observed.execution.stderr);
  assert.equal(read("backend.stdout").toString("utf8"), observed.backendReceipt.stdout); assert.equal(read("backend.stderr").toString("utf8"), observed.backendReceipt.stderr);
  const session = parsed("native-session.json"); assert.equal(session.sessionID, observed.nativeSessionID);
  assert.deepEqual(session.initialMessages, []); assert.equal(session.subscriptionReady, true); assert.equal(session.submitted, true);
  assert.deepEqual(parsed("native-dependencies.json"), report.nativeDependencies);
  const telemetry = parsed("telemetry-status.json"); assert.deepEqual(telemetry.errors, []); assert.deepEqual(telemetry.accessBlocks, []);
  assert.equal(telemetry.evidenceReadyAt, observed.evidenceReadyAt);
  const exported = parsed("session.json"), spans = parsed("sdk-spans.json");
  const reanalysis = analyze({ spans, nativeEvents: { records, sessionID: observed.nativeSessionID }, exported, user, system,
    cwd: exported.info.directory, expectedModel: { providerID: MODEL.providerID, modelID: MODEL.modelID },
    expectedResponseModel: "offline-fixture-response", expectedResponseProvider: "Offline fixture provider", allowedResponseModels: ["offline-fixture-response"],
    exitCode: execution.exitCode, signal: execution.signal,
    collectorErrors: lifecycleProblems({ backendReceipt: backend, backendURL: backend.url, eventsStatus: stream, lifecycle }) });
  assert.deepEqual(normalized(reanalysis), observed.analysis, "Raw native/SDK evidence does not reproduce the admitted analysis");
  for (const span of spans.filter(item => item.name === "ai.streamText.doStream")) deliveredMessages(JSON.parse(span.attributes["ai.prompt.messages"]), user, system, variants);
  return { knownTokens: reanalysis.attempts.reduce((sum, attempt) => sum + attempt.usage.primaryTokens, 0),
    sdkCalls: reanalysis.observedModelCalls, nativeEvents: records.length, systemSHA256: delivery.systemSHA256,
    reanalysisSHA256: hash(json(normalized(reanalysis))) };
}
