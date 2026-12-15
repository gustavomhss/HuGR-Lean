// Only generated data leaves this directory. No workspace logs or environment dumps.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

const dir = resolve(process.argv[2]);
mkdirSync(dir, { recursive: true });
const run = (program, args, status, input) => {
  const p = spawnSync(program, args, { cwd: dir, input, timeout: 25000 });
  assert.ifError(p.error);
  assert.equal(p.status, status, p.stderr.toString());
  assert.equal(p.stderr.length, 0);
  return p.stdout.toString();
};
const version = run('hugr-lean', ['--version'], 0).trim();
assert.equal(version, '0.11.0');
const sources = {
  checkout: `import test from 'node:test';
import assert from 'node:assert/strict';
const minor = (amount, digits) => Math.round(amount * 10 ** digits);
for (const [currency, digits] of [['GBP',2],['JPY',0],['BHD',3]]) {
  for (const cents of [0, 1, 2, 7, 12, 19, 99, 100, 120, 199, 250, 420, 989, 1000, 1234, 4999]) {
    test(currency + ' checkout converts ' + cents + ' minor units', () => {
      assert.equal(minor(cents / 10 ** digits, digits), cents);
    });
  }
}
`,
  refunds: `import test from 'node:test';
import assert from 'node:assert/strict';
const balance = (paid, refunds) => paid - refunds[0];
test('partial refund', () => assert.equal(balance(500, [100]), 400));
test('multiple refunds', () => assert.equal(balance(500, [100, 50]), 350));
`,
};
const captures = {};
const sha = s => createHash('sha256').update(s).digest('hex');
for (const [name, source] of Object.entries(sources)) {
  const file = name + '.test.mjs';
  writeFileSync(resolve(dir, file), source);
  const args = ['--test', '--test-reporter=tap', file];
  const command = ['node', ...args].join(' ');
  const status = name === 'checkout' ? 0 : 1;
  const original = run('node', args, status);
  const lean = run('hugr-lean', ['filter','--command',command,'--complete','--exit-code',String(status)], 0, original);
  // Independent native smoke. Only the single original capture feeds the paired model trials.
  const observed = run('hugr-lean-shell', ['-c',command], status);
  const timings = text => text.replace(/duration_ms[: ]+\d+(?:\.\d+)?/g,'duration_ms <elapsed>');
  assert.equal(timings(observed), timings(lean));
  if (status) {
    assert.equal(lean, original);
    assert.match(original, /expected: 350/);
    assert.match(original, /actual: 400/);
    assert.match(original, /# pass 1\n# fail 1/);
  } else {
    assert.match(lean, /# pass 48\n# fail 0/);
    assert.equal((original.match(/^ok /gm) || []).length, 48);
    assert.ok(!lean.includes('BHD') && original.includes('BHD'));
  }
  for (const [kind, data] of Object.entries({ original, lean, observed })) {
    const path = resolve(dir, name + '.' + kind + '.txt');
    writeFileSync(path, data);
    assert.equal(sha(readFileSync(path)), sha(data));
  }
  captures[name] = { command, status, original, lean, originalSha256: sha(original), leanSha256: sha(lean) };
}
writeFileSync(resolve(dir,'captures.json'), JSON.stringify({ node: process.version, version, captures }, null, 2));
console.log('Two reports captured, native display verified, failure and originals exact');
