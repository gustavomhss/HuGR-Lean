/** Verify exact installed presentations before inference; no source build is substituted. */
import assert from 'node:assert/strict';
import {readFileSync, writeFileSync} from 'node:fs';
import {resolve, dirname} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {replayNativeCase} from './replay-native-extra.mjs';

const [casesFile, packageRoot, receiptFile] = process.argv.slice(2);
assert(casesFile && packageRoot && receiptFile, 'cases, installed package, receipt are required');
const installed = resolve(packageRoot), folder = dirname(resolve(casesFile));
const hash = value => createHash('sha256').update(value).digest('hex');
const core = await import(pathToFileURL(resolve(installed, 'dist/core/index.js')).href);
const cases = JSON.parse(readFileSync(casesFile, 'utf8'));
const rows = [];
for (const c of cases) {
  let output;
  const replay = c.replay;
  if (replay && ['filter', 'filterAutomatic', 'filterStructured'].includes(replay.method)) {
    assert.equal(replay.observation.output, c.native, c.id + ' original observation differs');
    const result = core[replay.method](replay.observation, replay.options);
    output = result.replacement ?? c.native;
  } else if (replay?.method === 'profile-direct') {
    const profile = core.getProfiles().find(p => p.id === replay.profile);
    assert(profile);
    const result = profile.reduce(c.native, replay.observation);
    assert(result);
    output = result.pieces.map(piece => Array.isArray(piece) ? c.native.slice(...piece) : piece.text).join('');
  } else if (c.id.startsWith('summarize-')) {
    const m = c.metadata;
    const result = core.summarize({tool: m.tool, output: c.native, args: m.args, metadata: m.hostMetadata});
    assert.equal(result.status, 'summarized');
    output = result.replacement + core.recoveryLine(c.recovery.rawId);
  } else if (c.id.startsWith('gh-log-')) {
    const {ghActionsTerminalReport} = await import(pathToFileURL(resolve(installed, 'dist/cli/gh-actions.js')).href);
    // Pure renderer replay: reuse the recorded receipt identity, separately check real CLI recovery below.
    const {RawStore} = await import(pathToFileURL(resolve(installed, 'dist/raw/index.js')).href);
    const retainedStore = new RawStore({directory: resolve(folder, c.recovery.directory)});
    const store = {put: async value => {assert.equal(value, c.native); return c.recovery.rawId.split(':').at(-1);},
      get: id => retainedStore.get(id)};
    const report = ghActionsTerminalReport(c.metadata.argv, store);
    assert(report);
    output = await report.reduce(c.native);
  } else if (c.id.startsWith('native-') && replay?.module) {
    output = await replayNativeCase(c, installed);
  } else {
    throw new Error('No installed replay recipe: ' + c.id);
  }
  assert.equal(output, c.lean, c.id + ' installed presentation differs');
  let recallSha256 = null;
  if (c.recovery) {
    const env = {...process.env}; delete env.OPENROUTER_API_KEY;
    const recalled = spawnSync(process.execPath, [resolve(installed, 'dist/cli/index.js'), 'recall', c.recovery.rawId,
      '--directory', resolve(folder, c.recovery.directory)], {env, encoding: 'utf8', timeout: 15000});
    assert.equal(recalled.status, 0, c.id + ' recall exit: ' + recalled.stderr);
    assert.equal(recalled.stdout, c.native, c.id + ' full recovery differs');
    recallSha256 = hash(recalled.stdout);
  }
  rows.push({case: c.id, nativeSha256: hash(c.native), leanSha256: hash(c.lean),
    nativeBytes: Buffer.byteLength(c.native), leanBytes: Buffer.byteLength(c.lean),
    exactInstalledReplay: true, recallSha256});
}
const files = JSON.parse(readFileSync(resolve(folder, 'published-dist-manifest.json'), 'utf8'));
for (const file of files) assert.equal(hash(readFileSync(resolve(installed, file.path))), file.sha256, file.path);
writeFileSync(receiptFile, JSON.stringify({packageVersion: '0.8.0',
  packageSha256: 'e48a79524644f3f4957059f84884a6fc3a59a442e1d2fe7626b61384abdd9687',
  casesSha256: hash(readFileSync(casesFile)), distributionFilesMatched: files.length, cases: rows}, null, 2) + '\n');
console.log(JSON.stringify({cases: rows.length, distributionFilesMatched: files.length, status: 'PASS'}));
