/** Freeze a focused candidate/published semantic replay; no model or producer calls. */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { chmodSync, existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { execFileSync, spawnSync } from 'node:child_process';

const AUDIT = 'fc19ab2459ccaf0d40ac6f663a9174f25298563b';
const RELEASE = '624da70d48e601b9e602790db987ecf7e57284d3';
const TARBALL = 'e48a79524644f3f4957059f84884a6fc3a59a442e1d2fe7626b61384abdd9687';
const FIXTURES = 'docs/evidence/model-utility-080';
const IDS = ['structured-events', 'native-curl-json-lexemes', 'native-eslint-foreground',
  'summarize-shell-recall', 'summarize-read-recall', 'summarize-webfetch-recall', 'profile-eslint', 'structured-table',
  'native-curl-json-no-collision', 'structured-events-published', 'native-curl-json-lexemes-published'];
const PINNED = {
  'cases.json': '2b0e25a65fdb4e096a7a6a5735fcb4c7d05872870578f936f185c8f69ef67a67',
  'supplemental-cases.json': '2703bdc52a326657b9d6006c63b93f96d6f1a70545e839a37675861da79d56ff',
  'published-dist-manifest.json': 'efc2eb1492ad6d641f9fc4c648b49636347bbb64d0e54a2e99f9630f205b4d27',
};
const sha = data => createHash('sha256').update(data).digest('hex');
const json = path => JSON.parse(readFileSync(path, 'utf8'));
const save = (path, value) => writeFileSync(path, JSON.stringify(value, null, 2) + '\n');
const clone = value => JSON.parse(JSON.stringify(value));
const moduleAt = (root, name) => import(pathToFileURL(join(root, 'dist', name)).href);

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
  return { packageVersion: json(join(root, 'package.json')).version,
    packageManifestSha256: sha(readFileSync(join(root, 'package.json'))),
    distributionSha256: sha(JSON.stringify(files)), files };
}

async function render(c, installed, rawId = c.recovery?.rawId) {
  const core = await moduleAt(installed, 'core/index.js');
  if (c.id.startsWith('summarize-')) {
    const m = c.metadata;
    const result = core.summarize({ tool: m.tool, output: c.native, args: m.args, metadata: m.hostMetadata });
    assert.equal(result.status, 'summarized', c.id + ' no longer produces the declared summary');
    return result.replacement + core.recoveryLine(rawId);
  }
  if (c.replay?.method && ['filter', 'filterStructured'].includes(c.replay.method)) {
    assert.equal(c.replay.observation.output, c.native);
    return core[c.replay.method](c.replay.observation, c.replay.options).replacement ?? c.native;
  }
  if (c.id.startsWith('native-curl-json-')) {
    const { curlJsonTerminalReport } = await moduleAt(installed, 'cli/curl-json.js');
    const report = curlJsonTerminalReport(...c.replay.args);
    assert(report, 'curl invocation must remain admitted');
    return report.reduce(c.native) ?? c.native;
  }
  if (c.id === 'native-eslint-foreground') {
    const { eslintWarningTerminalReport } = await moduleAt(installed, 'profiles/eslint.js');
    return eslintWarningTerminalReport().reduce(c.native) ?? c.native;
  }
  throw new Error('Unknown fixed replay recipe: ' + c.id);
}

