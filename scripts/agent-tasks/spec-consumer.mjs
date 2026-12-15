// Run this same consumer test on the published CLI and on the candidate.
import assert from 'node:assert/strict';
import test from 'node:test';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const input = readFileSync(process.env.LEAN_CORE_REPORT, 'utf8');
function filter(code) {
  const run = spawnSync(process.execPath, [process.env.LEAN_TEST_CLI, 'filter',
    '--command', 'node --test tests/core.test.ts', '--complete', '--exit-code', String(code)],
    { input, encoding:'utf8' });
  assert.ifError(run.error);
  assert.equal(run.status, 0);
  assert.equal(run.stderr, '');
  return run.stdout;
}
test('summarize default Node spec output', () => {
  const start = input.indexOf('ℹ tests 21\n');
  assert.ok(start > 0);
  assert.equal(filter(0) === input.slice(start), true, 'expected only the original spec footer');
});
test('preserve output on nonzero exit', () => {
  assert.equal(filter(1), input);
});
