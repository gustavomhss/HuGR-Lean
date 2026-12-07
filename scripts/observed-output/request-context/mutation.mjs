// MIT donor: HuGR-Lean 5b09c034, scripts/observed-output/json-pack/mutation.mjs.
// Adapted paths/mutations; disposable copies only, no host/model/network execution.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { copyFile, mkdir, mkdtemp, readFile, realpath, rm, symlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../../', import.meta.url));
const source = 'scripts/observed-output/request-context/boundary.ts';
const testFile = 'tests/observed-request-context.test.ts';
const files = [source, 'scripts/observed-output/request-context/plugin.ts', testFile,
  'src/core/structured-json.ts', 'src/core/types.ts'];
const hash = value => createHash('sha256').update(value).digest('hex');
const changes = [
  { id: 'outer-json-reserialized', from: 'forwarded: parts.join("")', to: 'forwarded: JSON.stringify(JSON.parse(parts.join("")))' },
  { id: 'earlier-tool-occurrence-omitted', from: 'for (const slot of slots) {', to: 'for (const slot of slots.slice(1)) {' },
  { id: 'duplicate-completion-admitted', from: 'completed.has(id)', to: 'false' },
  { id: 'caller-body-used-after-recording', from: 'body: decision.forwarded', to: 'body: init!.body' },
];

assert.equal(process.argv.length, 3, 'Usage: node mutation.mjs NEW_OUTPUT_DIRECTORY');
const out = path.resolve(process.argv[2]); await mkdir(out);
const original = await readFile(path.join(root, source));
const temporary = await mkdtemp(path.join(tmpdir(), 'lean-request-boundary-mutants-'));
const report = { schema: 'request-boundary-mutations-1', sourceSHA256: hash(original), pass: false,
  sourceUnchanged: false, modelCalls: 0, nativeHostCalls: 0, runs: [] };
try {
  for (const file of files) {
    const target = path.join(temporary, file); await mkdir(path.dirname(target), { recursive: true });
    await copyFile(path.join(root, file), target);
  }
  await writeFile(path.join(temporary, 'package.json'), '{"type":"module"}\n');
  await symlink(await realpath(path.join(root, 'node_modules')), path.join(temporary, 'node_modules'), 'dir');
  async function run(id, expectedFailure) {
    const execution = spawnSync(process.execPath, ['--import', 'tsx', '--test', '--test-reporter=tap', testFile],
      { cwd: temporary, encoding: 'utf8', maxBuffer: 4 * 1024 * 1024, timeout: 60_000 });
    const output = execution.stdout ?? '', errors = execution.stderr ?? '';
    await writeFile(path.join(out, id + '.tap'), output); await writeFile(path.join(out, id + '.stderr'), errors);
    const pass = /(?:^|\n)# pass (\d+)/.exec(output), fail = /(?:^|\n)# fail (\d+)/.exec(output);
    const row = { id, expectedFailure, exitCode: execution.status, signal: execution.signal,
      passed: pass ? Number(pass[1]) : null, failed: fail ? Number(fail[1]) : null,
      sourceSHA256: hash(await readFile(path.join(temporary, source))), stdoutSHA256: hash(output), stderrSHA256: hash(errors) };
    report.runs.push(row);
    assert.equal(execution.error, undefined); assert.equal(execution.signal, null);
    assert.ok(row.passed !== null && row.failed !== null, 'A loader crash is not a caught mutation');
    if (expectedFailure) assert.ok(execution.status !== 0 && row.failed > 0, 'Mutation escaped preservation checks');
    else assert.ok(execution.status === 0 && row.failed === 0, 'Unmutated checks failed');
  }
  await run('baseline', false);
  for (const mutation of changes) {
    const text = original.toString('utf8'); assert.equal(text.split(mutation.from).length, 2, mutation.id);
    await writeFile(path.join(temporary, source), text.replace(mutation.from, mutation.to));
    await run(mutation.id, true); await writeFile(path.join(temporary, source), original);
    assert.equal(hash(await readFile(path.join(temporary, source))), hash(original));
  }
  await run('restored', false); report.pass = true;
} finally {
  report.sourceUnchanged = hash(await readFile(path.join(root, source))) === hash(original);
  await writeFile(path.join(out, 'report.json'), JSON.stringify(report, null, 2) + '\n');
  await rm(temporary, { recursive: true, force: true });
}
assert.equal(report.sourceUnchanged, true); console.log(JSON.stringify(report));
