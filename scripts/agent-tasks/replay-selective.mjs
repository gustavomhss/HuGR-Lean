// Verify the 0.15.0 package separately before executing it. No provider calls.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { run } from './selective.mjs';

const base=fileURLToPath(new URL('../../docs/benchmark/agent-tasks/selective/',import.meta.url));
const [cli,cohort,artifact]=process.argv.slice(2);
assert.ok(cli && ['repository','generated','named'].includes(cohort));
const real=cohort!=='generated';
const path=resolve(base,cohort+'.json');
const read=file=>JSON.parse(readFileSync(file,'utf8'));
const source=file=>resolve(artifact,'trials',file+'.json');
const evidence=artifact ? {receipts:read(source('filter-receipts')),calls:{}} : read(path);
const fixture=read(resolve(base,'..',real?'repository':'','captures.json'));
if (artifact) assert.deepEqual(read(resolve(artifact,'captures.json')),fixture);
const ids=new Set();
const seen=new Set();

const rows=await run(real,cli,async (id,messages,step)=>{
  const key=id+'-'+step;
  const body={model:'nvidia/nemotron-3-ultra-550b-a55b:free',messages,temperature:0,max_tokens:8192,stream:false,
    provider:{only:['nvidia'],allow_fallbacks:false}};
  const serialized=JSON.stringify(body,null,2)+'\n';
  const hash=createHash('sha256').update(serialized).digest('hex');
  if (artifact) {
    assert.equal(readFileSync(source(key+'-request'),'utf8'),serialized);
    evidence.calls[key]={requestSha256:hash,...read(source(key+'-receipt'))};
  }
  const r=evidence.calls[key];
  assert.equal(r.requestSha256,hash,key);
  assert.equal(r.provider,'Nvidia');
  assert.equal(r.model,body.model);
  assert.equal(r.usage.cost,0);
  assert.ok(Number.isSafeInteger(r.requestMs) && r.requestMs>=0);
  assert.ok(r.id && !ids.has(r.id) && !seen.has(key));
  ids.add(r.id);
  seen.add(key);
  return r;
},(file,live)=>{
  if (file!=='filter-receipts.json') return;
  assert.deepEqual(Object.keys(live),Object.keys(evidence.receipts));
  for (const [name,{id,line}] of Object.entries(evidence.receipts)) {
    assert.match(id,/^[a-f0-9]{32}$/);
    assert.equal(line,live[name].line.replaceAll(live[name].id,id));
  }
},cohort==='named');
assert.equal(rows.length,24);
assert.ok(seen.size<=48 && seen.size===Object.keys(evidence.calls).length);
if (artifact) {
  assert.deepEqual(rows,read(source('results')));
  assert.equal(readdirSync(resolve(artifact,'trials')).length,seen.size*2+2);
  writeFileSync(path,JSON.stringify(evidence,null,2)+'\n',{flag:'wx'});
}
const matched=rows.filter(row=>rows.every(r=>r.task!==row.task || r.repetition!==row.repetition || r.result==='correct'));
for (const task of ['all','joint',...new Set(rows.map(r=>r.task))]) {
  for (const arm of ['original','lean','selective']) {
    const selected=(task==='joint'?matched:rows).filter(r=>r.arm===arm && (['all','joint'].includes(task) || r.task===task));
    const sum=fn=>selected.reduce((n,r)=>n+fn(r),0);
    console.log(JSON.stringify({cohort,task,arm,attempts:selected.length,correct:sum(r=>Number(r.result==='correct')),
      incomplete:sum(r=>Number(r.result==='incomplete')),input:sum(r=>r.input),output:sum(r=>r.output),total:sum(r=>r.total),
      calls:sum(r=>r.turns.length),originals:sum(r=>r.reads.filter(x=>x.original).length),
      queries:sum(r=>r.reads.filter(x=>x.query).length),
      requestMs:sum(r=>r.turns.reduce((ms,_,i)=>ms+evidence.calls[r.id+'-'+i].requestMs,0))}));
  }
}
