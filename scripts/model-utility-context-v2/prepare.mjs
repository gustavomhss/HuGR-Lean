/** Contextual product follow-up. Source: MIT scripts/model-utility-context/*
 * at ddf5a0a0ca33b9d43151ebab3c48c900357c0848. Changes: exact current build,
 * same five regression cases plus four independently frozen supplemental tasks,
 * source-document identity separate from product identity, scaled run budget.
 * Transport, recovery, first-final behavior and blind accounting stay unchanged.
 */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { execFileSync, spawnSync } from 'node:child_process';
import { chmodSync, existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const BASE_CATALOG_SHA = 'ceb4fb1956de65c87ff97d64706f70ef0f56343082692a8188b2b72fa88c129e';
const AUDIT = 'fc19ab2459ccaf0d40ac6f663a9174f25298563b';
const REUSED = {
  'scripts/model-utility-fixes/run.py': '9f68aa96f4b885e0169e964c9f89eba6b65191def27754712c74e95e45fb9380',
  'scripts/model-utility-fixes/reconcile.py': '525e9dd5580853c42033ad9bce2c0635c241860bc44d48f8dd572682d9b096ab',
};
const CATALOG = 'scripts/model-utility-context-v2/catalog.json';
const SCRIPT_FIELDS = { 'prepare.mjs': 'preparerSha256', 'run.py': 'executorSha256',
  'reconcile.py': 'reconcilerSha256', 'test_context.py': 'harnessTestsSha256' };
const sha = value => createHash('sha256').update(value).digest('hex');
const read = path => JSON.parse(readFileSync(path, 'utf8'));
const save = (path, value) => writeFileSync(path, JSON.stringify(value, null, 2) + '\n');
const moduleAt = (root, path) => import(pathToFileURL(join(root, 'dist', path)).href);
const commit = value => typeof value === 'string' && /^[a-f0-9]{40}$/u.test(value);
function gitFile(root, revision, path) {
  assert(commit(revision) && typeof path === 'string' && path.length && !path.startsWith('/') &&
    !path.includes('\\') && path.split('/').every(part => part && part !== '.' && part !== '..'), 'invalid source locator');
  return execFileSync('git', ['-C', root, 'show', revision + ':' + path], { maxBuffer: 16 * 1024 * 1024 });
}
function utf8(bytes) {
  const text = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes);
  assert.deepEqual(Buffer.from(text), bytes, 'source must round-trip exact UTF-8');
  return text;
}

