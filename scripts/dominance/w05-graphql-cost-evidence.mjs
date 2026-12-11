// Independent input and evidence audit for disposable installed postcapture costs.
// The tokenizer is injected. This module never measures, invokes a CLI, or installs.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {readFileSync,realpathSync} from "node:fs";
import {resolve,join,relative,isAbsolute} from "node:path";
import {verifiedPinnedCompactProjection} from "./w05-graphql-pinned-contract.mjs";

const PRIOR="52aa44593298b2d81701e5f017c4f3db7c8dd28f";
const QUERY="5734100704c67c9132dcb506b454d99a042aed6b6b77faffa0b8e44d06d1a663";
const PINS={
 "foreground/report.json":"41d44f8cc71d8132769c3b6e549b7db08cda05e5b36dd33992cfe1fd2f12eabc",
 "lifecycle/report.json":"4eeef143b7ca390822d66d2feced0bc3caa382b6a83d7e4c543abdf7c76d3132",
 "qualification.json":"cc08a8c6be28b8e49a479d0fa38305144158c38e532cb31c7ba9542367a019b0"
};
const sha=x=>createHash("sha256").update(x).digest("hex");
const key=x=>x.corpus+"/"+x.id;
const serialized=x=>JSON.stringify(x,null,2)+"\n";
const exact=path=>{
 const b=readFileSync(path),s=new TextDecoder("utf-8",{fatal:true,ignoreBOM:true}).decode(b);
 assert.ok(Buffer.from(s).equals(b),"Source must round trip as exact UTF-8 bytes");return s;
};
const json=path=>JSON.parse(exact(path));
const tokenCount=(tokens,text)=>{const n=tokens(text);assert.ok(Number.isSafeInteger(n)&&n>=0,"Invalid token count");return n;};
const passed=(report,count)=>{assert.deepEqual(report.errors,[]);assert.equal(report.controls.length,count);assert.ok(report.controls.every(x=>x.passed===true));};
const identity=id=>{assert.match(id,/^[a-z0-9]+(?:-[a-z0-9]+)*$/u);return id;};
const sum=(rows,field)=>rows.reduce((n,x)=>n+x[field],0);

