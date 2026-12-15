// Replay each model decision against archived inputs, without inference or a credential.
// Optional arguments: path to an extracted job artifact and cohort (2048, 8192, 8192-labeled or repository).
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { repository } from './repository.mjs';
import { tasks as generated, trial } from './trials.mjs';

const root = fileURLToPath(new URL('../../docs/benchmark/agent-tasks/',import.meta.url));
const read = file => JSON.parse(readFileSync(file));
const sha = text => createHash('sha256').update(text).digest('hex');
const artifact = process.argv[2];
const seen = new Set();
const cohorts = ['2048','8192','8192-labeled','repository'];
for (const cohort of artifact ? [process.argv[3]] : cohorts) {
  const real = cohort === 'repository';
  assert.ok(cohorts.includes(cohort));
  const folder = real ? join(root,'repository') : root;
  const fixture = read(join(folder,'captures.json'));
  const { captures } = fixture;
  for (const job of Object.values(captures)) {
    assert.equal(sha(job.original),job.originalSha256);
    assert.equal(sha(job.lean),job.leanSha256);
    if (job.status !== 0) assert.equal(job.original,job.lean);
  }
  if (artifact) assert.deepEqual(read(join(artifact,'captures.json')),fixture);
  if (real) {
    assert.equal(fixture.runtime,'24.24.0');
    assert.equal(fixture.platform,'linux');
    assert.deepEqual(Object.keys(captures),['core','boundaries','published','candidate']);
    for (const [name,job] of Object.entries(captures)) {
      assert.equal(job.status,name === 'published' ? 1 : 0);
      if (!job.status) {
        const start = job.original.indexOf('ℹ tests ');
        assert.ok(start > 0);
        assert.equal(job.lean,job.original.slice(start));
      }
    }
  }
  const tasks = real ? repository.tasks : generated;
  const labeled = real || cohort === '8192-labeled';
  const budget = labeled ? 8192 : Number(cohort);
  const file = join(folder,real ? 'receipts.json' : 'receipts-' + cohort + '.json');
  const records = artifact ? {} : read(file);
  const trials = [];
  let count = 0;
  for (let repetition = 1; repetition <= 2; repetition++) {
    for (const [index,task] of tasks.entries()) {
      const arms = (index + repetition) % 2 ? ['original','lean'] : ['lean','original'];
      for (const arm of arms) {
        const id = [task.id,repetition,arm].join('-');
        const row = { id, task:task.id, repetition, arm, reads:[], turns:[], input:0, output:0, total:0 };
        row.result = await trial(task, arm, captures, async (messages,step) => {
          const name = id + '-' + step;
          const body = { model:'meta/muse-ember-1.1:free', messages, temperature:0,
            max_tokens:budget, stream:false, provider:{only:['meta'],allow_fallbacks:false} };
          const hash = sha(JSON.stringify(body, null, 2) + '\n');
          if (artifact) {
            const prefix = join(artifact,'trials',name);
            assert.equal(sha(readFileSync(prefix+'-request.json')),hash);
            records[name] = { requestSha256:hash, ...read(prefix+'-receipt.json') };
          }
          const receipt = records[name];
          assert.equal(receipt.requestSha256,hash);
          assert.equal(receipt.provider,'Meta');
          assert.equal(receipt.model,body.model);
          assert.equal(receipt.usage.cost,0);
          if (real) assert.ok(Number.isSafeInteger(receipt.requestMs) && receipt.requestMs >= 0);
          assert.ok(receipt.id && !seen.has(receipt.id));
          seen.add(receipt.id);
          count++;
          return receipt;
        }, row, {labeled,instructions:real ? repository.system : undefined});
        trials.push(row);
      }
    }
  }
  assert.equal(count,Object.keys(records).length);
  if (artifact) {
    assert.equal(readdirSync(join(artifact,'trials')).length,2*count+1);
    assert.deepEqual(trials,read(join(artifact,'trials/results.json')));
    writeFileSync(file, JSON.stringify(records,null,2)+'\n',{flag:'wx'});
  }
  assert.equal(trials.length, 16);
  assert.ok(count <= 48);
  const correct = r => r.result === 'correct';
  const matched = trials.filter(row => correct(row) && trials.some(other => other.task === row.task &&
    other.repetition === row.repetition && other.arm !== row.arm && correct(other)));
  console.log('Cohort',cohort,'Completion budget',budget);
  for (const task of [...tasks.map(t => t.id),'all','jointly-correct']) {
    const subset = task === 'jointly-correct' ? matched : trials.filter(r => task === 'all' || r.task === task);
    const sums = ['original','lean'].map(arm => {
      const rows = subset.filter(r => r.arm === arm);
      const sum = fn => rows.reduce((total,row) => total + fn(row),0);
      return {correct:rows.filter(correct).length, attempts:rows.length,
        incomplete:rows.filter(r => r.result === 'incomplete').length,
        input:sum(r => r.input), output:sum(r => r.output), total:sum(r => r.total),
        ...(real ? {requestMs:sum(r => r.turns.reduce((ms,_,step) => ms + records[r.id+'-'+step].requestMs,0))} : {}),
        calls:sum(r => r.turns.length), reads:sum(r => r.reads.length),
        originals:sum(r => r.reads.filter(x => x.original).length),
        redundant:sum(r => r.reads.filter((read,i) => read.original && r.reads.slice(0,i).some(prior =>
          prior.job === read.job && (prior.original || arm === 'original' ||
            captures[read.job].lean === captures[read.job].original))).length)};
    });
    const rate = sums[0].total && subset.every(correct) ? (100*(1-sums[1].total/sums[0].total)).toFixed(2) : 'n/a';
    console.log(task,JSON.stringify(sums),rate);
  }
}