async function recovery(c, auditRoot, candidate, output) {
  const relative = `${c.recovery.directory}/${c.recovery.rawId}.json`;
  assert(/^recovery\/summarize-[a-z-]+\/[a-f0-9]{32}\.json$/u.test(relative));
  const retained = readFileSync(join(auditRoot, FIXTURES, relative));
  assert.equal(sha(retained), sha(execFileSync('git', ['-C', auditRoot, 'show', `${AUDIT}:${FIXTURES}/${relative}`])));
  const original = JSON.parse(retained);
  assert.equal(original.format, 'hugr-lean/raw/2');
  assert.equal(original.id, c.recovery.rawId);
  assert.equal(original.text, c.native);
  const folder = join(output, c.recovery.directory);
  mkdirSync(folder, { recursive: true, mode: 0o700 }); chmodSync(folder, 0o700);
  const { RawStore } = await moduleAt(candidate, 'raw/index.js');
  const store = new RawStore({ directory: folder });
  const reusable = Math.min(original.expiresAt, original.createdAt + 7 * 86400000) > Date.now() + 2820000;
  let id;
  if (reusable) {
    id = original.id;
    const destination = join(folder, `${id}.json`);
    writeFileSync(destination, retained, { flag: 'wx', mode: 0o600 }); chmodSync(destination, 0o600);
  } else id = await store.put(c.native);
  assert.equal(await store.get(id), c.native, 'actual RawStore recovery differs');
  const raw = readFileSync(join(folder, `${id}.json`)), record = JSON.parse(raw);
  const command = [join(candidate, 'dist/cli/index.js'), 'recall', id, '--directory', folder];
  const env = { ...process.env }; delete env.OPENROUTER_API_KEY; delete env.LEAN_OPENROUTER_NATIVE_TEST_KEY;
  const done = spawnSync(process.execPath, command, { env, timeout: 15000 });
  assert.equal(done.status, 0, 'actual installed CLI recall failed');
  assert.deepEqual(done.stdout, Buffer.from(c.native));
  const receiptDir = join(output, 'preflight-recalls', c.id); mkdirSync(receiptDir, { recursive: true });
  writeFileSync(join(receiptDir, 'stdout.bin'), done.stdout); writeFileSync(join(receiptDir, 'stderr.bin'), done.stderr);
  const entry = { case: c.id, reusedUnmodifiedRecord: reusable, retainedRecordPath: relative,
    retainedRecordSha256: sha(retained), retainedRawId: original.id, rawId: id,
    path: `${c.recovery.directory}/${id}.json`, recordSha256: sha(raw), textSha256: sha(c.native),
    createdAt: record.createdAt, expiresAt: record.expiresAt,
    mappingReason: reusable ? 'same record, bytes and receipt' : 'retained record expired or too close to expiry; genuine new RawStore.put',
    command: [process.execPath, ...command], exitCode: done.status,
    stdoutSha256: sha(done.stdout), stderrSha256: sha(done.stderr), bytes: done.stdout.length };
  save(join(receiptDir, 'receipt.json'), entry);
  return entry;
}