export function loadCostArchive({dev,hold,v3,priorDir,tokens,candidate}){
 assert.match(candidate,/^[a-f0-9]{40}$/u);const pinned={};
 for(const [path,digest] of Object.entries(PINS)){
  const text=exact(join(priorDir,path));assert.equal(sha(text),digest,path);pinned[path]=JSON.parse(text);
  assert.equal(pinned[path].candidate,PRIOR);
 }
 const prior=pinned["foreground/report.json"],life=pinned["lifecycle/report.json"],qualification=pinned["qualification.json"];
 passed(prior,67);passed(life,8);assert.equal(prior.compositionDisposition,"DISPOSABLE_PINNED_FOREGROUND_SUITE_PASS");
 assert.equal(life.disposition,"DISPOSABLE_PINNED_LIFECYCLE_SUITE_PASS");assert.equal(life.priorCompositionReportSha256,PINS["foreground/report.json"]);
 assert.equal(life.basePackageSha,prior.basePackageSha);assert.deepEqual(life.overlayProof,prior.overlayProof);
 assert.equal(qualification.disposition,"HOLD_CURRENT_70_PERCENT_FLOOR");assert.equal(qualification.requiredReductionPct,70);
 assert.equal(prior.archive.length,38);assert.equal(prior.archive.filter(x=>x.eligible).length,24);assert.equal(prior.archive.filter(x=>x.accepted).length,22);
 const priorRows=new Map(prior.archive.map(x=>[key(x),x]));assert.equal(priorRows.size,38);
 const query=exact(join(v3,"query.graphql"));assert.equal(sha(query),QUERY);
 assert.equal(query,exact(join(dev,"query.graphql")));assert.equal(query,exact(join(hold,"query.graphql")));
 const cases=[],sourceReports=[],sourceCaseAudit=[];
 function add(corpus,e,sourcePath,eligible,sourceSha){
  const id=identity(e.id??e.task),p=priorRows.get(corpus+"/"+id);assert.ok(p,"Missing original observation");
  assert.ok(["compact","pretty"].includes(e.layout));assert.equal(p.layout,e.layout);assert.equal(p.eligible,eligible);
  const source=exact(sourcePath);assert.equal(sha(source),sourceSha);assert.equal(sourceSha,p.sourceSha);
  assert.equal(tokenCount(tokens,source),e.nativeTokens);assert.equal(e.nativeTokens,p.nativeTokens);assert.equal(p.status,0);
  let refusal=null;const body=verifiedPinnedCompactProjection(source,query,r=>{refusal=r;});
  assert.equal(body!==undefined,p.accepted);assert.equal(refusal,p.refusal);assert.equal(body===undefined?null:sha(body),p.bodySha);
  const previous=exact(join(priorDir,"foreground",corpus,id+".visible.txt"));
  assert.equal(sha(previous),p.viewSha);assert.equal(tokenCount(tokens,previous),p.effectiveTokens);
  if(p.accepted)assert.equal(previous,body+footerFor(Buffer.byteLength(source),sourceSha,p.recallId));else assert.equal(previous,source);
  cases.push({corpus,id,layout:e.layout,eligible,accepted:p.accepted,sourcePath:resolve(sourcePath),sourceSha,bodySha:p.bodySha,refusal,nativeTokens:e.nativeTokens,bytes:Buffer.byteLength(source)});
  sourceCaseAudit.push({identity:corpus+"/"+id,sourcePath:corpus+"/"+(corpus==="v3"?id+".json":"captures/"+id+".stdout"),sourceSha,sourceBytes:Buffer.byteLength(source),nativeTokens:e.nativeTokens,layout:e.layout,eligible,accepted:p.accepted,bodySha:p.bodySha,refusal});
 }
 for(const [corpus,dir,pin,count] of [["development",dev,"4d36bb0ca85b0cc1b3478938c15a780f3b160de5",14],["holdout",hold,"75aedb1eff6606aff9e9b6396d92ed5c40c29947",16]]){
  const text=exact(join(dir,"report.json")),r=JSON.parse(text);assert.equal(r.candidate,pin);assert.deepEqual(r.errors,[]);
  assert.equal(r.querySha,QUERY);assert.equal(r.results.length,count);assert.equal(new Set(r.results.map(x=>x.id)).size,count);
  sourceReports.push({corpus,candidate:r.candidate,path:corpus+"/report.json",sha256:sha(text),observations:count});
  for(const e of r.results){
   identity(e.id);assert.equal(e.exit,0);assert.equal(e.signal,null);assert.equal(e.invocations,1);
   const stderr=exact(join(dir,"captures",e.id+".stderr"));assert.equal(stderr,"");assert.equal(sha(stderr),e.stderrSha);
   assert.equal(typeof e.eligible,"boolean");add(corpus,e,join(dir,"captures",e.id+".stdout"),e.eligible,e.stdoutSha);
  }
 }
 const vtext=exact(join(v3,"report.json")),vr=JSON.parse(vtext);assert.equal(vr.candidate,"2a8211e164370660ceffe39e41b073684e22f094");
 assert.equal(vr.controls.length,82);assert.ok(vr.controls.every(x=>x.passed));assert.equal(vr.observations.length,8);assert.equal(new Set(vr.observations.map(x=>x.task)).size,8);
 sourceReports.push({corpus:"v3",candidate:vr.candidate,path:"v3/report.json",sha256:sha(vtext),observations:8});
 for(const e of vr.observations){identity(e.task);const path=join(v3,e.task+".json");JSON.parse(exact(path));add("v3",e,path,true,e.sourceSha);}
 assert.equal(cases.length,38);assert.equal(new Set(cases.map(key)).size,38);assert.deepEqual(cases.map(key),prior.archive.map(key));
 assert.equal(cases.filter(x=>x.eligible).length,24);assert.equal(cases.filter(x=>x.accepted).length,22);assert.equal(sum(cases,"nativeTokens"),297687);
 const manifest={candidate,query,rounds:8,cases};
 const provenance={priorCandidate:PRIOR,priorReportPins:PINS,sourceReports,sourceCaseAudit,querySha256:QUERY,
  retainedHistoricalControls:{foreground:67,lifecycle:8,rerun:false},priorDisposition:qualification.disposition,
  priorCompositionDisposition:prior.compositionDisposition,priorLifecycleDisposition:life.disposition,sourceObservations:38,eligibleObservations:24,admittedObservations:22,nativeControls:14,refusedObservations:16};
 return {manifest,prior,provenance};
}

