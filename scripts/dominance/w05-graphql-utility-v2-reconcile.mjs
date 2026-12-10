// Offline strict evaluation of frozen schema-intent prompts. All slots retained.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {createRequire} from "node:module";
import {readFileSync,writeFileSync,mkdirSync,existsSync} from "node:fs";
import {join,resolve} from "node:path";
import {parseJson} from "../../dist/core/structured-json.js";
import {grade,normalize} from "./w05-graphql-utility-v2-grade.mjs";
import {facts} from "./w05-graphql-utility-v2-tasks.mjs";
const [packetArg,keyArg,evidenceArg,providerArg,outArg,depsArg]=process.argv.slice(2);
assert.ok(packetArg&&keyArg&&evidenceArg&&providerArg&&outArg&&depsArg);
const [packet,keyDir,evidence,provider,out,deps]=[packetArg,keyArg,evidenceArg,providerArg,outArg,depsArg].map(x=>resolve(x));
mkdirSync(out,{recursive:true});
const g=createRequire(join(deps,"package.json"))("graphql");assert.equal(g.version,"16.11.0");
const TRIAL="w05-graphql-sdl-intent-v2",SCHEMA="hugr-lean/dominance/w05-graphql-sdl-intent/2";
const MODEL="nvidia/nemotron-3-ultra-550b-a55b:free",PIN="75aedb1eff6606aff9e9b6396d92ed5c40c29947";
const sha=b=>createHash("sha256").update(b).digest("hex");
const exact=b=>{const s=new TextDecoder("utf-8",{fatal:true,ignoreBOM:true}).decode(b);assert.ok(Buffer.from(s).equals(b));return s;};
const read=p=>JSON.parse(exact(readFileSync(p)));
const manifest=read(join(packet,"manifest.json")),key=read(join(keyDir,"answer-key.json"));
assert.equal(manifest.schema,SCHEMA);assert.equal(key.schema,SCHEMA);
assert.equal(manifest.trial,TRIAL);assert.equal(key.trial,TRIAL);
assert.equal(key.sourceCandidate,PIN);assert.equal(key.disposition,"PREPARED_NOT_RUN");
const baseline=read(join(evidence,"report.json"));assert.equal(baseline.candidate,PIN);assert.equal(baseline.disposition,"INDEPENDENT_OFFLINE_CANDIDATE_ONLY");
assert.equal(baseline.errors.length,0);assert.equal(baseline.results.length,16);
const E=new Map(baseline.results.filter(x=>x.eligible).map(x=>[x.id,x]));assert.equal(E.size,8);
const ev=read(join(provider,"evaluation.json")),pre=read(join(provider,"preflight.json"));
assert.equal(ev.trial,TRIAL);assert.equal(pre.trial,TRIAL);
assert.equal(ev.manifestSha,sha(readFileSync(join(packet,"manifest.json"))));assert.equal(pre.manifestSha,ev.manifestSha);
for(const receipt of [ev,pre]){
 assert.equal(receipt.model,MODEL);assert.equal(receipt.provider,"nvidia");assert.equal(receipt.maxOutputTokens,16384);
 assert.equal(receipt.dataCollection,"allow");assert.deepEqual(receipt.reasoningRequested,{effort:"low",exclude:true});
 assert.deepEqual(receipt.maxPricePerMillion,{prompt:0,completion:0});assert.equal(receipt.operationalBudgetUsd,0);
}
assert.equal(pre.fallback,false);assert.equal(pre.syntheticOnly,true);assert.equal(pre.minStartIntervalMs,3300);
if(ev.submitted)assert.ok(ev.quota.remaining>=16);
const M=new Map(manifest.tasks.map(t=>[t.task_id,t])),K=new Map(key.tasks.map(t=>[t.task_id,t])),
 R=new Map(ev.records.map(t=>[t.id,t])),P=new Map(pre.tasks.map(t=>[t.id,t]));