export async function prepare(auditRoot, publishedInstalled, candidateInstalled, outputDir, options = {}) {
  const [audit, published, candidate, output] = [auditRoot, publishedInstalled, candidateInstalled, outputDir].map(p => resolve(p));
  assert.equal(execFileSync('git', ['-C', audit, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim(), AUDIT);
  assert(/^[a-f0-9]{40}$/u.test(options.candidateSource ?? ''), '--candidate-source must identify the candidate source commit');
  assert(!existsSync(output) || readdirSync(output).length === 0, 'fresh output required');
  mkdirSync(output, { recursive: true });
  for (const [file, hash] of Object.entries(PINNED)) assert.equal(sha(readFileSync(join(audit, FIXTURES, file))), hash, file);
  const originals = [...json(join(audit, FIXTURES, 'cases.json')), ...json(join(audit, FIXTURES, 'supplemental-cases.json'))];
  const byId = new Map(originals.map(c => [c.id, c]));
  const publishedManifest = json(join(audit, FIXTURES, 'published-dist-manifest.json'));
  for (const file of publishedManifest) assert.equal(sha(readFileSync(join(published, file.path))), file.sha256, file.path);
  const packages = { published: { kind: 'published-release', source: RELEASE, expectedTarballSha256: TARBALL,
    ...distribution(published) }, candidate: { kind: 'unpublished-candidate', source: options.candidateSource, ...distribution(candidate) } };
  assert.equal(packages.published.files.length, publishedManifest.length, 'unexpected published distribution files');
  for (const key of ['published', 'candidate']) if (options[key + 'Tarball']) {
    packages[key].tarballSha256 = sha(readFileSync(resolve(options[key + 'Tarball'])));
    if (key === 'published') assert.equal(packages[key].tarballSha256, TARBALL);
  }
  const cases = [], replay = [], records = [];
  for (const id of IDS) {
    const diagnostic = id.endsWith('-published');
    const originalId = diagnostic ? id.slice(0, -'-published'.length)
      : id === 'native-curl-json-no-collision' ? 'native-curl-json-lexemes' : id;
    const original = byId.get(originalId); assert(original, originalId);
    const c = clone(original);
    if (id === 'native-curl-json-no-collision') {
      let changed = 0;
      c.native = c.native.replace(/("literal"\s*:\s*)"@1"/gu, (_, prefix) => { changed++; return prefix + '"@99"'; });
      assert.equal(changed, 12); c.expected.literal = '@99';
      if (c.replay.observation) c.replay.observation.output = c.native;
    }
    const publishedView = await render(c, published);
    if (id !== 'native-curl-json-no-collision') assert.equal(publishedView, original.lean, originalId + ' published replay changed');
    let rawId = c.recovery?.rawId;
    if (c.recovery) { const record = await recovery(c, audit, candidate, output); records.push(record); rawId = record.rawId; }
    const lean = diagnostic ? publishedView : await render(c, candidate, rawId);
    const identity = ['native-curl-json-lexemes', 'native-eslint-foreground'].includes(id);
    if (identity) assert.equal(lean, c.native, id + ' containment must preserve the exact original');
    if (['profile-eslint', 'structured-table', 'native-curl-json-no-collision'].includes(id)) {
      assert.equal(lean, publishedView, id + ' unchanged control differs');
      assert(Buffer.byteLength(lean) < Buffer.byteLength(c.native), id + ' control is no longer smaller');
    }
    if (id === 'structured-events') {
      const [header, ...rows] = lean.replace(/\n$/u, '').split('\n'), keys = header.split('\t');
      const expanded = rows.map(row => Object.fromEntries(row.split('\t').map((cell, i) => [JSON.parse(keys[i]), JSON.parse(cell)])));
      assert.equal(rows.length, 4); assert.deepEqual(expanded, JSON.parse(c.native));
    }
    const provenance = { case: id, originalCase: originalId, auditSource: AUDIT,
      selection: diagnostic ? 'published-diagnostic' : id === 'native-curl-json-no-collision' ? 'new-holdout-control' : 'retained-case',
      package: diagnostic ? 'published' : 'candidate', containmentByIdentity: identity,
      nativeSha256: sha(c.native), questionSha256: sha(c.question), expectedSha256: sha(JSON.stringify(c.expected)),
      publishedViewSha256: sha(publishedView), leanSha256: sha(lean),
      inputBytes: Buffer.byteLength(c.native), outputBytes: Buffer.byteLength(lean),
      nativeQuestionOracleUnchanged: id !== 'native-curl-json-no-collision',
      holdoutChange: id === 'native-curl-json-no-collision' ? '12 item-level literal values @1→@99; expected.literal updated; owner phrase unchanged' : null };
    const prepared = { ...c, id, lean, metadata: { entry: c.metadata.entry.replace(/^published /u, 'installed '), mode: 'focused semantic replay',
      nativeActivationObserved: false, candidateSource: diagnostic ? null : options.candidateSource,
      publishedSource: RELEASE, ...provenance }, retainedMetadata: c.metadata };
    if (c.recovery) prepared.recovery = { ...c.recovery, rawId, directory: c.recovery.directory, original: c.native };
    prepared.limitations = [...(c.limitations ?? []), 'Candidate and published diagnostics remain separate; no full native-session economy claim.'];
    cases.push(prepared); replay.push(provenance);
  }
  save(join(output, 'cases.json'), cases); save(join(output, 'recovery-manifest.json'), records);
  const provenance = { auditSource: AUDIT, publishedSource: RELEASE, candidateSource: options.candidateSource,
    nativeActivationClaim: false, packages, replay, retainedInputHashes: PINNED };
  save(join(output, 'provenance.json'), provenance);
  const scripts = dirname(fileURLToPath(import.meta.url)), hashes = {};
  for (const file of ['prepare.mjs', 'run.py', 'reconcile.py', 'test_harness.py']) hashes[file] = sha(readFileSync(join(scripts, file)));
  const scheduledTasks = [];
  for (let repetition = 1; repetition <= 3; repetition++) {
    const shift = (repetition - 1) * 7 % IDS.length;
    for (const id of [...IDS.slice(shift), ...IDS.slice(0, shift)]) {
      for (const arm of (IDS.indexOf(id) + repetition) % 2 ? ['native', 'lean'] : ['lean', 'native']) scheduledTasks.push({ case: id, arm, repetition });
    }
  }
  const plan = { schema: 'hugr-lean/model-utility-fixes-plan/v1', harness: 'frozen-observation-fixes-v1',
    delegatedHarness: 'frozen-observation-080-v1', auditSource: AUDIT, source: options.candidateSource,
    publishedSource: RELEASE, nativeActivationClaim: false, model: 'meta/muse-ember-1.1:free', provider: 'Meta',
    inferenceConfigVersion: 'muse-meta-mandatory-reasoning-default-v1', repetitions: 3, maximumCallsPerTask: 3,
    maximumRequests: 198, maximumKnownTokens: 750000, maximumSeconds: 2700, minimumRequestSpacingSeconds: 3.1,
    requestTimeoutSeconds: 90, maximumInFlight: 1, clientHTTPRetries: 0, cases: IDS.length, caseIds: IDS,
    scheduledTasks, casesSha256: sha(readFileSync(join(output, 'cases.json'))),
    provenanceSha256: sha(readFileSync(join(output, 'provenance.json'))),
    recoveryManifestSha256: sha(readFileSync(join(output, 'recovery-manifest.json'))),
    executorSha256: hashes['run.py'], preparerSha256: hashes['prepare.mjs'], reconcilerSha256: hashes['reconcile.py'],
    harnessTestsSha256: hashes['test_harness.py'], localPreparationOnly: options.candidateSource === '0'.repeat(40),
    frozenHarnessSha256: 'c6abda864245a5de1dc1ca76cfd32a92a140d1fc07d50ff6ad2f6691aa1507b5',
    frozenReconcilerSha256: '0c7a095584add3cb93923749519497f2ee79141dc3b8f5aab2b2c9b962ddbd06',
    stopRule: 'preserve every request; stop on provider/config/budget failure; no retries or dropped costs' };
  save(join(output, 'plan.json'), plan);
  return { cases: cases.length, casesSha256: plan.casesSha256, source: plan.source, packages, replay, records };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = {};
  for (let i = 2; i < process.argv.length; i += 2) { assert(process.argv[i].startsWith('--') && process.argv[i + 1]); args[process.argv[i].slice(2)] = process.argv[i + 1]; }
  for (const key of ['audit-root', 'published', 'candidate', 'output', 'candidate-source']) assert(args[key], '--' + key + ' required');
  const result = await prepare(args['audit-root'], args.published, args.candidate, args.output,
    { candidateSource: args['candidate-source'], publishedTarball: args['published-tarball'], candidateTarball: args['candidate-tarball'] });
  console.log(JSON.stringify({ cases: result.cases, casesSha256: result.casesSha256, source: result.source,
    candidateDistributionSha256: result.packages.candidate.distributionSha256, status: 'prepared-no-inference' }));
}
