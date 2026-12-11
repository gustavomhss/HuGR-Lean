// Independent persisted-byte audit. No reducer, producer, request or recall execution.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {createRequire} from "node:module";
import {readFileSync,writeFileSync} from "node:fs";
import {join,resolve,relative,isAbsolute} from "node:path";

const args=process.argv.slice(2);assert.equal(args.length,2);
const [out,deps]=args.map(x=>resolve(x)),sha=b=>createHash("sha256").update(b).digest("hex");
function bytes(path){
 assert.equal(typeof path,"string");assert.ok(!isAbsolute(path));
 const full=resolve(out,path),rel=relative(out,full);assert.ok(rel!==""&&!rel.startsWith("..")&&!isAbsolute(rel));
 return readFileSync(full);
}
const utf8=b=>{const s=new TextDecoder("utf-8",{fatal:true,ignoreBOM:true}).decode(b);assert.ok(Buffer.from(s).equals(b));return s;};
const read=path=>JSON.parse(utf8(bytes(path)));
const pin=(path,digest)=>{const b=bytes(path);assert.equal(sha(b),digest,path);return JSON.parse(utf8(b));};
const inputCandidate="18420f6eef7b05e0e2dcedb413d806ea015ff90e";
const semantic=pin("semantic/report.json","180ca4d001342217d2aca8e185af6d0df9bab5e2a8f363013004273a4237bb7e");
const manifest=pin("semantic/manifest.json","bbe15b563e9fd099940e669427a347e488fc5727509236f50e9a9149d7d50a3e");
const oldQualification=pin("input-proof/numeric-qualification.json","949a25b796b7f4b373a93b2c662a14ae3b7fa8961536926c4a3d54a03b485356");
const oldNative=pin("input-proof/numeric-native.json","9af72a35f13cdad4cc7e985051f1b08ba98c48d6f7b7ee6d9891f054e80235f3");
for(const r of [semantic,manifest,oldQualification,oldNative])assert.equal(r.candidate,inputCandidate);
assert.equal(semantic.disposition,"NUMERIC_SEMANTIC_AND_FACT_RECONSTRUCTION_PASS");
assert.equal(oldQualification.disposition,"NUMERIC_COVERAGE_GATES_PASS_OVERALL_HOLD");
assert.equal(manifest.querySha256,"5734100704c67c9132dcb506b454d99a042aed6b6b77faffa0b8e44d06d1a663");
assert.equal(sha(manifest.query),manifest.querySha256);
const native=read("native/report.json"),controls=read("controls/report.json"),mutation=read("controls/mutation-report.json");
const candidate=process.env.GITHUB_SHA??native.candidate;assert.match(candidate,/^[a-f0-9]{40}$/u);assert.notEqual(candidate,inputCandidate);
for(const r of [native,controls,mutation]){assert.equal(r.candidate,candidate);assert.deepEqual(r.errors,[]);}
assert.equal(native.protocol,"W05_POST_LITERAL_V1");assert.equal(controls.protocol,"W05_POST_LITERAL_V1");
assert.equal(native.disposition,"POST_LITERAL_INSTALLED_OUTPUT_AND_TARGETED_NATIVE_PASS");
assert.equal(native.controls.length,65);assert.ok(native.controls.every(c=>c.passed===true));
assert.equal(native.requestReceipts.length,119);assert.ok(native.requestReceipts.every(r=>r.ok===true));
assert.equal(controls.controls.length,56);assert.ok(controls.controls.every(c=>c.passed===true));
assert.equal(controls.disposition,"POST_PURE_CONTROLS_PASS");assert.equal(controls.noIoCalls,0);
assert.equal(controls.exactArgvEntries,9);assert.equal(controls.querySha256,manifest.querySha256);
assert.equal(controls.candidateSourcesPreserved,true);assert.deepEqual(controls.sourceHashesAfter,controls.sourceHashesBefore);
assert.equal(controls.mutationReportSha256,sha(bytes("controls/mutation-report.json")));
assert.equal(mutation.disposition,"POST_CANONICAL_MUTATION_PASS");
for(const r of [controls,mutation]){assert.equal(r.modelCalls,0);assert.equal(r.producerRequests,0);}
assert.equal(mutation.results.length,2);
assert.equal(mutation.results[0].exitCode,0);assert.equal(mutation.results[1].exitCode,1);
assert.equal(mutation.results[1].mutationRejected,true);
assert.equal(mutation.results[1].expectedFailure,"ERR_ASSERTION: duplicate query members must be rejected");
for(const r of mutation.results){
 assert.equal(r.signal,null);assert.equal(r.tests,1);
 assert.equal(sha(bytes("controls/"+r.name+".tap")),r.logSha256);
}
assert.match(utf8(bytes("controls/drop-canonical-equality.tap")),/duplicate query members must be rejected/u);
assert.deepEqual(mutation.sourceHashesAfter,mutation.sourceHashesBefore);
assert.equal(mutation.candidateSourcesPreserved,true);
assert.equal(native.literalPostQualified,true);assert.equal(native.originalStdinPostPassthroughQualified,true);
assert.equal(native.tokenFloorQualified,true);assert.equal(native.installedRecallExact,true);
for(const key of ["originalPostRouteQualified","latencyQualified","utilityQualified","productionQualified","fullNativeQualified","storagePerformanceRerun"])assert.equal(native[key],false,key);
assert.equal(native.modelCalls,0);assert.equal(native.installedRecallCount,26);
assert.equal(native.finalInstallationAudit.unchanged,true);assert.equal(native.overlayProof.rawStoreUnchanged,true);
assert.equal(native.overlayProof.numericProjectionUnchanged,true);assert.equal(native.overlayProof.oldPinnedModuleUnchanged,true);
assert.equal(native.overlayProof.commonNumericDigest,oldNative.overlayProof.installedInventories.candidateDigest);
assert.equal(native.overlayProof.installedInventories.baselineCount,405);assert.equal(native.overlayProof.installedInventories.candidateCount,407);
assert.deepEqual(native.overlayProof.installedInventories.changed,["dist/cli/curl-json.js","dist/cli/w05-graphql-post-overlay.mjs","dist/profiles/w05-graphql-post-projection.mjs"]);
assert.equal(native.overlayProof.additionalCandidateOverlays.length,3);
assert.equal(native.overlayProof.installedRawSha256,oldNative.overlayProof.installedRawSha256);
assert.equal(native.finalInstallationAudit.baselineDigest,native.overlayProof.installedInventories.baselineDigest);
assert.equal(native.finalInstallationAudit.candidateDigest,native.overlayProof.installedInventories.candidateDigest);
assert.equal(native.inputEvidence.candidate,inputCandidate);assert.equal(native.inputEvidence.recoveryBlockUnchanged,true);
assert.equal(native.inputEvidence.historicalControlsRerun,false);assert.equal(native.inputEvidence.priorControls,178);
for(const key of Object.keys(controls.sourceHashesBefore)){
 if(Object.hasOwn(native.studySourceHashes,key))assert.equal(controls.sourceHashesBefore[key],native.studySourceHashes[key]);
}

