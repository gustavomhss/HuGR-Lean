// Research only: a different authoritative encoding, not an equal-byte speedup.
// Usage: node scripts/dominance/w05-raw-unescaped-study.mjs SIZED_ARTIFACT FRESH_OUTPUT correctness|cpu
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {execFileSync} from "node:child_process";
import {readFileSync,writeFileSync,mkdirSync,existsSync} from "node:fs";
import {cpus,totalmem,release} from "node:os";
import {join,resolve} from "node:path";
import {performance} from "node:perf_hooks";
import {encodeUnescapedRecord,scanUnescapedRecord,decodeUnescapedRecord} from "./w05-raw-unescaped-codec.mjs";

assert.equal(process.argv.length,5,"SIZED_ARTIFACT FRESH_OUTPUT correctness|cpu");
const [artifact,out]=process.argv.slice(2,4).map(value=>resolve(value)),phase=process.argv[4];
assert.ok(["correctness","cpu"].includes(phase));
assert.equal(existsSync(out),false,"preserve every prior study directory");
mkdirSync(out);
const sha=bytes=>createHash("sha256").update(bytes).digest("hex");
const rawPath="src/raw/index.ts",codecPath="scripts/dominance/w05-raw-unescaped-codec.mjs";
const studyPath="scripts/dominance/w05-raw-unescaped-study.mjs",testPath="tests/w05-raw-unescaped-codec.test.mjs";
const protocolPath="docs/plans/operation-dominance/W05-RAW-UNESCAPED.md";
const rawSha="fd91d1de941a69be23d563d4928a0a7b1e19c7375a3a6a87a1a2ee0573b8c7b4";
const workerPath=join(artifact,"paired/baseline/growing-store/worker-report.json");
const workerSha="607a312c409bf694de87ed2a32f8f393df032246198ddca49211393d6ac904e3";
const sourcePaths=[codecPath,studyPath,testPath,protocolPath];
const cpuInfo=cpus();
const report={protocol:"W05_RAW_UNESCAPED_CPU_V1",phase,disposition:"STUDY_STARTED",sourceCommit:null,
  sourceCommitted:false,sourceHashes:{},rawSourceSha256:rawSha,originalDecoderSha256:null,compiledDecoderSha256:null,
  input:{candidate:"1ebbb5aadb623570d3aee897a7d0600db1affe84",runId:"48875948288",artifactId:"16568264596",
    zipSha256:"560e5271a8761903f93773c394596107388c0267477a7d36d24160d354527e8b",zipBytes:10227346,
    workerReportSha256:workerSha,priorRunNumericalGatesFailed:true},
  environment:{node:process.version,platform:process.platform,arch:process.arch,kernel:release(),
    cpuModel:cpuInfo[0]?.model??null,logicalCpuCount:cpuInfo.length,memoryBytes:totalmem(),
    githubRunId:process.env.GITHUB_RUN_ID??null,githubRunAttempt:process.env.GITHUB_RUN_ATTEMPT??null},
  codecUnitTests:null,controls:[],mutations:[],witnesses:[],census:null,observations:[],cpuSummary:null,errors:[],
  scope:"Preloaded-buffer decoder/validator and metadata projection only. Both arms read all their current payload bytes. Encodings and physical byte totals differ explicitly. No filesystem/store/reducer/native latency is measured.",
  timingExcludes:["source/import loading","record creation and encoding","input loading","correctness controls",
    "independent comparisons and hashes","artifact writes","all filesystem/lock/publication/cleanup/native work"],
  interpretation:"Finite three-pair observations per cohort; not p95, a lower bound, installed latency or native overhead. Inputs and both code paths are warmed by correctness checks. Earlier timings are not control arms and cannot be subtracted.",
  decisionRule:"All six paired observations must favor raw/3 and each cohort candidate median * 3 must be <= its baseline median.",
  allowedContinuation:"A passing CPU gate permits only separately reviewed full-store feasibility, not runtime adoption.",
  allObservationsRetained:true,warmupObservationsDiscarded:0,forcedGc:false,timingRetries:0,
  timedOutputsRetainText:false,fullListMeasured:false,originalInputsUnchanged:false,productionSourceUnchanged:false,
  productionChanged:false,latencyQualified:false,productionQualified:false,modelCalls:0,providerCalls:0,nativeRuns:0};
