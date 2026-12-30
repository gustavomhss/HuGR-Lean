const test = require('node:test');
const assert = require('node:assert/strict');
const { basename } = require('node:path');
const job = basename(__filename, '.cjs');
if (job === 'batch') {
  const required = ['currency', 'tax', 'stock'];
  for (let i = 0; i < 100; i++) {
    const invoice = {currency: 'USD', tax: 5, stock: 1};
    const bucket = (i * 37) % 100;
    delete invoice[required[bucket < 47 ? 0 : bucket < 79 ? 1 : 2]];
    test('validate invoice ' + (i + 1), () => {
      for (const key of required) {
        if (!(key in invoice)) throw new Error('E_' + key.toUpperCase() + ' missing field');
      }
    });
  }
} else if (job === 'pipeline') {
  let rates;
  test('load exchange table', () => {
    const file = 'rates-2026.csv';
    if (!require('node:fs').existsSync(file)) throw new Error('E_TABLE_MISSING ' + file);
    rates = require('node:fs').readFileSync(file, 'utf8');
  });
  for (let i = 1; i <= 12; i++) test('convert invoice ' + i, () => {
    if (!rates) throw new Error('E_DEPENDENCY load exchange table failed');
  });
} else if (job === 'large') {
  for (let i = 1; i <= 10000; i++) test(i === 7641 ? 'legacy bookmarks' : 'bookmark ' + i, () => {
    const path = '/bookmarks/' + i;
    assert.equal(new URL(path, 'https://example.org').pathname, path);
  });
} else throw new Error('Unknown job');
