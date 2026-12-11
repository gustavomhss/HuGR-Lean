// Bounded CPU feasibility study; no installed/native or storage-latency claim.
// Three timed observations per arm, after differential preservation controls.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {execFileSync} from "node:child_process";
import {readFileSync, writeFileSync, mkdirSync} from "node:fs";
import {join, resolve} from "node:path";
import {performance} from "node:perf_hooks";
import {tryScanMetadata, SCAN_STRING_CHUNK_BYTES as CHUNK} from "./w05-raw-scan-validation-fastpath.mjs";

assert.equal(process.argv.length, 5);
const [artifact, out] = process.argv.slice(2, 4).map(value => resolve(value)), phase = process.argv[4];
assert.ok(["correctness", "cpu"].includes(phase));
const sha = bytes => createHash("sha256").update(bytes).digest("hex");
const raw = readFileSync("src/raw/index.ts", "utf8");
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
const metadata = record => ({id: record.id, createdAt: record.createdAt, expiresAt: record.expiresAt, bytes: record.bytes, stat: record.stat});
const baseline = (bytes, id, stat) => metadata(full(bytes, id, stat));
const candidate = (bytes, id, stat, legacy = full) => tryScanMetadata(bytes, id, stat) ?? metadata(legacy(bytes, id, stat));
const fastPathUrl = new URL("./w05-raw-scan-validation-fastpath.mjs", import.meta.url);
const fastPathSource = readFileSync(fastPathUrl, "utf8");
const controls = [], mutations = [], observations = [], errors = [];
const inputs = [], recordWitnesses = [];
let inputReportSha256 = null;
function check(label, action) {
  try { controls.push({label, passed: true, ...action()}); }
  catch (error) {
    const reason = String(error?.stack ?? error);
    controls.push({label, passed: false, reason}); errors.push({label, reason});
  }
}
function outcome(action) {
  try { return {accepted: true, value: action()}; }
  catch (error) { return {accepted: false, error}; }
}
function differential(label, bytes, expectedFast, id = "a".repeat(32), size = bytes.length) {
  check(label, () => {
    const stat = {size}, reference = outcome(() => baseline(bytes, id, stat));
    const fast = tryScanMetadata(bytes, id, stat), actual = outcome(() => candidate(bytes, id, stat));
    if (expectedFast !== undefined) assert.equal(fast !== undefined, expectedFast, "fast-path selection");
    assert.equal(actual.accepted, reference.accepted, "acceptance differs");
    if (reference.accepted) {
      assert.deepEqual(actual.value, reference.value); assert.equal(actual.value.stat, stat);
      assert.equal(Object.hasOwn(actual.value, "text"), false);
    } else {
      assert.equal(actual.error.constructor, reference.error.constructor);
      assert.equal(actual.error.message, reference.error.message);
      assert.equal(actual.error.cause, reference.error.cause);
    }
    return {sourceSha256: sha(bytes),serializedBytes: bytes.length,fastPath: fast !== undefined,accepted: actual.accepted,
      errorName: actual.accepted ? null : actual.error.name,errorMessage: actual.accepted ? null : actual.error.message};
  });
}
const make = (text, extra = {}) => Buffer.from(JSON.stringify({format: "hugr-lean/raw/2", id: "a".repeat(32),
  createdAt: 1000, expiresAt: 2000, text, ...extra}));