for(const a of [manifest.tasks,key.tasks,ev.records,pre.tasks])assert.equal(a.length,16);
for(const m of [K,R,P])assert.deepEqual([...m.keys()].sort(),[...M.keys()].sort());
assert.equal(M.size,16);
const pairs=new Map(),results=[];
for(const [tid,k] of K){
 const t=M.get(tid),r=R.get(tid),pf=P.get(tid),base=E.get(k.pair);assert.ok(base);
 assert.equal(k.domain,base.domain);assert.equal(k.layout,base.layout);assert.equal(k.sourceSha,base.stdoutSha);
 assert.ok(k.arm==="original"||k.arm==="candidate");
 assert.equal(t.file,"prompts/"+tid+".json");const bytes=readFileSync(join(packet,t.file)),q=JSON.parse(exact(bytes));
 assert.equal(sha(bytes),t.prompt_sha256);assert.equal(t.prompt_sha256,r.promptSha);assert.equal(r.promptSha,pf.promptSha);
 assert.equal(r.bodySha,pf.bodySha);assert.equal(q.task_id,tid);assert.equal(q.questions.length,7);
 assert.equal(q.exit_code,0);assert.equal(q.stderr,"");assert.equal(sha(q.stdout),k.visibleSha);
 const native=exact(readFileSync(join(evidence,"captures",k.pair+".stdout")));
 const view=exact(readFileSync(join(evidence,"views",k.pair+".sdl")));
 assert.equal(sha(native),base.stdoutSha);assert.equal(sha(view),base.viewSha);
 assert.equal(q.stdout,k.arm==="original"?native:view);
 assert.ok(parseJson(native));const schema=g.buildClientSchema(JSON.parse(native).data);
 assert.deepEqual(g.validateSchema(schema),[]);
 assert.equal(k.documents.length,2);for(const d of k.documents){const n=normalize(g,d);assert.equal(n.canonical,d);assert.deepEqual(g.validate(schema,n.ast),[]);}
 assert.deepEqual(JSON.parse(JSON.stringify(facts(schema,k.domain))),k.facts);
 const u=r.usage;let rawAnswer,body;
 if(r.responseSha!==undefined){
  const b=readFileSync(join(provider,"provider",tid+".body"));assert.equal(sha(b),r.responseSha);
  assert.equal(b.length,r.responseBytes);
  // An invalid provider body is still a receipt; it must not erase the rest.
  try{body=JSON.parse(exact(b));}catch{assert.equal(r.state,"INVALID_PROVIDER_BODY");}
  if(u!==null){assert.ok(body);assert.deepEqual(body.usage,u);}
 }else assert.equal(u,null);
 if(u!==null){
  for(const n of ["prompt_tokens","completion_tokens","total_tokens"])assert.ok(Number.isSafeInteger(u[n])&&u[n]>=0);
  assert.equal(u.total_tokens,u.prompt_tokens+u.completion_tokens);
  assert.ok(Number.isFinite(u.cost)&&u.cost>=0);
 }
 const answerPath=join(provider,"responses",tid+".json");
 if(r.state==="ANSWER_RECEIVED"){
  assert.equal(r.reportedModel,MODEL);assert.equal(r.reportedProvider?.toLowerCase(),"nvidia");assert.ok(u);
  const b=readFileSync(answerPath);assert.equal(sha(b),r.answerSha);rawAnswer=exact(b);
  assert.equal(body.choices[0].message.content,rawAnswer);assert.equal(body.choices[0].finish_reason,r.finishReason);
 }else assert.ok(!existsSync(answerPath));
 const result=grade(g,schema,k,rawAnswer);
 const row={id:tid,pair:k.pair,domain:k.domain,layout:k.layout,arm:k.arm,state:r.state,
  finishReason:r.finishReason??null,...result,gradeState:result.state,providerState:r.state,usage:u};
 // Keep transport state separate from the grade state.
 row.state=r.state;
 results.push(row);
 if(!pairs.has(k.pair))pairs.set(k.pair,new Map());const group=pairs.get(k.pair);assert.ok(!group.has(k.arm));group.set(k.arm,{row,k,q});
}
assert.equal(pairs.size,8);
for(const [id,group] of pairs){
 assert.deepEqual([...group.keys()].sort(),["candidate","original"]);
 const n=group.get("original"),c=group.get("candidate");
 assert.deepEqual(n.k.documents,c.k.documents);assert.deepEqual(n.k.facts,c.k.facts);
 assert.equal(n.k.sourceSha,c.k.sourceSha);assert.equal(n.q.instruction,c.q.instruction);assert.deepEqual(n.q.questions,c.q.questions);
 assert.equal(n.k.layout,c.k.layout);assert.equal(n.k.domain,c.k.domain);
}
const submitted=results.filter(r=>r.providerState!=="NOT_SUBMITTED").length,answers=results.filter(r=>r.providerState==="ANSWER_RECEIVED").length;
const unknown=results.filter(r=>r.providerState!=="NOT_SUBMITTED"&&r.usage===null).length;
const cost=results.reduce((a,r)=>a+(r.usage?.cost??0),0);
assert.equal(submitted,ev.submitted);assert.equal(unknown,ev.unknownCostRequests);assert.ok(Math.abs(cost-ev.knownCostUsd)<1e-8);
const summaries=[];
for(const layout of ["all","compact","pretty"]){
 const selected=[...pairs.values()].filter(a=>layout==="all"||a.get("original").row.layout===layout)
  .map(a=>[a.get("original").row,a.get("candidate").row]);
 const matched=selected.filter(([n,c])=>n.providerState==="ANSWER_RECEIVED"&&c.providerState==="ANSWER_RECEIVED");
 const usage=selected.filter(([n,c])=>n.usage!==null&&c.usage!==null);
 const row={layout,plannedPairs:selected.length,bothTextAvailable:matched.length,bothUsageAvailable:usage.length};
 for(const [i,arm] of ["original","candidate"].entries()){
  const all=selected.map(p=>p[i]),mm=matched.map(p=>p[i]),uu=usage.map(p=>p[i].usage);
  row[arm]={answers:all.filter(r=>r.providerState==="ANSWER_RECEIVED").length,
   correct:all.reduce((a,r)=>a+r.correct,0),questions:all.length*7,allCorrect:all.filter(r=>r.allCorrect).length,
   matchedCorrect:mm.reduce((a,r)=>a+r.correct,0),matchedQuestions:mm.length*7,
   promptTokens:uu.reduce((a,u)=>a+u.prompt_tokens,0),completionTokens:uu.reduce((a,u)=>a+u.completion_tokens,0),
   totalTokens:uu.reduce((a,u)=>a+u.total_tokens,0)};
 }
 row.matchedRegressions=matched.filter(([n,c])=>n.allCorrect&&!c.allCorrect).length;
 row.matchedQuestionRegressions=matched.filter(([n,c])=>n.correct>c.correct).length;
 row.observedMatchedTotalReductionPct=row.original.totalTokens?100*(1-row.candidate.totalTokens/row.original.totalTokens):null;
 summaries.push(row);console.log("PAIR_SUMMARY "+JSON.stringify(row));
}
for(const r of results)if(!r.allCorrect)console.log("MISSES "+JSON.stringify({pair:r.pair,arm:r.arm,providerState:r.providerState,gradeState:r.gradeState,wrongKeys:r.wrongKeys}));
const full=summaries[0],complete=submitted===16&&answers===16&&unknown===0&&cost===0&&ev.stopReason===null&&results.every(r=>r.finishReason==="stop"&&r.gradeState==="GRADED");
const passed=complete&&full.candidate.allCorrect===8&&full.matchedRegressions===0&&full.original.totalTokens>full.candidate.totalTokens;
const report={trial:TRIAL,candidate:ev.candidate,sourceCandidate:PIN,disposition:passed?"FIRST_SCREEN_PASS_ONLY":complete?"FIRST_SCREEN_HOLD":"INCOMPLETE",
 planned:16,submitted,answers,knownCostUsd:cost,unknownCostRequests:unknown,stopReason:ev.stopReason,
 observedMatchedTotalReductionPct:full.observedMatchedTotalReductionPct,completeTaskNetSavings:null,installedNative:false,summary:summaries,results};
writeFileSync(join(out,"report.json"),JSON.stringify(report,null,2)+"\n");
console.log("DISPOSITION "+JSON.stringify(Object.fromEntries(Object.entries(report).filter(([k])=>k!=="summary"&&k!=="results"))));
if(!passed)process.exitCode=1;
