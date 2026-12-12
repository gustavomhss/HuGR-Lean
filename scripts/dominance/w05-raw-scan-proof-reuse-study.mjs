// Research only: exact-byte proof reuse, correctness before one fixed CPU study.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {execFileSync} from "node:child_process";
import {readFileSync, writeFileSync, mkdirSync, existsSync} from "node:fs";
import {join, resolve} from "node:path";
import {performance} from "node:perf_hooks";
import {createScanProofs, PROOF_LIMITS} from "./w05-raw-scan-proof-reuse.mjs";

assert.equal(process.argv.length, 5);
const [artifact, out] = process.argv.slice(2, 4).map(value => resolve(value)), phase = process.argv[4];
assert.ok(["correctness", "cpu"].includes(phase));
assert.equal(existsSync(out), false, "preserve every prior study directory");
const sha = bytes => createHash("sha256").update(bytes).digest("hex");
const rawPath = "src/raw/index.ts", raw = readFileSync(rawPath, "utf8");
const rawSha = "fd91d1de941a69be23d563d4928a0a7b1e19c7375a3a6a87a1a2ee0573b8c7b4";
assert.equal(sha(raw), rawSha);
const start = raw.indexOf('      const data: unknown = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(await handle.readFile()));');
const finish = raw.indexOf('\n    }, () => handle.close(), "Raw read and close failed");', start);
assert.ok(start > 0 && finish > start);
const originalBody = raw.slice(start, finish);
assert.equal(sha(originalBody), "ce2f9e1cca6e9cac9e4a74d3557459f6be1f36e131d39cddc559dda5ead5f0d6");
const body = originalBody.replace("const data: unknown =", "const data =").replace("await handle.readFile()", "bytes");
const original = new Function("id", "stat", "bytes", "FORMAT", body);
const full = (bytes, id, stat) => original(id, stat, bytes, "hugr-lean/raw/2");
const metadata = record => ({id: record.id, createdAt: record.createdAt, expiresAt: record.expiresAt,
  bytes: record.bytes, stat: record.stat});
const baseline = (bytes, id, stat) => metadata(full(bytes, id, stat));
const helperPath = "scripts/dominance/w05-raw-scan-proof-reuse.mjs", helperSource = readFileSync(helperPath, "utf8");
const sourcePaths = [helperPath, "scripts/dominance/w05-raw-scan-proof-reuse-study.mjs",
  "docs/plans/operation-dominance/W05-RAW-SCAN-PROOF-REUSE.md"];
const sourceHashes = Object.fromEntries(sourcePaths.map(path => [path, sha(readFileSync(path))]));
const sourceCommit = execFileSync("git", ["rev-parse", "HEAD"], {encoding: "utf8"}).trim();
let sourceCommitted = true;
for (const path of sourcePaths) {
  try { assert.deepEqual(readFileSync(path), execFileSync("git", ["show", "HEAD:" + path], {stdio: ["ignore", "pipe", "ignore"]})); }
  catch { sourceCommitted = false; }
}
if (phase === "cpu") assert.equal(sourceCommitted, true, "freeze source and prospective protocol before timing");
const controls = [], mutations = [], observations = [], errors = [], witnesses = [];
const inputs = {repeated: [], distinct: []};
let inputReportSha256 = null, census = null, cpuSummary = null;
const A = "a".repeat(32), B = "b".repeat(32);
const make = (text, extra = {}) => Buffer.from(JSON.stringify({format: "hugr-lean/raw/2", id: A,
  createdAt: 1000, expiresAt: 2000, text, ...extra}));
