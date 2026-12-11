// Recompute qualification from persisted complete output/recall bytes. No
// reducer or producer execution, no provider calls and no new latency claim.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {createRequire} from "node:module";
import {readFileSync,writeFileSync} from "node:fs";
import {join,resolve} from "node:path";
const args=process.argv.slice(2);assert.equal(args.length,2);
const [out,deps]=args.map(x=>resolve(x)),sha=b=>createHash("sha256").update(b).digest("hex");
const read=p=>JSON.parse(readFileSync(p,"utf8"));
const semantic=read(join(out,"semantic/report.json")),manifest=read(join(out,"semantic/manifest.json"));
const native=read(join(out,"native/report.json")),mutation=read(join(out,"mutation/report.json"));
const candidate=process.env.GITHUB_SHA??native.candidate;assert.match(candidate,/^[a-f0-9]{40}$/u);
for(const r of [semantic,manifest,native,mutation])assert.equal(r.candidate,candidate);
for(const r of [semantic,native,mutation])assert.deepEqual(r.errors,[]);
assert.equal(semantic.disposition,"NUMERIC_SEMANTIC_AND_FACT_RECONSTRUCTION_PASS");
for(const [rows,count] of [[semantic.historicalControls,105],[semantic.numericControls.controls,31],[semantic.numericMutationControls,42]]){
 assert.equal(rows.length,count);assert.ok(rows.every(x=>x.passed));
}
assert.deepEqual(semantic.numericControls.errors,[]);
assert.equal(mutation.disposition,"NUMERIC_CANONICAL_MUTATION_PASS");assert.equal(mutation.candidateSourcesPreserved,true);
assert.equal(mutation.results.length,2);assert.equal(mutation.results[0].exitCode,0);assert.equal(mutation.results[1].exitCode,1);
assert.equal(mutation.results[1].mutationRejected,true);assert.equal(mutation.results[1].expectedFailure,"ERR_ASSERTION: Missing expected exception");
for(const x of mutation.results){assert.equal(x.signal,null);assert.equal(x.tests,1);assert.equal(sha(readFileSync(join(out,"mutation",x.name+".tap"))),x.logSha256);}
assert.equal(native.disposition,"NUMERIC_INSTALLED_OUTPUT_FLOOR_AND_TARGETED_NATIVE_PASS");
assert.equal(native.controls.length,62);assert.ok(native.controls.every(x=>x.passed));
assert.equal(native.requestReceipts.length,114);assert.ok(native.requestReceipts.every(x=>x.ok));
assert.equal(native.targetedNativeQualified,true);assert.equal(native.tokenFloorQualified,true);assert.equal(native.installedRecallCount,46);
assert.equal(native.finalInstallationAudit.unchanged,true);
assert.equal(native.overlayProof.rawStoreUnchanged,true);assert.equal(native.overlayProof.oldPinnedModuleUnchanged,true);
assert.equal(native.overlayProof.additionalCandidateOverlays.length,4);assert.deepEqual(native.overlayProof.buildInventories.changed,[]);
for(const r of [semantic,native]){assert.equal(r.productionQualified,false);assert.equal(r.latencyQualified,false);assert.equal(r.modelCalls,0);}
assert.equal(native.utilityQualified,false);assert.equal(native.originalPostRouteQualified,false);assert.equal(native.storagePerformanceRerun,false);
assert.equal(sha(readFileSync(join(out,"semantic/manifest.json"))),semantic.manifestSha256);
assert.equal(native.manifestSha256,semantic.manifestSha256);
assert.equal(sha(readFileSync(join(out,"semantic/report.json"))),native.semanticReportSha256);
const require=createRequire(join(deps,"package.json"));assert.equal(read(join(deps,"node_modules/@dqbd/tiktoken/package.json")).version,"1.0.22");
const enc=require("@dqbd/tiktoken").get_encoding("o200k_base"),tokens=s=>enc.encode(s,[],[]).length;
const utf8=b=>{const text=new TextDecoder("utf-8",{fatal:true,ignoreBOM:true}).decode(b);assert.ok(Buffer.from(text).equals(b));return text;};
const ids=new Set(),observations=[];let recalls=0,refusals=0;
try{
 assert.equal(manifest.cases.length,38);assert.equal(native.archive.length,38);
 for(let index=0;index<38;index++){
  const c=manifest.cases[index],row=native.archive[index];assert.equal(c.index,index);assert.equal(row.index,index);
  for(const k of ["identity","corpus","id","layout","eligible","oldAccepted","sourceSha","sourceBytes","nativeTokens"])assert.equal(row[k],c[k]);
  assert.equal(row.expectedAccepted,c.accepted);assert.equal(c.sourcePath,"sources/"+index+".bin");
  const source=readFileSync(join(out,"semantic",c.sourcePath));assert.equal(sha(source),c.sourceSha);assert.equal(source.length,c.sourceBytes);assert.equal(tokens(utf8(source)),c.nativeTokens);
  for(const label of ["baseline","candidate"]){
   const x=row[label],accepted=label==="baseline"?c.oldAccepted:c.accepted;
   assert.equal(x.accepted,accepted);assert.equal(x.status,0);assert.equal(x.viewPath,"views/"+label+"/"+index+".txt");
   const bytes=readFileSync(join(out,"native",x.viewPath)),view=utf8(bytes);assert.equal(sha(bytes),x.viewSha);
   const count=tokens(view);assert.equal(count,x.effectiveTokens);
   if(accepted){
    assert.equal(c.bodyPath,"bodies/"+index+".txt");const body=readFileSync(join(out,"semantic",c.bodyPath));
    assert.equal(sha(body),c.bodySha);assert.equal(x.bodySha,c.bodySha);assert.match(x.recallId,/^[a-f0-9]{32}$/u);
    assert.ok(!ids.has(x.recallId));ids.add(x.recallId);
    const footer="# original "+source.length+" bytes SHA-256 "+c.sourceSha+"\n[full output: hugr-lean recall "+x.recallId+"]\n";
    assert.equal(view,utf8(body)+footer);assert.equal(sha(footer),x.actualFooterSha);
    assert.equal(x.recallPath,"recalls/"+label+"/"+index+".bin");const recall=readFileSync(join(out,"native",x.recallPath));
    assert.ok(recall.equals(source));assert.equal(sha(recall),x.recalledSha);assert.equal(recall.length,x.recalledBytes);
    assert.equal(x.installedRecallExact,true);assert.equal(x.storedRecordExact,true);recalls++;
   }else{assert.ok(bytes.equals(source));assert.equal(count,c.nativeTokens);refusals++;}
   observations.push({identity:c.identity,corpus:c.corpus,layout:c.layout,eligible:c.eligible,lane:label,before:c.nativeTokens,after:count,accepted});
  }
 }
 assert.equal(recalls,46);assert.equal(ids.size,46);assert.equal(refusals,30);assert.equal(observations.length,76);
 for(let i=0;i<native.requestReceipts.length;i++){
  const r=native.requestReceipts[i];assert.equal(r.outputPath,"requests/"+i+".txt");
  const b=readFileSync(join(out,"native",r.outputPath));assert.equal(b.length,r.outputBytes);assert.equal(sha(b),r.outputSha);
 }
 const cohorts=[];let baselineMisses=0;
 for(const corpus of ["development","holdout","v3"])for(const layout of ["compact","pretty"]){
  const rows=observations.filter(x=>x.corpus===corpus&&x.layout===layout&&x.eligible),a=rows.filter(x=>x.lane==="baseline"),b=rows.filter(x=>x.lane==="candidate");
  assert.equal(a.length,4);assert.equal(b.length,4);
  const before=b.reduce((n,x)=>n+x.before,0),after=b.reduce((n,x)=>n+x.after,0),baselineAfter=a.reduce((n,x)=>n+x.after,0);
  const saved=native.cohorts.find(x=>x.corpus===corpus&&x.layout===layout);assert.ok(saved);
  for(const [k,v] of Object.entries({before,after,baselineAfter}))assert.equal(saved[k],v);
  const passed=after*10<=before*3,baselinePassed=baselineAfter*10<=before*3;
  assert.equal(saved.floorPassed,passed);assert.equal(saved.integer70Budget,Math.floor(before*3/10));assert.ok(passed);
  if(!baselinePassed){baselineMisses++;assert.equal(corpus,"holdout");}
  cohorts.push({corpus,layout,before,baselineAfter,after,baselinePassed,passed,reductionPct:100*(1-after/before)});
 }
 assert.equal(native.cohorts.length,6);assert.equal(baselineMisses,2);
 const result={candidate,disposition:"NUMERIC_COVERAGE_GATES_PASS_OVERALL_HOLD",semanticControls:178,sourceCases:38,eligible:24,previouslyAdmitted:22,admitted:24,
  nativeControls:62,requests:114,completeViewsChecked:76,actualRecallsChecked:46,exactRefusalsChecked:30,cohorts,
  completeOutputTokenization:true,rawStoreUnchanged:true,latencyQualified:false,utilityQualified:false,originalPostRouteQualified:false,productionQualified:false,
  modelCalls:0,semanticReportSha256:sha(readFileSync(join(out,"semantic/report.json"))),nativeReportSha256:sha(readFileSync(join(out,"native/report.json"))),mutationReportSha256:sha(readFileSync(join(out,"mutation/report.json")))};
 writeFileSync(join(out,"qualification.json"),JSON.stringify(result,null,2)+"\n");console.log("NUMERIC_QUALIFICATION "+JSON.stringify(result));
}finally{enc.free();}
