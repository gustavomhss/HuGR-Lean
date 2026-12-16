// Local protocol checks with scripted answers, never scored as model runs.
import assert from 'node:assert/strict';
import { run, namedTasks } from './selective.mjs';
import { repository } from './repository.mjs';
import { tasks } from './trials.mjs';

for (const real of [true,false]) {
  let calls=0;
  const rows=await run(real,process.argv[2],async (id,messages,step)=>{
    const [name,rep,arm]=id.split('-');
    const task=(real ? repository.tasks : tasks).find(t=>t.id===name);
    assert.equal(messages[0].content.includes('{"query"'),arm==='selective');
    assert.equal(messages.length,3+step*2);
    const reply=action=>({id:String(++calls),finish:'stop',content:JSON.stringify(action),
      usage:{prompt_tokens:10,completion_tokens:2,total_tokens:12}});
    if (name==='coverage' && arm==='selective') {
      if (rep==='2') return reply({query:'not-seen',test:'irrelevant'});
      const text=real?'CRLF':'GBP';
      if (!step) return reply({query:task.start,test:text});
      assert.ok(messages.at(-1).content.includes(text));
      if (step===1) return reply({query:task.start,find:text});
      if (step===2) return reply({original:task.start});
      assert.ok(messages.at(-1).content.includes('full original'));
    }
    if (!step && (name==='merge'||name==='regression'||name==='release')) {
      return reply({read:name==='release'?'refunds':task.required[1]});
    }
    return reply(task.expected);
  },()=>{});
  assert.equal(rows.length,24);
  assert.equal(rows.filter(r=>r.result==='correct').length,23);
  assert.equal(rows.find(r=>r.id==='coverage-2-selective').result,'invalid');
  assert.equal(rows.find(r=>r.id==='coverage-1-selective').total,48);
  assert.equal(rows.reduce((n,r)=>n+r.total,0),12*calls);
  console.log(real?'repository':'generated','protocol, containment, name, literal, full recall and accounting OK');
}

const named=await run(true,process.argv[2],async (id, messages, step)=>{
  const [name,rep,arm]=id.split('-');
  const t=namedTasks.find(item=>item.id===name);
  const action=step || arm==='original' || rep==='2' ? t.expected
    : arm==='lean' ? {original:t.start} : {query:t.start,test:t.text};
  return {finish:'stop',content:JSON.stringify(action),usage:{prompt_tokens:10,completion_tokens:2,total_tokens:12}};
},()=>{},true);
assert.equal(named.filter(r=>r.result==='correct').length,16);
assert.equal(named.filter(r=>r.result==='unsupported').length,8);
console.log('Named test score requires seeing the duration');
