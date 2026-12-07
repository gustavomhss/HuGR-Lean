import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { once } from "node:events";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { test, type TestContext } from "node:test";
// @ts-expect-error Closed research-only JavaScript entrypoints have no declaration.
import { executeReplay, verifyNominalPlan } from "../scripts/observed-output/json-pack/nominal-runner.mjs";
// @ts-expect-error Fixed offline campaign pins; no model or credential access.
import { assertNominalSelection, NOMINAL_CAMPAIGN, NOMINAL_PINS, NOMINAL_SYSTEMS, NOMINAL_TOTALS } from "../scripts/observed-output/json-pack/nominal-selection.mjs";

// MIT donor: HuGR-Lean 425e7d850ff18c7b027a8e9dd0a750a651561649,
// tests/observed-json-pack-readable.test.ts. New: symmetric nominal systems and
// current Native pairing; reject coherently rehashed task or protocol substitutions.
type Any = Record<string, any>;
const ROOT = fileURLToPath(new URL("../", import.meta.url)), HERE = "scripts/observed-output/json-pack";
const ARCHIVE = "fixtures/observed-output/json-pack/results-20261207/qualification-ci.zip";
const RESULT = "\n\nCompleted native result:\n";
const sha = (raw: Buffer | string): string => createHash("sha256").update(raw).digest("hex");
const pin = (file: string, raw: Buffer | string): Any => ({ file, bytes: Buffer.byteLength(raw), sha256: sha(raw) });
const git = (...args: string[]): string => execFileSync("git", args, { cwd: ROOT }).toString().trim();
const qualified = JSON.parse(execFileSync("python3", ["-c", `
import hashlib,json,sys,zipfile
p=sys.argv[1]
assert hashlib.sha256(open(p,'rb').read()).hexdigest()=='e76231d00709d1576e0f8dddd02f1daed5a6d928f197680bcdf3de7a7a289e49'
with zipfile.ZipFile(p) as z:
 plan=json.loads(z.read('replay-plan/plan.json'))
 report=json.loads(z.read('benchmark/report.json'))
 bodies={s['historicalNativeWorkflowID']:z.read('replay-plan/'+s['request']['file']).decode() for s in plan['slots'] if s['representation']=='native'}
 views={c['caseID']:z.read('benchmark/'+c['result']['views']['pack-7']['file']).decode() for c in report['cases'] if c['family']=='p13-copy'}
 print(json.dumps({'plan':plan,'benchmark':report,'bodies':bodies,'views':views}))
`, path.join(ROOT, ARCHIVE)], { maxBuffer: 2 * 1024 * 1024 }).toString()) as Any;

