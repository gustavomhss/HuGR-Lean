// Bounded sized reader versus readFile with identical scan and verified publication.
// Historical package proofs describe the base stage; final raw-only differences are explicit.
// Coordination, recovery verification and IPC stay outside the reducer timer.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {createRequire} from "node:module";
import {spawn} from "node:child_process";
import {readFileSync,writeFileSync,appendFileSync,mkdirSync,readdirSync} from "node:fs";
import {mkdtemp,rm} from "node:fs/promises";
import {tmpdir,cpus,totalmem,release} from "node:os";
import {join,resolve} from "node:path";
import {fileURLToPath} from "node:url";
import {loadCostArchive,verifyCostEvidence} from "./w05-graphql-cost-evidence.mjs";
import {prepareVerifiedInstallations} from "./w05-graphql-verified-install.mjs";

const args=process.argv.slice(2);assert.equal(args.length,8);
const [packageBaseRepo,baselineRepo,dev,hold,v3,priorComposition,out,deps]=args.map(x=>resolve(x));
const candidate=process.env.GITHUB_SHA;assert.match(candidate??"",/^[a-f0-9]{40}$/u);assert.equal(process.platform,"linux");
const require=createRequire(join(deps,"package.json")),enc=require("@dqbd/tiktoken").get_encoding("o200k_base");
const tokens=text=>enc.encode(text,[],[]).length,sha=value=>createHash("sha256").update(value).digest("hex");
const dump=(path,value)=>writeFileSync(path,JSON.stringify(value,null,2)+"\n"),read=path=>JSON.parse(readFileSync(path,"utf8"));
const labels=["baseline","candidate"],scenarios=["fresh-store","growing-store"],key=x=>x.corpus+"/"+x.id;
const oldRawSha="dc9a7ee348ac96c7d7e8b748a5b622f5f507568840e55df082c5599659299b5b";
const packageRawSha="50e60283fd67e87409c3ceec1a840f6e883bfd9f2b9d5148d9498d8b36841d4f";
const overlayPath="dist/cli/w05-graphql-composition-overlay.mjs",rawPath="dist/raw/index.js",declarationPath="dist/raw/index.d.ts";
const controlChanges=[overlayPath,declarationPath,rawPath].sort(),expectedChanges=[rawPath];
const modulePaths={installedSelectorSha256:"dist/cli/curl-json.js",installedProjectionSha256:"dist/profiles/w05-graphql-pinned-contract.mjs",installedRawSha256:"dist/raw/index.js"};
const finalFilePaths={...modulePaths,installedRawDeclarationSha256:declarationPath,installedRecoveryOverlaySha256:overlayPath};
const hashes=lane=>Object.fromEntries(Object.entries(modulePaths).map(([field,path])=>[field,sha(readFileSync(join(lane.pkg,path)))]));
const finalHashes=lane=>Object.fromEntries(Object.entries(finalFilePaths).map(([field,path])=>[field,sha(readFileSync(join(lane.pkg,path)))]));
function inventory(root){
 const result=new Map();
 function walk(dir,prefix=""){
  for(const entry of readdirSync(dir,{withFileTypes:true})){
   const path=prefix+entry.name,full=join(dir,entry.name);
   if(entry.isDirectory())walk(full,path+"/");else{assert.ok(entry.isFile(),"Non-regular package entry");result.set(path,sha(readFileSync(full)));}
  }
 }
 walk(root);return result;
}
const sorted=map=>[...map.entries()].sort(([a],[b])=>a<b?-1:a>b?1:0);
const treeSha=map=>sha(JSON.stringify(sorted(map)));
const differences=(a,b)=>[...new Set([...a.keys(),...b.keys()])].filter(path=>a.get(path)!==b.get(path)).sort();
function quantiles(values){
 assert.ok(values.every(Number.isFinite));const sortedValues=[...values].sort((a,b)=>a-b),n=values.length;
 return {count:n,p50:n?sortedValues[Math.ceil(.5*n)-1]:null,p95:n?sortedValues[Math.ceil(.95*n)-1]:null,max:n?sortedValues.at(-1):null};
}
async function bounded(promise,ms,label){
 let timer;try{return await Promise.race([promise,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error(label)),ms);})]);}
 finally{clearTimeout(timer);}
}
const childReceipt=control=>({...control.receipt,errorText:control.errorText,closed:control.exit});
function startWorker(label,lane,scenario,manifestPath,outputPath){
 const worker=fileURLToPath(new URL("./w05-graphql-scan-worker.mjs",import.meta.url));
 const child=spawn(process.execPath,[worker,lane.pkg,manifestPath,outputPath,scenario],{
  cwd:lane.work,env:lane.env,detached:true,stdio:["ignore","pipe","pipe","ipc"]
 });
 const control={label,scenario,child,exit:null,errorText:"",receipt:{label,scenario,stdoutBytes:0,stderrBytes:0,ipcMessages:0}};
 const queue=[];let pending=null,fatal=null,closeResolve;
 control.closed=new Promise(resolveClosed=>{closeResolve=resolveClosed;});
 function rejectPending(error){if(pending){clearTimeout(pending.timer);const reject=pending.reject;pending=null;reject(error);}}
 function signal(name){if(child.pid&&!control.exit){try{process.kill(-child.pid,name);}catch(e){if(e.code!=="ESRCH")throw e;}}}
 function fail(error){if(!fatal)fatal=error;rejectPending(fatal);signal("SIGTERM");}
 const lifetime=setTimeout(()=>fail(Error(label+" "+scenario+" exceeded worker lifetime")),10*60*1000);
 child.on("message",message=>{
  control.receipt.ipcMessages++;
  if(!message||typeof message!=="object"||JSON.stringify(message).length>2048){fail(Error("Invalid worker IPC message"));return;}
  if(pending){clearTimeout(pending.timer);const resolveMessage=pending.resolve;pending=null;resolveMessage(message);}
  else{queue.push(message);if(queue.length>2)fail(Error("Worker sent unsolicited IPC messages"));}
 });
 child.stdout.on("data",bytes=>{
  control.receipt.stdoutBytes+=bytes.length;
  if(control.receipt.stdoutBytes>128*1024)fail(Error("Worker stdout exceeded bound"));else process.stdout.write(bytes);
 });
 child.stderr.on("data",bytes=>{
  control.receipt.stderrBytes+=bytes.length;
  if(control.receipt.stderrBytes<=32*1024)control.errorText+=bytes.toString("utf8");else fail(Error("Worker stderr exceeded bound"));
 });
 child.once("error",error=>fail(error));
 child.once("close",(code,signalName)=>{
  clearTimeout(lifetime);control.exit={code,signal:signalName};rejectPending(fatal??Error(label+" exited before expected IPC message"));closeResolve(control.exit);
 });
 control.next=async()=>{
  if(fatal)throw fatal;if(queue.length)return queue.shift();if(control.exit)throw Error(label+" already exited");assert.equal(pending,null);
  return await new Promise((resolveMessage,reject)=>{
   const timer=setTimeout(()=>{pending=null;fail(Error(label+" "+scenario+" IPC timeout"));reject(fatal);},30000);
   pending={resolve:resolveMessage,reject,timer};
  });
 };
 control.send=message=>new Promise((resolveSend,reject)=>{
  if(fatal||control.exit||!child.connected){reject(fatal??Error(label+" IPC disconnected"));return;}
  child.send(message,error=>error?reject(error):resolveSend());
 });
 control.finish=async()=>{
  const result=await bounded(control.closed,30000,label+" diagnostic/report exit timeout");
  if(fatal)throw fatal;assert.equal(result.code,0,label+" worker failed");assert.equal(result.signal,null);assert.equal(control.errorText,"");assert.equal(queue.length,0);
  return childReceipt(control);
 };
 control.shutdown=async()=>{
  if(control.exit)return;signal("SIGTERM");
  try{await bounded(control.closed,2000,label+" graceful shutdown timeout");}
  catch{signal("SIGKILL");await bounded(control.closed,3000,label+" worker did not stop");}
 };
 return control;
}

