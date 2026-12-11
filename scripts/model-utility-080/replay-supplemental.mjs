import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const hash = value => createHash('sha256').update(value).digest('hex');
export async function replaySupplementalCase(c, installed) {
  const root = resolve(installed), recipe = c.replay;
  assert.equal(hash(readFileSync(join(root,'dist',recipe.module))),c.metadata.moduleSha256);
  const module = await import(pathToFileURL(join(root,'dist',recipe.module)).href);
  if (recipe.kind === 'bun-separated-pipes') {
    const frame = streams => `STDOUT\n${streams.stdout}\nSTDERR\n${streams.stderr}`;
    assert.equal(frame(recipe.streams),c.native,'framed source streams changed');
    const delta = module.filterBunSession(recipe.command,recipe.streams,recipe.code,recipe.complete);
    assert(delta,'published Bun renderer did not reduce');
    return frame({...recipe.streams,...delta});
  }
  if (recipe.kind === 'eslint-foreground') {
    const output = module.eslintWarningTerminalReport().reduce(c.native);
    assert.equal(typeof output,'string','published ESLint renderer did not reduce');
    return output;
  }
  throw new Error('Unknown supplemental recipe');
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const [casesPath,installed] = process.argv.slice(2);
  assert(casesPath && installed,'Usage: node replay-supplemental.mjs CASES INSTALLED');
  const cases = JSON.parse(readFileSync(casesPath,'utf8'));
  for (const c of cases) {
    assert.equal(hash(c.native),c.metadata.inputSha256);
    assert.equal(hash(c.lean),c.metadata.outputSha256);
    assert.equal(await replaySupplementalCase(c,installed),c.lean);
  }
  console.log(JSON.stringify({verified:cases.length,casesSha256:hash(readFileSync(casesPath)),ids:cases.map(c=>c.id)}));
}