function footerFor(bytes,sourceSha,id){
 assert.match(id,/^[a-f0-9]{32}$/u);
 return "# original "+bytes+" bytes SHA-256 "+sourceSha+"\n[full output: hugr-lean recall "+id+"]\n";
}
function artifact(out,path){
 assert.equal(typeof path,"string");assert.ok(path&&!isAbsolute(path)&&!path.split(/[\\/]/u).includes(".."),"Unsafe artifact path");
 const base=realpathSync(out),full=realpathSync(resolve(base,path)),rel=relative(base,full);
 assert.ok(rel&&!rel.startsWith("../")&&!isAbsolute(rel),"Artifact escapes output directory");return full;
}
function distribution(rows){
 const times=rows.map(x=>x.reduceMs).sort((a,b)=>a-b);assert.ok(times.every(x=>Number.isFinite(x)&&x>=0));
 const rank=p=>times.length?times[Math.ceil(p*times.length)-1]:null;
 return {count:times.length,p50Ms:rank(.5),p95Ms:rank(.95),maxMs:times.length?times.at(-1):null};
}
const categories={all:()=>true,admitted:x=>x.accepted,eligible:x=>x.eligible,nativeControls:x=>!x.eligible,refused:x=>!x.accepted};
const phases={allRounds:()=>true,round0:x=>x.round===0,rounds1Through7:x=>x.round>0};
const byteBins=[["at most 32 KiB",0,32769],["over 32 through 64 KiB",32769,65537],["over 64 through 128 KiB",65537,131073],["over 128 KiB",131073,Infinity]];
const occupancyBins=[["0",0,1],["1 to 43",1,44],["44 to 87",44,88],["88 to 131",88,132],["132 to 176",132,177]];
function timings(rows){
 const summary={};
 for(const [phase,predicate] of Object.entries(phases)){
  const selected=rows.filter(predicate);summary[phase]={};
  for(const [category,select] of Object.entries(categories))summary[phase][category]=distribution(selected.filter(select));
 }
 const bins=(spec,field)=>{
  const groups=spec.map(([label,lo,hi])=>({label,...Object.fromEntries(Object.entries(categories).map(([category,select])=>[category,distribution(rows.filter(x=>select(x)&&x[field]>=lo&&x[field]<hi))]))}));
  for(const [category,select] of Object.entries(categories))assert.equal(groups.reduce((n,x)=>n+x[category].count,0),rows.filter(select).length,"Uncovered timing bucket");
  return groups.filter(x=>x.all.count>0);
 };
 summary.bySourceBytes=bins(byteBins,"sourceBytes");summary.byRecordsBefore=bins(occupancyBins,"recordsBefore");
 return summary;
}