const save=()=>writeFileSync(join(out,"report.json"),JSON.stringify(report,null,2)+"\n");
save();
const inputs={repeated:[],distinct:[]},sourceBytes=new Map();
let full,codecSource,workerBytes;
const metadata=record=>({id:record.id,createdAt:record.createdAt,expiresAt:record.expiresAt,bytes:record.bytes});
const logical=record=>({id:record.id,createdAt:record.createdAt,expiresAt:record.expiresAt});
const errorDetail=error=>({name:error?.name??"Error",message:String(error?.message??error).slice(0,2000)});
function check(label,action){
  try{report.controls.push({label,passed:true,...action()});}
  catch(error){const detail=errorDetail(error);report.controls.push({label,passed:false,...detail});report.errors.push({label,...detail});}
}
function outcome(action){try{return {accepted:true,value:action()};}catch(error){return {accepted:false,error};}}
const A="a".repeat(32),B="b".repeat(32);
const frame=text=>encodeUnescapedRecord({id:A,createdAt:1000,expiresAt:2000,text});
function lateUtf8Witness(scan){
  const bytes=frame("x".repeat(8192));bytes[bytes.length-1]=0xff;
  assert.throws(()=>scan(bytes,A),/Invalid raw\/3 payload UTF-8/u,"complete late UTF-8 validation is required");
}
function lengthWitness(scan){
  const bytes=Buffer.concat([frame("complete"),Buffer.from("x")]);
  assert.throws(()=>scan(bytes,A),/Raw\/3 payload length mismatch/u,"exact payload length is required");
}
function idWitness(scan){
  assert.throws(()=>scan(frame("complete"),B),/Raw\/3 identifier mismatch/u,"current expected identifier is required");
}
async function mutation(label,from,witness){
  check("mutation control/"+label,()=>{witness(scanUnescapedRecord);return {};});
  assert.equal(codecSource.split(from).length,2,"one isolated mutation site");
  const to="/* isolated preservation mutation */",changed=codecSource.replace(from,to);
  const module=await import("data:text/javascript;base64,"+Buffer.from(changed).toString("base64"));
  const observed=outcome(()=>witness(module.scanUnescapedRecord));
  assert.equal(observed.accepted,false,label+" mutant must fail its witness");
  assert.ok(observed.error instanceof assert.AssertionError,"mutation must fail an intended assertion");
  assert.equal(observed.error.code,"ERR_ASSERTION");
  assert.match(observed.error.message,/Missing expected exception/u);
  report.mutations.push({label,passed:true,from,to,candidateSha256:sha(codecSource),mutantSha256:sha(changed),
    witnessSha256:sha(witness.toString()),intendedFailure:{code:observed.error.code,...errorDetail(observed.error)}});
  assert.equal(sha(readFileSync(codecPath)),sha(codecSource));
}
function verifyExternalUnitTests(){
  const path=process.env.RAW_UNESCAPED_TEST_TAP;
  if(!path){assert.notEqual(phase,"cpu","CPU requires the preceding codec test TAP");
    report.codecUnitTests={present:false,requiredForCpu:true};return;}
  const bytes=readFileSync(resolve(path)),tap=bytes.toString("utf8");
  const count=name=>{const matches=[...tap.matchAll(new RegExp("^# "+name+" ([0-9]+)$","gm"))];
    assert.equal(matches.length,1,"one TAP summary for "+name);return Number(matches[0][1]);};
  const counts=Object.fromEntries(["tests","pass","fail","cancelled","skipped","todo"].map(name=>[name,count(name)]));
  assert.ok(counts.tests>0);assert.equal(counts.pass,counts.tests);
  for(const name of ["fail","cancelled","skipped","todo"])assert.equal(counts[name],0);
  assert.equal(/^\s*not ok\b/mu.test(tap),false);
  writeFileSync(join(out,"codec-controls.tap"),bytes,{flag:"wx"});
  report.codecUnitTests={present:true,passed:true,sha256:sha(bytes),sourceSha256:report.sourceHashes[testPath],counts,
    execution:"External preceding Node --test invocation; the study does not rerun it."};
}
function verifyInputRows(dataset){
  const rows=inputs[dataset];
  for(const row of rows){
    assert.equal(sha(row.baseline),row.baselineSha256);assert.equal(sha(row.candidate),row.candidateSha256);
    const original=full(row.baseline,row.id,row.stat),decoded=decodeUnescapedRecord(row.candidate,row.id),scanned=scanUnescapedRecord(row.candidate,row.id);
    assert.equal(decoded.text,original.text);assert.deepEqual(logical(decoded),logical(original));
    assert.equal(decoded.format,row.candidateFormat);assert.equal(decoded.bytes,row.candidate.length);
    assert.equal(Object.hasOwn(scanned,"text"),false);assert.deepEqual(metadata(scanned),row.candidateExpected);
    assert.deepEqual(metadata(original),row.baselineExpected);
    assert.equal(scanned.format,row.candidateFormat);
    assert.ok(readFileSync(join(out,row.candidatePath)).equals(row.candidate));
    if(row.baselinePath)assert.ok(readFileSync(join(out,row.baselinePath)).equals(row.baseline));
  }
  return {records:rows.length,exactTextAndLogicalMetadata:true,armSpecificPhysicalBytes:true,allEncodedFilesExact:true};
}
try{
  const raw=readFileSync(rawPath,"utf8");assert.equal(sha(raw),rawSha);
  const from=raw.indexOf('      const data: unknown = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(await handle.readFile()));');
  const until=raw.indexOf('\n    }, () => handle.close(), "Raw read and close failed");',from);
  assert.ok(from>0&&until>from);
  const originalBody=raw.slice(from,until);assert.equal(sha(originalBody),"ce2f9e1cca6e9cac9e4a74d3557459f6be1f36e131d39cddc559dda5ead5f0d6");
  assert.equal(originalBody.split("await handle.readFile()").length,2);
  const body=originalBody.replace("const data: unknown =","const data =").replace("await handle.readFile()","bytes");
  const original=new Function("id","stat","bytes","FORMAT",body);
  full=(bytes,id,stat)=>original(id,stat,bytes,"hugr-lean/raw/2");
  report.originalDecoderSha256=sha(originalBody);report.compiledDecoderSha256=sha(body);
  codecSource=readFileSync(codecPath,"utf8");
  report.sourceCommit=execFileSync("git",["rev-parse","HEAD"],{encoding:"utf8"}).trim();
  report.sourceCommitted=true;
  for(const path of sourcePaths){
    const bytes=readFileSync(path);sourceBytes.set(path,bytes);report.sourceHashes[path]=sha(bytes);
    try{assert.ok(bytes.equals(execFileSync("git",["show","HEAD:"+path],{stdio:["ignore","pipe","ignore"]})));}
    catch{report.sourceCommitted=false;}
  }
  assert.equal(sha(readFileSync(new URL(import.meta.url))),report.sourceHashes[studyPath]);
  if(phase==="cpu"){
    assert.equal(process.version,"v22.17.1","only the prospectively pinned CI runtime may measure CPU");
    assert.equal(report.sourceCommitted,true,"commit exact codec/tests/study/prospective protocol before timing");
    if(process.env.GITHUB_SHA)assert.equal(report.sourceCommit,process.env.GITHUB_SHA);
  }
  verifyExternalUnitTests();
  for(const [label,text,format]of [
    ["empty","","hugr-lean/raw/3"],["ASCII","ordinary text","hugr-lean/raw/3"],
    ["escaped JSON characters",'"\\/\b\f\n\r\t\u0000\u001f',"hugr-lean/raw/3"],
    ["Unicode and initial BOM","\ufeffcafé 東京 😀 \u2028 \u2029","hugr-lean/raw/3"],
    ["lone high surrogate","\ud800","hugr-lean/raw/2"],["lone low surrogate","\udfff","hugr-lean/raw/2"],
    ["surrogate pair","\ud800\udc00","hugr-lean/raw/3"],
  ])check("codec metadata and exact readback/"+label,()=>{
    const bytes=frame(text),scanned=scanUnescapedRecord(bytes,A),decoded=decodeUnescapedRecord(bytes,A);
    assert.equal(decoded.text,text);assert.equal(scanned.format,format);assert.equal(decoded.format,format);
    assert.deepEqual(logical(scanned),{id:A,createdAt:1000,expiresAt:2000});assert.equal(scanned.bytes,bytes.length);
    assert.equal(Object.hasOwn(scanned,"text"),false);
    if(format==="hugr-lean/raw/2")assert.deepEqual(bytes,Buffer.from(JSON.stringify({format,id:A,createdAt:1000,expiresAt:2000,text})));
    return {format,bytes:bytes.length,sha256:sha(bytes)};
  });
  for(const [label,value]of [
    ["BOM and whitespace",'\ufeff \n{"format":"hugr-lean/raw/2","id":"'+A+'","createdAt":1e3,"expiresAt":2000,"text":"same"} \n'],
    ["duplicates and reordered keys",'{"id":"'+B+'","format":"hugr-lean/raw/2","text":"old","expiresAt":2000,"createdAt":1000,"id":"'+A+'","text":"same"}'],
    ["lone surrogate escape",'{"format":"hugr-lean/raw/2","id":"'+A+'","createdAt":1000,"expiresAt":2000,"text":"\\ud800"}'],
    ["invalid schema",'{"format":"hugr-lean/raw/2","id":"'+A+'","createdAt":1000,"expiresAt":2000,"text":0}'],
    ["invalid JSON","{"],
  ])check("legacy grammar/"+label,()=>{
    const bytes=Buffer.from(value),before=outcome(()=>full(bytes,A,{size:bytes.length})),after=outcome(()=>decodeUnescapedRecord(bytes,A));
    assert.equal(after.accepted,before.accepted);
    if(before.accepted){assert.deepEqual(logical(after.value),logical(before.value));assert.equal(after.value.text,before.value.text);assert.equal(after.value.bytes,bytes.length);assert.equal(after.value.format,"hugr-lean/raw/2");}
    else{assert.equal(after.error.constructor,before.error.constructor);assert.equal(after.error.message,before.error.message);}
    return {accepted:after.accepted,bytes:bytes.length,sha256:sha(bytes)};
  });
  await mutation("full late payload UTF-8",'if(!isUtf8(payload))throw new TypeError("Invalid raw/3 payload UTF-8");',lateUtf8Witness);
  await mutation("exact payload length",'if(header.payloadBytes!==payload.length)throw new Error("Raw/3 payload length mismatch");',lengthWitness);
  await mutation("expected record identifier",'if(header.id!==expectedId)throw new Error("Raw/3 identifier mismatch");',idWitness);

  workerBytes=readFileSync(workerPath);assert.equal(sha(workerBytes),workerSha);
  const worker=JSON.parse(workerBytes);assert.equal(worker.candidate,report.input.candidate);
  assert.equal(worker.scenario,"growing-store");assert.deepEqual(worker.errors,[]);
  const payloads=new Map(),distinctPayloads=new Map();
  for(const dataset of ["repeated","distinct"])mkdirSync(join(out,"encoded",dataset),{recursive:true});
  for(const sample of worker.samples.filter(row=>row.accepted)){
    assert.match(sample.recordPath,/^growing-store\/records\/[0-9]+-[0-9]+\.json$/u);
    const originalBytes=readFileSync(join(artifact,"paired/baseline",sample.recordPath));
    assert.equal(sha(originalBytes),sample.recordWitness.sha256);assert.equal(originalBytes.length,sample.recordWitness.bytes);
    const original=full(originalBytes,sample.recallId,{size:originalBytes.length});
    assert.equal(original.id,sample.recordWitness.id);assert.equal(original.createdAt,sample.recordWitness.createdAt);
    assert.equal(original.expiresAt,sample.recordWitness.expiresAt);assert.equal(sample.recordWitness.format,"hugr-lean/raw/2");
    assert.match(sample.recalledPath,/^growing-store\/recalls\/[0-9]+-[0-9]+\.bin$/u);
    const source=Buffer.from(original.text,"utf8"),recalled=readFileSync(join(artifact,"paired/baseline",sample.recalledPath));
    assert.equal(sha(source),sample.sourceSha);assert.equal(sha(recalled),sample.recalledSha);assert.ok(source.equals(recalled));
    assert.deepEqual(originalBytes,Buffer.from(JSON.stringify({format:"hugr-lean/raw/2",id:original.id,
      createdAt:original.createdAt,expiresAt:original.expiresAt,text:original.text})));
    const ordinal=inputs.repeated.length,suffix=ordinal.toString(16).padStart(8,"0");
    for(const dataset of ["repeated","distinct"]){
      const text=original.text+(dataset==="distinct"?suffix:"");
      const baseline=dataset==="repeated"?originalBytes:Buffer.from(JSON.stringify({format:"hugr-lean/raw/2",id:original.id,
        createdAt:original.createdAt,expiresAt:original.expiresAt,text}));
      if(dataset==="distinct")assert.equal(baseline.length,originalBytes.length+8);
      const candidate=encodeUnescapedRecord({...logical(original),text}),stat={size:baseline.length};
      const decoded=decodeUnescapedRecord(candidate,original.id),old=full(baseline,original.id,stat);
      assert.equal(decoded.text,old.text);assert.deepEqual(logical(decoded),logical(old));
      const candidateExpected=metadata(decoded),baselineExpected=metadata(old);
      assert.equal(decoded.bytes,candidate.length);assert.equal(old.bytes,baseline.length);
      const candidatePath="encoded/"+dataset+"/"+String(ordinal).padStart(3,"0")+".bin";
      writeFileSync(join(out,candidatePath),candidate,{flag:"wx"});
      const baselinePath=dataset==="distinct"?"encoded/distinct/"+String(ordinal).padStart(3,"0")+".raw2.json":null;
      if(baselinePath)writeFileSync(join(out,baselinePath),baseline,{flag:"wx"});
      const row={id:original.id,baseline,candidate,stat,baselineExpected,candidateExpected,candidatePath,baselinePath,
        baselineSha256:sha(baseline),candidateSha256:sha(candidate),candidateFormat:decoded.format};
      inputs[dataset].push(row);
      const encodedText=Buffer.from(JSON.stringify(text)),digest=sha(encodedText),map=dataset==="repeated"?payloads:distinctPayloads;
      const known=map.get(digest);if(known){assert.ok(known.bytes.equals(encodedText));known.count++;}else map.set(digest,{bytes:encodedText,count:1});
      report.witnesses.push({dataset,index:ordinal,id:original.id,sourcePath:sample.recordPath,sourceSha256:sha(originalBytes),
        sourceBytes:originalBytes.length,originalTextSha256:sha(source),originalTextBytes:source.length,
        suffix:dataset==="distinct"?suffix:null,logicalTextSha256:digest,
        baselineFormat:"hugr-lean/raw/2",baselinePath,baselineArchivePath:dataset==="repeated"?"paired/baseline/"+sample.recordPath:null,
        baselineSha256:row.baselineSha256,baselineBytes:baseline.length,
        candidateFormat:decoded.format,candidatePath,candidateSha256:row.candidateSha256,candidateBytes:candidate.length,
        logicalMetadata:logical(original),baselineMetadata:baselineExpected,candidateMetadata:candidateExpected});
    }
  }
  assert.equal(inputs.repeated.length,176);assert.equal(inputs.distinct.length,176);
  assert.equal(new Set(inputs.repeated.map(row=>row.id)).size,176);
  assert.equal(inputs.repeated.reduce((sum,row)=>sum+row.baseline.length,0),9074840);
  assert.equal(worker.finalSerializedBytes,9074840);assert.equal(payloads.size,22);assert.ok([...payloads.values()].every(row=>row.count===8));
  assert.equal(distinctPayloads.size,176);assert.ok([...distinctPayloads.values()].every(row=>row.count===1));
  const cohort=dataset=>({records:inputs[dataset].length,baselineBytes:inputs[dataset].reduce((sum,row)=>sum+row.baseline.length,0),
    candidateBytes:inputs[dataset].reduce((sum,row)=>sum+row.candidate.length,0),baselineFormats:{"hugr-lean/raw/2":inputs[dataset].length},
    candidateFormats:Object.fromEntries(["hugr-lean/raw/2","hugr-lean/raw/3"].map(format=>[format,inputs[dataset].filter(row=>row.candidateFormat===format).length]))});
  report.census={repeated:{...cohort("repeated"),uniquePayloads:payloads.size,repetitionsPerPayload:8},
    distinct:{...cohort("distinct"),uniquePayloads:distinctPayloads.size},
    distinctDerivation:"Append the zero-based ordinal as exactly eight ASCII hexadecimal characters to decoded text, preserving ID/timestamps, then encode each arm independently.",
    semanticPairing:"ID, creation, expiry and recovered JavaScript text are equal; format and serialized physical bytes intentionally differ.",
    distinctIsSyntheticRawControl:true,hashesAreCensusGroupingOnly:true};
  for(const dataset of ["repeated","distinct"])check("all paired inputs/"+dataset,()=>verifyInputRows(dataset));
  assert.deepEqual(report.errors,[],"correctness failures prohibit timing");save();
  if(phase==="cpu"){
    // Fixed interleaved cohorts and alternating arm order; no timing-selected branch.
    for(let repeat=0;repeat<3;repeat++)for(const dataset of ["repeated","distinct"]){
      const order=(repeat%2===0)===(dataset==="repeated")?["baseline","candidate"]:["candidate","baseline"];
      for(const lane of order){
        const rows=inputs[dataset],decode=lane==="baseline"?
          row=>metadata(full(row.baseline,row.id,row.stat)):row=>metadata(scanUnescapedRecord(row.candidate,row.id));
        const actual=[];let failure;
        const began=performance.now();
        try{for(const row of rows)actual.push(decode(row));}catch(error){failure=error;}
        const elapsedMs=performance.now()-began;
        const observation={repeat,dataset,order:[...order],lane,elapsedMs,records:rows.length,completedRecords:actual.length,
          serializedBytes:report.census[dataset][lane+"Bytes"],formats:report.census[dataset][lane+"Formats"],
          metadata:actual,metadataMatched:false,error:failure?errorDetail(failure):null};
        report.observations.push(observation);save();
        if(failure)throw failure;
        assert.ok(Number.isFinite(elapsedMs)&&elapsedMs>0);
        assert.deepEqual(actual,rows.map(row=>row[lane+"Expected"]));observation.metadataMatched=true;save();
        console.log("CPU "+JSON.stringify({repeat,dataset,order,lane,elapsedMs,records:actual.length,serializedBytes:observation.serializedBytes}));
      }
    }
    assert.equal(report.observations.length,12);
    const median=values=>[...values].sort((a,b)=>a-b)[1];
    const summarize=dataset=>{
      const rows=report.observations.filter(row=>row.dataset===dataset);
      const pairs=[0,1,2].map(repeat=>{
        const a=rows.find(row=>row.repeat===repeat&&row.lane==="baseline").elapsedMs;
        const b=rows.find(row=>row.repeat===repeat&&row.lane==="candidate").elapsedMs;
        return {repeat,baselineMs:a,candidateMs:b,differenceMs:b-a,ratio:b/a,candidateFaster:b<a};
      });
      const baselineMedianMs=median(pairs.map(row=>row.baselineMs)),candidateMedianMs=median(pairs.map(row=>row.candidateMs));
      return {pairs,baselineMedianMs,candidateMedianMs,ratioOfMedians:candidateMedianMs/baselineMedianMs,
        wins:pairs.filter(row=>row.candidateFaster).length,medianGatePassed:candidateMedianMs*3<=baselineMedianMs};
    };
    const repeated=summarize("repeated"),distinct=summarize("distinct");
    report.cpuSummary={repeated,distinct,continueToStorageFeasibility:repeated.wins===3&&distinct.wins===3&&repeated.medianGatePassed&&distinct.medianGatePassed};
  }
  for(const dataset of ["repeated","distinct"])check("post-study input/readback preservation/"+dataset,()=>verifyInputRows(dataset));
  for(const row of report.witnesses.filter(row=>row.dataset==="repeated"))assert.equal(sha(readFileSync(join(artifact,"paired/baseline",row.sourcePath))),row.sourceSha256);
  assert.equal(sha(readFileSync(workerPath)),workerSha);report.originalInputsUnchanged=true;
}catch(error){report.errors.push({label:"fatal",...errorDetail(error)});}
try{
  assert.equal(sha(readFileSync(rawPath)),rawSha);report.productionSourceUnchanged=true;
  for(const [path,bytes]of sourceBytes)assert.ok(readFileSync(path).equals(bytes),"study source changed: "+path);
}catch(error){report.errors.push({label:"source preservation",...errorDetail(error)});}
report.disposition=report.errors.length?"HOLD_CORRECTNESS_FAILURE":phase==="correctness"?"CORRECTNESS_PASS_NO_TIMING":
  report.cpuSummary?.continueToStorageFeasibility?"CONTINUE_TO_STORAGE_FEASIBILITY":"HOLD_CPU_FEASIBILITY";
save();
console.log("STUDY "+JSON.stringify({disposition:report.disposition,controls:report.controls.length,mutations:report.mutations.length,
  observations:report.observations.length,census:report.census,cpuSummary:report.cpuSummary,errors:report.errors}));
if(report.disposition.startsWith("HOLD_"))process.exitCode=1;
