// Capture only public repository tests. No provider credentials in this step.
import { spawnSync } from 'node:child_process';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';
import { mkdirSync, writeFileSync } from 'node:fs';

const dir = resolve(process.argv[2]);
const published = resolve(process.argv[3]);
const candidate = resolve('dist/cli/index.js');
const coreFile = resolve(dir,'core.log');
mkdirSync(dir, {recursive:true});
const runtime = process.versions.node;
assert.equal(runtime,'24.24.0');
const sha = text => createHash('sha256').update(text).digest('hex');
const captures = {};
function run(args, expected, env = {}, input) {
  const start = performance.now();
  const proc = spawnSync(process.execPath,args, {env:{...process.env, ...env, NO_COLOR:'1'},
    encoding:'utf8', timeout:120000, input});
  const ms = Math.round(performance.now()-start);
  assert.ifError(proc.error);
  assert.equal(proc.status,expected,proc.stderr || proc.stdout);
  assert.equal(proc.stderr,'');
  return {text:proc.stdout,ms};
}
function capture(job,files,passed,status,cli) {
  const args = ['--test',...files];
  const command = ['node',...args].join(' ');
  const env = cli ? {LEAN_TEST_CLI:cli, LEAN_CORE_REPORT:coreFile} : {NODE_OPTIONS:'--import=tsx'};
  const {text:original,ms:runnerMs} = run(args,status,env);
  const filter = path => run([path,'filter','--command',command,'--complete','--exit-code',String(status)],0,{},original);
  const {text:lean,ms:filterMs} = filter(candidate);
  assert.equal(filter(published).text,original);
  const start = original.indexOf('ℹ tests ' + (passed + status) + '\n');
  assert.ok(start > 0 && original.includes('ℹ pass ' + passed + '\nℹ fail ' + status + '\n'));
  assert.equal(lean,status ? original : original.slice(start));
  if (status) assert.ok(original.includes('expected only the original spec footer'));
  captures[job] = {command,status,original,lean,runnerMs,filterMs,
    originalSha256:sha(original),leanSha256:sha(lean)};
  console.log(job,status,Buffer.byteLength(original),Buffer.byteLength(lean));
}
capture('core',['tests/core.test.ts'],21,0);
writeFileSync(coreFile,captures.core.original);
capture('boundaries',['tests/lines.test.ts','tests/command.test.ts'],7,0);
assert.match(captures.boundaries.original,/reject shell syntax/);
assert.match(captures.boundaries.original,/CRLF/);
for (const [job,cli] of [['published',published],['candidate',candidate]]) {
  capture(job,['scripts/agent-tasks/spec-consumer.mjs'],job === 'published' ? 1 : 2,job === 'published' ? 1 : 0,cli);
}
writeFileSync(resolve(dir,'captures.json'),JSON.stringify({runtime,platform:process.platform,
  revision:process.env.GITHUB_SHA, captures},null,2)+'\n');