export function verifyCostEvidence({manifest,prior,provenance,workerReports,out,tokens}){
 const errors=[],checks=[],audit=[],workerPins=[],scenarioSummaries=[],cohorts=[],latencyGates=[];
 const check=(label,fn)=>{try{fn();checks.push({label,passed:true});return true;}catch(e){errors.push({label,error:String(e).slice(0,1800)});checks.push({label,passed:false});return false;}};
 const sources=new Map(),seenPaths=new Set(),seenIds=new Set(prior.archive.filter(x=>x.accepted).map(x=>x.recallId));
 assert.equal(manifest.rounds,8);assert.equal(manifest.cases.length,38);
 for(const c of manifest.cases){const source=exact(c.sourcePath);assert.equal(sha(source),c.sourceSha);assert.equal(Buffer.byteLength(source),c.bytes);sources.set(key(c),source);}
 assert.deepEqual(workerReports.map(x=>x.scenario),["fresh-store","growing-store"]);
 const manifestSha=sha(serialized(manifest));assert.equal(sha(exact(join(out,"measurement-inputs.json"))),manifestSha);
 const installation=json(join(out,"installation-proof.json"));assert.equal(installation.candidate,manifest.candidate);
 assert.equal(installation.basePackageSha,prior.basePackageSha);assert.deepEqual(installation.overlayProof,prior.overlayProof);
 const installedHashes=new Map(prior.overlayProof.installedOverlayHashes.map(x=>[x.path,x.sha256]));
 const address="https://127.0.0.1/?"+new URLSearchParams([["query",manifest.query]]).toString();
 const selectorArgsSha=sha(JSON.stringify(["-q","-fsS",address]));
 function uniquePath(scenario,path){
  assert.ok(path.startsWith(scenario+"/"),"Artifact belongs to another scenario");assert.ok(!seenPaths.has(path),"Artifact path reused");
  seenPaths.add(path);return artifact(out,path);
 }
 const recordSetDigest=records=>sha(JSON.stringify([...records.values()].sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:0)));
 for(const worker of workerReports){
  const scenario=worker.scenario,records=new Map(),rows=[],startErrors=errors.length;
  check(scenario+" worker provenance",()=>{
   const text=exact(join(out,scenario,"worker-report.json"));assert.deepEqual(JSON.parse(text),worker);
   workerPins.push({scenario,path:scenario+"/worker-report.json",sha256:sha(text)});
   assert.equal(worker.protocol,"W05_PINNED_INSTALLED_REDUCER_COST_V1");assert.equal(worker.disposition,"INSTALLED_REDUCER_COST_WORKER_PASS");
   assert.equal(worker.candidate,manifest.candidate);assert.equal(worker.manifestSha256,manifestSha);
   assert.equal(worker.rounds,8);assert.equal(worker.cases,38);assert.equal(worker.expectedAccepted,22);assert.deepEqual(worker.errors,[]);
   assert.equal(worker.sourceStringsPreloaded,true);assert.equal(worker.tokenizationOutsideTimer,true);assert.equal(worker.selectorOutsideTimer,true);
   assert.equal(worker.validationWarmsFilesystem,true);assert.equal(worker.uid,process.getuid());assert.equal(worker.samples.length,304);
   assert.equal(worker.recordVerificationOutsideTimer,true);assert.equal(worker.recallsOutsideTimer,true);
   assert.equal(worker.fixtureIsolationVerified,true);assert.equal(worker.querySha256,QUERY);assert.equal(worker.selectorArgsSha256,selectorArgsSha);
   assert.equal(worker.installedSelectorSha256,installedHashes.get("dist/cli/curl-json.js"));
   assert.equal(worker.installedProjectionSha256,installedHashes.get("dist/profiles/w05-graphql-pinned-contract.mjs"));
   assert.match(worker.installedRawSha256,/^[a-f0-9]{64}$/u);assert.equal(worker.installedRawSha256,workerReports[0].installedRawSha256);
   for(const field of ["producerCalls","modelCalls","activationCalls"])assert.equal(worker[field],0);
   for(const field of ["coldStartupQualified","nativeOverheadQualified","persistenceStagesInstrumented"])assert.equal(worker[field],false);
  });
  for(let ordinal=0;ordinal<worker.samples.length;ordinal++){
   const sample=worker.samples[ordinal],round=Math.floor(ordinal/38),position=ordinal%38,index=(position+round*7)%38,c=manifest.cases[index];
   const label=scenario+" round "+round+" position "+position+" "+key(c);
   if(scenario==="fresh-store")records.clear();
   check(label,()=>{
    assert.equal(sample.round,round);assert.equal(sample.position,position);assert.equal(sample.index,index);assert.equal(sample.identity,key(c));
    for(const field of ["corpus","id","layout","eligible","accepted","sourceSha","bodySha","refusal","nativeTokens"])assert.equal(sample[field],c[field],field);
    assert.equal(sample.expectedAccepted,c.accepted);
    assert.ok(Number.isFinite(sample.reduceMs)&&sample.reduceMs>=0,"Invalid elapsed time");
    assert.equal(sample.recordsBefore,records.size);assert.equal(sample.bytesBefore,[...records.values()].reduce((n,x)=>n+x[2],0));
    assert.equal(sample.recordSetBeforeSha,recordSetDigest(records));assert.equal(sample.existingRecordsPreserved,true);
    assert.ok(Number.isSafeInteger(sample.recordsBefore)&&sample.recordsBefore>=0&&sample.recordsBefore<=176);
    const source=sources.get(key(c)),view=exact(uniquePath(scenario,sample.viewPath));
    assert.equal(sha(view),sample.viewSha);assert.equal(Buffer.byteLength(view),sample.viewBytes);
    // Every complete actual view is retokenized here, outside the worker timer.
    const effectiveTokens=tokenCount(tokens,view);assert.equal(sample.state,c.accepted?"REDUCED":"NATIVE_REFUSAL");
    if(c.accepted){
     assert.ok(Buffer.byteLength(view)<c.bytes,"Accepted complete view is not smaller than source");
     assert.match(sample.recallId,/^[a-f0-9]{32}$/u);assert.ok(!seenIds.has(sample.recallId),"Recall ID is not fresh");seenIds.add(sample.recallId);
     const footer=footerFor(c.bytes,c.sourceSha,sample.recallId);assert.equal(sample.footer,footer);assert.equal(sample.footerSha,sha(footer));
     assert.ok(view.endsWith(footer),"Complete view lacks its actual footer");assert.equal(sha(view.slice(0,-footer.length)),c.bodySha);
     const recalled=exact(uniquePath(scenario,sample.recalledPath));assert.equal(recalled,source);assert.equal(sha(recalled),sample.recalledSha);assert.equal(sample.recalledSha,c.sourceSha);
     const recordText=exact(uniquePath(scenario,sample.recordPath)),record=JSON.parse(recordText),w=sample.recordWitness;
     assert.deepEqual(Object.keys(record).sort(),["createdAt","expiresAt","format","id","text"]);assert.equal(record.format,"hugr-lean/raw/2");
     assert.equal(record.id,sample.recallId);assert.equal(record.text,source);assert.ok(Number.isSafeInteger(record.createdAt)&&record.createdAt>=0&&Number.isSafeInteger(record.expiresAt));
     assert.equal(record.expiresAt-record.createdAt,604800000);
     assert.equal(w.path,sample.recordPath);assert.equal(w.id,record.id);assert.equal(w.sha256,sha(recordText));assert.equal(w.bytes,Buffer.byteLength(recordText));
     assert.equal(w.mode,384);assert.equal(w.nlink,1);assert.equal(w.uid,worker.uid);assert.equal(w.createdAt,record.createdAt);assert.equal(w.expiresAt,record.expiresAt);assert.equal(w.format,record.format);
     records.set(record.id,[record.id+".json",w.sha256,w.bytes]);
    }else{
     assert.equal(view,source);assert.equal(effectiveTokens,c.nativeTokens);
     for(const field of ["footer","footerSha","recallId","recalledSha","recalledPath","recordPath","recordWitness"])assert.equal(sample[field],null,field);
    }
    assert.equal(sample.recordsAfter,records.size);assert.equal(sample.bytesAfter,[...records.values()].reduce((n,x)=>n+x[2],0));
    assert.equal(sample.recordsAfter-sample.recordsBefore,c.accepted?1:0);assert.equal(sample.recordSetAfterSha,recordSetDigest(records));
    assert.ok(sample.bytesBefore>=0&&sample.bytesBefore<64*1024*1024&&sample.bytesAfter>=0&&sample.bytesAfter<64*1024*1024,"RawStore byte occupancy exceeds prospective bound");
    rows.push({scenario,round,position,index,identity:key(c),corpus:c.corpus,id:c.id,layout:c.layout,eligible:c.eligible,accepted:c.accepted,
     sourceBytes:c.bytes,nativeTokens:c.nativeTokens,effectiveTokens,sourceSha:c.sourceSha,bodySha:c.bodySha,viewSha:sample.viewSha,
     viewPath:sample.viewPath,footerSha:sample.footerSha,recallId:sample.recallId,recalledSha:sample.recalledSha,reduceMs:sample.reduceMs,
     recordsBefore:sample.recordsBefore,recordsAfter:sample.recordsAfter,bytesBefore:sample.bytesBefore,bytesAfter:sample.bytesAfter});
   });
  }
  if(scenario==="fresh-store")records.clear();
  check(scenario+" complete fixed observation membership",()=>{
   assert.equal(rows.length,304);assert.equal(rows.filter(x=>x.accepted).length,176);assert.equal(rows.filter(x=>x.eligible).length,192);
   assert.equal(rows.filter(x=>!x.eligible).length,112);assert.equal(rows.filter(x=>!x.accepted).length,128);
   for(const c of manifest.cases)assert.equal(rows.filter(x=>x.identity===key(c)).length,8);
   for(let round=0;round<8;round++)assert.deepEqual(rows.filter(x=>x.round===round).map(x=>x.identity).sort(),manifest.cases.map(key).sort());
   if(scenario==="growing-store")assert.equal(records.size,176);
   assert.equal(worker.finalRecordCount,records.size);assert.equal(worker.finalSerializedBytes,[...records.values()].reduce((n,x)=>n+x[2],0));
   assert.equal(worker.finalRecordSetSha,recordSetDigest(records));
  });
  let pureSummary=null;
  check(scenario+" separate trailing pure diagnostics",()=>{
   assert.equal(worker.pureDiagnostics.length,38);
   for(let index=0;index<38;index++){
    const d=worker.pureDiagnostics[index],c=manifest.cases[index];assert.equal(d.index,index);assert.equal(d.identity,key(c));
    for(const field of ["corpus","id","layout","eligible","accepted","sourceSha","bodySha","refusal"])assert.equal(d[field],c[field]);
    assert.ok(Number.isFinite(d.pureProjectionMs)&&d.pureProjectionMs>=0);
   }
   pureSummary=Object.fromEntries(Object.entries(categories).map(([name,select])=>[name,distribution(worker.pureDiagnostics.filter(select).map(x=>({reduceMs:x.pureProjectionMs})))]));
  });
  let summary=null;
  check(scenario+" exhaustive timing categories and buckets",()=>{summary=timings(rows);});
  const admitted=distribution(rows.filter(x=>x.accepted));
  latencyGates.push({scenario,scope:"All admitted observations across all eight rounds and all source sizes",count:admitted.count,
   p95Ms:admitted.p95Ms,strictUpperBoundMs:10,passed:admitted.count===176&&admitted.p95Ms<10&&errors.length===startErrors});
  for(let round=0;round<8;round++){
   const selected=rows.filter(x=>x.round===round);
   for(const corpus of ["development","holdout","v3"])for(const layout of ["compact","pretty"]){
    const group=selected.filter(x=>x.corpus===corpus&&x.layout===layout&&x.eligible),before=sum(group,"nativeTokens"),after=sum(group,"effectiveTokens");
    const expected=manifest.cases.filter(x=>x.corpus===corpus&&x.layout===layout&&x.eligible).map(key).sort();
    const complete=group.length===4&&JSON.stringify(group.map(x=>x.identity).sort())===JSON.stringify(expected);
    cohorts.push({scenario,round,corpus,layout,scope:"eligible",count:group.length,reduced:group.filter(x=>x.accepted).length,
     members:group.map(x=>x.identity).sort(),before,after,reductionPct:before?100*(1-after/before):null,
     maximumOutputTokens:Math.floor(before*3/10),passed:complete&&after*10<=before*3,complete});
   }
  }
  const globalRounds=Array.from({length:8},(_,round)=>{
   const all=rows.filter(x=>x.round===round),eligible=all.filter(x=>x.eligible);
   return {round,all:{count:all.length,before:sum(all,"nativeTokens"),after:sum(all,"effectiveTokens")},
    eligible:{count:eligible.length,before:sum(eligible,"nativeTokens"),after:sum(eligible,"effectiveTokens")}};
  });
  scenarioSummaries.push({scenario,verifiedSamples:rows.length,timing:summary,pureDiagnosticTiming:pureSummary,globalRounds,
   recordSetFinalSha:recordSetDigest(records),retainedRecordCount:records.size,
   primaryLatencyGate:latencyGates.at(-1),validationWarmsFilesystem:true,
   freshStoreMeaning:scenario==="fresh-store"?"Empty RawStore before each call; imports and process are already initialized":null});
  audit.push(...rows);
 }
 const missed=cohorts.filter(x=>!x.passed),correct=errors.length===0;
 const latencyPassed=correct&&latencyGates.length===2&&latencyGates.every(x=>x.passed);
 const floorPassed=correct&&cohorts.length===96&&missed.length===0;
 return {
  schema:"hugr-lean/dominance/w05-installed-reducer-cost/1",candidate:manifest.candidate,
  disposition:"HOLD_PRODUCTION_QUALIFICATION",correctnessDisposition:correct?"INSTALLED_REDUCER_COST_EVIDENCE_PASS":"HOLD_COST_EVIDENCE",
  latencyDisposition:latencyPassed?"INSTALLED_REDUCER_P95_UNDER_10_MS":"HOLD_INSTALLED_REDUCER_P95_10_MS",
  tokenFloorDisposition:floorPassed?"OUTPUT_FLOOR_70_PERCENT_PASS_OFFLINE_ONLY":"HOLD_CURRENT_70_PERCENT_FLOOR",
  correctnessPassed:correct,latencyPassed,latencyTargetMet:latencyPassed,tokenFloorPassed:floorPassed,requiredReductionPct:70,provenance,
  measurement:{uniqueObservations:38,originalEligible:24,admitted:22,originalNativeControls:14,refused:16,
   scenarios:2,roundsPerScenario:8,expectedCalls:608,verifiedCalls:audit.length,expectedAdmittedCalls:352,
   independentCaseCount:38,independentTrialsClaimed:false,rotation:"index = (position + round * 7) % 38",
   scope:"Elapsed time surrounds only the unmodified installed reduce call, using its real default RawStore",
   excludedFromTimer:["module imports","UTF-8 decoding","selector construction","token counting","independent recovery-record inventory and hash verification","installed CLI recall","pure diagnostic calls"],
   categoriesOverlap:true,percentiles:"Nearest rank: sorted[ceil(p * count) - 1]; never interpolate",
   refusalReasonScope:"Manifest refusal reasons come from the pure pinned projection; the installed reduce API has no diagnostic channel",
   pureDiagnosticScope:"One trailing pass of 38 observations per scenario, excluded from primary sample counts and never subtracted from reduce timings",
   nativeProcessTimingQualified:false,fullPostCaptureTimingQualified:false,validationWarmsFilesystem:true},
  manifestSha256:manifestSha,workerReportPins:workerPins,workerReports,sourceCaseAudit:provenance.sourceCaseAudit,
  scenarios:scenarioSummaries,latencyGates,cohorts,missed,sampleAudit:audit,checks,errors,
  numericalDecision:"Every eligible corpus/layout cohort in every round must satisfy after * 10 <= before * 3; controls and laboratory refusals retain full native costs",
  latencyDecision:"Both scenarios must have all 176 admitted samples and nearest-rank p95 strictly below 10 ms; diagnostic buckets do not replace this pooled gate",
  priorCompositionDisposition:prior.compositionDisposition,priorReductionDisposition:prior.disposition,
  promotionQualified:false,productionQualified:false,modelUtilityQualified:false,modelCalls:0
 };
}
