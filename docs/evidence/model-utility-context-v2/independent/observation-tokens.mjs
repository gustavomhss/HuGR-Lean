/** Whole-observation proxy only; provider-reported complete task totals remain authoritative. */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
const [casesPath, dependencyPrefix, outputPath] = process.argv.slice(2);
assert(casesPath && dependencyPrefix && outputPath, 'cases.json, dependency prefix and output.json required');
const require = createRequire(resolve(dependencyPrefix, 'package.json'));
const version = JSON.parse(readFileSync(resolve(dependencyPrefix, 'node_modules/@dqbd/tiktoken/package.json'))).version;
assert.equal(version, '1.0.22');
const { get_encoding } = require('@dqbd/tiktoken');
const encoding = get_encoding('o200k_base');
const bytes = readFileSync(casesPath), cases = JSON.parse(bytes);
const rows = cases.map(c => {
  const native = encoding.encode(c.native).length, lean = encoding.encode(c.lean).length;
  return { case: c.id, nativeTokens: native, leanTokens: lean,
    reductionPercent: 100 * (native - lean) / native,
    meets70Percent: 10 * lean <= 3 * native, identity: c.native === c.lean };
});
encoding.free();
const native = rows.reduce((sum,c) => sum+c.nativeTokens,0), lean = rows.reduce((sum,c) => sum+c.leanTokens,0);
const result = { tokenizer: '@dqbd/tiktoken', version, encoding: 'o200k_base',
  casesSha256: createHash('sha256').update(bytes).digest('hex'),
  scope: 'Complete product observations, including headers and recovery receipts; common access line and conversation costs are in provider usage, not this proxy.',
  cases: rows, basket: { nativeTokens: native, leanTokens: lean, reductionPercent: 100 * (native-lean)/native },
  interpretation: 'Every case remains visible, including identity and values below 70%. This proxy does not establish total task savings.' };
writeFileSync(outputPath, JSON.stringify(result,null,2)+'\n');
console.log(JSON.stringify(result));
