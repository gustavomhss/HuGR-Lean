// Trailing diagnostic only: direct RawStore stage timings, never a qualification timer.
// The paired installed reducer and native controls finish before this process starts.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {execFileSync} from "node:child_process";
import {readFileSync,writeFileSync,mkdirSync,readdirSync,statSync} from "node:fs";
import {mkdtemp,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join,resolve} from "node:path";
import {performance} from "node:perf_hooks";
import {pathToFileURL} from "node:url";

assert.equal(process.argv.length,5);
const [baselineArg,pairedArg,outArg]=process.argv.slice(2);
const baselineRepo=resolve(baselineArg),paired=resolve(pairedArg),out=resolve(outArg);
const sha=x=>createHash("sha256").update(x).digest("hex");
const read=p=>JSON.parse(readFileSync(p,"utf8"));
const candidate=process.env.GITHUB_SHA;
assert.match(candidate??"",/^[a-f0-9]{40}$/u);
assert.equal(execFileSync("git",["rev-parse","HEAD"],{encoding:"utf8"}).trim(),candidate);
assert.equal(execFileSync("git",["-C",baselineRepo,"rev-parse","HEAD"],{encoding:"utf8"}).trim(),"2a0d1b6648cd1f349827177f2febccacbfe6e104");
assert.equal(process.platform,"linux");
mkdirSync(out,{recursive:true});
const mainPath=join(paired,"report.json"),workerPath=join(paired,"baseline/growing-store/worker-report.json");
const inputPins=[mainPath,workerPath].map(path=>({path,sha256:sha(readFileSync(path))}));
const primary=read(mainPath),worker=read(workerPath);
for(const r of [primary,worker]){assert.equal(r.candidate,candidate);assert.deepEqual(r.errors,[]);assert.equal(r.modelCalls,0);}
assert.equal(primary.pairedAttempts,608);assert.equal(primary.actualCliRecalls,704);
assert.equal(worker.samples.length,304);assert.equal(worker.scenario,"growing-store");
const samples=worker.samples.filter(x=>x.accepted);
assert.equal(samples.length,176);
const records=samples.map((sample,index)=>{
  assert.match(sample.recordPath,/^growing-store\/records\/[0-9]+-[0-9]+\.json$/u);
  const path=join(paired,"baseline",sample.recordPath),bytes=readFileSync(path),record=JSON.parse(bytes);
  assert.equal(sha(bytes),sample.recordWitness.sha256);assert.equal(bytes.length,sample.recordWitness.bytes);
  assert.equal(record.id,sample.recallId);assert.match(record.id,/^[a-f0-9]{32}$/u);assert.equal(record.format,"hugr-lean/raw/2");
  assert.equal(sha(Buffer.from(record.text,"utf8")),sample.sourceSha);
  assert.equal(sample.recordsBefore,index);assert.equal(sample.recordsAfter,index+1);
  assert.equal(record.expiresAt-record.createdAt,7*24*60*60*1000);
  assert.ok(Date.now()<record.expiresAt,"fresh paired records must still be unexpired");
  return {path,bytes,record,sha256:sha(bytes)};
});
assert.equal(new Set(records.map(x=>x.record.id)).size,176);
assert.equal(records.reduce((n,x)=>n+x.bytes.length,0),worker.finalSerializedBytes);
const modules={};
for(const [label,repo] of [["baseline",baselineRepo],["candidate",process.cwd()]]){
  const path=join(repo,"dist/raw/index.js"),digest=sha(readFileSync(path));
  assert.equal(digest,primary.installationProof.installedModuleHashes[label].installedRawSha256);
  const {RawStore}=await import(pathToFileURL(path).href);
  modules[label]={RawStore,path,sha256:digest};
}

const trackedMethods=["root","writeOwner","scan","read","clean","removeLock"];
const rows=[],errors=[],source=records.at(-1).record.text;
let active=null,temporary;
const restorations=[];
for(const [label,{RawStore}] of Object.entries(modules)){
  for(const name of trackedMethods){
    const original=RawStore.prototype[name];assert.equal(typeof original,"function",name);
    RawStore.prototype[name]=async function(...args){
      const row=active;
      if(!row)return original.apply(this,args);
      assert.equal(row.arm,label);
      const stage=row.stages[name],start=performance.now();stage.calls++;
      try{return await original.apply(this,args);}
      catch(error){stage.failures++;throw error;}
      finally{stage.inclusiveMs+=performance.now()-start;}
    };
    restorations.push(()=>{RawStore.prototype[name]=original;});
  }
}

