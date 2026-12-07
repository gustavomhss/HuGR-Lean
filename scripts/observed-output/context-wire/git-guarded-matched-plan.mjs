// Offline admission for a fresh matched replay of the exact guarded Git representation.
// This module never performs external inference or reads provider credentials.
import assert from "node:assert/strict";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { sha } from "./codec.mjs";
import { expected, request, MODEL } from "./git-plan.mjs";
import { label, unlabel, question, ORDER } from "./git-visible-plan.mjs";
import { restoreGuarded } from "./git-guarded-fetch.mjs";

const extra = " Return a single valid JSON array containing those objects (or [] for zero results), with no Markdown fences or prose. A HUGR_GIT_ROWS_V1 anchor contains SHA and literal subject, or SHA, @N and literal word. Reconstruct the subject from templates[N][0], the word, and templates[N][1], in that order. HUGR_CONTEXT_WIRE_V1 references expand earlier occurrences using one-based inclusive original row ranges. Use expanded subjects when checking job-0120. Do not treat metadata as rows.";
const bytes = s => Buffer.byteLength(s, "utf8");
export function preparePair(native, pack, n) {
  assert.ok(Number.isSafeInteger(n) && n >= 1 && n <= 9);
  const a = JSON.parse(native), b = JSON.parse(pack);
  assert.equal(JSON.stringify(a), native, "original must be canonical");
  assert.equal(JSON.stringify(b), pack, "receiver must be canonical");
  assert.equal(a.messages.filter(m => m.role === "tool").length, n-1);
  assert.equal(b.messages.filter(m => m.role === "tool").length, n-1);
  if (n === 1) assert.equal(pack, native, "zero-result control");
  else {
    assert.equal(restoreGuarded(pack), native, "captured receiver inverse");
    assert.ok(bytes(pack) < bytes(native), "actual capture must reduce");
  }
  const truth = expected(a);
  const nativeReplay = request(label(a));
  const packReplay = request(b);
  // Both arms get the same question and visible per-occurrence labels. All
  // non-result fields are held identical; do not reuse the old live plan.
  nativeReplay.messages.at(-1).content = question(n) + extra;
  packReplay.messages.at(-1).content = question(n) + extra;
  const nr = JSON.stringify(nativeReplay), pr = JSON.stringify(packReplay);
  if (n === 1) assert.equal(nr, pr);
  else {
    assert.equal(restoreGuarded(pr), JSON.stringify(unlabel(nativeReplay)),
      "adapted requests must differ only in recoverable result representation");
    assert.ok(bytes(pr) < bytes(nr), "adapted Pack must reduce bytes");
  }
  assert.deepEqual(expected(unlabel(nativeReplay)), truth);
  return { native: nr, pack: pr, truth };
}

export async function freeze(evidence, out) {
  assert.ok(evidence && out, "evidence and fresh output directory required");
  const rawReport = await readFile(path.join(evidence, "report.json"), "utf8");
  const report = JSON.parse(rawReport);
  assert.equal(report.schema, "git-guarded-native-composition-1");
  assert.equal(report.hostVersion, "1.18.17");
  assert.equal(report.syntheticModel, true);
  assert.equal(report.workload, "controlled-git-branch-history");
  assert.equal(report.realNativeToolCalls, 8);
  assert.equal(report.requests.length, 9);
  assert.equal(report.newExternalInferenceCalls, 0);
  assert.equal(report.productionActivation, false);
  const workloadRaw = await readFile(path.join(evidence, "workload.json"), "utf8");
  const workload = JSON.parse(workloadRaw);
  assert.equal(workload.kind, report.workload);
  assert.equal(workload.externalData, false);
  assert.equal(workload.commands.length, 8);
  const independentRaw = await readFile(path.join(evidence, "independent.json"), "utf8");
  const independent = JSON.parse(independentRaw);
  assert.equal(independent.schema, "git-guarded-independent-wire-inverse-1");
  assert.equal(independent.requests, 9);
  assert.equal(independent.changed, 8);
  assert.equal(independent.exact, 9);
  assert.equal(independent.actualReceiverBody, true);
  assert.equal(independent.externalInferenceCalls, 0);
  const sessions = new Set(report.requests.map(r => r.sessionID));
  assert.equal(sessions.size, 1);
  assert.ok(typeof [...sessions][0] === "string" && [...sessions][0].length > 0);
  const pairs = new Map();
  const captures = [];
  for (let n = 1; n <= 9; n++) {
    const row = report.requests[n-1];
    assert.equal(row.n, n);
    assert.equal(row.toolResults, n-1);
    assert.equal(row.status, n === 1 ? "passthrough" : "reduced");
    const a = await readFile(path.join(evidence, n+"-original.json"), "utf8");
    const b = await readFile(path.join(evidence, n+"-transmitted.json"), "utf8");
    assert.equal(sha(a), row.originalSHA256);
    assert.equal(sha(b), row.transmittedSHA256);
    assert.equal(sha(b), row.downstreamSHA256);
    assert.equal(bytes(a), row.originalBytes);
    assert.equal(bytes(b), row.transmittedBytes);
    pairs.set(n, preparePair(a,b,n));
    captures.push({ n, originalSHA256: sha(a), receiverSHA256: sha(b) });
  }
  assert.equal(report.originalBytes, report.requests.reduce((s,r)=>s+r.originalBytes,0));
  assert.equal(report.transmittedBytes, report.requests.reduce((s,r)=>s+r.transmittedBytes,0));
  await mkdir(out, { recursive: false });
  const slots = [];
  for (let i = 0; i < ORDER.length; i++) {
    const n = ORDER[i], pair = pairs.get(n);
    for (const arm of i%2===0 ? ["pack","native"] : ["native","pack"]) {
      const id = n+"-"+arm, raw = pair[arm], file = id+".json";
      await writeFile(path.join(out,file),raw,{flag:"wx"});
      slots.push({id,n,arm,file,sha256:sha(raw),bytes:bytes(raw),truth:pair.truth});
    }
  }
  assert.equal(slots.length,18);
  const plan = {
    schema:"context-wire-git-guarded-matched-plan-1", model:MODEL,
    scope:"controlled fixed-history replay, symmetric labels, not autonomous inference",
    sourceReportSHA256:sha(rawReport), workloadSHA256:sha(workloadRaw),
    independentInverseSHA256:sha(independentRaw), captures,
    order:ORDER, maxAttempts:18, slots,
    authorization:"REQUIRED_BEFORE_EXTERNAL_DISPATCH", externalInferenceCalls:0,
    productionActivation:false
  };
  const raw = JSON.stringify(plan,null,2)+"\n";
  await writeFile(path.join(out,"plan.json"),raw,{flag:"wx"});
  console.log(JSON.stringify({planSHA256:sha(raw),slots:slots.length,criticalInstances:slots.reduce((s,x)=>s+x.truth.length*4,0), externalInferenceCalls:0}));
  return plan;
}
if(process.argv[1]?.endsWith("/git-guarded-matched-plan.mjs"))
  await freeze(process.argv[2],process.argv[3]);
