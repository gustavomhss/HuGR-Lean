// Offline admission, first-screen grading, repair packet freeze and final accounting.
import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {readFileSync,writeFileSync,mkdirSync} from "node:fs";
import {join,resolve} from "node:path";
import {TRIAL,SCHEMA,sha,loadCorpus,promptManifest,providerReceipts,firstGrades,expectedRepair} from "./w05-graphql-cycle-offline.mjs";
import {grade} from "./w05-graphql-taskcycle-grade.mjs";
const [mode,packetArg,keyArg,evidenceArg,depsArg,outArg,initialArg,repairArg,repairProviderArg]=process.argv.slice(2);
assert.ok(["admit","plan","final"].includes(mode)&&outArg);
const [packet,keyDir,evidence,deps,out]=[packetArg,keyArg,evidenceArg,depsArg,outArg].map(x=>resolve(x));
const g=createRequire(join(deps,"package.json"))("graphql");
const corpus=loadCorpus(g,packet,keyDir,evidence);
mkdirSync(out,{recursive:true});
const dump=(p,x)=>writeFileSync(p,JSON.stringify(x,null,2)+"\n");
const stages=r=>({providerState:r.state,usage:r.usage,elapsedMs:r.elapsedMs,finishReason:r.finishReason,generationId:r.generationId??null,responseSha:r.responseSha??null,answerSha:r.answerSha??null});
if(mode==="admit"){
 dump(join(out,"admission.json"),{trial:TRIAL,disposition:"ADMITTED_FROZEN_SYNTHETIC_ONLY",sourceCandidate:corpus.report.candidate,
  initialManifestSha:corpus.manifestSha,initialPrompts:16,maximumRequests:32,modelCalls:0,controls:82});
 console.log("ADMITTED "+JSON.stringify({trial:TRIAL,initialPrompts:16,maximumRequests:32,controls:82,manifestSha:corpus.manifestSha}));
 process.exit(0);
}
assert.ok(initialArg);
const first=providerReceipts(corpus,resolve(initialArg),"initial"),initialGrades=firstGrades(g,corpus,first),repairs=expectedRepair(first,initialGrades);
const planManifest={schema:SCHEMA,trial:TRIAL,phase:"repair",tasks:repairs.map(r=>({task_id:r.id,file:r.file,prompt_sha256:r.prompt_sha256}))};
if(mode==="plan"){
 const dir=join(out,"repair-packet");mkdirSync(join(dir,"prompts"),{recursive:true});
 for(const r of repairs)writeFileSync(join(dir,r.file),r.bytes);
 dump(join(dir,"manifest.json"),planManifest);
 const rows=initialGrades.map(x=>({id:x.slot.id,pair:x.slot.key.task,arm:x.slot.key.arm,layout:x.slot.key.layout,
  initial:stages(x.receipt),grade:x.grade,repairPlanned:repairs.some(r=>r.id===x.slot.id)}));
 mkdirSync(join(out,"plan"),{recursive:true});
 dump(join(out,"plan","report.json"),{trial:TRIAL,disposition:first.complete?"REPAIR_PLAN_FROZEN":"INITIAL_INCOMPLETE_NO_REPAIR",
  submitted:first.submitted,knownCostUsd:first.knownCostUsd,unknownCostRequests:first.unknownCostRequests,stopReason:first.stopReason,
  repairManifestSha:sha(readFileSync(join(dir,"manifest.json"))),plannedRepairs:repairs.length,rows});
 console.log("FIRST_SCREEN "+JSON.stringify({initialComplete:first.complete,submitted:first.submitted,answers:rows.filter(r=>r.initial.providerState==="ANSWER_RECEIVED").length,
  originalCorrect:rows.filter(r=>r.arm==="original"&&r.grade.correct).length,candidateCorrect:rows.filter(r=>r.arm==="candidate"&&r.grade.correct).length,
  repairOriginal:rows.filter(r=>r.arm==="original"&&r.repairPlanned).length,repairCandidate:rows.filter(r=>r.arm==="candidate"&&r.repairPlanned).length,
  stopReason:first.stopReason}));
 process.exit(0);
}
assert.ok(repairArg&&repairProviderArg);
const repairPack=promptManifest(resolve(repairArg),"repair");
assert.deepEqual(repairPack.m,planManifest);
for(let i=0;i<repairs.length;i++){assert.equal(repairPack.slots[i].id,repairs[i].id);assert.equal(repairPack.slots[i].content,repairs[i].bytes);}
const second=providerReceipts(repairPack,resolve(repairProviderArg),"repair"),R=new Map(second.rows.map(r=>[r.id,r]));
const rows=initialGrades.map(x=>{
 const s=x.slot,f=s.fixture,r=R.get(s.id);
 const final=x.grade.correct?x.grade:r?.state==="ANSWER_RECEIVED"?grade(g,f.schema,f.domain,f.task,s.key,r.answer):{state:"NO_COMPLETE_REPAIR",correct:false,worldsPassed:0};
 const expectedRepair=first.complete&&!x.grade.correct;assert.equal(!!r,expectedRepair);
 const repairComplete=!expectedRepair||r?.state==="ANSWER_RECEIVED";
 const complete=x.receipt.state==="ANSWER_RECEIVED"&&repairComplete;
 const receipts=[x.receipt,...(r?[r]:[])],known=receipts.filter(t=>t.usage!==null);
 const sum=k=>known.reduce((a,t)=>a+t.usage[k],0);
 return {id:s.id,pair:s.key.task,arm:s.key.arm,layout:s.key.layout,domain:s.key.domain,complete,
  firstGrade:x.grade,finalGrade:final,initial:stages(x.receipt),repair:r?stages(r):null,
  repairPlanned:expectedRepair,repairSubmitted:!!r&&r.state!=="NOT_SUBMITTED"&&r.state!=="MISSING_EVALUATION_RECEIPT",
  repairFullSourceBytes:r?Buffer.byteLength(f.native):0,repairFullSourceLocalTokens:r?f.o.nativeTokens:0,
  recoveredCandidateBytes:r&&s.key.arm==="candidate"?Buffer.byteLength(f.native):0,
  recoveredCandidateLocalTokens:r&&s.key.arm==="candidate"?f.o.nativeTokens:0,
  knownPromptTokens:sum("prompt_tokens"),knownCompletionTokens:sum("completion_tokens"),knownTotalTokens:sum("total_tokens"),
  knownCostUsd:sum("cost"),knownRequestLatencyMs:receipts.reduce((a,t)=>a+(t.elapsedMs??0),0)};
});
const summary=[];
for(const layout of ["all","compact","pretty"]){
 const a=rows.filter(r=>layout==="all"||r.layout===layout),pairs=new Map();
 for(const r of a){if(!pairs.has(r.pair))pairs.set(r.pair,new Map());const p=pairs.get(r.pair);assert.ok(!p.has(r.arm));p.set(r.arm,r);}
 const pairRows=[...pairs.values()].map(p=>{assert.equal(p.size,2);return [p.get("original"),p.get("candidate")];});
 const matched=pairRows.filter(p=>p.every(r=>r.complete));
 const observed=pairRows.filter(p=>p.every(r=>r.initial.providerState==="ANSWER_RECEIVED"));
 const item={layout,pairs:pairRows.length,completePairs:matched.length,firstScreenPairs:observed.length,
  firstScreenRegressions:observed.filter(([n,c])=>n.firstGrade.correct&&!c.firstGrade.correct).length,
  finalRegressions:matched.filter(([n,c])=>n.finalGrade.correct&&!c.finalGrade.correct).length};
 for(const [i,arm] of ["original","candidate"].entries()){
  const all=pairRows.map(p=>p[i]),m=matched.map(p=>p[i]);
  const sum=(x,k)=>x.reduce((z,r)=>z+r[k],0);
  item[arm]={planned:all.length,initialAnswers:all.filter(r=>r.initial.providerState==="ANSWER_RECEIVED").length,
   firstCorrect:all.filter(r=>r.firstGrade.correct).length,finalCorrect:all.filter(r=>r.finalGrade.correct).length,
   repairPlanned:all.filter(r=>r.repairPlanned).length,repairSubmitted:all.filter(r=>r.repairSubmitted).length,
   repairAnswers:all.filter(r=>r.repair?.providerState==="ANSWER_RECEIVED").length,
   recoveredCandidateBytes:sum(all,"recoveredCandidateBytes"),recoveredCandidateLocalTokens:sum(all,"recoveredCandidateLocalTokens"),
   knownPromptTokens:sum(all,"knownPromptTokens"),knownCompletionTokens:sum(all,"knownCompletionTokens"),
   knownTotalTokens:sum(all,"knownTotalTokens"),knownRequestLatencyMs:sum(all,"knownRequestLatencyMs"),
   matchedPromptTokens:sum(m,"knownPromptTokens"),matchedCompletionTokens:sum(m,"knownCompletionTokens"),matchedTotalTokens:sum(m,"knownTotalTokens")};
 }
 item.observedMatchedCycleReductionPct=item.original.matchedTotalTokens?100*(1-item.candidate.matchedTotalTokens/item.original.matchedTotalTokens):null;
 summary.push(item);console.log("CYCLE_SUMMARY "+JSON.stringify(item));
}
assert.equal(rows.length,16);
const all=summary[0],submitted=first.submitted+second.submitted,cost=first.knownCostUsd+second.knownCostUsd,unknown=first.unknownCostRequests+second.unknownCostRequests;
assert.ok(submitted<=32);assert.ok(Math.abs(rows.reduce((n,r)=>n+r.knownCostUsd,0)-cost)<1e-8);
const complete=first.complete&&second.complete&&all.completePairs===8&&submitted===16+repairs.length&&unknown===0&&cost===0;
const finalPass=complete&&all.candidate.finalCorrect===8&&all.finalRegressions===0&&all.original.matchedTotalTokens>all.candidate.matchedTotalTokens;
const disposition=!complete?"INCOMPLETE":!finalPass?"SYNTHETIC_CYCLE_HOLD":all.firstScreenRegressions?"SYNTHETIC_CYCLE_PASS_FIRST_SCREEN_HOLD":"SYNTHETIC_CYCLE_PASS_OFFLINE_ONLY";
const report={trial:TRIAL,candidate:process.env.GITHUB_SHA,sourceCandidate:corpus.report.candidate,disposition,complete,finalPass,
 historicalV2:"FIRST_SCREEN_HOLD_RETAINED",installedNative:false,fullRealTaskQualified:false,plannedInitial:16,plannedRepair:repairs.length,submitted,
 knownCostUsd:cost,unknownCostRequests:unknown,initialStopReason:first.stopReason,repairStopReason:second.stopReason,summary,rows};
dump(join(out,"report.json"),report);
for(const r of rows)if(!r.firstGrade.correct||!r.finalGrade.correct)console.log("TASK_RESULT "+JSON.stringify({pair:r.pair,arm:r.arm,first:r.firstGrade,final:r.finalGrade,repairPlanned:r.repairPlanned}));
console.log("DISPOSITION "+JSON.stringify({disposition,complete,submitted,repairs:repairs.length,knownCostUsd:cost,unknownCostRequests:unknown,
 firstScreenRegressions:all.firstScreenRegressions,finalRegressions:all.finalRegressions,originalFinal:all.original.finalCorrect,candidateFinal:all.candidate.finalCorrect,
 observedMatchedCycleReductionPct:all.observedMatchedCycleReductionPct}));
if(!finalPass||all.firstScreenRegressions)process.exitCode=1;