try{
  temporary=await mkdtemp(join(tmpdir(),"lean-w05-storage-diagnostic-"));
  // Four repeats balance first arm twice at each frozen occupancy. Setup and
  // independent recovery/inventories occur outside the instrumented interval.
  for(const priorRecords of [0,88,176])for(let repeat=0;repeat<4;repeat++){
    const order=repeat%2?["candidate","baseline"]:["baseline","candidate"];
    for(const arm of order){
      const directory=join(temporary,`${priorRecords}-${repeat}-${arm}`);
      mkdirSync(directory,{mode:0o700});
      for(const item of records.slice(0,priorRecords))writeFileSync(join(directory,item.record.id+".json"),item.bytes,{mode:0o600,flag:"wx"});
      const row={priorRecords,priorSerializedBytes:records.slice(0,priorRecords).reduce((n,x)=>n+x.bytes.length,0),repeat,arm,
        firstArm:order[0],stages:Object.fromEntries(trackedMethods.map(name=>[name,{calls:0,failures:0,inclusiveMs:0}])),
        putVerifiedMs:null,scanFraction:null,recallExact:false,oldRecordsPreserved:false,newRecordId:null,newRecordSha256:null};
      rows.push(row);
      const store=new modules[arm].RawStore({directory});
      active=row;const started=performance.now();let id;
      try{id=await store.putVerified(source);}finally{row.putVerifiedMs=performance.now()-started;active=null;}
      assert.match(id,/^[a-f0-9]{32}$/u);row.newRecordId=id;
      assert.equal(row.stages.scan.calls,1);assert.equal(row.stages.read.calls,priorRecords+1);
      for(const stage of Object.values(row.stages)){assert.equal(stage.failures,0);assert.ok(Number.isFinite(stage.inclusiveMs)&&stage.inclusiveMs>=0);}
      row.scanFraction=row.stages.scan.inclusiveMs/row.putVerifiedMs;
      assert.ok(row.scanFraction>=0&&row.scanFraction<=1);
      const names=readdirSync(directory).sort();assert.equal(names.length,priorRecords+1);
      assert.ok(names.every(name=>/^[a-f0-9]{32}\.json$/u.test(name)),"unexpected file or residual lock");
      for(const item of records.slice(0,priorRecords))assert.equal(sha(readFileSync(join(directory,item.record.id+".json"))),item.sha256);
      row.oldRecordsPreserved=true;
      const recordPath=join(directory,id+".json"),bytes=readFileSync(recordPath),record=JSON.parse(bytes);
      assert.equal(record.id,id);assert.equal(record.text,source);assert.equal(statSync(recordPath).mode&0o777,0o600);
      row.newRecordSha256=sha(bytes);
      assert.equal(await new modules[arm].RawStore({directory}).get(id),source);row.recallExact=true;
      await rm(directory,{recursive:true,force:false});
    }
  }
  assert.equal(rows.length,24);
}catch(error){errors.push(String(error?.stack??error));process.exitCode=1;}
finally{
  active=null;for(const restore of restorations.reverse())restore();
  if(temporary)await rm(temporary,{recursive:true,force:true});
  for(const pin of inputPins)assert.equal(sha(readFileSync(pin.path)),pin.sha256,"primary input changed");
  for(const item of records)assert.equal(sha(readFileSync(item.path)),item.sha256,"primary record changed");
  for(const module of Object.values(modules))assert.equal(sha(readFileSync(module.path)),module.sha256,"compiled module changed");
}
const median=values=>{const a=[...values].sort((a,b)=>a-b);return(a[(a.length-1)>>1]+a[a.length>>1])/2;};
const summaries=[];
for(const priorRecords of [0,88,176])for(const arm of ["baseline","candidate"]){
  const selected=rows.filter(r=>r.priorRecords===priorRecords&&r.arm===arm&&r.recallExact);
  if(selected.length!==4)continue;
  summaries.push({priorRecords,arm,repeats:4,medianInstrumentedPutVerifiedMs:median(selected.map(r=>r.putVerifiedMs)),
    medianScanMs:median(selected.map(r=>r.stages.scan.inclusiveMs)),medianScanFraction:median(selected.map(r=>r.scanFraction)),
    readCallsPerPut:priorRecords+1,medianSumOfOverlappingReadMs:median(selected.map(r=>r.stages.read.inclusiveMs))});
}
const report={schema:"hugr-lean/dominance/w05-storage-diagnostic/1",candidate,
  disposition:errors.length===0&&rows.length===24?"STORAGE_DIAGNOSTIC_EVIDENCE_PASS":"HOLD_STORAGE_DIAGNOSTIC",
  scope:"Direct compiled RawStore.putVerified with a new instance each time; copied fresh paired-baseline records. Instrumented diagnostic only, not installed reducer/native latency or a causal speedup estimate.",
  timingInterpretation:"scan inclusive time is within putVerified. Per-record read durations overlap across four validators; their sum is not additive wall time. Wrappers add overhead; do not subtract these values from primary measurements.",
  population:"0, 88 and 176 preexisting records; the primary last measured admitted call had 175. Copied identical bytes for both arms, independently generated new record IDs/times.",
  baselineCommit:"2a0d1b6648cd1f349827177f2febccacbfe6e104",sourceSha256:sha(readFileSync(new URL(import.meta.url))),
  inputPins,compiledRawHashes:Object.fromEntries(Object.entries(modules).map(([k,m])=>[k,m.sha256])),
  archiveRecords:records.length,archiveSerializedBytes:worker.finalSerializedBytes,
  rows,summaries,errors,modelCalls:0,producerCalls:0,qualificationChanged:false,productionQualified:false,
  primaryTimingInstrumented:false,primaryInputsUnchanged:true,coldCacheQualified:false};
writeFileSync(join(out,"report.json"),JSON.stringify(report,null,2)+"\n");
console.log("STORAGE_DIAGNOSTIC "+JSON.stringify({candidate,disposition:report.disposition,summaries}));
