// One-shot GraphQL direct-display task-cycle, owner-authorized synthetic data only.
// The only external payload is one exact, frozen synthetic GraphQL schema prompt per request.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {readFileSync,writeFileSync,mkdirSync} from "node:fs";
import {join,resolve} from "node:path";
import {setTimeout as sleep} from "node:timers/promises";
const MODEL="nvidia/nemotron-3-ultra-550b-a55b:free",PROVIDER="nvidia";
const URL="https://openrouter.ai/api/v1/chat/completions";
const SCHEMA="hugr-lean/dominance/w05-graphql-direct-taskcycle/3";
const MAX_OUTPUT=16384,REASONING={effort:"low",exclude:true},MAX_PRICE={prompt:0,completion:0},BUDGET=0,WORKERS=4;
const [packetArg,outArg,phase,mode]=process.argv.slice(2);
assert.ok(packetArg&&outArg);assert.ok(phase==="initial"||phase==="repair");assert.ok(mode===undefined||mode==="--validate-only");
const packet=resolve(packetArg),out=resolve(outArg);
const sha=b=>createHash("sha256").update(b).digest("hex");
const dump=(file,o)=>writeFileSync(join(out,file),JSON.stringify(o,null,2)+"\n");
const manifest=JSON.parse(readFileSync(join(packet,"manifest.json"),"utf8"));
assert.equal(manifest.schema,SCHEMA);assert.equal(manifest.trial,"w05-graphql-direct-taskcycle-v3");
if(phase==="initial"){assert.equal(manifest.tasks.length,16);assert.equal(manifest.phase,undefined);}
else{assert.equal(manifest.phase,"repair");assert.ok(manifest.tasks.length<=16);}
assert.equal(new Set(manifest.tasks.map(t=>t.task_id)).size,manifest.tasks.length);
const tasks=manifest.tasks.map(t=>{
 assert.match(t.task_id,/^[a-f0-9]{24}$/u);assert.equal(t.file,"prompts/"+t.task_id+".json");
 const raw=readFileSync(join(packet,t.file));
 assert.equal(sha(raw),t.prompt_sha256);
 const content=new TextDecoder("utf-8",{fatal:true,ignoreBOM:true}).decode(raw);
 assert.ok(Buffer.from(content,"utf8").equals(raw));assert.ok(raw.length<=1024*1024);
 const o=JSON.parse(content);assert.equal(o.task_id,t.task_id);
 const keys=["task_id","instruction","questions","stdout","stderr","exit_code"];
 if(phase==="repair")keys.push("previous_answer","diagnostic");
 assert.deepEqual(Object.keys(o).sort(),keys.sort());
 if(phase==="repair"){
  assert.equal(typeof o.previous_answer,"string");assert.ok(o.previous_answer.length>0&&o.previous_answer.length<=65536);
  assert.equal(typeof o.diagnostic,"string");assert.ok(o.diagnostic.length<=256);
 }
 assert.equal(typeof o.instruction,"string");assert.ok(Array.isArray(o.questions)&&o.questions.length===1&&o.questions.every(x=>typeof x==="string"));
 assert.equal(typeof o.stdout,"string");assert.equal(typeof o.stderr,"string");assert.equal(o.exit_code,0);assert.equal(o.stderr,"");
 // Freeze precisely the prompt artifact. No arm labels, answer key, repo files,
 // extra system messages, tool definitions, or private expected answers enter requests.
 // Only the repair packet includes the same task's own previous response.
 const payload={model:MODEL,messages:[{role:"user",content}],temperature:0,max_tokens:MAX_OUTPUT,stream:false,reasoning:REASONING,
   provider:{only:[PROVIDER],order:[PROVIDER],allow_fallbacks:false,require_parameters:true,data_collection:"allow",max_price:MAX_PRICE},
   usage:{include:true}};
 const body=JSON.stringify(payload);
 // Conservative admission estimate, not a tokenizer guarantee or provider invoice.
 const reserve=((raw.length+1024)*MAX_PRICE.prompt+MAX_OUTPUT*MAX_PRICE.completion)/1e6;
 return {id:t.task_id,promptSha:t.prompt_sha256,body,bodySha:sha(body),reserve};
});
const planned=tasks.reduce((a,t)=>a+t.reserve,0);
mkdirSync(out,{recursive:true});mkdirSync(join(out,"responses"),{recursive:true});mkdirSync(join(out,"provider"),{recursive:true});
dump("preflight.json",{schema:"hugr-lean/dominance/w05-graphql-taskcycle-provider-preflight/1",model:MODEL,provider:PROVIDER,
 manifestSha:sha(readFileSync(join(packet,"manifest.json"))),tasks:tasks.map(t=>({id:t.id,promptSha:t.promptSha,bodySha:t.bodySha,reserve:t.reserve})),
 maxOutputTokens:MAX_OUTPUT,maxPricePerMillion:MAX_PRICE,estimatedReserveUsd:planned,operationalBudgetUsd:BUDGET,
 fallback:false,workers:WORKERS,phase,reasoningRequested:REASONING,trial:"w05-graphql-direct-taskcycle-v3",dataCollection:"allow",syntheticOnly:true,minStartIntervalMs:3300});