function distribution(root) {
  const files = [];
  function visit(relative) {
    for (const name of readdirSync(join(root, relative)).sort()) {
      const path = relative + '/' + name, stat = lstatSync(join(root, path));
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

function observation(root, source, presentation) {
  const raw = gitFile(root, source.commit, source.path);
  assert.equal(sha(raw), source.sha256, source.path);
  if (source.bytes !== undefined) assert.equal(raw.length, source.bytes, source.path);
  const original = utf8(raw), selection = source.selection;
  assert(selection && ['whole-file', 'whole-step'].includes(selection.kind), 'explicit whole-source selection required');
  let selected = original, selectedLines;
  if (selection.kind === 'whole-step') {
    assert.equal(presentation.mode, 'shell');
    assert(typeof selection.begin === 'string' && selection.begin && typeof selection.end === 'string' && selection.end);
    const lines = original.match(/[^\n]*\n|[^\n]+$/gu) ?? [];
    const starts = lines.flatMap((line, index) => line.includes(selection.begin) ? [index] : []);
    assert.equal(starts.length, 1, 'step start must be unique');
    const start = starts[0], end = lines.findIndex((line, index) => index >= start && line.includes(selection.end));
    assert(end >= start, 'complete step end required');
    selected = lines.slice(start, end + 1).join('');
    assert.equal(Buffer.byteLength(selected), selection.bytes, 'whole-step bytes');
    assert.equal(sha(selected), selection.sha256, 'whole-step digest');
    selectedLines = { first: start + 1, last: end + 1 };
  }
  const metadata = { sourceFileSha256: source.sha256, sourceFileBytes: raw.length,
    selectedSourceSha256: sha(selected), selectedSourceBytes: Buffer.byteLength(selected),
    selection: { ...selection, ...(selectedLines ? { physicalLines: selectedLines } : {}) } };
  if (presentation.mode !== 'read') return { native: selected, metadata };
  assert.equal(selection.kind, 'whole-file');
  assert(typeof presentation.path === 'string' && /^\/repo\/[^\n<>]+$/u.test(presentation.path), 'explicit read display path required');
  const finalLF = selected.endsWith('\n'), rows = selected.split('\n');
  if (finalLF) rows.pop();
  assert.equal(rows.join('\n') + (finalLF ? '\n' : ''), selected);
  const numbered = rows.map((line, index) => (index + 1) + ': ' + line).join('\n');
  const native = '<path>' + presentation.path + '</path>\n<type>file</type>\n<content>\n' +
    numbered + '\n(End of file - total ' + rows.length + ' lines)\n</content>';
  return { native, metadata: { ...metadata, readWrapper: {
    kind: 'constructed accepted read format; not an observed native host read',
    path: presentation.path, sourceLines: rows.length, sourceFinalLF: finalLF,
    exactSourceRoundTrip: true,
  } } };
}

// Deliberately receives no case ID, context, question, rubric or source selection.
async function render(native, presentation, candidate) {
  if (presentation.mode === 'json') {
    const { jsonReferences } = await moduleAt(candidate, 'profiles/json-references.js');
    const replacement = jsonReferences(native);
    return { text: replacement ?? native, lossy: false, entry: 'installed jsonReferences',
      status: replacement === undefined ? 'unchanged' : 'rewritten',
      reason: replacement === undefined ? 'not_admitted_or_not_smaller' : 'source_lexeme_presentation' };
  }
  assert(['read', 'shell'].includes(presentation.mode), 'unknown presentation');
  const core = await moduleAt(candidate, 'core/index.js');
  const input = presentation.mode === 'read'
    ? { tool: 'read', output: native, args: { filePath: presentation.path }, metadata: { truncated: false } }
    : { tool: 'bash', output: native, metadata: { exit: presentation.exitCode, truncated: false } };
  if (presentation.mode === 'shell') assert.equal(presentation.exitCode, 2, 'retained failed CI step exit');
  const result = core.summarize(input);
  return { text: result.status === 'unchanged' ? native : result.replacement,
    lossy: result.status === 'summarized', entry: 'installed summarize',
    status: result.status, reason: result.reason };
}

async function retain(original, candidate, output, cache) {
  const digest = sha(original);
  if (cache.has(digest)) return cache.get(digest);
  const directory = 'recovery/summarize-context', folder = join(output, directory);
  mkdirSync(folder, { recursive: true, mode: 0o700 }); chmodSync(folder, 0o700);
  const { RawStore } = await moduleAt(candidate, 'raw/index.js');
  const store = new RawStore({ directory: folder }), rawId = await store.put(original);
  assert.equal(await store.get(rawId), original);
  const path = directory + '/' + rawId + '.json';
  chmodSync(join(output, path), 0o600);
  const raw = readFileSync(join(output, path)), record = JSON.parse(raw);
  const command = [join(candidate, 'dist/cli/index.js'), 'recall', rawId, '--directory', folder];
  const env = { ...process.env }; delete env.OPENROUTER_API_KEY; delete env.LEAN_OPENROUTER_NATIVE_TEST_KEY;
  const result = spawnSync(process.execPath, command, { env, timeout: 15000, maxBuffer: 16 * 1024 * 1024 });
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

export async function prepare(sourceRoot, candidateInstalled, outputDir, options = {}) {
  const [root, candidate, output] = [sourceRoot, candidateInstalled, outputDir].map(path => resolve(path));
  const PRODUCT = options.candidateSource;
  assert(commit(PRODUCT) && PRODUCT === options.executorSource, 'product and executor must be the same frozen source commit');
  assert(commit(options.executorSource), 'executor source commit required');
  const local = options.executorSource === '0'.repeat(40);
  if (!local) assert.equal(execFileSync('git', ['-C', root, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim(), options.executorSource);
  assert(options.candidateTarball, 'candidate tarball required');
  const tarball = readFileSync(resolve(options.candidateTarball));
  const packageInfo = { kind: 'exact-source-build', source: PRODUCT, tarballSha256: sha(tarball), tarballBytes: tarball.length, ...distribution(candidate) };
  assert.equal(packageInfo.packageVersion, '0.8.0');
  if (!local) assert.equal(packageInfo.packageManifestSha256, sha(gitFile(root, PRODUCT, 'package.json')));
  const catalogBytes = readFileSync(resolve(options.catalog ?? join(root, CATALOG))), catalog = JSON.parse(catalogBytes);
  assert.equal(catalog.schema, 'hugr-lean/model-utility-context-catalog/v2');
  const baseCatalog = readFileSync(join(root, 'scripts/model-utility-context/catalog.json'));
  assert.equal(sha(baseCatalog), BASE_CATALOG_SHA, 'historical catalog changed');
  const base = JSON.parse(baseCatalog);
  assert.deepEqual(catalog.cases.slice(0, 5), base.cases, 'original five tasks changed');
  assert.equal(catalog.system, base.system, 'shared instructions changed');
  const IDS = catalog.cases.map(c => c.id);
  assert.equal(IDS.length, 9); assert.equal(new Set(IDS).size, IDS.length);
  assert(typeof catalog.system === 'string' && catalog.system.length);
  if (!local) assert.deepEqual(catalogBytes, gitFile(root, options.executorSource, CATALOG), 'catalog differs from executor commit');
  const scriptHashes = {}, pendingScripts = [];
  for (const [name, field] of Object.entries(SCRIPT_FIELDS)) {
    const relative = 'scripts/model-utility-context-v2/' + name;
    const path = name === 'prepare.mjs' ? fileURLToPath(import.meta.url) : join(root, relative);
    if (!existsSync(path)) { assert(local, relative + ' missing'); scriptHashes[field] = null; pendingScripts.push(relative); continue; }
    const bytes = readFileSync(path);
    scriptHashes[field] = sha(bytes);
    if (!local) assert.deepEqual(bytes, gitFile(root, options.executorSource, relative), relative + ' differs from executor commit');
  }
  for (const [path, digest] of Object.entries(REUSED)) assert.equal(sha(readFileSync(join(root, path))), digest, path);
  assert(!existsSync(output) || readdirSync(output).length === 0, 'fresh output required');
  mkdirSync(output, { recursive: true });
  writeFileSync(join(output, 'catalog.json'), catalogBytes);
  const cases = [], replay = [], records = [], cache = new Map();
  for (const c of catalog.cases) {
    assert(typeof c.context === 'string' && typeof c.question === 'string' && c.question.length && c.rubric);
    const input = observation(root, c.source, c.presentation);
    const rendered = await render(input.native, c.presentation, candidate);
    const record = rendered.lossy ? await retain(input.native, candidate, output, cache) : undefined;
    let lean = rendered.text;
    if (record) {
      const { recoveryLine } = await moduleAt(candidate, 'core/index.js');
      lean += recoveryLine(record.rawId); records.push({ case: c.id, ...record });
    }
    const row = { case: c.id, package: 'candidate', nativeSha256: sha(input.native), leanSha256: sha(lean),
      contextSha256: sha(c.context), questionSha256: sha(c.question), rubricSha256: sha(JSON.stringify(c.rubric)),
      inputBytes: Buffer.byteLength(input.native), outputBytes: Buffer.byteLength(lean), nativeAndLeanIdentical: lean === input.native };
    const prepared = { id: c.id, family: c.family, context: c.context, question: c.question,
      native: input.native, lean, rubric: c.rubric,
      metadata: { productSource: PRODUCT, executorSource: options.executorSource,
        mode: 'controlled-contextual-replay', nativeActivationObserved: false, source: c.source,
        presentation: c.presentation, ...input.metadata,
        rendering: { entry: rendered.entry, status: rendered.status, reason: rendered.reason }, ...row } };
    if (record) prepared.recovery = { rawId: record.rawId, directory: record.directory, original: input.native };
    cases.push(prepared); replay.push(row);
  }
  save(join(output, 'cases.json'), cases); save(join(output, 'recovery-manifest.json'), records);
  save(join(output, 'provenance.json'), { productSource: PRODUCT, candidateSource: PRODUCT,
    executorSource: options.executorSource, auditSource: AUDIT, nativeActivationClaim: false,
    observationScope: 'Controlled contextual replay of pinned real source/documents; constructed read wrappers; no fresh native-host delivery.',
    packages: { candidate: packageInfo }, catalogSha256: sha(catalogBytes), replay });
  const scheduledTasks = [];
  for (let repetition = 1; repetition <= 3; repetition++) {
    const shift = (repetition - 1) * 7 % IDS.length;
    for (const id of [...IDS.slice(shift), ...IDS.slice(0, shift)]) {
      for (const arm of (IDS.indexOf(id) + repetition) % 2 ? ['native', 'lean'] : ['lean', 'native']) scheduledTasks.push({ case: id, arm, repetition });
    }
  }
  const plan = { schema: 'hugr-lean/model-utility-context-plan/v2', harness: 'frozen-observation-context-v2',
    source: PRODUCT, productSource: PRODUCT, executorSource: options.executorSource, auditSource: AUDIT,
    nativeActivationClaim: false, promptFormat: 'context-recovery-shared-v1',
    system: catalog.system, systemSha256: sha(catalog.system), catalogSha256: sha(catalogBytes),
    model: 'meta/muse-ember-1.1:free', provider: 'Meta', inferenceConfigVersion: 'muse-meta-mandatory-reasoning-default-v1',
    temperature: 0, maximumOutputTokens: 4096, repetitions: 3, maximumCallsPerTask: 6,
    maximumToolCallsPerGeneration: 8, maximumRequests: 324, maximumKnownTokens: 650000, maximumSeconds: 3600,
    minimumRequestSpacingSeconds: 3.1, requestTimeoutSeconds: 90, maximumInFlight: 1, clientHTTPRetries: 0,
    cases: IDS.length, caseIds: IDS, scheduledTasks, casesSha256: sha(readFileSync(join(output, 'cases.json'))),
    provenanceSha256: sha(readFileSync(join(output, 'provenance.json'))),
    candidateTarballSha256: packageInfo.tarballSha256, candidateDistributionSha256: packageInfo.distributionSha256,
    recoveryManifestSha256: sha(readFileSync(join(output, 'recovery-manifest.json'))), ...scriptHashes,
    reusedModules: REUSED, frozenHarnessSha256: 'c6abda864245a5de1dc1ca76cfd32a92a140d1fc07d50ff6ad2f6691aa1507b5',
    localPreparationOnly: local, pendingScripts,
    selectionRule: 'Same five regression tasks plus four independently frozen whole-source supplemental tasks; report baskets separately; no filtering, trimming or reranking by compression or model outcome.',
    stopRule: 'Preserve every request and negative outcome; infrastructure/configuration/campaign-budget failure stops; task-budget negatives continue the schedule; no hidden retries or oracle feedback.' };
  save(join(output, 'plan.json'), plan);
  return { status: 'prepared-no-inference', source: PRODUCT, executorSource: options.executorSource,
    cases: cases.length, scheduledTasks: scheduledTasks.length, recoveryRecords: records.length,
    casesSha256: plan.casesSha256, candidateDistributionSha256: packageInfo.distributionSha256, pendingScripts };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = {};
  for (let i = 2; i < process.argv.length; i += 2) { assert(process.argv[i].startsWith('--') && process.argv[i + 1]); args[process.argv[i].slice(2)] = process.argv[i + 1]; }
  for (const key of ['source-root', 'candidate', 'candidate-tarball', 'candidate-source', 'executor-source', 'output']) assert(args[key], '--' + key + ' required');
  console.log(JSON.stringify(await prepare(args['source-root'], args.candidate, args.output, {
    candidateSource: args['candidate-source'], executorSource: args['executor-source'],
    candidateTarball: args['candidate-tarball'], catalog: args.catalog,
  })));
}