const require=createRequire(join(deps,"package.json"));
assert.equal(JSON.parse(readFileSync(join(deps,"node_modules/@dqbd/tiktoken/package.json"),"utf8")).version,"1.0.22");
const enc=require("@dqbd/tiktoken").get_encoding("o200k_base"),tokens=s=>enc.encode(s,[],[]).length;
const requests=[],observations=[],recallIds=new Set();let archiveRecalls=0,refusals=0;
function recall(row,source){
 assert.match(row.recallId,/^[a-f0-9]{32}$/u);assert.ok(!recallIds.has(row.recallId));recallIds.add(row.recallId);
 const b=bytes("native/"+row.recallPath);assert.ok(b.equals(source));
 assert.equal(sha(b),row.recalledSha);assert.equal(b.length,row.recalledBytes);
 return b;
}
try{
 for(let i=0;i<native.requestReceipts.length;i++){
  const r=native.requestReceipts[i];
  for(const [pathKey,hashKey,sizeKey] of [["bodyPath","bodySha","bodyBytes"],["outputPath","outputSha","outputBytes"],["stderrPath","stderrSha","stderrBytes"]]){
   const b=bytes("native/"+r[pathKey]);assert.equal(sha(b),r[hashKey]);assert.equal(b.length,r[sizeKey]);
  }
  const body=bytes("native/"+r.bodyPath),stdout=bytes("native/"+r.outputPath),stderr=bytes("native/"+r.stderrPath);
  assert.ok(["POST","GET"].includes(r.method));
  let query=null;
  if(r.method==="POST"){
   try{const j=JSON.parse(utf8(body));if(j&&typeof j==="object"&&!Array.isArray(j)&&typeof j.query==="string")query=j.query;}catch{}
  }else{
   assert.equal(body.length,0);const values=new URL(r.target,"https://127.0.0.1").searchParams.getAll("query");
   if(values.length===1)query=values[0];
  }
  assert.equal(r.querySha,query===null?null:sha(query));
  requests.push({r,body,stdout,stderr});
 }
 assert.equal(manifest.cases.length,38);assert.equal(native.archive.length,38);
 assert.equal(new Set(manifest.cases.map(x=>x.identity)).size,38);
 assert.equal(manifest.cases.filter(c=>c.eligible).length,24);
 assert.equal(manifest.cases.filter(c=>c.accepted).length,24);
 const canonicalBody=Buffer.from(JSON.stringify({query:manifest.query}),"utf8");
 const usedArchiveRequests=new Set();
 for(let index=0;index<38;index++){
  const c=manifest.cases[index],a=native.archive[index];assert.equal(c.index,index);assert.equal(a.index,index);
  for(const key of ["identity","corpus","id","layout","eligible","sourceSha","sourceBytes","nativeTokens"])assert.equal(a[key],c[key],key);
  assert.equal(c.sourcePath,"sources/"+index+".bin");const source=bytes("semantic/"+c.sourcePath);
  assert.equal(sha(source),c.sourceSha);assert.equal(source.length,c.sourceBytes);assert.equal(tokens(utf8(source)),c.nativeTokens);
  for(const lane of ["baseline","candidate"]){
   const x=a[lane],accepted=lane==="candidate"&&c.accepted;
   assert.equal(x.accepted,accepted);assert.equal(x.status,0);
   assert.equal(x.viewPath,"views/"+lane+"/"+index+".txt");
   const visible=bytes("native/"+x.viewPath),text=utf8(visible);assert.equal(sha(visible),x.viewSha);
   const count=tokens(text);assert.equal(count,x.effectiveTokens);
   assert.ok(Number.isInteger(x.requestIndex)&&x.requestIndex>=0&&x.requestIndex<119);
   assert.ok(!usedArchiveRequests.has(x.requestIndex));usedArchiveRequests.add(x.requestIndex);
   const request=requests[x.requestIndex];assert.equal(request.r.lane,lane);assert.equal(request.r.method,"POST");
   assert.equal(request.r.contentType,"application/json");assert.ok(request.body.equals(canonicalBody));
   assert.equal(request.r.querySha,manifest.querySha256);assert.equal(request.r.status,0);
   assert.equal(request.r.sourceSha,c.sourceSha);assert.equal(request.r.httpStatus,200);assert.equal(request.r.argsCount,10);
   assert.equal(Boolean(request.r.wrapperIdentity),lane==="candidate");assert.ok(request.r.descriptors.every(d=>d.tty===true));
   assert.ok(request.stdout.equals(visible));assert.equal(request.stderr.length,0);
   if(accepted){
    assert.equal(c.bodyPath,"bodies/"+index+".txt");const body=bytes("semantic/"+c.bodyPath);
    assert.equal(sha(body),c.bodySha);assert.equal(x.bodySha,c.bodySha);
    const footer="# original "+source.length+" bytes SHA-256 "+c.sourceSha+"\n[full output: hugr-lean recall "+x.recallId+"]\n";
    assert.equal(text,utf8(body)+footer);assert.equal(sha(footer),x.actualFooterSha);
    assert.equal(x.recallPath,"recalls/candidate/"+index+".bin");recall(x,source);
    assert.equal(x.installedRecallExact,true);assert.equal(x.storedRecordExact,true);archiveRecalls++;
   }else{assert.ok(visible.equals(source));assert.equal(count,c.nativeTokens);refusals++;}
   observations.push({identity:c.identity,corpus:c.corpus,layout:c.layout,eligible:c.eligible,lane,before:c.nativeTokens,after:count});
  }
 }
 assert.equal(usedArchiveRequests.size,76);assert.equal(observations.length,76);assert.equal(archiveRecalls,24);assert.equal(refusals,52);
 assert.equal(native.getRecalls.length,2);assert.deepEqual(native.getRecalls.map(r=>r.lane).sort(),["baseline","candidate"]);
 for(const r of native.getRecalls){
  assert.ok(Number.isInteger(r.sourceIndex));const c=manifest.cases[r.sourceIndex];assert.ok(c.accepted);
  recall(r,bytes("semantic/"+c.sourcePath));
  assert.ok(Number.isInteger(r.requestIndex)&&!usedArchiveRequests.has(r.requestIndex));
  const request=requests[r.requestIndex];assert.equal(request.r.method,"GET");assert.equal(request.r.lane,r.lane);
  assert.equal(request.r.querySha,manifest.querySha256);assert.equal(request.r.status,0);
  assert.equal(request.r.sourceSha,c.sourceSha);assert.equal(request.r.argsCount,4);assert.ok(request.r.wrapperIdentity);
  const body=bytes("semantic/"+c.bodyPath);
  const footer="# original "+c.sourceBytes+" bytes SHA-256 "+c.sourceSha+"\n[full output: hugr-lean recall "+r.recallId+"]\n";
  assert.equal(utf8(request.stdout),utf8(body)+footer);assert.equal(request.stderr.length,0);
  assert.equal(r.viewPath,"get-views/"+r.lane+"/"+r.sourceIndex+".txt");const view=bytes("native/"+r.viewPath);
  assert.ok(view.equals(request.stdout));assert.equal(sha(view),r.viewSha);assert.equal(tokens(utf8(view)),r.effectiveTokens);
  assert.equal(r.bodySha,c.bodySha);assert.equal(sha(footer),r.actualFooterSha);
 }
 assert.equal(recallIds.size,26);
 assert.equal(native.getWitnesses.length,2);
 const generic=native.getWitnesses.find(w=>w.label==="wrong-query-generic");assert.ok(generic);
 const genericA=requests[generic.baseline.requestIndex],genericB=requests[generic.candidate.requestIndex];
 for(const [lane,request] of [["baseline",genericA],["candidate",genericB]]){
  assert.equal(request.r.method,"GET");assert.equal(request.r.lane,lane);assert.equal(request.r.status,0);
  assert.equal(request.r.querySha,sha(manifest.query+"\n"));assert.equal(sha(request.stdout),generic[lane].viewSha);
  assert.equal(tokens(utf8(request.stdout)),generic[lane].effectiveTokens);assert.equal(request.stderr.length,0);
 }
 assert.equal(genericA.r.argvSha,genericB.r.argvSha);assert.ok(genericA.stdout.equals(genericB.stdout));
 assert.equal(native.originalStdinWitnesses.length,5);const originalRequests=new Set();let originalSuccesses=0,originalFailures=0;
 for(const witness of native.originalStdinWitnesses){
  const c=manifest.cases[witness.sourceIndex];assert.ok(c);const source=bytes("semantic/"+c.sourcePath);
  const a=requests[witness.baselineRequestIndex],b=requests[witness.candidateRequestIndex];
  for(const [lane,request,index] of [["baseline",a,witness.baselineRequestIndex],["candidate",b,witness.candidateRequestIndex]]){
   assert.ok(!usedArchiveRequests.has(index)&&!originalRequests.has(index));originalRequests.add(index);
   assert.equal(request.r.lane,lane);assert.equal(request.r.method,"POST");assert.equal(request.r.mode,"original-stdin");
   assert.equal(request.r.contentType,"application/json");assert.equal(request.r.status,witness.status);assert.equal(request.r.argsCount,16);
   assert.equal(request.r.wrapperIdentity,null);assert.equal(request.r.sourceSha,c.sourceSha);
   assert.equal(request.r.bodySha,witness.requestBodySha);assert.ok(request.stdout.equals(source));
   assert.equal(request.r.descriptors.length,3);assert.ok(request.r.descriptors.every(d=>d.tty===false));
   assert.equal(new Set(request.r.descriptors.map(d=>d.device+":"+d.inode)).size,3);
  }
  assert.equal(a.r.argvSha,b.r.argvSha);assert.equal(a.r.querySha,b.r.querySha);assert.ok(a.body.equals(b.body));
  assert.ok(a.stdout.equals(b.stdout));assert.ok(a.stderr.equals(b.stderr));
  if(witness.status===0){originalSuccesses++;assert.equal(a.stderr.length,0);assert.equal(a.r.httpStatus,200);assert.equal(b.r.httpStatus,200);}
  else{assert.equal(witness.status,22);originalFailures++;assert.ok(a.stderr.length>0);assert.equal(a.r.httpStatus,503);assert.equal(b.r.httpStatus,503);}
 }
 assert.equal(originalSuccesses,4);assert.equal(originalFailures,1);assert.equal(originalRequests.size,10);
 const cohorts=[];const expectedNative=[31854,51480,33154,53548,26646,42568];let cursor=0;
 for(const corpus of ["development","holdout","v3"])for(const layout of ["compact","pretty"]){
  const rows=observations.filter(x=>x.eligible&&x.corpus===corpus&&x.layout===layout),a=rows.filter(x=>x.lane==="baseline"),b=rows.filter(x=>x.lane==="candidate");
  assert.equal(a.length,4);assert.equal(b.length,4);
  const before=b.reduce((n,r)=>n+r.before,0),baselineAfter=a.reduce((n,r)=>n+r.after,0),after=b.reduce((n,r)=>n+r.after,0);
  assert.equal(before,expectedNative[cursor++]);assert.equal(baselineAfter,before);
  const saved=native.cohorts.find(x=>x.corpus===corpus&&x.layout===layout);assert.ok(saved);
  for(const [key,value] of Object.entries({before,baselineAfter,after}))assert.equal(saved[key],value);
  const floorPassed=after*10<=before*3;assert.ok(floorPassed);assert.equal(saved.floorPassed,true);
  assert.equal(saved.integer70Budget,Math.floor(before*3/10));
  cohorts.push({corpus,layout,count:4,before,baselineAfter,after,integer70Budget:Math.floor(before*3/10),reductionPct:100*(1-after/before),floorPassed});
 }
 assert.equal(native.cohorts.length,6);
 const result={candidate,inputCandidate,disposition:"LITERAL_POST_ROUTE_AND_RECOVERY_PASS_OVERALL_HOLD",
  sourceCases:38,eligible:24,nativeControls:65,requests:119,parserControls:controls.controls.length,
  archiveViewsChecked:76,archiveRecallsChecked:24,getRecallsChecked:2,actualRecallsChecked:26,exactArchiveRefusalsChecked:52,
  requestBodiesChecked:119,originalStdinPairsChecked:5,genericGetPairsChecked:1,cohorts,completeOutputTokenization:true,rawStoreUnchanged:true,
  literalPostQualified:true,originalStdinPostPassthroughQualified:true,originalPostRouteQualified:false,
  latencyQualified:false,utilityQualified:false,productionQualified:false,modelCalls:0,
  nativeReportSha256:sha(bytes("native/report.json")),controlsReportSha256:sha(bytes("controls/report.json")),mutationReportSha256:sha(bytes("controls/mutation-report.json"))};
 writeFileSync(join(out,"qualification.json"),JSON.stringify(result,null,2)+"\n");console.log("POST_QUALIFICATION "+JSON.stringify(result));
}finally{enc.free();}
