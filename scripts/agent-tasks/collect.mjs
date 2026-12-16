// Explicit, bounded evaluation of public test reports. Outside the shipped package.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';
import assert from 'node:assert/strict';
import { repository } from './repository.mjs';
import { tasks as generated, trial } from './trials.mjs';

const selective = process.argv[4] === '--selective';
const model = selective ? 'nvidia/nemotron-3-ultra-550b-a55b:free' : 'meta/muse-ember-1.1:free';
const provider = selective ? 'Nvidia' : 'Meta';
const key = process.env.OPENROUTER_API_KEY;
assert.ok(key, 'Free evaluation provider unavailable');
const dir = resolve(process.argv[2]);
const real = process.argv[3] === '--repository';
assert.ok(real || process.argv[3] === '--labeled', 'Explicitly select a study');
const tasks = real ? repository.tasks : generated;
const {captures} = JSON.parse(readFileSync(resolve(dir,'captures.json')));
const out = resolve(dir,'trials');
mkdirSync(out);
const records = [];
let calls = 0, last = 0;
function save(file, value) {
  const text = JSON.stringify(value, null, 2) + '\n';
  if (text.includes(key)) throw new Error('Unexpected private data');
  writeFileSync(resolve(out,file),text);
}
async function generate(id, messages, step) {
  if (++calls > 48) throw new Error('Request budget exhausted');
  await wait(Math.max(0,last + 4000 - Date.now()));
  const body = {model, messages, temperature:0, max_tokens:8192, stream:false,
    provider:{only:[provider.toLowerCase()],allow_fallbacks:false}};
  const name = id + '-' + step;
  save(name + '-request.json',body);
  last = Date.now();
  const start = performance.now();
  const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method:'POST', redirect:'error', signal:AbortSignal.timeout(90000),
    headers:{Authorization:'Bearer ' + key, 'Content-Type':'application/json'},
    body:JSON.stringify(body),
  });
  if (!response.ok) {
    if (selective) save(name+'-interrupted.json',{status:response.status,requestMs:Math.round(performance.now()-start)});
    throw new Error('Provider HTTP ' + response.status);
  }
  const value = await response.json();
  const choice = value.choices?.[0];
  const reply = {id:value.id, provider:value.provider, model:value.model, usage:value.usage,
    finish:choice?.finish_reason, content:choice?.message?.content};
  if (real || selective) reply.requestMs = Math.round(performance.now()-start);
  save(name+'-receipt.json',reply);
  if (!value.id || value.model !== model || value.provider !== provider) throw new Error('Unexpected model/provider');
  if (selective) assert.equal(reply.usage?.cost,0);
  return reply;
}
if (selective) {
  const { run } = await import('./selective.mjs');
  await run(real,process.argv[5],generate,save,process.argv[6]==='--named');
} else for (let repetition=1; repetition<=2; repetition++) {
  for (const [index,task] of tasks.entries()) {
    const order = (index + repetition) % 2 ? ['original','lean'] : ['lean','original'];
    for (const arm of order) {
      const id = [task.id,repetition,arm].join('-');
      const row = {id,task:task.id,repetition,arm,reads:[],turns:[],input:0,output:0,total:0,result:'interrupted'};
      records.push(row);
      try {
        row.result = await trial(task, arm, captures, (messages, step) => generate(id,messages,step), row, {labeled:true,instructions:real ? repository.system : undefined});
      } finally {
        save('results.json', records);
        console.log(id, row.result, row.total, 'tokens', row.turns.length, 'generations');
      }
    }
  }
}
