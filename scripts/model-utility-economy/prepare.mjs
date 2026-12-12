/** Freeze five installed-package observations before inference; no provider calls.
 * Composes the MIT preparation recipes from scripts/model-utility-fixes/prepare.mjs
 * at 172f2deac511aae6f9ddcef0c2c01fee7ae735af. Changes: candidate only, genuine
 * fresh RawStore records, two declared read probes, and the bounded new schedule.
 */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { chmodSync, existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { execFileSync, spawnSync } from 'node:child_process';

const AUDIT = 'fc19ab2459ccaf0d40ac6f663a9174f25298563b';
const BASE = '172f2deac511aae6f9ddcef0c2c01fee7ae735af';
const FIXTURES = 'docs/evidence/model-utility-080';
const IDS = ['summarize-read-recall', 'read-prefix-visible', 'read-prefix-omitted',
  'native-curl-json-no-collision', 'native-curl-json-lexemes'];
const PINNED = {
  'cases.json': '2b0e25a65fdb4e096a7a6a5735fcb4c7d05872870578f936f185c8f69ef67a67',
  'supplemental-cases.json': '2703bdc52a326657b9d6006c63b93f96d6f1a70545e839a37675861da79d56ff',
};
const REUSED = {
  'scripts/model-utility-fixes/run.py': '9f68aa96f4b885e0169e964c9f89eba6b65191def27754712c74e95e45fb9380',
  'scripts/model-utility-fixes/run-continuation.py': 'ae858adca4b21893bfd476f01921a9c827a2030823ed47d19880a671b95e2999',
  'scripts/model-utility-fixes/reconcile.py': '525e9dd5580853c42033ad9bce2c0635c241860bc44d48f8dd572682d9b096ab',
  'scripts/model-utility-fixes/reconcile-continuation.py': 'c8091f22e0a0da275512359274712e0f39039f492067b21b1d587857bbdf8e07',
};
const PROBES = [
  { id: 'read-prefix-visible', name: 'previewVisiblePolicy', line: 25, batch: 'PV-025', minimumCopies: 2, region: 'west-fixture-1' },
  { id: 'read-prefix-omitted', name: 'previewOmittedPolicy', line: 65, batch: 'PO-065', minimumCopies: 6, region: 'east-fixture-3' },
];
const sha = value => createHash('sha256').update(value).digest('hex');
const read = path => JSON.parse(readFileSync(path, 'utf8'));
const save = (path, value) => writeFileSync(path, JSON.stringify(value, null, 2) + '\n');
const clone = value => JSON.parse(JSON.stringify(value));
const moduleAt = (root, path) => import(pathToFileURL(join(root, 'dist', path)).href);

function distribution(root) {
  const files = [];
  function visit(relative) {
    for (const name of readdirSync(join(root, relative)).sort()) {
      const path = join(relative, name), stat = lstatSync(join(root, path));
      assert(!stat.isSymbolicLink(), 'distribution must not contain symlinks');
      if (stat.isDirectory()) visit(path);
      else { assert(stat.isFile()); files.push({ path, sha256: sha(readFileSync(join(root, path))) }); }
    }
  }
  visit('dist');
  return { packageVersion: read(join(root, 'package.json')).version,
    packageManifestSha256: sha(readFileSync(join(root, 'package.json'))),
    distributionSha256: sha(JSON.stringify(files)), files };
}

function observations(originals) {
  const source = originals.get('summarize-read-recall');
  assert(source);
  let derived = source.native;
  for (const probe of PROBES) {
    const replacement = `${probe.line}: export const ${probe.name} = { batch: "${probe.batch}", minimumCopies: ${probe.minimumCopies}, region: "${probe.region}" };`;
    const expression = new RegExp('^' + probe.line + ': [^\\n]*$', 'gm');
    assert.equal([...derived.matchAll(expression)].length, 1);
    derived = derived.replace(expression, replacement);
  }
  const cases = [clone(source)];
  for (const probe of PROBES) {
    const c = clone(source);
    c.id = probe.id;
    c.native = derived;
    c.question = source.question.replace('auditPolicy', probe.name);
    c.expected = { path: source.expected.path, line: probe.line, batch: probe.batch,
      minimumCopies: probe.minimumCopies, region: probe.region };
    c.derivation = { sourceCase: source.id, sourceNativeSha256: sha(source.native),
      changedSourceLines: [25, 65], targetDeclaration: probe.name,
      rationale: 'Unique declarations prevent a generic placeholder pattern from supplying the answer without evidence.' };
    cases.push(c);
  }
  const json = originals.get('native-curl-json-lexemes'); assert(json);
  const control = clone(json);
  control.id = 'native-curl-json-no-collision';
  let changed = 0;
  control.native = control.native.replace(/("literal"\s*:\s*)"@1"/gu, (_, prefix) => { changed++; return prefix + '"@99"'; });
  assert.equal(changed, 12);
  control.expected.literal = '@99';
  control.derivation = { sourceCase: json.id, sourceNativeSha256: sha(json.native),
    change: 'Retained #250 holdout: the 12 item-level literal values are @99; the owner phrase is unchanged.' };
  cases.push(control, clone(json));
  assert.deepEqual(cases.map(c => c.id), IDS);
  return cases;
}

async function retain(original, candidate, output, cache) {
  const digest = sha(original);
  if (cache.has(digest)) return cache.get(digest);
  const directory = 'recovery/summarize-read-recall', folder = join(output, directory);
  mkdirSync(folder, { recursive: true, mode: 0o700 }); chmodSync(folder, 0o700);
  const { RawStore } = await moduleAt(candidate, 'raw/index.js');
  const store = new RawStore({ directory: folder });
  const rawId = await store.put(original);
  assert.equal(await store.get(rawId), original);
  const path = `${directory}/${rawId}.json`;
  chmodSync(join(output, path), 0o600);
  const raw = readFileSync(join(output, path)), record = JSON.parse(raw);
  const command = [join(candidate, 'dist/cli/index.js'), 'recall', rawId, '--directory', folder];
  const env = { ...process.env }; delete env.OPENROUTER_API_KEY; delete env.LEAN_OPENROUTER_NATIVE_TEST_KEY;
  const result = spawnSync(process.execPath, command, { env, timeout: 15000 });
  assert.equal(result.status, 0, 'installed CLI full recall failed');
  assert.deepEqual(result.stdout, Buffer.from(original));
  const receiptDirectory = join(output, 'preflight-recalls', rawId);
  mkdirSync(receiptDirectory, { recursive: true });
  writeFileSync(join(receiptDirectory, 'stdout.bin'), result.stdout);
  writeFileSync(join(receiptDirectory, 'stderr.bin'), result.stderr);
  const entry = { path, rawId, directory, recordSha256: sha(raw), textSha256: digest,
    createdAt: record.createdAt, expiresAt: record.expiresAt, genuineRawStorePut: true,
    command: [process.execPath, ...command], exitCode: result.status,
    stdoutSha256: sha(result.stdout), stderrSha256: sha(result.stderr), bytes: result.stdout.length };
  save(join(receiptDirectory, 'receipt.json'), entry);
  cache.set(digest, entry);
  return entry;
}

// Only original observation and tool metadata reach the installed renderer.
async function render(native, metadata, replay, rawId, candidate) {
  if (metadata.tool === 'read') {
    const core = await moduleAt(candidate, 'core/index.js');
    const result = core.summarize({ tool: 'read', output: native, args: metadata.args, metadata: metadata.hostMetadata });
    assert.equal(result.status, 'summarized');
    return result.replacement + core.recoveryLine(rawId);
  }
  const { curlJsonTerminalReport } = await moduleAt(candidate, 'cli/curl-json.js');
  const report = curlJsonTerminalReport(...replay.args);
  assert(report, 'curl invocation must remain admitted');
  return report.reduce(native) ?? native;
}

export async function prepare(auditRoot, candidateInstalled, outputDir, options = {}) {
  const [audit, candidate, output] = [auditRoot, candidateInstalled, outputDir].map(p => resolve(p));
  assert.equal(execFileSync('git', ['-C', audit, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim(), AUDIT);
  assert(/^[a-f0-9]{40}$/u.test(options.candidateSource ?? ''), 'candidate source commit required');
  assert(!existsSync(output) || readdirSync(output).length === 0, 'fresh output required');
  mkdirSync(output, { recursive: true });
  const originals = [];
  for (const [file, digest] of Object.entries(PINNED)) {
    const path = join(audit, FIXTURES, file);
    assert.equal(sha(readFileSync(path)), digest, file);
    originals.push(...read(path));
  }
  const packages = { candidate: { kind: 'unpublished-candidate', source: options.candidateSource, ...distribution(candidate) } };
  if (options.candidateTarball) packages.candidate.tarballSha256 = sha(readFileSync(resolve(options.candidateTarball)));
  const cases = [], replay = [], records = [], cache = new Map();
  for (const c of observations(new Map(originals.map(c => [c.id, c])))) {
    const record = c.recovery ? await retain(c.native, candidate, output, cache) : undefined;
    if (record) records.push({ case: c.id, ...record });
    const lean = await render(c.native, c.metadata, c.replay, record?.rawId, candidate);
    assert(Buffer.byteLength(lean) < Buffer.byteLength(c.native) ||
      c.id === 'native-curl-json-lexemes' && lean === c.native, 'selected view must shrink or preserve the identity control: ' + c.id);
    const row = { case: c.id, package: 'candidate', nativeSha256: sha(c.native), leanSha256: sha(lean),
      questionSha256: sha(c.question), expectedSha256: sha(JSON.stringify(c.expected)),
      inputBytes: Buffer.byteLength(c.native), outputBytes: Buffer.byteLength(lean),
      nativeAndLeanIdentical: lean === c.native, derivation: c.derivation ?? null };
    const prepared = { ...c, lean, retainedMetadata: c.metadata,
      metadata: { entry: c.metadata.tool === 'read' ? 'installed summarize + genuine RawStore + CLI recall' : 'installed curlJsonTerminalReport',
        mode: 'focused semantic replay', nativeActivationObserved: false, candidateSource: options.candidateSource, ...row } };
    if (record) prepared.recovery = { rawId: record.rawId, directory: record.directory, original: c.native };
    prepared.limitations = ['Controlled fixed observations through the installed candidate. No fresh native delivery assertion.',
      'Three repetitions per arm do not establish population-wide performance or a model-independent economy guarantee.',
      ...(c.id.startsWith('read-') ? ['Two explicitly derived declarations; both probes use the same original and exact recovery.'] : [])];
    cases.push(prepared); replay.push(row);
  }
  assert(cases[1].lean.includes('previewVisiblePolicy') && !cases[2].lean.includes('previewOmittedPolicy'));
  assert.equal(cases[1].lean, cases[2].lean);
  save(join(output, 'cases.json'), cases);
  save(join(output, 'recovery-manifest.json'), records);
  save(join(output, 'provenance.json'), { auditSource: AUDIT, baseSource: BASE, candidateSource: options.candidateSource,
    nativeActivationClaim: false, packages, replay, retainedInputHashes: PINNED });
  const scripts = dirname(fileURLToPath(import.meta.url)), root = resolve(scripts, '../..');
  for (const [path, digest] of Object.entries(REUSED)) assert.equal(sha(readFileSync(join(root, path))), digest, path);
  const schedule = [];
  for (let repetition = 1; repetition <= 3; repetition++) {
    const shift = (repetition - 1) * 7 % IDS.length;
    for (const id of [...IDS.slice(shift), ...IDS.slice(0, shift)]) {
      for (const arm of (IDS.indexOf(id) + repetition) % 2 ? ['native', 'lean'] : ['lean', 'native']) schedule.push({ case: id, arm, repetition });
    }
  }
  const plan = { schema: 'hugr-lean/model-utility-economy-plan/v1', harness: 'frozen-observation-economy-v1',
    baseSource: BASE, auditSource: AUDIT, source: options.candidateSource, nativeActivationClaim: false,
    model: 'meta/muse-ember-1.1:free', provider: 'Meta', inferenceConfigVersion: 'muse-meta-mandatory-reasoning-default-v1',
    repetitions: 3, maximumCallsPerTask: 3, maximumToolCallsPerGeneration: 8, maximumRequests: 90,
    maximumKnownTokens: 250000, maximumSeconds: 1800, minimumRequestSpacingSeconds: 3.1,
    requestTimeoutSeconds: 90, maximumInFlight: 1, clientHTTPRetries: 0, cases: IDS.length, caseIds: IDS,
    scheduledTasks: schedule, casesSha256: sha(readFileSync(join(output, 'cases.json'))),
    provenanceSha256: sha(readFileSync(join(output, 'provenance.json'))),
    recoveryManifestSha256: sha(readFileSync(join(output, 'recovery-manifest.json'))),
    executorSha256: sha(readFileSync(join(scripts, 'run.py'))), preparerSha256: sha(readFileSync(fileURLToPath(import.meta.url))),
    reconcilerSha256: sha(readFileSync(join(scripts, 'reconcile.py'))), harnessTestsSha256: sha(readFileSync(join(scripts, 'test_economy.py'))),
    frozenHarnessSha256: 'c6abda864245a5de1dc1ca76cfd32a92a140d1fc07d50ff6ad2f6691aa1507b5',
    frozenReconcilerSha256: '0c7a095584add3cb93923749519497f2ee79141dc3b8f5aab2b2c9b962ddbd06', reusedModules: REUSED,
    localPreparationOnly: options.candidateSource === '0'.repeat(40),
    stopRule: 'Preserve every request and negative outcome; stop on provider/config/budget failure; no hidden retries.' };
  save(join(output, 'plan.json'), plan);
  return { cases: cases.length, scheduledTasks: schedule.length, casesSha256: plan.casesSha256,
    source: plan.source, candidateDistributionSha256: packages.candidate.distributionSha256, status: 'prepared-no-inference' };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = {};
  for (let i = 2; i < process.argv.length; i += 2) { assert(process.argv[i].startsWith('--') && process.argv[i + 1]); args[process.argv[i].slice(2)] = process.argv[i + 1]; }
  for (const key of ['audit-root', 'candidate', 'output', 'candidate-source']) assert(args[key], '--' + key + ' required');
  console.log(JSON.stringify(await prepare(args['audit-root'], args.candidate, args.output,
    { candidateSource: args['candidate-source'], candidateTarball: args['candidate-tarball'] })));
}
