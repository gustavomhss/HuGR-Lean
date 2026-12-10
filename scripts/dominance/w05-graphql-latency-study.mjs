// Archived, post-capture cost study only. No native activation or new producer/model calls.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {createRequire} from "node:module";
import {readFileSync,writeFileSync,mkdirSync} from "node:fs";
import {mkdtemp,rm} from "node:fs/promises";
import {tmpdir,cpus,totalmem,release} from "node:os";
import {join,resolve} from "node:path";
import {performance} from "node:perf_hooks";
import {RawStore} from "../../dist/raw/index.js";
import {verifiedProjection,isFrozenQuery,FROZEN_QUERY_SHA} from "./w05-graphql-inverse.mjs";
const [devArg,holdArg,proofArg,outArg,depsArg]=process.argv.slice(2);
assert.ok(depsArg);const [dev,hold,proof,out,deps]=[devArg,holdArg,proofArg,outArg,depsArg].map(x=>resolve(x));
const enc=createRequire(join(deps,"package.json"))("@dqbd/tiktoken").get_encoding("o200k_base");
const read=p=>JSON.parse(readFileSync(p,"utf8")),dump=(p,o)=>writeFileSync(p,JSON.stringify(o,null,2)+"\n");
const sha=b=>createHash("sha256").update(b).digest("hex"),token=s=>enc.encode(s,[],[]).length;
const exact=b=>{const s=new TextDecoder("utf-8",{fatal:true,ignoreBOM:true}).decode(b);assert.ok(Buffer.from(s).equals(b));return s;};
const ROUNDS=8,TARGET=10,MAX_BYTES=64*1024*1024;
const query=readFileSync(join(hold,"query.graphql"),"utf8");assert.equal(query,readFileSync(join(dev,"query.graphql"),"utf8"));assert.equal(sha(query),FROZEN_QUERY_SHA);assert.ok(isFrozenQuery(query));
mkdirSync(out,{recursive:true});
const evidence=read(join(proof,"report.json"));
assert.equal(evidence.disposition,"DEPENDENCY_FREE_FACT_ROUNDTRIP_PASS_OFFLINE_ONLY");
assert.equal(evidence.queryIdentityBound,true);assert.equal(evidence.querySha,FROZEN_QUERY_SHA);
assert.equal(evidence.referenceDepth,9);assert.equal(evidence.errors.length,0);assert.equal(evidence.controls.length,27);
assert.ok(evidence.controls.every(c=>c.passed));assert.equal(evidence.results.length,30);
const classes=["<=32KiB","32-64KiB","64-128KiB",">128KiB"];
const sizeClass=n=>classes[n<=32768?0:n<=65536?1:n<=131072?2:3];
const cases=[];
for(const [corpus,root,pin,count] of [["development",dev,"4d36bb0ca85b0cc1b3478938c15a780f3b160de5",14],["holdout",hold,"75aedb1eff6606aff9e9b6396d92ed5c40c29947",16]]){
 const report=read(join(root,"report.json"));assert.equal(report.candidate,pin);assert.equal(report.results.length,count);assert.equal(report.errors.length,0);
 assert.equal(report.querySha,FROZEN_QUERY_SHA);
 for(const r of report.results){
  const prior=evidence.results.find(x=>x.corpus===corpus&&x.id===r.id);assert.ok(prior);assert.equal(prior.eligible,r.eligible);
  const raw=readFileSync(join(root,"captures",r.id+".stdout")),err=readFileSync(join(root,"captures",r.id+".stderr"));
  assert.equal(sha(raw),r.stdoutSha);assert.equal(sha(err),r.stderrSha);assert.equal(r.invocations,1);
  assert.equal(r.exit,0);assert.equal(r.signal,null);assert.equal(err.length,0);
  const native=exact(raw);assert.equal(token(native),r.nativeTokens);
  assert.equal(prior.nativeTokens,r.nativeTokens);assert.equal(prior.state,r.eligible?"REDUCED":"NATIVE_CONTROL");
  cases.push({corpus,id:r.id,layout:r.layout,eligible:r.eligible,raw,native,sourceSha:r.stdoutSha,nativeTokens:r.nativeTokens,
    bodySha:prior.bodySha??null,priorTokens:prior.effectiveTokens,bytes:raw.length,sizeClass:sizeClass(raw.length)});
 }
}
assert.equal(cases.length,30);assert.equal(cases.filter(c=>c.eligible).length,16);
const env={node:process.version,platform:process.platform,arch:process.arch,kernel:release(),
 cpuModel:cpus()[0]?.model??"unknown",logicalCpus:cpus().length,totalMemoryBytes:totalmem(),runnerOS:process.env.RUNNER_OS??null};
