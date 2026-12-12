/** Local artifact audit. Writes only below this script's directory; never calls a provider.
 * Usage: node audit-package.mjs --evidence DIR --source-repo DIR --audit-root DIR
 *   --dependencies DIR --tokenizer-root DIR --source COMMIT --output DIR [--archive ZIP]
 */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { chmodSync, existsSync, lstatSync, mkdirSync, readFileSync, readdirSync,
  realpathSync, symlinkSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const AUDIT = 'fc19ab2459ccaf0d40ac6f663a9174f25298563b';
const BASE = '172f2deac511aae6f9ddcef0c2c01fee7ae735af';
const IDS = ['summarize-read-recall', 'read-prefix-visible', 'read-prefix-omitted',
  'native-curl-json-no-collision', 'native-curl-json-lexemes'];
const PROBES = [
  { id: IDS[1], name: 'previewVisiblePolicy', line: 25, batch: 'PV-025', minimumCopies: 2, region: 'west-fixture-1' },
  { id: IDS[2], name: 'previewOmittedPolicy', line: 65, batch: 'PO-065', minimumCopies: 6, region: 'east-fixture-3' },
];
const PINNED = {
  'cases.json': '2b0e25a65fdb4e096a7a6a5735fcb4c7d05872870578f936f185c8f69ef67a67',
  'supplemental-cases.json': '2703bdc52a326657b9d6006c63b93f96d6f1a70545e839a37675861da79d56ff',
};
const script = fileURLToPath(import.meta.url), boundary = dirname(script);
const flags = {};
for (let i = 2; i < process.argv.length; i += 2) {
  assert(process.argv[i].startsWith('--') && process.argv[i + 1], 'expected --name value');
  flags[process.argv[i].slice(2)] = process.argv[i + 1];
}
for (const name of ['evidence', 'source-repo', 'audit-root', 'dependencies', 'tokenizer-root', 'source', 'output']) {
  assert(flags[name], '--' + name + ' required');
}
assert(/^[0-9a-f]{40}$/.test(flags.source), 'full source commit required');
const output = resolve(flags.output), evidence = resolve(flags.evidence);
assert(output.startsWith(boundary + sep) && output !== boundary, 'output must be a child of this audit directory');
assert(!existsSync(output) || readdirSync(output).length === 0, 'output must be fresh');
mkdirSync(output, { recursive: true });
const sha = (data, algorithm = 'sha256', encoding = 'hex') => createHash(algorithm).update(data).digest(encoding);
const json = path => JSON.parse(readFileSync(path, 'utf8'));
const hashFile = path => sha(readFileSync(path));
const copy = value => JSON.parse(JSON.stringify(value));
const report = {
  schema: 'hugr-lean/independent-economy-package-audit/v1', status: 'running',
  source: flags.source, auditSource: AUDIT, baseSource: BASE,
  invocation: process.argv, scriptSha256: hashFile(script), startedAt: new Date().toISOString(),
  node: { version: process.version, executable: process.execPath, platform: process.platform, architecture: process.arch },
  scope: 'Package/source/observations/recovery only. No product test suite or model call; provider accounting is separate.',
  commands: [], inputs: {}, observations: [], recovery: [], checks: [],
};
const check = (label, condition) => {
  report.checks.push({ label, passed: Boolean(condition) });
  assert(condition, label);
};
const env = { ...process.env, PYTHONDONTWRITEBYTECODE: '1' };
delete env.OPENROUTER_API_KEY;
delete env.LEAN_OPENROUTER_NATIVE_TEST_KEY;
function command(executable, args, cwd, input) {
  const done = spawnSync(executable, args, { cwd, env, input, timeout: 120000, maxBuffer: 64 * 1024 * 1024 });
  report.commands.push({ executable, args, cwd: cwd ?? null, status: done.status,
    signal: done.signal, stdoutSha256: sha(done.stdout ?? Buffer.alloc(0)),
    stderrSha256: sha(done.stderr ?? Buffer.alloc(0)), error: done.error?.message ?? null });
  if (done.status !== 0) {
    writeFileSync(join(output, 'failed-command.stdout.bin'), done.stdout ?? Buffer.alloc(0));
    writeFileSync(join(output, 'failed-command.stderr.bin'), done.stderr ?? Buffer.alloc(0));
    throw new Error('command failed: ' + executable + ' ' + args.join(' ') + ': ' + String(done.stderr));
  }
  return done.stdout;
}
function entries(root, prefix = '') {
  const found = [];
  for (const name of readdirSync(join(root, prefix)).sort()) {
    const path = prefix ? prefix + '/' + name : name, info = lstatSync(join(root, path));
    assert(!info.isSymbolicLink(), 'unexpected symlink: ' + path);
    if (info.isDirectory()) found.push(...entries(root, path));
    else { assert(info.isFile()); found.push({ path, bytes: info.size, sha256: hashFile(join(root, path)) }); }
  }
  return found;
}
function extract(archive, destination, packageRoot = false) {
  const program = [
    'import pathlib, sys, tarfile',
    'archive, destination, package_root = sys.argv[1:]',
    'root = pathlib.Path(destination)',
    'root.mkdir(parents=True, exist_ok=False)',
    'seen = set()',
    'with tarfile.open(archive) as stream:',
    ' for member in stream:',
    '  path = pathlib.PurePosixPath(member.name)',
    '  assert not path.is_absolute() and path.parts and all(p not in ("..", ".") for p in path.parts)',
    '  assert "\\\\" not in member.name and member.name not in seen',
    '  seen.add(member.name)',
    '  assert package_root != "1" or path.parts[0] == "package"',
    '  assert member.isdir() or member.isfile(), "non-regular archive member"',
    '  target = root.joinpath(*path.parts)',
    '  if member.isdir(): target.mkdir(parents=True, exist_ok=True)',
    '  else:',
    '   target.parent.mkdir(parents=True, exist_ok=True)',
    '   target.write_bytes(stream.extractfile(member).read())',
    '   target.chmod(member.mode & 0o777)',
  ].join('\n');
  command('python3', ['-c', program, archive, destination, packageRoot ? '1' : '0'], boundary);
}
function sourceFile(path) {
  return command('git', ['-C', resolve(flags['source-repo']), 'show', flags.source + ':' + path], boundary);
}
function metrics(text, encoder) {
  return { bytes: Buffer.byteLength(text), tokens: encoder.encode(text).length, sha256: sha(text) };
}

let encoder;
try {
  report.runtime = { git: command('git', ['--version'], boundary).toString().trim(),
    python: command('python3', ['--version'], boundary).toString().trim() };
  const fixtures = join(evidence, 'fixtures');
  const cases = json(join(fixtures, 'cases.json'));
  const provenance = json(join(fixtures, 'provenance.json'));
  const plan = json(join(fixtures, 'plan.json'));
  const records = json(join(fixtures, 'recovery-manifest.json'));
  const recordedPackage = provenance.packages.candidate;
  for (const name of ['cases.json', 'provenance.json', 'plan.json', 'recovery-manifest.json']) {
    report.inputs['fixtures/' + name] = hashFile(join(fixtures, name));
  }
  if (flags.archive) report.inputs.archive = { path: resolve(flags.archive), sha256: hashFile(resolve(flags.archive)) };
  check('five frozen cases in declared order', JSON.stringify(cases.map(c => c.id)) === JSON.stringify(IDS));
  check('source identities', plan.source === flags.source && provenance.candidateSource === flags.source &&
    recordedPackage.source === flags.source && provenance.auditSource === AUDIT && provenance.baseSource === BASE);
  check('retained input hash attribution', JSON.stringify(provenance.retainedInputHashes) === JSON.stringify(PINNED));
  for (const [file, key] of [['cases.json', 'casesSha256'], ['provenance.json', 'provenanceSha256'],
    ['recovery-manifest.json', 'recoveryManifestSha256']]) {
    check('plan hash: ' + file, hashFile(join(fixtures, file)) === plan[key]);
  }
  for (const [file, key] of [['prepare.mjs', 'preparerSha256'], ['run.py', 'executorSha256'],
    ['reconcile.py', 'reconcilerSha256'], ['test_economy.py', 'harnessTestsSha256']]) {
    check('commit script matches plan: ' + file, sha(sourceFile('scripts/model-utility-economy/' + file)) === plan[key]);
  }
  for (const [file, digest] of Object.entries(plan.reusedModules)) {
    check('frozen reused module: ' + file, sha(sourceFile(file)) === digest);
  }
  command('git', ['-C', resolve(flags['source-repo']), 'merge-base', '--is-ancestor', BASE, flags.source], boundary);
  report.productChangesFromBase = command('git', ['-C', resolve(flags['source-repo']), 'diff',
    '--name-only', BASE, flags.source, '--', 'src'], boundary).toString().trim().split('\n');
  if (existsSync(join(evidence, 'execution/plan.json'))) {
    check('execution uses identical prepared plan', hashFile(join(evidence, 'execution/plan.json')) === report.inputs['fixtures/plan.json']);
  }
  const packageArea = join(evidence, 'packages/candidate'), pack = json(join(packageArea, 'pack.json'));
  check('one packaged candidate', pack.length === 1 && pack[0].name === 'hugr-lean' &&
    pack[0].version === '0.8.0' && pack[0].filename === 'hugr-lean-0.8.0.tgz');
  const tarball = join(packageArea, pack[0].filename), tarBytes = readFileSync(tarball);
  report.inputs.tarball = { path: tarball, bytes: tarBytes.length, sha256: sha(tarBytes), sha1: sha(tarBytes, 'sha1') };
  check('tarball provenance and npm pack receipts', sha(tarBytes) === recordedPackage.tarballSha256 &&
    sha(tarBytes, 'sha1') === pack[0].shasum && 'sha512-' + sha(tarBytes, 'sha512', 'base64') === pack[0].integrity &&
    tarBytes.length === pack[0].size);
  extract(tarball, join(output, 'unpacked'), true);
  const installed = join(output, 'unpacked/package'), packageFiles = entries(installed);
  const packedFiles = pack[0].files.map(file => ({ path: file.path, size: file.size })).sort((a, b) => a.path.localeCompare(b.path));
  check('npm inventory matches all extracted files', JSON.stringify(packageFiles.map(file => ({ path: file.path, size: file.bytes }))
    .sort((a, b) => a.path.localeCompare(b.path))) === JSON.stringify(packedFiles));
  check('installed package manifest hash', hashFile(join(installed, 'package.json')) === recordedPackage.packageManifestSha256);
  check('distribution manifest hash', sha(JSON.stringify(recordedPackage.files)) === recordedPackage.distributionSha256);
  const installedDist = entries(installed, 'dist').map(({ path, sha256 }) => ({ path, sha256 }));
  const normalize = rows => [...rows].sort((a, b) => a.path.localeCompare(b.path));
  check('all installed dist files match frozen manifest', JSON.stringify(normalize(installedDist)) === JSON.stringify(normalize(recordedPackage.files)));

  const sourceTar = join(output, 'source-snapshot.tar');
  writeFileSync(sourceTar, command('git', ['-C', resolve(flags['source-repo']), 'archive', '--format=tar', flags.source,
    'src', 'package.json', 'package-lock.json', 'tsconfig.json', 'tsconfig.build.json', 'scripts/build.mjs',
    'tests/json-reference-proof.ts', 'LICENSE'], boundary));
  extract(sourceTar, join(output, 'source'));
  const source = join(output, 'source'), dependencies = realpathSync(resolve(flags.dependencies));
  symlinkSync(dependencies, join(source, 'node_modules'), 'dir');
  const lock = json(join(source, 'package-lock.json'));
  report.compiler = { typescript: json(join(dependencies, 'typescript/package.json')).version,
    nodeTypes: json(join(dependencies, '@types/node/package.json')).version,
    typescriptImplementationSha256: hashFile(join(dependencies, 'typescript/lib/typescript.js')),
    lockSha256: hashFile(join(source, 'package-lock.json')), sourceSnapshotSha256: hashFile(sourceTar) };
  check('compiler dependency versions match source lock', report.compiler.typescript === lock.packages['node_modules/typescript'].version &&
    report.compiler.nodeTypes === lock.packages['node_modules/@types/node'].version);
  command(process.execPath, [join(source, 'scripts/build.mjs')], source);
  const rebuiltDist = entries(source, 'dist').map(({ path, sha256 }) => ({ path, sha256 }));
  check('isolated source rebuild matches every package dist byte', JSON.stringify(normalize(rebuiltDist)) === JSON.stringify(normalize(installedDist)));
  check('package manifest matches source commit', hashFile(join(source, 'package.json')) === hashFile(join(installed, 'package.json')));
  report.distribution = { files: installedDist.length, sha256: recordedPackage.distributionSha256,
    rebuiltByteIdentical: true, manifest: normalize(installedDist) };

  const tokenizerRoot = resolve(flags['tokenizer-root']), requireTokenizer = createRequire(join(tokenizerRoot, 'package.json'));
  const tokenizerPackage = join(tokenizerRoot, 'node_modules/@dqbd/tiktoken');
  check('declared tokenizer version', json(join(tokenizerPackage, 'package.json')).version === '1.0.22');
  report.tokenizer = { package: '@dqbd/tiktoken', version: '1.0.22', encoding: 'o200k_base', proxyOnly: true,
    files: entries(tokenizerPackage) };
  encoder = requireTokenizer('@dqbd/tiktoken').get_encoding('o200k_base');
  const requireCompiler = createRequire(join(dependencies, 'typescript/package.json'));
  const ts = requireCompiler('./lib/typescript.js'), proofPath = join(source, 'tests/json-reference-proof.ts');
  const proofJs = ts.transpileModule(readFileSync(proofPath, 'utf8'), {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
  }).outputText;
  const proofModule = join(output, 'independent-json-reader.mjs'); writeFileSync(proofModule, proofJs);
  const { expandJsonReferences, jsonLexemes } = await import(pathToFileURL(proofModule).href);
  report.jsonReader = { provenance: 'Candidate test/benchmark decoder; independent of production renderer implementation.',
    sourcePath: 'tests/json-reference-proof.ts', sourceSha256: hashFile(proofPath), compiledSha256: sha(proofJs) };
  const originals = new Map();
  for (const [file, digest] of Object.entries(PINNED)) {
    const path = join(resolve(flags['audit-root']), 'docs/evidence/model-utility-080', file);
    check('immutable original fixture: ' + file, hashFile(path) === digest);
    for (const c of json(path)) originals.set(c.id, c);
  }
  const readOriginal = originals.get(IDS[0]), jsonOriginal = originals.get(IDS[4]);
  const derivedLines = readOriginal.native.split('\n');
  for (const probe of PROBES) {
    const positions = derivedLines.map((line, index) => line.startsWith(probe.line + ': ') ? index : -1).filter(index => index >= 0);
    assert.equal(positions.length, 1);
    derivedLines[positions[0]] = probe.line + ': export const ' + probe.name + ' = { batch: "' + probe.batch +
      '", minimumCopies: ' + probe.minimumCopies + ', region: "' + probe.region + '" };';
  }
  const derived = derivedLines.join('\n'), expectedCases = [copy(readOriginal)];
  for (const probe of PROBES) {
    expectedCases.push({ ...copy(readOriginal), id: probe.id, native: derived,
      question: readOriginal.question.replace('auditPolicy', probe.name),
      expected: { path: readOriginal.expected.path, line: probe.line, batch: probe.batch,
        minimumCopies: probe.minimumCopies, region: probe.region } });
  }
  const holdout = copy(jsonOriginal); holdout.id = IDS[3];
  let replacements = 0;
  holdout.native = holdout.native.replace(/("literal"\s*:\s*)"@1"/gu, (_, prefix) => {
    replacements++; return prefix + '"@99"';
  });
  check('exactly twelve retained JSON holdout substitutions', replacements === 12);
  holdout.expected.literal = '@99'; expectedCases.push(holdout, copy(jsonOriginal));
  const core = await import(pathToFileURL(join(installed, 'dist/core/index.js')).href);
  const { curlJsonTerminalReport } = await import(pathToFileURL(join(installed, 'dist/cli/curl-json.js')).href);
  for (let i = 0; i < cases.length; i++) {
    const c = cases[i], expected = expectedCases[i], row = provenance.replay[i];
    check('exact original/question/oracle recipe: ' + c.id, c.native === expected.native && c.question === expected.question &&
      JSON.stringify(c.expected) === JSON.stringify(expected.expected));
    check('observation provenance hashes: ' + c.id, row.case === c.id && row.nativeSha256 === sha(c.native) &&
      row.leanSha256 === sha(c.lean) && row.questionSha256 === sha(c.question) && row.expectedSha256 === sha(JSON.stringify(c.expected)));
    check('duplicate case metadata agrees with provenance: ' + c.id,
      Object.entries(row).every(([key, value]) => JSON.stringify(c.metadata[key]) === JSON.stringify(value)));
    let rendered;
    if (i < 3) {
      const m = readOriginal.metadata;
      const result = core.summarize({ tool: 'read', output: c.native, args: m.args, metadata: m.hostMetadata });
      assert.equal(result.status, 'summarized');
      rendered = result.replacement + core.recoveryLine(c.recovery.rawId);
    } else {
      const renderer = curlJsonTerminalReport(...jsonOriginal.replay.args);
      assert(renderer);
      rendered = renderer.reduce(c.native) ?? c.native;
    }
    check('installed renderer reproduces complete observation: ' + c.id, rendered === c.lean);
    const native = metrics(c.native, encoder), lean = metrics(c.lean, encoder), identity = c.native === c.lean;
    const reductionPercent = 100 * (1 - lean.tokens / native.tokens);
    const observation = { case: c.id, native, lean, identity, reductionPercent,
      seventyPercentFloor: identity ? 'not_applicable_identity' : reductionPercent >= 70 ? 'PASS' : 'FAIL',
      renderMatch: true, questionSha256: sha(c.question), expectedSha256: sha(JSON.stringify(c.expected)) };
    if (i >= 3) {
      const expanded = identity ? c.lean : expandJsonReferences(c.lean);
      const originalLexemes = jsonLexemes(c.native), recoveredLexemes = jsonLexemes(expanded);
      check('all JSON lexemes/keys/structure/order round-trip: ' + c.id, recoveredLexemes === originalLexemes);
      observation.json = { lexicalRoundTrip: true, originalLexemesSha256: sha(originalLexemes),
        expandedLexemesSha256: sha(recoveredLexemes), emittedValueDefinitions: (c.lean.match(/^@[1-9]\d* = /gmu) ?? []).length,
        originalNumberTokenCounts: Object.fromEntries(['900719925474099312345', '-0', '1e+03'].map(token =>
          [token, (originalLexemes.match(/"(?:[^"\\]|\\.)*"|[{}\[\],:]|-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?|true|false|null/gu) ?? [])
            .filter(value => value === token).length])) };
    }
    report.observations.push(observation);
    // A negative metric must not hide the remaining cases or recovery audit.
    report.checks.push({ label: 'declared local token floor: ' + c.id, passed: identity || reductionPercent >= 70 });
  }
  check('read probes share original, view and exact record', cases[1].native === cases[2].native &&
    cases[1].lean === cases[2].lean && cases[1].recovery.rawId === cases[2].recovery.rawId);
  check('visible and newly omitted probe positions', cases[1].lean.includes('previewVisiblePolicy') &&
    !cases[2].lean.includes('previewOmittedPolicy') && !cases[0].lean.includes('auditPolicy'));
  check('three recovery mappings', records.length === 3 && JSON.stringify(records.map(row => row.case)) === JSON.stringify(IDS.slice(0, 3)));
  const seen = new Set(), recoveryRoot = join(output, 'recall-copy');
  mkdirSync(recoveryRoot, { mode: 0o700 }); chmodSync(recoveryRoot, 0o700);
  for (const row of records) {
    assert(/^recovery\/summarize-read-recall\/[a-f0-9]{32}\.json$/.test(row.path));
    const c = cases.find(c => c.id === row.case), rawPath = join(fixtures, row.path), rawBytes = readFileSync(rawPath), raw = json(rawPath);
    check('raw identity and exact original: ' + row.case, raw.format === 'hugr-lean/raw/2' &&
      raw.id === row.rawId && raw.id === c.recovery.rawId && raw.text === c.native && raw.text === c.recovery.original &&
      sha(rawBytes) === row.recordSha256 && sha(raw.text) === row.textSha256 &&
      row.path === c.recovery.directory + '/' + raw.id + '.json');
    check('genuine put recipe and seven-day record: ' + row.case, row.genuineRawStorePut === true &&
      raw.createdAt === row.createdAt && raw.expiresAt === row.expiresAt && raw.expiresAt - raw.createdAt === 604800000);
    const preflight = join(fixtures, 'preflight-recalls', raw.id), receipt = json(join(preflight, 'receipt.json'));
    const expectedReceipt = { ...row }; delete expectedReceipt.case;
    check('preflight receipt fields: ' + row.case, JSON.stringify(receipt) === JSON.stringify(expectedReceipt));
    check('preflight installed CLI exact bytes: ' + row.case, receipt.exitCode === 0 &&
      readFileSync(join(preflight, 'stdout.bin')).equals(Buffer.from(c.native)) &&
      hashFile(join(preflight, 'stdout.bin')) === row.stdoutSha256 &&
      hashFile(join(preflight, 'stderr.bin')) === row.stderrSha256);
    if (seen.has(raw.id)) continue;
    seen.add(raw.id);
    const copiedRaw = join(recoveryRoot, raw.id + '.json');
    writeFileSync(copiedRaw, rawBytes, { mode: 0o600 }); chmodSync(copiedRaw, 0o600);
    const stdout = command(process.execPath, [join(installed, 'dist/cli/index.js'), 'recall', raw.id, '--directory', recoveryRoot], output);
    check('local installed CLI replays copied record: ' + raw.id, stdout.equals(Buffer.from(raw.text)));
    report.recovery.push({ rawId: raw.id, recordSha256: sha(rawBytes), textSha256: sha(raw.text),
      bytes: stdout.length, createdAt: raw.createdAt, expiresAt: raw.expiresAt,
      preflightStdoutSha256: row.stdoutSha256, localStdoutSha256: sha(stdout), exact: true });
  }
  check('exactly two distinct recovery originals', seen.size === 2);
  check('no extra physical raw records', JSON.stringify(readdirSync(join(fixtures, 'recovery/summarize-read-recall')).sort()) ===
    JSON.stringify([...seen].map(id => id + '.json').sort()));
  assert(report.checks.every(row => row.passed), 'one or more observations failed the declared local token floor');
  report.status = 'PASS';
} catch (error) {
  report.status = 'FAIL';
  report.failure = { message: error.message, stack: error.stack };
  process.exitCode = 1;
} finally {
  encoder?.free();
  report.finishedAt = new Date().toISOString();
  writeFileSync(join(output, 'audit.json'), JSON.stringify(report, null, 2) + '\n');
  process.stdout.write(JSON.stringify({ status: report.status, report: join(output, 'audit.json'),
    observations: report.observations.map(row => ({ case: row.case, reductionPercent: row.reductionPercent,
      floor: row.seventyPercentFloor })), failure: report.failure?.message ?? null }) + '\n');
}