console.log(JSON.stringify({preflight:"VALIDATED",phase,tasks:tasks.length,model:MODEL,provider:PROVIDER,estimatedReserveUsd:planned,budgetUsd:BUDGET}));
if(planned>BUDGET)throw Error("Preflight reserve exceeds operational budget; no provider requests permitted");
if(mode==="--validate-only")process.exit(0);
const apiKey=process.env.OPENROUTER_API_KEY;
const records=tasks.map(t=>({id:t.id,promptSha:t.promptSha,bodySha:t.bodySha,state:"NOT_SUBMITTED",usage:null}));
let stopReason=apiKey||tasks.length===0?"":"MISSING_CONFIGURED_OPENROUTER_API_KEY",next=0,spent=0,reserved=0,unknownCost=0,submitted=0;
let quota=null;
const finiteNumber=x=>typeof x==="number"&&Number.isFinite(x)&&x>=0;
const count=x=>Number.isSafeInteger(x)&&x>=0;
function verifiedUsage(u){
 return u&&count(u.prompt_tokens)&&count(u.completion_tokens)&&count(u.total_tokens)&&
   u.total_tokens===u.prompt_tokens+u.completion_tokens&&finiteNumber(u.cost)?u:null;
}
function stop(reason){if(!stopReason)stopReason=reason;}
function checkpoint(){
 dump("evaluation.json",{schema:"hugr-lean/dominance/w05-graphql-taskcycle-provider/1",candidate:process.env.GITHUB_SHA,
  model:MODEL,provider:PROVIDER,phase,manifestSha:sha(readFileSync(join(packet,"manifest.json"))),maxOutputTokens:MAX_OUTPUT,
  maxPricePerMillion:MAX_PRICE,operationalBudgetUsd:BUDGET,estimatedReserveUsd:planned,submitted,
  knownCostUsd:spent,unknownCostRequests:unknownCost,stopReason:stopReason||null,quota,dataCollection:"allow",reasoningRequested:REASONING,trial:"w05-graphql-direct-taskcycle-v3",records});
}
async function checkQuota(){
 try{
  // Query only the user's current free-request allowance. Never retain the raw
  // key metadata response, labels, account identifiers, balances or headers.
  const response=await fetch("https://openrouter.ai/api/v1/key",{
   method:"GET",redirect:"error",signal:AbortSignal.timeout(15000),
   headers:{Authorization:"Bearer "+apiKey}});
  if(!response.ok){stop("QUOTA_CHECK_HTTP_"+response.status);return;}
  const data=(await response.json())?.data?.free_model_daily_requests;
  if(!data||!count(data.used)||!count(data.limit)||!count(data.remaining)){
   stop("QUOTA_RECEIPT_UNAVAILABLE");return;
  }
  quota={used:data.used,limit:data.limit,remaining:data.remaining};
  console.log(JSON.stringify({quota}));
  if(quota.remaining<(phase==="initial"?32:tasks.length))stop("INSUFFICIENT_DAILY_FREE_QUOTA");
 }catch{stop("QUOTA_CHECK_FAILED");}
}
let gate=Promise.resolve(),nextStart=0;
async function pace(){
 const slot=gate.then(async()=>{
  if(stopReason)return false;
  await sleep(Math.max(0,nextStart-performance.now()));
  if(stopReason)return false;
  nextStart=performance.now()+3300;
  return true;
 });
 gate=slot.then(()=>{});
 return slot;
}
async function request(i){
 const t=tasks[i],r=records[i];
 if(!await pace()||stopReason)return;
 assert.equal(r.state,"NOT_SUBMITTED");
 assert.ok(quota&&submitted<tasks.length&&submitted<quota.remaining);
 if(spent+reserved+t.reserve>BUDGET){stop("OPERATIONAL_BUDGET_RESERVE");return;}
 reserved+=t.reserve;submitted++;r.state="SUBMITTED";checkpoint();
 const start=performance.now();
 try{
  // Single fetch per slot, no redirects, no retries, no fallback, no SDK.
  const response=await fetch(URL,{method:"POST",redirect:"error",signal:AbortSignal.timeout(300000),
    headers:{"Authorization":"Bearer "+apiKey,"Content-Type":"application/json"},body:t.body});
  const raw=Buffer.from(await response.arrayBuffer());
  r.httpStatus=response.status;r.responseSha=sha(raw);r.responseBytes=raw.length;
  // Archive provider response, never request headers or credentials.
  writeFileSync(join(out,"provider",t.id+".body"),raw);
  let value;
  try{value=JSON.parse(raw.toString("utf8"));}catch{r.state="INVALID_PROVIDER_BODY";stop("INVALID_PROVIDER_BODY");return;}
  const u=verifiedUsage(value?.usage);if(u){r.usage=u;spent+=u.cost;if(u.cost!==0)stop("NONZERO_PROVIDER_COST");}
  r.generationId=typeof value?.id==="string"?value.id:null;
  r.reportedModel=typeof value?.model==="string"?value.model:null;
  r.reportedProvider=typeof value?.provider==="string"?value.provider:null;
  if(!response.ok||value?.error){r.state="PROVIDER_ERROR";stop("PROVIDER_ERROR_"+response.status);return;}
  if(r.reportedModel!==MODEL||r.reportedProvider?.toLowerCase()!==PROVIDER){
   r.state="IDENTITY_MISMATCH";stop("MODEL_OR_PROVIDER_IDENTITY_MISMATCH");return;
  }
  if(!u){r.state="MISSING_USAGE";stop("MISSING_USAGE_RECEIPT");return;}
  if(u.completion_tokens>MAX_OUTPUT){r.state="OUTPUT_LIMIT_MISMATCH";stop("OUTPUT_LIMIT_MISMATCH");return;}
  if(spent>BUDGET){r.state="BUDGET_EXCEEDED";stop("OBSERVED_BUDGET_EXCEEDED");return;}
  if(!Array.isArray(value.choices)||value.choices.length!==1){
   r.state="INVALID_CHOICE";stop("INVALID_CHOICE");return;
  }
  const choice=value.choices[0];r.finishReason=choice.finish_reason??null;
  const answer=choice.message?.content;
  if(r.finishReason!=="stop"){r.state="INCOMPLETE_FINISH";stop("INCOMPLETE_FINISH");return;}
  if(typeof answer==="string"&&answer.length>65536){r.state="ANSWER_BOUND_EXCEEDED";stop("ANSWER_BOUND_EXCEEDED");return;}
  if(typeof answer==="string"&&answer.length>0){
   const b=Buffer.from(answer,"utf8");writeFileSync(join(out,"responses",t.id+".json"),b);
   r.answerSha=sha(b);r.state="ANSWER_RECEIVED";
  }else{r.state="NO_TEXT_ANSWER";stop("NO_TEXT_ANSWER");}
 }catch(e){
  r.state="TRANSPORT_ERROR";
  // Avoid recording exception messages that might include headers or secrets.
  r.errorType=e instanceof Error?e.name:"UnknownError";stop("TRANSPORT_ERROR");
 }finally{
  r.elapsedMs=performance.now()-start;reserved-=t.reserve;
  if(r.usage===null){unknownCost++;stop("UNKNOWN_COST");}
  checkpoint();
  console.log(JSON.stringify({submitted,task:t.id,state:r.state,finishReason:r.finishReason??null,knownCostUsd:spent,stopReason:stopReason||null}));
 }
}
try{
 checkpoint();
 if(tasks.length&&!stopReason)await checkQuota();
 checkpoint();
 // The first frozen slot also acts as admission, not a separate paid probe.
 if(tasks.length&&!stopReason){next=1;await request(0);}
 async function worker(){while(!stopReason&&next<tasks.length){const i=next++;await request(i);}}
 if(!stopReason)await Promise.all(Array.from({length:WORKERS},()=>worker()));
}finally{
 checkpoint();
 console.log(JSON.stringify({phase,planned:tasks.length,submitted,answers:records.filter(x=>x.state==="ANSWER_RECEIVED").length,
  knownCostUsd:spent,unknownCostRequests:unknownCost,stopReason:stopReason||null}));
 if(stopReason||submitted!==tasks.length||records.some(r=>r.state!=="ANSWER_RECEIVED"||r.usage===null))process.exitCode=1;
}
