import { repository } from './repository.mjs';
import assert from 'node:assert/strict';
import { tasks, trial, usage } from './trials.mjs';
const captures = {checkout:{command:'run checkout',status:0,original:'raw report',lean:'summary'},refunds:{command:'run refunds',status:1,original:'failure',lean:'failure'}};
const exercise = async (task, responses) => {
  const record = {input:0,output:0,turns:[],reads:[]};
  const result = await trial(task,'lean',captures,async (messages, step) => {
    assert.equal(messages.length,3+2*step);
    assert.ok(messages[2].content.endsWith('summary'));
    return {usage:{prompt_tokens:10,completion_tokens:4,total_tokens:14},content:JSON.stringify(responses[step]),finish:'stop'};
  },record);
  return {result,...record};
};
const release = tasks[1], coverage = tasks[2];
const multi = await exercise(release,[{read:'refunds'},release.expected]);
assert.equal(multi.total,28);
assert.equal(multi.reads[1].bytes,7);
assert.equal(multi.result,'correct');
assert.equal((await exercise(release,[release.expected])).result,'wrong');
const recall = await exercise(coverage,[{original:'checkout'},coverage.expected]);
assert.equal(recall.reads[1].original,true);
assert.equal(recall.reads[1].bytes,10);
assert.equal(recall.result,'correct');
assert.equal((await exercise(coverage,[{read:'arbitrary'}])).result,'invalid');
assert.equal((await exercise(coverage,Array(4).fill({read:'checkout'}))).result,'read-limit');
assert.throws(() => usage({prompt_tokens:1,completion_tokens:2,total_tokens:2}));
console.log('Task grading, evidence, call limits and accounting passed');

// Same job and prompt in both arms. Only the observation header identifies the view.
for (const arm of ['original','lean']) {
  for (const labeled of [false,true]) {
    const record = {input:0,output:0,turns:[],reads:[]};
    const header = 'checkout | run checkout | exit 0';
    const full = ' | full original (already complete)';
    const summary = ' | summary (details omitted)';
    const answers = [{original:'checkout'},{read:'refunds'},release.expected];
    const result = await trial(release,arm,captures,async (messages,step) => {
      const firstLabel = arm === 'original' ? full : summary;
      assert.equal(messages[2].content, header + (labeled ? firstLabel : '') + '\n' + captures.checkout[arm]);
      if (step >= 1) assert.equal(messages[4].content, header + (labeled ? full : '') + '\nraw report');
      if (step === 2) assert.equal(messages[6].content,
        'refunds | run refunds | exit 1' + (labeled ? full : '') + '\nfailure');
      return {usage:{prompt_tokens:10,completion_tokens:4,total_tokens:14},
        content:JSON.stringify(answers[step]),finish:'stop'};
    },record,{labeled});
    assert.equal(result,'correct');
    assert.equal(record.total,42);
    assert.deepEqual(record.reads.map(r => r.original),[false,true,false]);
  }
}
console.log('Original, summary, reread and identical failure labels passed');

const jobs = Object.fromEntries(['core','boundaries','candidate','published'].map(job =>
  [job,{command:'test',status:0,original:'full',lean:'brief'}]));
for (const task of repository.tasks) {
  const run = async answers => trial(task,'lean',jobs,async (messages,step) => {
    assert.equal(messages[0].content,repository.system);
    return {usage:{prompt_tokens:2,completion_tokens:1,total_tokens:3},
      content:JSON.stringify(answers[step]),finish:'stop'};
  },{input:0,output:0,turns:[],reads:[]},{labeled:true,instructions:repository.system});
  const reads = task.required.slice(1).map(read => ({read}));
  assert.equal(await run([...reads,task.expected]),'correct');
  assert.equal(await run([...reads,{}]),'wrong');
  if (reads.length) assert.equal(await run([task.expected]),'wrong');
  assert.equal(await run([{read:'checkout'}]),'invalid');
}
console.log('Repository answer keys and mandatory inspections passed');
