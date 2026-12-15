import assert from 'node:assert/strict';
import { tasks, trial, usage } from './trials.mjs';
const captures = {checkout:{original:'raw report',lean:'summary'},refunds:{original:'failure',lean:'failure'}};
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