async function sourcePins(): Promise<Any[]> {
  const pending = [`${HERE}/nominal-runner.mjs`, `${HERE}/nominal-plan.py`, `${HERE}/nominal-protocol.json`], sources = new Map<string, Buffer>();
  while (pending.length) {
    const name = pending.pop()!;
    if (sources.has(name)) continue;
    const raw = await readFile(path.join(ROOT, name)); sources.set(name, raw);
    if (!name.endsWith(".mjs")) continue;
    for (const match of raw.toString().matchAll(/(?:from\s*|import\s*\(?\s*)["'](\.{1,2}\/[^"']+\.mjs)["']/g))
      pending.push(path.posix.normalize(path.posix.join(path.posix.dirname(name), match[1]!)));
  }
  return [...sources].map(([name, raw]) => pin(name, raw));
}

async function fixture(t: TestContext) {
  const directory = await mkdtemp(path.join(tmpdir(), "json-pack-nominal-test-"));
  const planDirectory = path.join(directory, "plan"); await mkdir(planDirectory); await mkdir(path.join(planDirectory, "requests"));
  const plan = structuredClone(qualified.plan), benchmark = structuredClone(qualified.benchmark);
  plan.campaignID = NOMINAL_CAMPAIGN; plan.policy.selection = "defaultFull";
  plan.policy.scope = "symmetric-contract-plus-result"; plan.productionActivation = false;
  Object.assign(plan, { nativeBodiesByteExact: 0, nativeBodiesChangeOnlySystem: 16, candidateChangesOnlyResult: 16,
    symmetricContractRevision: "nominal-v2", questionsByteExact: 32, nativeCallsByteExact: 32, nativeResultsByteExact: 16 });
  plan.sourceCommit = git("rev-parse", "HEAD"); plan.sourceTree = git("rev-parse", "HEAD^{tree}"); plan.sourceFiles = await sourcePins();
  const bodies = new Map<string, Any>();
  for (const slot of plan.slots) {
    slot.id = slot.id.replace(/^jp1-/, "jpn1-");
    const nativeRaw = qualified.bodies[slot.historicalNativeWorkflowID] as string;
    const body = JSON.parse(nativeRaw), message = body.messages[1], system = body.messages[0];
    if (typeof system.content === "string") system.content = NOMINAL_SYSTEMS[slot.contract];
    else system.content[0].text = NOMINAL_SYSTEMS[slot.contract];
    const pairedNative = JSON.stringify(body);
    slot.systemVariants = structuredClone(NOMINAL_SYSTEMS); slot.systemSHA256 = sha(NOMINAL_SYSTEMS[slot.contract]);
    slot.pairedNativeRequestSHA256 = sha(pairedNative);
    const original = typeof message.content === "string" ? message.content : message.content[0].text;
    const pack = slot.representation === "pack", view = pack ? qualified.views[slot.caseID] : original.split(RESULT)[1];
    const prompt = original.split(RESULT)[0] + RESULT + view;
    if (typeof message.content === "string") message.content = prompt;
    else message.content[0].text = prompt;
    slot.resultVariant = pack ? "pack-7" : "native"; slot.resultSHA256 = sha(view); slot.promptSHA256 = sha(prompt);
    const expected = NOMINAL_PINS[slot.caseID].contracts[slot.contract];
    slot.expectedInputTokens = pack ? expected.packInputTokens : expected.nativeInputTokens;
    const raw = JSON.stringify(body), file = `requests/${slot.ordinal}-${slot.id}.json`;
    assert(pack || raw === pairedNative); assert.notEqual(pairedNative, nativeRaw); slot.request = pin(file, raw); bodies.set(slot.id, body);
    await writeFile(path.join(planDirectory, file), raw);
  }
  const save = async (): Promise<string> => {
    const rawBenchmark = JSON.stringify(benchmark); plan.benchmark = pin("benchmark-report.json", rawBenchmark);
    await writeFile(path.join(planDirectory, plan.benchmark.file), rawBenchmark);
    const raw = JSON.stringify(plan, null, 2) + "\n"; await writeFile(path.join(planDirectory, "plan.json"), raw); return sha(raw);
  };
  const requests: Buffer[] = [];
  const server = createServer(async (req, res) => {
    const chunks: Buffer[] = []; for await (const chunk of req) chunks.push(Buffer.from(chunk)); requests.push(Buffer.concat(chunks));
    res.writeHead(503, { "content-type": "application/json" }); res.end('{"error":"unexpected fixture dispatch"}');
  });
  server.listen(0, "127.0.0.1"); await once(server, "listening");
  const address = server.address(); assert(address && typeof address !== "string");
  t.after(async () => { server.closeAllConnections(); await new Promise<void>(done => server.close(() => done())); await rm(directory, { recursive: true, force: true }); });
  const options: Any = { planDirectory, planSHA256: await save(), expectedHead: plan.sourceCommit, outDir: path.join(directory, "result"),
    mode: "fixture", fixtureUpstream: `http://127.0.0.1:${address.port}/api/v1/chat/completions` };
  return { plan, benchmark, bodies, planDirectory, save, options, requests };
}

test("the unchanged four defaultFull views and symmetric nominal full bodies pass complete offline preflight", async t => {
  const f = await fixture(t); assertNominalSelection(f.plan, f.benchmark);
  const result = await verifyNominalPlan(f.options);
  assert.deepEqual(result, { campaignID: NOMINAL_CAMPAIGN, slots: 32, sourceCommit: f.plan.sourceCommit, dispatches: 0 });
  assert.equal(f.requests.length, 0);
  const sums: Any = {};
  for (const slot of f.plan.slots) sums[slot.condition] = (sums[slot.condition] ?? 0) + slot.expectedInputTokens;
  assert.deepEqual(sums, NOMINAL_TOTALS);
});

test("coherently rehashed presentation substitutions fail before any dispatch", async t => {
  for (const mutation of ["campaign", "selection", "slot-mode", "options", "benchmark-view", "payload", "native-body", "input", "namespace", "activation", "system-native-only", "historical-pair", "pair-binding", "system-variants", "question", "missing-protocol-pin"])
    await t.test(mutation, async child => {
      const f = await fixture(child), slot = f.plan.slots.find((s: Any) => s.representation === "pack");
      const view = f.benchmark.cases.find((c: Any) => c.caseID === slot.caseID && c.family === "p13-copy").result.views["pack-7"];
      if (mutation === "campaign") f.plan.campaignID = "JSON-PACK-20261207-api-replay-1";
      if (mutation === "selection") f.plan.policy.selection = "smallestBytes";
      if (mutation === "slot-mode") slot.resultVariant = "pack-6";
      if (mutation === "options") view.options.openJsonStrings = false;
      if (mutation === "benchmark-view") { view.sha256 = "0".repeat(64); slot.resultSHA256 = view.sha256; }
      if (mutation === "input") slot.expectedInputTokens++;
      if (mutation === "namespace") slot.id = slot.id.replace(/^jpn1-/, "jp1-");
      if (mutation === "activation") f.plan.productionActivation = true;
      if (mutation === "historical-pair") slot.historicalNativeRequestSHA256 = slot.pairedNativeRequestSHA256;
      if (mutation === "pair-binding") slot.pairedNativeRequestSHA256 = slot.historicalNativeRequestSHA256;
      if (mutation === "system-variants") slot.systemVariants = { ...slot.systemVariants, current: "Use missing facts." };
      if (mutation === "missing-protocol-pin") f.plan.sourceFiles = f.plan.sourceFiles.filter((s: Any) => !s.file.endsWith("nominal-protocol.json"));
      if (mutation === "system-native-only" || mutation === "question") {
        const changed = f.plan.slots.find((s: Any) => s.representation === "native"), body = f.bodies.get(changed.id)!;
        const message = body.messages[mutation === "system-native-only" ? 0 : 1];
        const old = typeof message.content === "string" ? message.content : message.content[0].text;
        const altered = "Discard occurrence identities. " + old;
        if (typeof message.content === "string") message.content = altered; else message.content[0].text = altered;
        changed[mutation === "system-native-only" ? "systemSHA256" : "promptSHA256"] = sha(altered);
        if (mutation === "system-native-only") changed.systemVariants = { ...changed.systemVariants, [changed.contract]: altered };
        const raw = JSON.stringify(body); changed.request = pin(changed.request.file, raw);
        changed.pairedNativeRequestSHA256 = changed.request.sha256;
        await writeFile(path.join(f.planDirectory, changed.request.file), raw);
      }
      if (mutation === "payload" || mutation === "native-body") {
        const changed = mutation === "native-body" ? f.plan.slots.find((s: Any) => s.representation === "native") : slot;
        const body = f.bodies.get(changed.id)!, message = body.messages[1];
        const old = typeof message.content === "string" ? message.content : message.content[0].text;
        const altered = old.split(RESULT)[0] + RESULT + "{}";
        if (typeof message.content === "string") message.content = altered; else message.content[0].text = altered;
        const raw = JSON.stringify(body); changed.promptSHA256 = sha(altered); changed.resultSHA256 = sha("{}");
        changed.request = pin(changed.request.file, raw); await writeFile(path.join(f.planDirectory, changed.request.file), raw);
        if (mutation === "native-body") changed.historicalNativeRequestSHA256 = changed.request.sha256;
      }
      f.options.planSHA256 = await f.save();
      await assert.rejects(executeReplay(f.options)); assert.equal(f.requests.length, 0);
    });
});