console.log("ENVIRONMENT "+JSON.stringify(env));
// Time only work after a complete captured buffer exists. No tokenizer cost
// in this interval; exact token counts are computed independently afterwards.
async function attempt(c,store,q=query){
 const t0=performance.now();let native=c.native,body,view=native,putMs=0,getMs=0,assemblyMs=0,writes=0,reads=0,reason=null,projectionMs=0;
 let state="NATIVE_CONTROL";const start=performance.now();
 try{
  native=exact(c.raw);
  body=verifiedProjection(native,q);
  projectionMs=performance.now()-start;
  if(body===undefined)return {state,view:native,projectionMs,putMs,getMs,assemblyMs,totalMs:performance.now()-t0,writes,reads,reason};
  const a=performance.now();
  const digest=sha(c.raw);assert.equal(digest,c.sourceSha);
  // Reserve the exact fixed-length ID footprint before touching storage.
  const prefix="# original "+c.raw.length+" bytes SHA-256 "+digest+"\n[full output: hugr-lean recall graphql-introspection:";
  const suffix="]\n";
  assert.ok(Buffer.byteLength(body+prefix+"0".repeat(32)+suffix)<c.raw.length);
  assemblyMs+=performance.now()-a;
  const b=performance.now();writes++;const id=await store.put(native);putMs=performance.now()-b;
  assert.match(id,/^[a-f0-9]{32}$/u);
  const d=performance.now();reads++;const restored=await store.get(id);getMs=performance.now()-d;
  const e=performance.now();
  assert.equal(restored,native);assert.equal(sha(Buffer.from(restored)),digest);
  view=body+prefix+id+suffix;assert.ok(Buffer.byteLength(view)<c.raw.length);
  assemblyMs+=performance.now()-e;state="REDUCED";
 }catch(err){state="NATIVE_RECOVERY_REFUSAL";view=native;reason=String(err).slice(0,300);}
 return {state,view,body,projectionMs,putMs,getMs,assemblyMs,totalMs:performance.now()-t0,writes,reads,reason};
}
const samples=[],controls=[],errors=[];
const tmp=await mkdtemp(join(tmpdir(),"lean-graphql-latency-"));
try{
 for(const scenario of ["fresh-store","growing-store"]){
  const shared=new RawStore({directory:join(tmp,"growing"),maxBytes:MAX_BYTES});
  for(let round=0;round<ROUNDS;round++){
   // Rotate every full fixed cohort; every case measured exactly once per round.
   const offset=(round*7)%cases.length;
   for(let j=0;j<cases.length;j++){
    const c=cases[(j+offset)%cases.length],dir=join(tmp,"fresh-"+round+"-"+j);
    const store=scenario==="fresh-store"?new RawStore({directory:dir,maxBytes:MAX_BYTES}):shared;
    const r=await attempt(c,store);
    const measurementStart=performance.now(),after=token(r.view),tokenMeasureMs=performance.now()-measurementStart;
    try{
     if(c.eligible){assert.equal(r.state,"REDUCED");assert.equal(sha(r.body),c.bodySha);assert.equal(r.writes,1);assert.equal(r.reads,1);assert.ok(after<c.nativeTokens);}
     else{assert.equal(r.state,"NATIVE_CONTROL");assert.equal(r.view,c.native);assert.equal(r.writes,0);assert.equal(r.reads,0);assert.equal(after,c.nativeTokens);}
    }catch(e){errors.push({scenario,round,id:c.corpus+"/"+c.id,detail:String(e),reason:r.reason});}
    const {view,body,...stats}=r;
    samples.push({scenario,round,corpus:c.corpus,id:c.id,layout:c.layout,eligible:c.eligible,bytes:c.bytes,sizeClass:c.sizeClass,
     nativeTokens:c.nativeTokens,effectiveTokens:after,tokenMeasureMs,...stats});
    if(scenario==="fresh-store")await rm(dir,{recursive:true,force:true});
   }
  }
 }
 const c=cases.find(x=>x.eligible);assert.ok(c);
 const fresh=new RawStore({directory:join(tmp,"refusal"),maxBytes:128});
 const refused=await attempt(c,fresh);
 assert.equal(refused.state,"NATIVE_RECOVERY_REFUSAL");assert.equal(refused.view,c.native);assert.equal(refused.writes,1);assert.equal(refused.reads,0);
 controls.push("real bounded RawStore capacity refusal preserves native bytes");
 const untouched={put(){throw Error("unexpected write");},get(){throw Error("unexpected read");}};
 const wrong=await attempt(c,untouched,query+"\n");assert.equal(wrong.state,"NATIVE_CONTROL");assert.equal(wrong.view,c.native);assert.equal(wrong.writes,0);assert.equal(wrong.reads,0);
 controls.push("wrong query rejected before storage");
 // Offline fault injection into readback, never publish the candidate.
 const actual=new RawStore({directory:join(tmp,"readback")});
 const mismatch=await attempt(c,{put:text=>actual.put(text),get:async id=>(await actual.get(id))+"unexpected"});
 assert.equal(mismatch.state,"NATIVE_RECOVERY_REFUSAL");assert.equal(mismatch.view,c.native);assert.equal(mismatch.writes,1);assert.equal(mismatch.reads,1);
 controls.push("mismatched recovery refuses replacement");
 assert.equal(samples.length,2*ROUNDS*30);assert.equal(samples.filter(r=>r.eligible).length,2*ROUNDS*16);
 const stats=(rows,key)=>{
  const v=rows.map(r=>r[key]).sort((a,b)=>a-b);assert.ok(v.every(x=>Number.isFinite(x)&&x>=0));
  return {p50:v[Math.ceil(v.length*.50)-1],p95:v[Math.ceil(v.length*.95)-1],max:v.at(-1)};
 };
 const summary=[];
 for(const scenario of ["fresh-store","growing-store"])for(const stage of ["all-rounds","first-round","later-rounds"])for(const scope of ["eligible","controls"])for(const size of ["all",...classes]){
  const rows=samples.filter(r=>r.scenario===scenario&&(stage==="all-rounds"||(stage==="first-round"?r.round===0:r.round>0))
    &&r.eligible===(scope==="eligible")&&(size==="all"||r.sizeClass===size));
  if(!rows.length)continue;
  const metrics=Object.fromEntries(["projectionMs","putMs","getMs","assemblyMs","totalMs","tokenMeasureMs"].map(k=>[k,stats(rows,k)]));
  const before=rows.reduce((s,r)=>s+r.nativeTokens,0),after=rows.reduce((s,r)=>s+r.effectiveTokens,0);
  const item={scenario,stage,scope,size,samples:rows.length,before,after,reductionPct:100*(1-after/before),
   ...metrics,postCaptureTargetP95Ms:TARGET,postCaptureTargetMet:metrics.totalMs.p95<TARGET};
  summary.push(item);
  if(stage==="all-rounds"||size==="all")console.log("LATENCY "+JSON.stringify(item));
 }
 const correctness=errors.length===0&&controls.length===3;
 const eligibleSummary=summary.filter(r=>r.stage==="all-rounds"&&r.scope==="eligible"&&r.size==="all");
 const report={candidate:process.env.GITHUB_SHA,sourceCandidate:"b5c42148750b17d6fff9f5e8bd099e5be3d375f7",
  scope:"archived post-capture proof, local store and readback; no native process or stream timing",
  disposition:correctness?"MEASURED_OFFLINE_ONLY":"HOLD_OR_INCOMPLETE",environment:env,rounds:ROUNDS,controls,errors,summary,samples,
  modelCalls:0,installedNative:false,fullTaskQualified:false};
 dump(join(out,"report.json"),report);
 console.log("DISPOSITION "+JSON.stringify({disposition:report.disposition,samples:samples.length,eligibleSamples:samples.filter(r=>r.eligible).length,
  controls:controls.length,errors:errors.length,scenarios:eligibleSummary.map(x=>({name:x.scenario,projectionP95Ms:x.projectionMs.p95,totalP95Ms:x.totalMs.p95,targetMet:x.postCaptureTargetMet})),modelCalls:0}));
 if(!correctness)process.exitCode=1;
}finally{enc.free();await rm(tmp,{recursive:true,force:true});}