const statFor = bytes => ({size: bytes.length});
const header = make("").subarray(0, -3);
const withPayload = value => Buffer.concat([header, Buffer.from(value), Buffer.from("}")]);
const otherId = bytes => Buffer.from(bytes.toString("utf8").replace(A, B));
function outcome(action) {
  try { return {accepted: true, value: action()}; }
  catch (error) { return {accepted: false, error}; }
}
function check(label, action) {
  try { controls.push({label, passed: true, ...action()}); }
  catch (error) {
    const reason = String(error?.stack ?? error).slice(0, 2000);
    controls.push({label, passed: false, reason}); errors.push({label, reason});
  }
}
function differential(label, bytes, {memo = createScanProofs(), id = A, size = bytes.length, hit = false} = {}) {
  check(label, () => {
    const stat = {size}, before = memo.evidence(), expected = outcome(() => baseline(bytes, id, stat));
    const actual = outcome(() => memo.decode(bytes, id, stat, full));
    assert.equal(actual.accepted, expected.accepted);
    if (expected.accepted) {
      assert.deepEqual(actual.value, expected.value); assert.equal(actual.value.stat, stat);
      assert.equal(Object.hasOwn(actual.value, "text"), false);
    } else {
      assert.equal(actual.error.constructor, expected.error.constructor);
      assert.equal(actual.error.message, expected.error.message); assert.equal(actual.error.cause, expected.error.cause);
    }
    assert.equal(memo.evidence().hits - before.hits, Number(hit), "unexpected proof reuse");
    return {sha256: sha(bytes), bytes: bytes.length, accepted: actual.accepted, hit,
      errorName: actual.accepted ? null : actual.error.name, errorMessage: actual.accepted ? null : actual.error.message};
  });
}
function seeded(text) {
  const memo = createScanProofs(), bytes = make(text);
  memo.decode(bytes, A, statFor(bytes), full); return memo;
}
function lateWitness(create) {
  const memo = create(), first = make("x".repeat(128)), bad = Buffer.from(first);
  bad[bad.length - 3] = 0;
  memo.decode(first, A, statFor(first), full);
  assert.throws(() => memo.decode(bad, A, statFor(bad), full), SyntaxError,
    "complete late payload equality is required");
}
function beforeValidationWitness(create) {
  const memo = create(), bad = make("x");
  bad[bad.length - 3] = 0;
  assert.throws(() => memo.decode(bad, A, statFor(bad), full), SyntaxError);
  assert.throws(() => memo.decode(bad, A, statFor(bad), full), SyntaxError,
    "failed validation cannot seed a proof");
}
function suffixWitness(create) {
  const memo = create(), first = withPayload('"same","id":"' + A + '"'), second = otherId(first);
  assert.equal(memo.decode(first, A, statFor(first), full).id, A);
  assert.throws(() => memo.decode(second, B, statFor(second), full), /Invalid raw record/u,
    "a duplicate suffix is not a standalone JSON string");
}
function aliasWitness(create) {
  const memo = create(), first = make("x".repeat(128));
  memo.decode(first, A, statFor(first), full);
  first[first.length - 3] = 0;
  assert.throws(() => memo.decode(first, A, statFor(first), full), SyntaxError,
    "owned exemplar cannot alias a mutable input buffer");
}
async function mutation(label, from, to, witness) {
  check("mutation control/" + label, () => { witness(createScanProofs); return {}; });
  assert.equal(helperSource.split(from).length, 2);
  const changed = helperSource.replace(from, to), module = await import("data:text/javascript;base64," + Buffer.from(changed).toString("base64"));
  const result = outcome(() => witness(module.createScanProofs));
  assert.equal(result.accepted, false, label + " did not fail its witness");
  assert.ok(result.error instanceof assert.AssertionError); assert.equal(result.error.code, "ERR_ASSERTION");
  mutations.push({label, passed: true, candidateSha256: sha(helperSource), mutantSha256: sha(changed),
    from, to, witnessSha256: sha(witness.toString()), intendedErrorCode: result.error.code,
    intendedErrorMessage: result.error.message});
  assert.equal(sha(readFileSync(helperPath)), sha(helperSource));
}
try {
  for (const [label, text] of [
    ["empty", ""], ["ASCII", "plain text"], ["escapes", '"\\/\b\f\n\r\t\u0000\u001f'],
    ["Unicode", "café 東京 😀 \ufeff \u2028 \u2029 \u007f \u0085 \u009f"],
    ["lone high surrogate", "\ud800"], ["lone low surrogate", "\udfff"], ["surrogate pair", "\ud800\udc00"],
    ["long escape boundary", "x".repeat(4094) + '\ud800"\\😀' + "y".repeat(4096)],
  ]) {
    const memo = createScanProofs(), first = make(text), second = make(text, {id: B, createdAt: 1500, expiresAt: 2500});
    differential("seed/" + label, first, {memo});
    differential("hit/" + label, second, {memo, id: B, size: second.length + 11, hit: true});
  }
  const plain = make("x".repeat(8192));
  for (const offset of [0, 1, 4095, 4096, 8191]) for (const byte of [0, 0x22, 0x5c, 0x80]) {
    const changed = Buffer.from(plain); changed[changed.length - 8192 - 2 + offset] = byte;
    differential("changed payload/" + offset + "/" + byte, changed, {memo: seeded("x".repeat(8192))});
  }
  differential("different valid same length", make("x".repeat(8191) + "y"), {memo: seeded("x".repeat(8192))});
  for (const [label, payload] of [
    ["noncanonical slash", '"\\/"'], ["noncanonical Unicode escape", '"\\u0061"'],
    ["duplicate id", '"same","id":"' + A + '"'],
    ["duplicate timestamp", '"same","createdAt":1500,"expiresAt":2500'],
    ["unknown member", '"same","extra":0'], ["nonstring text", "0"], ["array text", "[]"],
    ["incomplete escape", '"\\u12"'], ["unescaped quote", '"bad"quote"'],
  ]) {
    const memo = createScanProofs(), bytes = withPayload(payload);
    differential("legacy suffix first/" + label, bytes, {memo});
    differential("legacy suffix repeat/" + label, bytes, {memo});
    check("legacy suffix cannot seed/" + label, () => { assert.equal(memo.evidence().entries, 0); return {}; });
  }
  const ordinary = make("same").toString("utf8");
  for (const [label, value] of [
    ["BOM", "\ufeff" + ordinary], ["leading whitespace", " \n" + ordinary], ["trailing whitespace", ordinary + "\r\n"],
    ["reordered keys", JSON.stringify({id: A, format: "hugr-lean/raw/2", createdAt: 1000, expiresAt: 2000, text: "same"})],
    ["escaped key", ordinary.replace('"format"', '"for\\u006dat"')],
    ["exponent timestamp", ordinary.replace('"createdAt":1000', '"createdAt":1e3')],
    ["negative zero", ordinary.replace('"createdAt":1000', '"createdAt":-0')],
    ["unsafe integer", ordinary.replace('"createdAt":1000', '"createdAt":9007199254740992')],
    ["non-ASCII header", ordinary.replace("raw/2", "raw/é")], ["wrong id", ordinary.replace(A, B)],
    ["wrong format", ordinary.replace("raw/2", "raw/1")], ["expired ordering", ordinary.replace('"expiresAt":2000', '"expiresAt":1000')],
    ["missing close", ordinary.slice(0, -1)], ["extra trailing bytes", ordinary + "{}"],
  ]) differential("header fallback/" + label, Buffer.from(value), {memo: seeded("same")});
  for (const bytes of [[0x80], [0xc0, 0xaf], [0xed, 0xa0, 0x80], [0xed, 0xbf, 0xbf],
    [0xf4, 0x90, 0x80, 0x80], [0xe2, 0x82], [0xff]]) {
    differential("invalid UTF8/" + Buffer.from(bytes).toString("hex"),
      withPayload(Buffer.concat([Buffer.from('"'), Buffer.from(bytes), Buffer.from('"')])));
  }
  check("fallback retains original error object", () => {
    const memo = createScanProofs(), bytes = make("unseen"), cause = new Error("cause");
    const failure = new AggregateError([new Error("validation"), new Error("close")], "sentinel", {cause});
    assert.throws(() => memo.decode(bytes, A, statFor(bytes), () => { throw failure; }), error => error === failure);
    assert.equal(memo.evidence().entries, 0); return {};
  });
  check("new scan starts with no proof", () => {
    const first = seeded("same"), next = createScanProofs(), bytes = make("same");
    assert.equal(first.evidence().entries, 1); assert.equal(next.evidence().entries, 0);
    next.decode(bytes, A, statFor(bytes), full); assert.equal(next.evidence().fullDecodes, 1);
    assert.equal(next.evidence().hits, 0); return {};
  });
  check("per-length bucket cap", () => {
    const memo = createScanProofs();
    for (let i = 0; i < PROOF_LIMITS.perLength + 2; i++) {
      const bytes = make(String.fromCharCode(65 + i).repeat(32));
      assert.deepEqual(memo.decode(bytes, A, statFor(bytes), full), baseline(bytes, A, statFor(bytes)));
    }
    assert.equal(memo.evidence().entries, PROOF_LIMITS.perLength); assert.equal(memo.evidence().hits, 0); return memo.evidence();
  });
  check("entry cap", () => {
    const memo = createScanProofs();
    for (let i = 0; i < PROOF_LIMITS.entries + 2; i++) {
      const bytes = make("x".repeat(32 + i)); memo.decode(bytes, A, statFor(bytes), full);
    }
    assert.equal(memo.evidence().entries, PROOF_LIMITS.entries); return memo.evidence();
  });
  check("retained byte cap", () => {
    const memo = createScanProofs();
    for (let i = 0; i < 18; i++) {
      const bytes = make("x".repeat(PROOF_LIMITS.perPayloadBytes - 2 - i)); memo.decode(bytes, A, statFor(bytes), full);
    }
    assert.equal(memo.evidence().entries, 16); assert.ok(memo.evidence().retainedBytes <= PROOF_LIMITS.bytes);
    return memo.evidence();
  });
  check("oversized payload retains original decoder", () => {
    const memo = createScanProofs(), bytes = make("x".repeat(PROOF_LIMITS.perPayloadBytes));
    for (let i = 0; i < 2; i++) assert.deepEqual(memo.decode(bytes, A, statFor(bytes), full), baseline(bytes, A, statFor(bytes)));
    assert.equal(memo.evidence().entries, 0); assert.equal(memo.evidence().fullDecodes, 2); return memo.evidence();
  });
  await mutation("full payload equality", "if (!payload.equals(exemplar)) continue;",
    "if (payload.length !== exemplar.length) continue;", lateWitness);
  await mutation("no seed before validation", "const record = legacy(bytes, id, stat);",
    "if (header) retain(Buffer.from(header.payload));\n      const record = legacy(bytes, id, stat);", beforeValidationWitness);
  await mutation("standalone canonical string certification", "if (canonical.equals(payload)) retain(canonical);",
    "retain(Buffer.from(payload));", suffixWitness);
  await mutation("owned exemplar buffer", 'const canonical = Buffer.from(JSON.stringify(record.text), "utf8");',
    "const canonical = header.payload;", aliasWitness);

  const workerBytes = readFileSync(join(artifact, "paired/baseline/growing-store/worker-report.json"));
  inputReportSha256 = sha(workerBytes);
  assert.equal(inputReportSha256, "607a312c409bf694de87ed2a32f8f393df032246198ddca49211393d6ac904e3");
  const worker = JSON.parse(workerBytes); assert.equal(worker.candidate, "1ebbb5aadb623570d3aee897a7d0600db1affe84");
  assert.equal(worker.scenario, "growing-store"); assert.deepEqual(worker.errors, []);
  const payloads = new Map(), distinctPayloads = new Set();
  let payloadBytes = 0;
  for (const sample of worker.samples.filter(row => row.accepted)) {
    assert.match(sample.recordPath, /^growing-store\/records\/[0-9]+-[0-9]+\.json$/u);
    const bytes = readFileSync(join(artifact, "paired/baseline", sample.recordPath)), stat = statFor(bytes);
    assert.equal(sha(bytes), sample.recordWitness.sha256); assert.equal(bytes.length, sample.recordWitness.bytes);
    const data = full(bytes, sample.recallId, stat), payload = Buffer.from(JSON.stringify(data.text));
    const rawData = JSON.parse(bytes);
    assert.deepEqual(bytes, Buffer.from(JSON.stringify({format: "hugr-lean/raw/2", id: data.id,
      createdAt: data.createdAt, expiresAt: data.expiresAt, text: data.text})));
    const digest = sha(payload), known = payloads.get(digest);
    if (known) { assert.ok(known.bytes.equals(payload)); known.count++; } else payloads.set(digest, {bytes: payload, count: 1});
    payloadBytes += payload.length;
    const ordinal = inputs.repeated.length, suffix = ordinal.toString(16).padStart(8, "0");
    const distinct = Buffer.from(JSON.stringify({...rawData, text: data.text + suffix}));
    assert.equal(distinct.length, bytes.length + 8);
    assert.ok(!distinctPayloads.has(sha(Buffer.from(JSON.stringify(data.text + suffix)))));
    distinctPayloads.add(sha(Buffer.from(JSON.stringify(data.text + suffix))));
    inputs.repeated.push({bytes, id: data.id, stat, expected: metadata(data)});
    const distinctStat = statFor(distinct);
    inputs.distinct.push({bytes: distinct, id: data.id, stat: distinctStat, expected: baseline(distinct, data.id, distinctStat)});
    witnesses.push({index: ordinal, id: data.id, sourcePath: sample.recordPath, sourceSha256: sha(bytes), bytes: bytes.length,
      payloadSha256: digest, payloadBytes: payload.length, distinctSha256: sha(distinct), distinctBytes: distinct.length, suffix});
  }
  assert.equal(inputs.repeated.length, 176); assert.equal(new Set(inputs.repeated.map(x => x.id)).size, 176);
  assert.equal(inputs.repeated.reduce((sum, x) => sum + x.bytes.length, 0), 9074840);
  assert.equal(payloads.size, 22); assert.equal(distinctPayloads.size, 176);
  assert.ok([...payloads.values()].every(x => x.count === 8));
  const uniquePayloadBytes = [...payloads.values()].reduce((sum, x) => sum + x.bytes.length, 0);
  census = {records: 176, serializedBytes: 9074840, payloadBytes, uniquePayloads: payloads.size, uniquePayloadBytes,
    duplicateRecords: 154, duplicatePayloadBytes: payloadBytes - uniquePayloadBytes, duplicateShare: 0.875,
    distinctSerializedBytes: inputs.distinct.reduce((sum, x) => sum + x.bytes.length, 0),
    distinctDerivation: "Append the zero-based ordinal as eight ASCII hexadecimal bytes to decoded text, then serialize the same envelope.",
    distinctIsSyntheticRawControl: true, hashesAreCensusGroupingOnly: true};
  for (const dataset of ["repeated", "distinct"]) check("all actual metadata/" + dataset, () => {
    const memo = createScanProofs(), actual = inputs[dataset].map(x => memo.decode(x.bytes, x.id, x.stat, full));
    assert.deepEqual(actual, inputs[dataset].map(x => x.expected));
    assert.equal(memo.evidence().hits, dataset === "repeated" ? 154 : 0);
    return memo.evidence();
  });
  assert.deepEqual(errors, [], "correctness failures prohibit CPU timing");
  if (phase === "cpu") {
    // Six fixed pairs, balanced overall. No warm-up is discarded or GC forced.
    for (let repeat = 0; repeat < 3; repeat++) for (const dataset of ["repeated", "distinct"]) {
      const baselineFirst = (repeat % 2 === 0) === (dataset === "repeated");
      const order = baselineFirst ? ["baseline", "candidate"] : ["candidate", "baseline"];
      for (const lane of order) {
        const memo = createScanProofs(), decode = lane === "baseline" ? baseline :
          (bytes, id, stat) => memo.decode(bytes, id, stat, full);
        const began = performance.now();
        const actual = inputs[dataset].map(x => decode(x.bytes, x.id, x.stat));
        const elapsedMs = performance.now() - began;
        assert.deepEqual(actual, inputs[dataset].map(x => x.expected));
        const evidence = lane === "candidate" ? memo.evidence() : {fullDecodes: inputs[dataset].length};
        if (lane === "candidate") assert.equal(evidence.hits, dataset === "repeated" ? 154 : 0);
        const row = {repeat, dataset, order: order.join(","), lane, elapsedMs, records: actual.length,
          serializedBytes: inputs[dataset].reduce((sum, x) => sum + x.bytes.length, 0), metadataMatched: true, evidence};
        observations.push(row); console.log("CPU " + JSON.stringify(row));
      }
    }
    const median = values => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];
    const summary = dataset => {
      const rows = observations.filter(x => x.dataset === dataset);
      const pairs = [0, 1, 2].map(repeat => {
        const a = rows.find(x => x.repeat === repeat && x.lane === "baseline").elapsedMs;
        const b = rows.find(x => x.repeat === repeat && x.lane === "candidate").elapsedMs;
        return {repeat, baselineMs: a, candidateMs: b, differenceMs: b - a, ratio: b / a, candidateFaster: b < a};
      });
      const baselineMedianMs = median(pairs.map(x => x.baselineMs)), candidateMedianMs = median(pairs.map(x => x.candidateMs));
      return {pairs, baselineMedianMs, candidateMedianMs, ratioOfMedians: candidateMedianMs / baselineMedianMs,
        wins: pairs.filter(x => x.candidateFaster).length};
    };
    const repeated = summary("repeated"), distinct = summary("distinct");
    const worthwhileForListStudy = repeated.wins === 3 && repeated.ratioOfMedians <= 0.5 && distinct.ratioOfMedians <= 1.15;
    cpuSummary = {repeated, distinct, worthwhileForListStudy,
      gate: "All three repeated wins, repeated candidate median <= 0.5 baseline median, distinct candidate median <= 1.15 baseline median."};
  }
} catch (error) {
  errors.push({label: "fatal", reason: String(error?.stack ?? error).slice(0, 3000)});
}
assert.equal(sha(readFileSync(rawPath)), rawSha);
for (const path of sourcePaths) assert.equal(sha(readFileSync(path)), sourceHashes[path]);
const report = {protocol: "W05_RAW_SCAN_PROOF_REUSE_LOCAL_V1", phase, sourceCommit, sourceCommitted, sourceHashes,
  rawSourceSha256: rawSha, originalDecoderSha256: sha(originalBody), node: process.version, platform: process.platform, arch: process.arch,
  inputReportSha256, limits: PROOF_LIMITS, census, controls, mutations, witnesses, observations, cpuSummary, errors,
  disposition: errors.length ? "HOLD_CORRECTNESS_FAILURE" : phase === "cpu" ? "CPU_FEASIBILITY_OBSERVED" : "CORRECTNESS_PASS",
  scope: "Local preloaded-buffer CPU feasibility. Full current payload bytes are compared; no filesystem or installed runtime is measured.",
  freshMemoEveryPass: true, allObservationsRetained: true, fullListMeasured: false, productionChanged: false,
  latencyQualified: false, productionQualified: false, modelCalls: 0, producerCalls: 0};
mkdirSync(out); writeFileSync(join(out, "report.json"), JSON.stringify(report, null, 2) + "\n", {flag: "wx"});
console.log("STUDY " + JSON.stringify({disposition: report.disposition, controls: controls.length, mutations: mutations.length,
  observations: observations.length, cpuSummary, errors: errors.length}));
if (errors.length) process.exitCode = 1;
