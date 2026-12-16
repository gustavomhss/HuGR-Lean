// Frozen public reports only. Job names address the exact receipt in the harness.
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { repository } from './repository.mjs';
import { system, tasks, trial } from './trials.mjs';

const queryHelp = `
For a summary you have seen, you can also request selected lines of its original.
Use {"query":"job","test":"text"} for test names or {"query":"job","find":"text"} for any lines.
Replace job and text. Matching is case-sensitive and literal, with zero context.
Results can be truncated. A query counts as one read. Full originals remain available.`;
const sha = text => createHash('sha256').update(text).digest('hex');
const fixture = real => new URL('../../docs/benchmark/agent-tasks/' +
  (real ? 'repository/' : '') + 'captures.json', import.meta.url);

// Exploratory follow-up. The answer key never enters model inputs.
export const namedTasks = [
  ['firstcore','core','source slices preserve',1.326061],
  ['lastcore','core','strictly smaller SGR baseline',0.198047],
  ['firstboundaries','boundaries','literal invocations keep',1.70132],
  ['lastboundaries','boundaries','generator scans only',2.002978]
].map(([id,start,text,ms])=>({
  id,start,required:[start],text,
  question:'How long did the passing test containing "'+text+'" in the '+start+' job take? Give the exact duration as {"ms":number} in milliseconds.',
  expected:{ms}
}));

export async function run(real, cli, send, save, named=false) {
  assert.ok(!named || real);
  const home = mkdtempSync(join(tmpdir(),'lean-study-'));
  const invoke = (args,input) => {
    const child = execFileSync(process.execPath,[resolve(cli), ...args],{
      input, cwd:home, env:{HOME:home}, encoding:'utf8', timeout:30000, stdio:['pipe','pipe','pipe']
    });
    return child;
  };
  try {
    assert.equal(invoke(['--version']).trim(),'0.15.0');
    const {captures} = JSON.parse(readFileSync(fixture(real)));
    const receipts = new Map();
    for (const [name,c] of Object.entries(captures)) {
      assert.equal(sha(c.original),c.originalSha256);
      assert.equal(sha(c.lean),c.leanSha256);
      const args=['filter','--receipt','--command',c.command,'--exit-code',String(c.status),'--complete'];
      const result=spawnSync(process.execPath,[resolve(cli),...args],{
        input:c.original, cwd:home, env:{HOME:home}, encoding:'utf8', timeout:30000
      });
      assert.equal(result.status,0);
      assert.equal(result.stdout,c.lean);
      if (c.status !== 0) {
        assert.equal(result.stdout,c.original);
        assert.equal(result.stderr,'');
        continue;
      }
      const {id}=JSON.parse(result.stderr);
      assert.ok(typeof id==='string' && id.length>0);
      assert.equal(invoke(['recall',id]),c.original);
      receipts.set(name,{id,line:result.stderr});
    }
    save('filter-receipts.json',Object.fromEntries(receipts));
    function lookup(action) {
      const receipt=receipts.get(action.query);
      const mode=Object.hasOwn(action,'test') ? 'test' : 'find';
      const value=action[mode];
      if (!receipt || Object.keys(action).length!==2 || !Object.hasOwn(action,mode) ||
        typeof value!=='string' || !value.trim() || /[\0\r\n]/.test(value) || Buffer.byteLength(value)>256) return;
      const text=invoke(['recall',receipt.id,'--'+mode,value,'--context','0']);
      const reply=JSON.parse(text);
      const lines=captures[action.query].original.split(/(?<=\n)/);
      for (const r of reply.ranges) assert.equal(r.text,lines.slice(r.startLine-1,r.endLine).join(''));
      return text;
    }
    if (named) for (const task of namedTasks) {
      const lines=captures[task.start].original.split('\n').filter(line=>line.includes(task.text));
      assert.equal(lines.length,1);
      assert.ok(lines[0].endsWith('('+task.expected.ms+'ms)'));
    }
    const records=[];
    for (let repetition=1;repetition<=2;repetition++) {
      for (const [index,task] of (named ? namedTasks : real ? repository.tasks : tasks).entries()) {
        const order=index%2 ? ['lean','original'] : ['original','lean'];
        order.splice(index%3,0,'selective');
        if (repetition===2) order.reverse();
        for (const arm of order) {
          const id=[task.id,repetition,arm].join('-');
          const row={id,task:task.id,repetition,arm,reads:[],turns:[],input:0,output:0,total:0,result:'interrupted'};
          records.push(row);
          const queries=arm==='selective';
          try {
            let witnessed=false;
            const generate=(messages,step)=>{
              if (named && messages.slice(2).some(m=>m.role==='user' &&
                m.content.includes(task.text) && m.content.includes('('+task.expected.ms+'ms)'))) witnessed=true;
              return send(id,messages,step);
            };
            row.result=await trial(task,queries ? 'lean' : arm,captures,
              generate,row,{
                labeled:true,instructions:(real ? repository.system : system)+(queries ? queryHelp : ''),
                lookup:queries ? lookup : undefined
              });
            if (named && row.result==='correct' && !witnessed) row.result='unsupported';
          } finally {
            save('results.json', records);
          }
        }
      }
    }
    for (const [job,{id}] of receipts) assert.equal(invoke(['recall',id]),captures[job].original);
    return records;
  } finally {
    rmSync(home,{recursive:true,force:true});
  }
}