const prefix = make("").subarray(0, -2);
const payload = bytes => Buffer.concat([prefix, Buffer.from(bytes), Buffer.from('"}')]);
try {
  for (const [label, text] of [
    ["empty", ""], ["ASCII", "hello"], ["quotes/slashes/control", '"\\/\b\f\n\r\t\u0000\u001f'],
    ["Unicode/BOM", "café / 東京 / 😀 / \ufeff / \u2028 / \u2029 / \u007f\u0085\u009f"], ["lone high surrogate", "\ud800"], ["lone low surrogate", "\udfff"],
    ["surrogate pair", "\ud800\udc00"], ["many literal bytes", "x".repeat(CHUNK * 3 + 17)]
  ]) differential("valid/" + label, make(text), true);
  for (const escape of ['\\"', "\\\\", "\\/", "\\b", "\\f", "\\n", "\\r", "\\t", "\\u0041", "\\uD800", "\\udfff"]) {
    for (let cut = 0; cut <= escape.length; cut++) {
      differential("escape boundary/" + JSON.stringify(escape) + "/" + cut,
        payload("x".repeat(CHUNK - cut) + escape + "end"), true);
    }
  }
  for (const text of ["é", "東", "😀", "\u2028", "\u2029"]) {
    const bytes = Buffer.from(text);
    for (let cut = 1; cut < bytes.length; cut++) differential("UTF8 boundary/" + text + "/" + cut,
      payload(Buffer.concat([Buffer.alloc(CHUNK - cut, 0x78), bytes, Buffer.from("end")])), true);
  }
  for (let count = 1; count <= 9; count++) {
    differential("trailing backslashes/" + count, payload("\\".repeat(count)), count % 2 === 0);
    differential("backslashes before unicode escape/" + count, payload("\\".repeat(count) + "u0041"), true);
    differential("backslashes before quote/" + count, payload("\\".repeat(count) + '"'), count % 2 === 1);
  }
  for (let byte = 0; byte <= 255; byte++) differential("single payload byte/" + byte, payload(Buffer.from([byte])));
  for (const [label, bytes] of [
    ["isolated continuation", [0x80]], ["overlong slash", [0xc0, 0xaf]], ["truncated UTF8", [0xe2, 0x82]],
    ["encoded high surrogate", [0xed, 0xa0, 0x80]], ["encoded low surrogate", [0xed, 0xb0, 0x80]],
    ["above Unicode maximum", [0xf4, 0x90, 0x80, 0x80]], ["invalid lead", [0xff]],
    ["invalid split sequence", [...Buffer.alloc(CHUNK - 1, 0x78), 0xe2, 0x28, 0xa1]]
  ]) differential("invalid UTF8/" + label, payload(Buffer.from(bytes)), false);
  for (const text of ["\\", "\\u", "\\u1", "\\u12", "\\u123", "\\u123G", "\\x41", 'literal"quote', "\n", "\u0000"]) {
    differential("invalid string/" + JSON.stringify(text), payload(text), false);
    differential("invalid late string/" + JSON.stringify(text), payload("x".repeat(CHUNK * 2 + 7) + text), false);
  }
  for (const text of ["\n", "\r", "\r\n"]) {
    differential("literal line ending at chunk/" + JSON.stringify(text), payload("x".repeat(CHUNK - text.length) + text + "tail"), false);
    differential("literal line ending at payload/" + JSON.stringify(text), payload("x".repeat(CHUNK) + text), false);
  }
  const canonical = make("original").toString("utf8"), object = JSON.parse(canonical);
  const alternate = [
    ["reordered", JSON.stringify({text: object.text, ...object})],
    ["leading whitespace", " \t\r\n" + canonical], ["trailing whitespace", canonical + " \t\r\n"],
    ["escaped key", canonical.replace('"format"', '"\\u0066ormat"')],
    ["duplicate text last wins", canonical.slice(0, -1) + ',"text":"replacement"}'],
    ["duplicate id", canonical.slice(0, -1) + ',"id":"' + object.id + '"}'],
    ["unknown field", canonical.slice(0, -1) + ',"unknown":true}'],
    ["noncanonical integer exponent", canonical.replace('"createdAt":1000', '"createdAt":1e3')],
    ["noncanonical integer fraction", canonical.replace('"expiresAt":2000', '"expiresAt":2000.0')],
    ["negative zero timestamp", canonical.replace('"createdAt":1000', '"createdAt":-0')],
    ["negative timestamp", canonical.replace('"createdAt":1000', '"createdAt":-1')],
    ["unsafe timestamp", canonical.replace('"expiresAt":2000', '"expiresAt":9007199254740992')],
    ["expiry not after creation", canonical.replace('"expiresAt":2000', '"expiresAt":1000')],
    ["missing key", JSON.stringify({format: object.format, id: object.id, createdAt: object.createdAt, text: object.text})],
    ["nonstring text", JSON.stringify({...object, text: {nested: "value"}})],
    ["wrong format", JSON.stringify({...object, format: "hugr-lean/raw/other"})],
    ["wrong id", JSON.stringify({...object, id: "b".repeat(32)})],
    ["UTF8 id metadata", JSON.stringify({...object, id: "é".repeat(32)})],
    ["UTF8 format metadata", JSON.stringify({...object, format: "hugr-léan/raw/2"})],
    ["empty buffer", ""], ["truncated envelope", canonical.slice(0, -1)], ["trailing bytes", canonical + "x"]
  ];
  for (const [label, text] of alternate) differential("fallback/" + label, Buffer.from(text), false);
  differential("fallback/leading BOM", Buffer.concat([Buffer.from([0xef, 0xbb, 0xbf]), make("BOM")]), false);
  differential("fallback/two leading BOMs", Buffer.concat([Buffer.from([0xef, 0xbb, 0xbf, 0xef, 0xbb, 0xbf]), make("BOM")]), false);
  differential("valid/safe timestamp boundary", make("max", {createdAt: Number.MAX_SAFE_INTEGER - 1, expiresAt: Number.MAX_SAFE_INTEGER}), true);
  differential("valid/descriptor size differs from buffer", make("race accounting"), true, object.id, 777);
  check("original fallback error identity and cause", () => {
    const cause = new Error("original cause"), failure = new SyntaxError("original failure", {cause});
    let calls = 0;
    assert.throws(() => candidate(Buffer.from("{invalid"), object.id, {size: 8}, () => { calls++; throw failure; }),
      error => error === failure && error.cause === cause);
    assert.equal(calls, 1);
    return {sameErrorObject: true, sameCauseObject: true};
  });
  const mutantSpecs = [
    ["skip UTF8", "if (!isUtf8(bytes)) return;", "if (false) return;", payload(Buffer.from([0xff]))],
    ["skip string grammar", "const match = STRING_CHUNK.exec(chunk);", "const match = [chunk, undefined];", payload("x".repeat(CHUNK + 7) + "\u0000")],
    ["accept final escape carry", "if (carry !== 0) return;", "if (false) return;", payload("x".repeat(CHUNK - 1) + "\\")]
  ];
  for (const [label, from, to, bytes] of mutantSpecs) {
    assert.equal(fastPathSource.split(from).length, 2);
    const changed = fastPathSource.replace(from, to);
    const mutant = await import("data:text/javascript;base64," + Buffer.from(changed).toString("base64"));
    const stat = {size: bytes.length};
    assert.equal(tryScanMetadata(bytes, object.id, stat), undefined, "original must refuse witness");
    assert.equal(outcome(() => baseline(bytes, object.id, stat)).accepted, false, "original decoder must reject witness");
    assert.notEqual(mutant.tryScanMetadata(bytes, object.id, stat), undefined, "mutation must expose intended invalid admission");
    mutations.push({label, passed: true, candidateSha256: sha(fastPathSource),mutantSha256: sha(changed),witnessSha256: sha(bytes),
      originalAccepted: false,mutantInvalidAdmission: true});
  }
  const workerPath = join(artifact, "paired/baseline/growing-store/worker-report.json");
  const workerBytes = readFileSync(workerPath), worker = JSON.parse(workerBytes);
  inputReportSha256 = sha(workerBytes);
  assert.equal(inputReportSha256, "607a312c409bf694de87ed2a32f8f393df032246198ddca49211393d6ac904e3");
  assert.equal(worker.candidate, "1ebbb5aadb623570d3aee897a7d0600db1affe84");
  assert.equal(worker.scenario, "growing-store"); assert.deepEqual(worker.errors, []);
  for (const sample of worker.samples.filter(row => row.accepted)) {
    assert.match(sample.recordPath, /^growing-store\/records\/[0-9]+-[0-9]+\.json$/u);
    const bytes = readFileSync(join(artifact, "paired/baseline", sample.recordPath));
    assert.equal(sha(bytes), sample.recordWitness.sha256); assert.equal(bytes.length, sample.recordWitness.bytes);
    const stat = {size: bytes.length}, expected = baseline(bytes, sample.recallId, stat);
    assert.deepEqual(tryScanMetadata(bytes, sample.recallId, stat), expected, "all actual records must reach the validated fast path");
    inputs.push({bytes, id: sample.recallId, stat, expected});
    recordWitnesses.push({id: sample.recallId,bytes: bytes.length,sha256: sha(bytes),fastPath: true});
  }
  assert.equal(inputs.length, 176); assert.equal(new Set(inputs.map(x => x.id)).size, 176);
  assert.equal(inputs.reduce((sum, x) => sum + x.bytes.length, 0), 9074840);
  assert.deepEqual(errors, [], "correctness failures prohibit timing");
  if (phase === "cpu") {
    const arms = {baseline, candidate};
    for (let repeat = 0; repeat < 3; repeat++) {
      const order = repeat % 2 === 0 ? ["baseline", "candidate"] : ["candidate", "baseline"];
      for (const lane of order) {
        const begin = performance.now();
        const actual = inputs.map(input => arms[lane](input.bytes, input.id, input.stat));
        const elapsedMs = performance.now() - begin;
        for (let index = 0; index < inputs.length; index++) assert.deepEqual(actual[index], inputs[index].expected);
        observations.push({repeat,lane,firstLane: order[0],records: inputs.length,serializedBytes: 9074840,elapsedMs,exactMetadataVerified: true});
      }
    }
  }
} catch (error) {
  errors.push({label: "fatal", reason: String(error?.stack ?? error)});
}
assert.equal(sha(readFileSync("src/raw/index.ts")), rawSha);
assert.equal(readFileSync(fastPathUrl, "utf8"), fastPathSource);
const median = values => [...values].sort((a, b) => a - b)[1];
let cpuSummary = null;
if (observations.length === 6) {
  const baselineMedianMs = median(observations.filter(row => row.lane === "baseline").map(row => row.elapsedMs));
  const candidateMedianMs = median(observations.filter(row => row.lane === "candidate").map(row => row.elapsedMs));
  const pairedWins = [0, 1, 2].filter(repeat => observations.find(row => row.repeat === repeat && row.lane === "candidate").elapsedMs <
    observations.find(row => row.repeat === repeat && row.lane === "baseline").elapsedMs).length;
  cpuSummary = {baselineMedianMs,candidateMedianMs,medianRatio: candidateMedianMs / baselineMedianMs,pairedWins,
    worthwhileForListStudy: errors.length === 0 && pairedWins === 3 && candidateMedianMs <= baselineMedianMs * 2 / 3};
}
const report = {schema: "hugr-lean/w05-raw-scan-validation-study/1",phase,
  sourceCommit: execFileSync("git", ["rev-parse", "HEAD"], {encoding: "utf8"}).trim(),
  disposition: errors.length ? "HOLD_SCAN_VALIDATION_FEASIBILITY" : phase === "cpu" ? "CPU_FEASIBILITY_OBSERVED" : "BOUNDED_DIFFERENTIAL_CONTROLS_PASS",
  studySourceSha256: sha(readFileSync(new URL(import.meta.url))),fastPathSourceSha256: sha(fastPathSource),
  originalRawSourceSha256: rawSha,originalValidationBodySha256: sha(originalBody),compiledValidationBodySha256: sha(body),
  inputReportSha256,chunkBytes: CHUNK,controls,mutations,recordWitnesses,observations,cpuSummary,errors,
  timingScope: "Three passes per arm over the same 176 preloaded actual byte buffers; original complete decoding/schema checking versus complete-byte UTF8/string validation and metadata-only projection. Filesystem, imports, input loading and comparisons excluded. Both arms retain metadata only; correctness controls warm code before timing.",
  interpretation: "Local CPU feasibility only, not a lower bound or installed/list performance result. No observation removed; no timing-based source tuning. Predeclared next-step criterion is three paired wins and at least one-third lower median CPU duration.",
  node: process.version,platform: process.platform,productionSourceUnchanged: true,payloadValidationSkipped: false,
  rawGetChanged: false,verifiedReadbackChanged: false,persistentCacheAdded: false,productionQualified: false,
  latencyQualified: false,nativeQualified: false,modelCalls: 0,producerCalls: 0};
mkdirSync(out, {recursive: true}); writeFileSync(join(out, "report.json"), JSON.stringify(report, null, 2) + "\n");
console.log(JSON.stringify({disposition: report.disposition,controls: controls.length,mutations: mutations.length,records: inputs.length,cpuSummary,errors}));
if (errors.length) process.exitCode = 1;
