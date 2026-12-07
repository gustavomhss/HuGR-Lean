// One bounded fresh replay per frozen slot. No retry, fallback, secret logging or tool execution.
import assert from "node:assert/strict";
import { readFile,writeFile,mkdir } from "node:fs/promises";
import { setTimeout as sleep } from "node:timers/promises";
import path from "node:path";
import { sha } from "./codec.mjs";
import { restoreWire } from "./restore.mjs";
import { grade,MODEL,QUESTION } from "./git-plan.mjs";

const [mode,dir,out]=process.argv.slice(2);
assert.ok(["fixture","live"].includes(mode)&&dir&&out);
const live=mode==="live";
const planRaw=await readFile(path.join(dir,"plan.json"),"utf8"),plan=JSON.parse(planRaw);
assert.equal(plan.schema,"context-wire-git-replay-plan-1");
assert.equal(plan.model,MODEL);assert.equal(plan.maxAttempts,18);assert.equal(plan.slots.length,18);
const rows=[], bodies=new Map(), ids=new Set();
for(const slot of plan.slots){
 assert.ok(!ids.has(slot.id));ids.add(slot.id);
 assert.equal(slot.file,slot.id+".json");assert.equal(slot.id,slot.n+"-"+slot.arm);
 const raw=await readFile(path.join(dir,slot.file),"utf8");
 assert.equal(sha(raw),slot.sha256);assert.equal(Buffer.byteLength(raw),slot.bytes);
 const b=JSON.parse(raw);
 assert.deepEqual(Object.keys(b).sort(),["max_tokens","messages","model","provider","reasoning","stream","temperature","tool_choice","tools","usage"]);
 assert.equal(b.model,MODEL);assert.deepEqual(b.provider,{only:["nvidia"],allow_fallbacks:false});assert.equal(b.stream,false);
 assert.equal(b.temperature,0);assert.equal(b.max_tokens,2048);assert.equal(b.tool_choice,"none");assert.deepEqual(b.reasoning,{enabled:false});assert.deepEqual(b.usage,{include:true});
 assert.equal(b.messages.at(-1).content,QUESTION);assert.equal(b.messages.at(-1).role,"user");assert.equal(b.messages.filter(m=>m.role==="tool").length,slot.n-1);assert.equal(slot.truth.length,slot.n-1);
 bodies.set(slot.id,raw);rows.push({id:slot.id,n:slot.n,arm:slot.arm,requestSHA256:slot.sha256,status:"NOT_ATTEMPTED",usage:null,grade:null});
}
for(let n=1;n<=9;n++){
 const a=plan.slots[(n-1)*2],b=plan.slots[(n-1)*2+1];
 assert.equal(a.n,n);assert.equal(b.n,n);assert.equal(a.arm,n%2?"native":"pack");assert.equal(b.arm,n%2?"pack":"native");assert.deepEqual(a.truth,b.truth);
 assert.equal(restoreWire(bodies.get(n+"-pack")),bodies.get(n+"-native"));
}
await mkdir(out,{recursive:false});
const save=async()=>writeFile(path.join(out,"ledger.json"),JSON.stringify({planSHA256:sha(planRaw),mode,rows},null,2));
await save();
const key=live?process.env.LEAN_OPENROUTER_NATIVE_TEST_KEY:undefined;
let stopReason=null;
if(live){
 assert.ok(key,"existing CI secret unavailable");
 const r=await fetch("https://openrouter.ai/api/v1/models/"+MODEL+"/endpoints",{redirect:"error",signal:AbortSignal.timeout(45000)});
 assert.equal(r.status,200);
 const raw=await r.text();assert.ok(Buffer.byteLength(raw)<1024*1024);
 await writeFile(path.join(out,"public-endpoints.json"),raw);
 const e=JSON.parse(raw).data.endpoints.filter(x=>x.provider_name==="Nvidia"&&x.tag==="nvidia");
 assert.equal(e.length,1);
 for(const f of ["prompt","completion",...(Object.hasOwn(e[0].pricing,"request")?["request"]:[])]){
   const v=e[0].pricing[f];assert.ok((typeof v==="number"||typeof v==="string"&&v.trim()!=="")&&Number.isFinite(Number(v))&&Number(v)===0,"nonzero or unknown route price");
 }
}
const responseIds=new Set();
for(let i=0;i<plan.slots.length;i++){
 const slot=plan.slots[i],row=rows[i];
 row.status="DISPATCHED";await save();
 const begin=Date.now();
 try {
   let raw,status;
   if(live){
     const r=await fetch("https://openrouter.ai/api/v1/chat/completions",{method:"POST",redirect:"error",headers:{authorization:"Bearer "+key,"content-type":"application/json",accept:"application/json"},body:bodies.get(slot.id),signal:AbortSignal.timeout(240000)});
     status=r.status;
     const chunks=[];let count=0;
     for await(const chunk of r.body){count+=chunk.length;assert.ok(count<=4*1024*1024,"response bound");chunks.push(Buffer.from(chunk));}
     raw=Buffer.concat(chunks).toString("utf8");
   }else{
     status=200;raw=JSON.stringify({id:"fixture-"+slot.id,model:MODEL,provider:"Nvidia",choices:[{finish_reason:"stop",message:{content:JSON.stringify(slot.truth)}}],usage:{prompt_tokens:1000,completion_tokens:100,total_tokens:1100,cost:0}});
   }
   row.httpStatus=status;row.responseSHA256=sha(raw);row.elapsedMs=Date.now()-begin;
   await writeFile(path.join(out,slot.id+"-response.json"),raw,{flag:"wx"});
   assert.equal(status,200);const j=JSON.parse(raw);assert.ok(!j.error);
   assert.equal(j.model,MODEL);assert.equal(j.provider,"Nvidia");assert.ok(typeof j.id==="string"&&j.id&&!responseIds.has(j.id));responseIds.add(j.id);row.responseID=j.id;
   const u=j.usage;assert.ok(u&&[u.prompt_tokens,u.completion_tokens,u.total_tokens].every(x=>Number.isSafeInteger(x)&&x>=0));assert.equal(u.total_tokens,u.prompt_tokens+u.completion_tokens);
   row.usage={input:u.prompt_tokens,output:u.completion_tokens,total:u.total_tokens,reportedCost:typeof u.cost==="number"&&Number.isFinite(u.cost)?u.cost:null};
   assert.ok(row.usage.reportedCost===null||row.usage.reportedCost===0,"unexpected nonzero reported cost");
   const c=j.choices;assert.ok(Array.isArray(c)&&c.length===1);
   assert.equal(c[0].finish_reason,"stop");assert.equal(typeof c[0].message?.content,"string");assert.ok(!c[0].message.tool_calls?.length);
   row.grade=grade(c[0].message.content,slot.truth);row.status="COMPLETE";
 } catch(e){
   row.status="STOP";row.elapsedMs=Date.now()-begin;
   // Never include response body, URLs with credentials, or secret values in error log.
   row.errorType=e?.name??"Error";stopReason="transport_or_receipt_or_completion_failure";await save();break;
 }
 await save();
 if(live&&i+1<plan.slots.length)await sleep(10000);
}
const complete=rows.every(r=>r.status==="COMPLETE");
const totals={};for(const arm of ["native","pack"]){
 const r=rows.filter(x=>x.arm===arm),known=r.filter(x=>x.usage);
 totals[arm]={planned:r.length,completed:r.filter(x=>x.status==="COMPLETE").length,knownReceipts:known.length,input:known.reduce((s,x)=>s+x.usage.input,0),output:known.reduce((s,x)=>s+x.usage.output,0),total:known.reduce((s,x)=>s+x.usage.total,0),factsCorrect:r.reduce((s,x)=>s+(x.grade?.correct??0),0),factsEvaluated:r.reduce((s,x)=>s+(x.grade?.total??0),0),factsPlanned:plan.slots.filter(x=>x.arm===arm).reduce((s,x)=>s+x.truth.length*4,0),semanticPasses:r.filter(x=>x.grade?.semanticPass).length,strictJSONPasses:r.filter(x=>x.grade?.format).length};
}
const reduction=complete&&totals.native.total>0?100*(1-totals.pack.total/totals.native.total):null;
const integrity=complete?totals.pack.semanticPasses===9&&totals.pack.factsCorrect===totals.pack.factsPlanned&&totals.pack.semanticPasses>=totals.native.semanticPasses:null;
const result={schema:"context-wire-git-replay-result-1",mode,complete,stopReason,attempts:rows.filter(x=>x.status!=="NOT_ATTEMPTED").length,totals,completeReductionPercent:live?reduction:null,semanticAcceptance:live?integrity:null,minimum40:live&&complete?integrity&&reduction>=40:null,target70:live&&complete?integrity&&reduction>=70:null,productionActivation:false,fixtureCountersNotProviderUsage:!live};
await writeFile(path.join(out,"result.json"),JSON.stringify(result,null,2)+"\n");console.log(JSON.stringify(result));
if(!complete)process.exitCode=1;