mkdirSync(out,{recursive:true});
const schedulePath=join(out,"pair-schedule.jsonl");writeFileSync(schedulePath,"");
const schedules=[],allWorkers=[],workerReceipts=[],reports={baseline:[],candidate:[]},evidence={};
let fixtureRoot,installation,manifest,prior,provenance,initialInventories;
try{
 ({manifest,prior,provenance}=loadCostArchive({dev,hold,v3,priorDir:priorComposition,tokens,candidate}));
 const studyNames=["w05-graphql-verified-comparison.mjs","w05-graphql-verified-install.mjs","w05-graphql-verified-overlay.mjs",
  "w05-graphql-scan-install.mjs","w05-graphql-scan-worker.mjs","w05-graphql-cost-worker.mjs","w05-graphql-cost-evidence.mjs","w05-graphql-composition-install.mjs"];
 const studySources=studyNames.map(name=>({name,sha256:sha(readFileSync(new URL("./"+name,import.meta.url)))}));
 assert.equal(studySources.find(x=>x.name==="w05-graphql-cost-worker.mjs").sha256,"e4da3ebc700fd3b33f87c8c707cd22a00c1655a91672158de76443f55630bc4a");
 assert.equal(studySources.find(x=>x.name==="w05-graphql-cost-evidence.mjs").sha256,"349ad1a1960d6ea45bee85ee3d3d91086ecee08c69c74b98f564da9c98e811f4");
 assert.equal(studySources.find(x=>x.name==="w05-graphql-scan-worker.mjs").sha256,"7b355c2d0fe146fe2d4f16543261146900b880ee5d947e5db821ba81de2f6bcf");
 assert.equal(studySources.find(x=>x.name==="w05-graphql-scan-install.mjs").sha256,"2e52761950e039af8376fed8a40ca8aede86d589eb22d6c83ee07c551d701728");
 fixtureRoot=await mkdtemp(join(tmpdir(),"lean-graphql-verified-"));
 installation=await prepareVerifiedInstallations({packageBaseRepo,baselineRepo,fixtureRoot,prior});
 const {baselineLane,candidateLane,proof}=installation,lanes={baseline:baselineLane,candidate:candidateLane};
 const baseStage=proof.baseStage;assert.equal(proof.basePackageSha,baseStage.packageSha256);
 assert.equal(baseStage.packageSha256,prior.basePackageSha);assert.deepEqual(baseStage.historicalGraphqlOverlayProof,prior.overlayProof);
 assert.equal(baseStage.finalHistoricalOverlayUnchanged,false);
 assert.equal(proof.packageBaseCommit,"ff7cb68c7c93f34333799517f0421d96b6913ece");
 assert.equal(proof.baselineCommit,"2a0d1b6648cd1f349827177f2febccacbfe6e104");assert.equal(proof.candidateCommit,candidate);assert.equal(proof.newReleaseTarballQualified,false);
 assert.equal(proof.workerProof.historicalWorkerSha256,studySources.find(x=>x.name==="w05-graphql-cost-worker.mjs").sha256);
 assert.equal(proof.workerProof.pairedWorkerSha256,studySources.find(x=>x.name==="w05-graphql-scan-worker.mjs").sha256);
 assert.equal(proof.workerProof.normalizedWorkerMatchesHistorical,true);assert.equal(proof.workerProof.outsideTimerCallSites,4);
 assert.equal(proof.overlaySourceProof.normalizedBodyMatchesHistorical,true);assert.equal(proof.overlaySourceProof.recoveryCallChangeOnly,true);
 assert.equal(proof.overlaySourceProof.installedPath,overlayPath);assert.equal(proof.overlaySourceProof.sourcePath,"scripts/dominance/w05-graphql-verified-overlay.mjs");
 assert.equal(proof.overlaySourceProof.candidateSourceSha256,studySources.find(x=>x.name==="w05-graphql-verified-overlay.mjs").sha256);
 const sourceHashes=proof.sourceHashes;
 for(const [label,repo] of [["packageBase",packageBaseRepo],["baseline",baselineRepo],["candidate",process.cwd()]])assert.equal(sourceHashes[label+"RawSha256"],sha(readFileSync(join(repo,"src/raw/index.ts"))));
 assert.notEqual(sourceHashes.baselineRawSha256,sourceHashes.candidateRawSha256);
 assert.equal(sourceHashes.baselineRecoveryOverlaySha256,sha(readFileSync(join(baselineRepo,"scripts/dominance/w05-graphql-verified-overlay.mjs"))));
 assert.equal(sourceHashes.candidateRecoveryOverlaySha256,proof.overlaySourceProof.candidateSourceSha256);
 assert.equal(sourceHashes.baselineRecoveryOverlaySha256,sourceHashes.candidateRecoveryOverlaySha256);
 assert.equal(sourceHashes.historicalRecoveryOverlaySha256,proof.overlaySourceProof.historicalSourceSha256);
 const built={packageBase:inventory(join(packageBaseRepo,"dist")),baseline:inventory(join(baselineRepo,"dist")),candidate:inventory(resolve("dist"))};
 assert.deepEqual(differences(built.packageBase,built.baseline),["raw/index.d.ts","raw/index.js"]);
 assert.deepEqual(differences(built.baseline,built.candidate),["raw/index.js"]);
 assert.equal(built.packageBase.get("raw/index.js"),packageRawSha);assert.equal(built.baseline.get("raw/index.js"),oldRawSha);
 assert.deepEqual(proof.buildInventories.baseToBaselineChanged,["raw/index.d.ts","raw/index.js"]);
 assert.deepEqual(proof.buildInventories.changed,["raw/index.js"]);assert.equal(proof.buildInventories.count,built.baseline.size);
 for(const label of ["packageBase",...labels])assert.equal(proof.buildInventories[label+"Digest"],treeSha(built[label]));
 assert.deepEqual(proof.sharedControlOverlays.map(x=>x.path),controlChanges);
 initialInventories={baseline:inventory(baselineLane.pkg),candidate:inventory(candidateLane.pkg)};
 assert.deepEqual(differences(initialInventories.baseline,initialInventories.candidate),expectedChanges);
 const reconstructedBase=new Map(initialInventories.baseline);
 for(const item of proof.sharedControlOverlays){
  assert.equal(initialInventories.baseline.get(item.path),item.controlSha256);assert.notEqual(item.baseSha256,item.controlSha256);
  const baseExpected=item.path===overlayPath?sourceHashes.historicalRecoveryOverlaySha256:built.packageBase.get(item.path.slice(5));
  assert.equal(item.baseSha256,baseExpected);reconstructedBase.set(item.path,item.baseSha256);
 }
 assert.equal(treeSha(reconstructedBase),baseStage.installedInventoryDigest);assert.equal(baseStage.installedFileCount,reconstructedBase.size);
 assert.equal(treeSha(reconstructedBase),proof.installedInventories.baseStageDigest);
 assert.deepEqual(proof.installedInventories.baseToBaselineChanged,controlChanges);
 assert.equal(treeSha(initialInventories.baseline),proof.installedInventories.baselineDigest);
 assert.equal(treeSha(initialInventories.candidate),proof.installedInventories.candidateDigest);
 assert.deepEqual(proof.installedInventories.changed,expectedChanges);assert.equal(proof.installedInventories.count,initialInventories.baseline.size);
 assert.deepEqual(proof.additionalCandidateOverlays.map(x=>x.path),expectedChanges);
 for(const extra of proof.additionalCandidateOverlays){assert.equal(initialInventories.baseline.get(extra.path),extra.baselineSha256);assert.equal(initialInventories.candidate.get(extra.path),extra.candidateSha256);assert.notEqual(extra.baselineSha256,extra.candidateSha256);}
 for(const label of labels){
  assert.deepEqual(hashes(lanes[label]),proof.installedModuleHashes[label]);assert.deepEqual(finalHashes(lanes[label]),proof.installedFinalFileHashes[label]);
  assert.equal(initialInventories[label].get(rawPath),built[label].get("raw/index.js"));assert.equal(initialInventories[label].get(declarationPath),built[label].get("raw/index.d.ts"));
  for(const item of prior.overlayProof.installedOverlayHashes){
   const expected=item.path===overlayPath?sourceHashes.candidateRecoveryOverlaySha256:item.sha256;
   assert.equal(initialInventories[label].get(item.path),expected,"Historical base-overlay exception must be explicit");
  }
  const laneOut=join(out,label);mkdirSync(laneOut);dump(join(laneOut,"measurement-inputs.json"),manifest);
  dump(join(laneOut,"installation-proof.json"),{candidate,basePackageSha:baseStage.packageSha256,overlayProof:baseStage.historicalGraphqlOverlayProof,
   overlayProofStage:"Historical base stage before explicit final overlays; not a final installed-overlay identity claim",baseStage,
   sharedControlOverlays:proof.sharedControlOverlays,additionalCandidateOverlays:label==="candidate"?proof.additionalCandidateOverlays:[],
   installedModuleHashes:proof.installedModuleHashes[label],installedFinalFileHashes:proof.installedFinalFileHashes[label],
   finalInstalledInventoryDigest:treeSha(initialInventories[label]),verifiedComparisonProof:"../installation-proof.json",
   scope:label==="baseline"?"Historical package and GraphQL overlay followed by the frozen batch-four verified-publication control":
    "The same actual package and verified-publication installation, followed only by the candidate compiled sized-reader RawStore; not a newly qualified release tarball"});
 }
 dump(join(out,"measurement-inputs.json"),manifest);
 dump(join(out,"installation-proof.json"),{candidate,...proof,independentBuiltInventoryDigests:Object.fromEntries(["packageBase",...labels].map(label=>[label,treeSha(built[label])]))});
 let active=null;
 for(let scenarioOrdinal=0;scenarioOrdinal<scenarios.length;scenarioOrdinal++){
  const scenario=scenarios[scenarioOrdinal],workers={};
  for(const label of labels){
   const scenarioOut=join(out,label,scenario);mkdirSync(scenarioOut);
   assert.deepEqual(hashes(lanes[label]),proof.installedModuleHashes[label]);assert.deepEqual(finalHashes(lanes[label]),proof.installedFinalFileHashes[label]);
   const control=startWorker(label,lanes[label],scenario,join(out,label,"measurement-inputs.json"),join(scenarioOut,"worker-report.json"));
   workers[label]=control;allWorkers.push(control);
  }
  for(let round=0;round<8;round++)for(let position=0;position<38;position++){
   const index=(position+round*7)%38,c=manifest.cases[index];
   const ready=await Promise.all(labels.map(label=>workers[label].next()));
   for(const message of ready){
    assert.equal(message.type,"ready");assert.equal(message.phase,"sample");assert.equal(message.scenario,scenario);
    assert.equal(message.round,round);assert.equal(message.position,position);assert.equal(message.index,index);assert.equal(message.identity,key(c));
   }
   const first=labels[(round*38+position+scenarioOrdinal)%2],order=[first,labels.find(label=>label!==first)];
   for(const label of order){
    assert.equal(active,null);active={label,scenario,round,position};
    await workers[label].send({type:"run",phase:"sample",round,position});
    const done=await workers[label].next();assert.equal(done.type,"done");assert.equal(done.phase,"sample");
    assert.equal(done.round,round);assert.equal(done.position,position);if("scenario"in done)assert.equal(done.scenario,scenario);
    active=null;
   }
   const row={scenario,round,position,index,identity:key(c),first,order,completed:true};
   schedules.push(row);appendFileSync(schedulePath,JSON.stringify(row)+"\n");
  }
  // Hold both diagnostic passes until all 304 pairs are complete. The other
  // worker remains idle while a diagnostic/report pass and process exit finish.
  const diagnosticReady=await Promise.all(labels.map(label=>workers[label].next()));
  for(const message of diagnosticReady){assert.equal(message.type,"ready");assert.equal(message.phase,"diagnostic");if("scenario"in message)assert.equal(message.scenario,scenario);}
  for(const label of labels){
   assert.equal(active,null);await workers[label].send({type:"run",phase:"diagnostic"});
   const receipt=await workers[label].finish(),reportPath=join(out,label,scenario,"worker-report.json"),text=readFileSync(reportPath,"utf8"),report=JSON.parse(text);
   assert.equal(report.scenario,scenario);assert.equal(report.candidate,candidate);assert.equal(report.samples.length,304);
   for(const [field,value] of Object.entries(proof.installedModuleHashes[label]))assert.equal(report[field],value);
   assert.deepEqual(hashes(lanes[label]),proof.installedModuleHashes[label]);assert.deepEqual(finalHashes(lanes[label]),proof.installedFinalFileHashes[label]);
   reports[label].push(report);workerReceipts.push({...receipt,reportSha256:sha(text)});
   dump(join(out,label,scenario,"worker-receipt.json"),workerReceipts.at(-1));
  }
 }
 for(const label of labels){
  assert.deepEqual(sorted(inventory(lanes[label].pkg)),sorted(initialInventories[label]),label+" installed package changed during workers");
  evidence[label]=verifyCostEvidence({manifest,prior,provenance,workerReports:reports[label],out:join(out,label),tokens});
  dump(join(out,label,"report.json"),{...evidence[label],comparisonArm:label,installationProof:proof,
   installedModuleHashes:proof.installedModuleHashes[label],installedFinalFileHashes:proof.installedFinalFileHashes[label],
   baseStageProofOnly:true,measurement:{...evidence[label].measurement,scope:"Actual installed reducer with the declared arm recovery overlay and real default RawStore; unchanged worker timer"},productionQualified:false});
  assert.deepEqual(evidence[label].errors,[],label+" independent evidence verification failed");
 }
 assert.equal(schedules.length,608);assert.equal(sha(readFileSync(schedulePath)),sha(schedules.map(x=>JSON.stringify(x)+"\n").join("")));
 const sampleKey=x=>x.scenario+"/"+x.round+"/"+x.position;
 const sampleMaps=Object.fromEntries(labels.map(label=>[label,new Map(evidence[label].sampleAudit.map(x=>[sampleKey(x),x]))]));
 for(const label of labels)assert.equal(sampleMaps[label].size,608);
 const allIds=new Set(),pairs=[];
 for(const schedule of schedules){
  const a=sampleMaps.baseline.get(sampleKey(schedule)),b=sampleMaps.candidate.get(sampleKey(schedule));assert.ok(a&&b);
  assert.equal(a.identity,schedule.identity);assert.equal(a.index,schedule.index);
  for(const field of ["scenario","round","position","index","identity","corpus","id","layout","eligible","accepted","sourceBytes","nativeTokens","sourceSha","bodySha","recordsBefore","recordsAfter","bytesBefore","bytesAfter"])assert.equal(b[field],a[field],"Paired "+field);
  if(a.accepted){
   for(const row of [a,b]){assert.ok(!allIds.has(row.recallId),"Recall ID reused across comparison arms");allIds.add(row.recallId);}
  }else assert.equal(a.viewSha,b.viewSha);
  pairs.push({...schedule,eligible:a.eligible,accepted:a.accepted,sourceSha:a.sourceSha,bodySha:a.bodySha,sourceBytes:a.sourceBytes,
   recordsBefore:a.recordsBefore,recordsAfter:a.recordsAfter,serializedBytesBefore:a.bytesBefore,serializedBytesAfter:a.bytesAfter,
   baselineMs:a.reduceMs,candidateMs:b.reduceMs,differenceMs:b.reduceMs-a.reduceMs,
   candidateToBaselineRatio:a.reduceMs>0?b.reduceMs/a.reduceMs:null,baselineEffectiveTokens:a.effectiveTokens,candidateEffectiveTokens:b.effectiveTokens});
 }
 assert.equal(allIds.size,704);assert.equal(pairs.filter(x=>x.accepted).length,352);assert.equal(pairs.filter(x=>!x.accepted).length,256);
 const comparisons=[];
 for(const scenario of scenarios){
  const selected=pairs.filter(x=>x.scenario===scenario),admitted=selected.filter(x=>x.accepted);
  assert.equal(selected.length,304);assert.equal(admitted.length,176);
  const firstCounts=Object.fromEntries(labels.map(label=>[label,selected.filter(x=>x.first===label).length]));
  const admittedFirstCounts=Object.fromEntries(labels.map(label=>[label,admitted.filter(x=>x.first===label).length]));
  assert.deepEqual(firstCounts,{baseline:152,candidate:152});assert.deepEqual(admittedFirstCounts,{baseline:88,candidate:88});
  const byCase=manifest.cases.map(c=>{
   const observations=selected.filter(x=>x.identity===key(c));assert.equal(observations.length,8);
   for(const label of labels)assert.equal(observations.filter(x=>x.first===label).length,4);
   return {identity:key(c),eligible:c.eligible,accepted:c.accepted,pairs:8,baselineFirst:4,candidateFirst:4,
    baselineMs:quantiles(observations.map(x=>x.baselineMs)),candidateMs:quantiles(observations.map(x=>x.candidateMs)),differenceMs:quantiles(observations.map(x=>x.differenceMs))};
  });
  comparisons.push({scenario,pairs:selected.length,admittedPairs:admitted.length,firstCounts,admittedFirstCounts,byCase,
   baseline:evidence.baseline.scenarios.find(x=>x.scenario===scenario),candidate:evidence.candidate.scenarios.find(x=>x.scenario===scenario),
   allPairedDifferenceMs:quantiles(selected.map(x=>x.differenceMs)),admittedPairedDifferenceMs:quantiles(admitted.map(x=>x.differenceMs)),
   admittedPairedRatios:quantiles(admitted.map(x=>x.candidateToBaselineRatio).filter(x=>x!==null)),
   admittedCandidateFaster:admitted.filter(x=>x.differenceMs<0).length,admittedEqual:admitted.filter(x=>x.differenceMs===0).length,
   differencesArePairedRawDurations:true,storageOnlyCausalDecomposition:false});
 }
 for(const source of studySources)assert.equal(sha(readFileSync(new URL("./"+source.name,import.meta.url))),source.sha256,"Study source changed during comparison");
 const report={schema:"hugr-lean/dominance/w05-paired-sized-read/1",candidate,correctnessDisposition:"PAIRED_SIZED_READ_EVIDENCE_PASS",errors:[],
  disposition:"HOLD_PRODUCTION_QUALIFICATION",latencyDisposition:evidence.candidate.latencyDisposition,tokenFloorDisposition:evidence.candidate.tokenFloorDisposition,
  latencyTargetMet:evidence.candidate.latencyTargetMet,tokenFloorPassed:evidence.candidate.tokenFloorPassed,
  candidateEngineeringGatePassed:evidence.candidate.latencyTargetMet&&evidence.candidate.tokenFloorPassed,
  uniqueObservations:38,originalEligible:24,admittedObservations:22,originalNativeControls:14,refusedObservations:16,
  pairedAttempts:608,actualReducerCalls:1216,admittedCalls:704,refusedCalls:512,actualCliRecalls:704,
  roundsPerScenarioPerArm:8,peakRecordsPerGrowingStore:176,cohortDecisionsPerArm:96,independentCaseCount:38,
  schedule:{path:"pair-schedule.jsonl",sha256:sha(readFileSync(schedulePath)),firstArm:"(round * 38 + position + scenarioOrdinal) % 2; 0 baseline, 1 candidate",
   caseIndex:"(position + round * 7) % 38",oneActiveReducerCall:true,diagnosticsAfterBothPrimaryWorkers:true,schedulingDurationsClaimed:false},
  comparisonScope:"Same Linux runner; isolated persistent workers/stores; only final compiled RawStore reader differs; identical declaration and verified recovery overlay; each reducer creates its default store per call",
  historicalPackageProofStage:"base stage before explicit final overlays",finalHistoricalRecoveryOverlayUnchanged:false,
  storePairing:"Same ordered source contents, record counts and serialized occupancy; record IDs and timestamps are independently generated",
  historicalBaseline:{candidate:"48b45e7be59794eec0b4a650a4ff69732e36543a",controlCommit:"2a0d1b6648cd1f349827177f2febccacbfe6e104",reportSha256:"59c1f13ed291e8b923c8b3b5ed88a9f2ef95ad25202748bbec11eb535afedfac",rawSha256:oldRawSha,historicalTimingsUsedAsControl:false},
  measurementScope:{...evidence.candidate.measurement,scope:"Actual installed reducer with verified publication, including real storage and exact readback; unchanged worker timer"},provenance,installationProof:proof,studySources,workerReceipts,comparisons,pairs,
  laneEvidence:labels.map(label=>({label,path:label+"/report.json",sha256:sha(readFileSync(join(out,label,"report.json"))),
   correctnessDisposition:evidence[label].correctnessDisposition,latencyTargetMet:evidence[label].latencyTargetMet,tokenFloorPassed:evidence[label].tokenFloorPassed})),
  environment:{node:process.version,platform:process.platform,arch:process.arch,kernel:release(),cpuModel:cpus()[0]?.model??"unknown",logicalCpus:cpus().length,totalMemoryBytes:totalmem(),runnerOS:process.env.RUNNER_OS??null},
  modelCalls:0,producerRequests:0,nativeProcessTimingQualified:false,fullPostCaptureTimingQualified:false,modelUtilityQualified:false,productionQualified:false,
  previousQualificationTransferred:false,noObservationsRemoved:true};
 dump(join(out,"report.json"),report);
 console.log("SIZED_READ_COMPARISON "+JSON.stringify({candidate,correctness:report.correctnessDisposition,latencyTargetMet:report.latencyTargetMet,tokenFloorPassed:report.tokenFloorPassed,actualReducerCalls:1216,uniqueObservations:38}));
}catch(error){
 dump(join(out,"study-error.json"),{candidate,error:String(error?.stack??error),completedPairs:schedules.length,workerReceipts:allWorkers.map(childReceipt),productionQualified:false});
 console.error(String(error?.stack??error));process.exitCode=1;
}finally{
 const cleanup=await Promise.allSettled(allWorkers.map(worker=>worker.shutdown()));
 for(const result of cleanup)if(result.status==="rejected"){console.error(String(result.reason));process.exitCode=1;}
 enc.free();if(fixtureRoot&&cleanup.every(x=>x.status==="fulfilled"))await rm(fixtureRoot,{recursive:true,force:true});
}
