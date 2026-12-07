// Replay ONLY the owner-authorized, corrected frozen guarded Git Native/Pack plan.
// Fixture qualification does not dispatch. This isolated campaign accepts the explicit
// owner-authorized lead-review exception, not a claim of independent review.
// One bounded attempt per slot, no retries, fallback, secret logging or tool execution.
import assert from "node:assert/strict";
import { readFile,writeFile,mkdir } from "node:fs/promises";
import { setTimeout as sleep } from "node:timers/promises";
import path from "node:path";
import { sha } from "./codec.mjs";
import { grade,MODEL,question,ORDER,unlabel } from "./git-visible-plan.mjs";
import { restoreGuarded } from "./git-guarded-fetch.mjs";
const PLAN_SHA="e02aa33eb63a2c1fe866acf6ca059b1af678106ffa7bb53bc348477c0733a387";
const ARTIFACT_SHA="6b716903cf999d821214a363692f5ab742ff5e234b0aa82774025dceb9cdb2bb";
import { expected } from "./git-plan.mjs";

const [mode,dir,out,admissionPath,...rest]=process.argv.slice(2);
assert.equal(rest.length,0);
assert.ok(["fixture","live"].includes(mode)&&dir&&out);
const live=mode==="live";
const planRaw=await readFile(path.join(dir,"plan.json"),"utf8"),plan=JSON.parse(planRaw);
assert.equal(sha(planRaw),PLAN_SHA,"only the corrected owner-authorized plan may be used");
assert.equal(plan.schema,"context-wire-git-guarded-matched-plan-1");assert.deepEqual(plan.order,ORDER);
assert.equal(plan.authorization,"REQUIRED_BEFORE_EXTERNAL_DISPATCH");
assert.equal(plan.externalInferenceCalls,0);assert.equal(plan.productionActivation,false);
if(live){
 assert.ok(admissionPath,"owner-authorized live admission receipt required before secret access");
 const a=JSON.parse(await readFile(admissionPath,"utf8"));
 assert.equal(a.schema,"context-wire-git-guarded-live-admission-lead-exception-1");
 assert.equal(a.planSHA256,PLAN_SHA);assert.equal(a.artifactSHA256,ARTIFACT_SHA);
 assert.equal(a.ownerAuthorization,"APPROVED");assert.equal(a.reviewMode,"OWNER_AUTHORIZED_LEAD_REVIEW");assert.equal(a.independentReview,"NOT_PERFORMED");assert.equal(a.leadReview,"PASS");
 assert.equal(a.route,"nvidia-only-free-no-fallback");assert.equal(a.maxAttempts,18);
 assert.equal(a.ownerEvidence,"https://github.com/gustavomhss/HuGR-Lean/pull/214#issuecomment-7495645185");
 assert.equal(a.leadReviewEvidence,"https://github.com/gustavomhss/HuGR-Lean/pull/214#issuecomment-7496289708");
 assert.equal(a.qualifiedRunnerHead,"72c21b65ff64c5ac82d86969222267c221db8bf5");
}else assert.equal(admissionPath,undefined);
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
 assert.ok(b.messages.at(-1).content.startsWith(question(slot.n)));
 assert.ok(b.messages.at(-1).content.includes("Return a single valid JSON array containing those objects (or [] for zero results), with no Markdown fences or prose."));unlabel(b);assert.equal(b.messages.at(-1).role,"user");assert.equal(b.messages.filter(m=>m.role==="tool").length,slot.n-1);assert.equal(slot.truth.length,slot.n-1);
 bodies.set(slot.id,raw);rows.push({id:slot.id,n:slot.n,arm:slot.arm,requestSHA256:slot.sha256,status:"NOT_ATTEMPTED",usage:null,grade:null});
}
for(let i=0;i<ORDER.length;i++){
 const n=ORDER[i],a=plan.slots[i*2],b=plan.slots[i*2+1];
 assert.equal(a.n,n);assert.equal(b.n,n);assert.equal(a.arm,i%2===0?"pack":"native");assert.equal(b.arm,i%2===0?"native":"pack");assert.deepEqual(a.truth,b.truth);
 const native=bodies.get(n+"-native"),packed=bodies.get(n+"-pack");
 assert.equal(restoreGuarded(packed),JSON.stringify(unlabel(JSON.parse(native))));assert.deepEqual(expected(unlabel(JSON.parse(native))),a.truth);
 if(n===1)assert.equal(native,packed);else assert.ok(Buffer.byteLength(packed)<Buffer.byteLength(native));
}
await mkdir(out,{recursive:false});
const save=async()=>writeFile(path.join(out,"ledger.json"),JSON.stringify({planSHA256:sha(planRaw),mode,rows},null,2));
await save();
const key=live?process.env.LEAN_OPENROUTER_NATIVE_TEST_KEY:undefined;
let stopReason=null;
if(live){
 await writeFile(path.join(out,"admission.json"),await readFile(admissionPath));
 try {
 assert.ok(key,"existing CI secret unavailable");
 const r=await fetch("https://openrouter.ai/api/v1/models/"+MODEL+"/endpoints",{redirect:"error",signal:AbortSignal.timeout(45000)});
 assert.equal(r.status,200);
 const raw=await r.text();assert.ok(Buffer.byteLength(raw)<1024*1024);
 await writeFile(path.join(out,"public-endpoints.json"),raw);
 const e=JSON.parse(raw).data.endpoints.filter(x=>x.provider_name==="Nvidia"&&x.tag==="nvidia");
 assert.equal(e.length,1);
 assert.equal(e[0].model_id,MODEL);
 assert.equal(e[0].supports_tool_choice?.none,true);
 for(const f of ["prompt","completion",...(Object.hasOwn(e[0].pricing,"request")?["request"]:[])]){
   const v=e[0].pricing[f];assert.ok((typeof v==="number"||typeof v==="string"&&v.trim()!=="")&&Number.isFinite(Number(v))&&Number(v)===0,"nonzero or unknown route price");
 }
 } catch(e){stopReason="preflight_failure";await writeFile(path.join(out,"preflight-stop.json"),JSON.stringify({errorType:e?.name??"Error",dispatches:0})+"\n");}
}
const responseIds=new Set();
const fault=live?undefined:process.env.HUGR_MATCHED_FIXTURE_FAULT;
assert.ok(fault===undefined||["wrong-provider","duplicate-id","missing-usage","bad-contract"].includes(fault));
for(let i=0;stopReason===null&&i<plan.slots.length;i++){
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
     status=200;const fixture={id:"fixture-"+slot.id,model:MODEL,provider:"Nvidia",choices:[{finish_reason:"stop",message:{content:JSON.stringify(slot.truth)}}],usage:{prompt_tokens:1000,completion_tokens:100,total_tokens:1100,cost:0}};
     if(i===1){if(fault==="wrong-provider")fixture.provider="Unexpected";if(fault==="duplicate-id")fixture.id="fixture-"+plan.slots[0].id;if(fault==="missing-usage")delete fixture.usage;if(fault==="bad-contract")fixture.choices[0].message.content="```json\n"+JSON.stringify(slot.truth)+"\n```";}
     raw=JSON.stringify(fixture);
   }
   row.httpStatus=status;row.responseSHA256=sha(raw);row.elapsedMs=Date.now()-begin;
   await writeFile(path.join(out,slot.id+"-response.json"),raw,{flag:"wx"});
   assert.equal(status,200);const j=JSON.parse(raw);if(j.error){row.providerErrorCode=Number.isInteger(j.error.code)?j.error.code:null;row.providerTimeout=j.error.metadata?.error_type==="timeout";}assert.ok(!j.error);
   assert.equal(j.model,MODEL);assert.equal(j.provider,"Nvidia");assert.ok(typeof j.id==="string"&&j.id&&!responseIds.has(j.id));responseIds.add(j.id);row.responseID=j.id;
   const u=j.usage;assert.ok(u&&[u.prompt_tokens,u.completion_tokens,u.total_tokens].every(x=>Number.isSafeInteger(x)&&x>=0));assert.equal(u.total_tokens,u.prompt_tokens+u.completion_tokens);
   row.usage={input:u.prompt_tokens,output:u.completion_tokens,total:u.total_tokens,reportedCost:typeof u.cost==="number"&&Number.isFinite(u.cost)?u.cost:null};
   assert.ok(row.usage.reportedCost===null||row.usage.reportedCost===0,"unexpected nonzero reported cost");
   const c=j.choices;assert.ok(Array.isArray(c)&&c.length===1);
   assert.equal(c[0].finish_reason,"stop");assert.equal(typeof c[0].message?.content,"string");assert.ok(c[0].message.content.trim().length>0);assert.ok(!c[0].message.tool_calls?.length&&!c[0].message.refusal);
   row.grade=grade(c[0].message.content,slot.truth);row.status="COMPLETE";
 } catch(e){
   row.status="STOP";row.elapsedMs=Date.now()-begin;
   // Never include response body, URLs with credentials, or secret values in error log.
   row.errorType=e?.name??"Error";stopReason="transport_or_receipt_or_completion_failure";await save();break;
 }
 await save();
 console.log(JSON.stringify({slot:row.id,status:row.status,usage:row.usage,semanticPass:row.grade?.semanticPass??null}));
 if(live&&i+1<plan.slots.length)await sleep(10000);
}
const complete=rows.every(r=>r.status==="COMPLETE");
const totals={};for(const arm of ["native","pack"]){
 const r=rows.filter(x=>x.arm===arm),known=r.filter(x=>x.usage);
 totals[arm]={planned:r.length,completed:r.filter(x=>x.status==="COMPLETE").length,knownReceipts:known.length,input:known.reduce((s,x)=>s+x.usage.input,0),output:known.reduce((s,x)=>s+x.usage.output,0),total:known.reduce((s,x)=>s+x.usage.total,0),factsCorrect:r.reduce((s,x)=>s+(x.grade?.correct??0),0),factsEvaluated:r.reduce((s,x)=>s+(x.grade?.total??0),0),factsPlanned:plan.slots.filter(x=>x.arm===arm).reduce((s,x)=>s+x.truth.length*4,0),semanticPasses:r.filter(x=>x.grade?.semanticPass&&x.grade?.format).length,strictJSONPasses:r.filter(x=>x.grade?.format).length};
}
const reduction=complete&&totals.native.total>0?100*(1-totals.pack.total/totals.native.total):null;
const integrity=complete?totals.pack.semanticPasses===9&&totals.pack.factsCorrect===totals.pack.factsPlanned&&totals.pack.semanticPasses>=totals.native.semanticPasses:null;
const result={schema:"context-wire-git-guarded-matched-replay-result-1",planSHA256:PLAN_SHA,mode,complete,stopReason,attempts:rows.filter(x=>x.status!=="NOT_ATTEMPTED").length,totals,completeReductionPercent:live?reduction:null,deterministicContractPass:live?integrity:null,minimum40Candidate:live&&complete?integrity&&reduction>=40:null,target70Candidate:live&&complete?integrity&&reduction>=70:null,semanticAcceptance:null,reviewMode:live?"OWNER_AUTHORIZED_LEAD_REVIEW":null,independentReview:"NOT_PERFORMED",postExecutionLeadReviewRequired:true,productionActivation:false,fixtureCountersNotProviderUsage:!live};
await writeFile(path.join(out,"result.json"),JSON.stringify(result,null,2)+"\n");console.log(JSON.stringify(result));
if(!complete)process.exitCode=1;
