// Research only: batch4 versus batch8 on identical record bytes, not installed/native p95.
// Explicit standalone adaptation of w05-raw-unescaped-store-study.mjs at 9592d38526abfe1287e80beef784abbc3da3440f.
// Original study and its failed numerical result remain unchanged; no runtime monkeypatching.
// Usage: node scripts/dominance/w05-raw-unescaped-batch-eight-study.mjs CPU_INPUT SIZED_INPUT FRESH_OUTPUT correctness|list
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {execFileSync} from "node:child_process";
import {readFileSync,writeFileSync,mkdirSync,mkdtempSync,chmodSync,lstatSync,readdirSync,rmSync,existsSync} from "node:fs";
import {cpus,totalmem,release,tmpdir} from "node:os";
import {join,resolve} from "node:path";
import {performance} from "node:perf_hooks";
import {loadBatchEightStores} from "./w05-raw-unescaped-batch-eight.mjs";

assert.equal(process.argv.length,6,"CPU_INPUT SIZED_INPUT FRESH_OUTPUT correctness|list");
const [cpuRoot,sizedRoot,out]=process.argv.slice(2,5).map(value=>resolve(value)),phase=process.argv[5];
assert.ok(["correctness","list"].includes(phase));assert.equal(existsSync(out),false,"preserve every previous output");
mkdirSync(out);
const sha=bytes=>createHash("sha256").update(bytes).digest("hex");
const rawPath="src/raw/index.ts",compiledPath="dist/raw/index.js",codecPath="scripts/dominance/w05-raw-unescaped-codec.mjs";
const loaderPath="scripts/dominance/w05-raw-unescaped-batch-eight.mjs",testPath="tests/w05-raw-unescaped-batch-eight.test.mjs";
const studyPath="scripts/dominance/w05-raw-unescaped-batch-eight-study.mjs",protocolPath="docs/plans/operation-dominance/W05-RAW-UNESCAPED-BATCH-EIGHT.md";
const parentLoaderPath="scripts/dominance/w05-raw-unescaped-store.mjs",priorStudyPath="scripts/dominance/w05-raw-unescaped-store-study.mjs";
const PARENT_LOADER_SHA="46225d352e9d566d5f5ff4eb0f205b9315e408bc63ae99d7bafdb1b9dea048c3";
const PRIOR_STUDY_SHA="0c7b10181eafc505bd91a21b9acc6d85d6d1eb9c0266a8ac921c41842a9096a6";
const BASELINE_MODULE_SHA="b724420a1fad2097edb8b2b9da5c9a5d1a42c5ee5e0173e6bc7f3b16279d2d5d";
const EXPECTED_TEST_COUNT=17;
const RAW_SHA="fd91d1de941a69be23d563d4928a0a7b1e19c7375a3a6a87a1a2ee0573b8c7b4";
const COMPILED_SHA="dc9a7ee348ac96c7d7e8b748a5b622f5f507568840e55df082c5599659299b5b";
const CODEC_SHA="d081ac10472d900ea233a50f7b4200c46878841a2eca489d1f56a72e7de9c0c7";
const CPU_REPORT_SHA="b906548d04bde30a64ccd0c0fce1ee0fcd0a1a1b3b55d107262c666b535266ce";
const WORKER_SHA="607a312c409bf694de87ed2a32f8f393df032246198ddca49211393d6ac904e3";
const SIZED_ZIP_SHA="560e5271a8761903f93773c394596107388c0267477a7d36d24160d354527e8b";
const TTL=7*24*60*60*1000,INITIAL_EXPIRY_MARGIN_MS=30*60*1000,MAGIC=Buffer.from("HUGR-LEAN/RAW/3\n","ascii");
const SCENARIOS=[{name:"empty",records:0,kind:"new"},{name:"new88",records:88,kind:"new"},
  {name:"new176",records:176,kind:"new"},{name:"mixed176",records:176,kind:"mixed"},
  {name:"legacy176",records:176,kind:"legacy"}];
const hardware=cpus(),sourceBytes=new Map(),inputFiles=new Map(),inputs=[];
const readInput=path=>{const bytes=readFileSync(path);inputFiles.set(path,sha(bytes));return bytes;};
const report={schema:"hugr-lean/dominance/w05-raw-unescaped-batch-eight-study/1",phase,disposition:"STUDY_STARTED",
  sourceCommit:null,sourceCommitted:false,sourceHashes:{},storeProof:null,externalBatchEightTests:null,
  methodReuse:{sourceCommit:"9592d38526abfe1287e80beef784abbc3da3440f",sourcePath:priorStudyPath,sourceSha256:PRIOR_STUDY_SHA,
    priorDisposition:"HOLD_FULL_LIST_FEASIBILITY",priorTimingImported:false,
    differences:["Direct batch-eight loader and its focused controls", "Identical physical encoding in both arms of each scenario",
      "Explicit complete paired inventory/listing equality", "Separate source/protocol identities and report schema"],priorSourceUnchanged:false},
  comparison:{baseline:{codec:"raw/3 with raw/2 fallback",scanConcurrency:4,moduleSha256:BASELINE_MODULE_SHA},
    candidate:{codec:"raw/3 with raw/2 fallback",scanConcurrency:8},
    contract:"Both arms receive identical current record bytes and logical records. Only the bounded scan constant changes 4 to 8.",
    operationalChange:"At most 8 rather than 4 record validations may overlap; descriptors/buffers and work launched before failure can increase. No hard memory or latency bound is implied."},
  input:{cpuCandidate:"a9bde71c7e11b0b807e32d64cc2cd48c7f204a31",cpuRunId:"48923137439",cpuArtifactId:"16593633190",
    cpuZipSha256:"dbf56787a2534f6ab06ea8ffb01dd94649b3a4c20a344003e5be25c6871214d2",cpuZipBytes:11696507,
    cpuReportSha256:CPU_REPORT_SHA,sizedZipSha256:SIZED_ZIP_SHA,sizedZipBytes:10227346,workerReportSha256:WORKER_SHA,
    cpuZipVerification:"Pinned outer archive download is the workflow's responsibility; study checks its exact report, nested ZIP and every used record."},
  environment:{node:process.version,platform:process.platform,arch:process.arch,kernel:release(),cpuModel:hardware[0]?.model??null,
    logicalCpuCount:hardware.length,memoryBytes:totalmem(),githubRunId:process.env.GITHUB_RUN_ID??null,githubRunAttempt:process.env.GITHUB_RUN_ATTEMPT??null,
    uvThreadpoolSize:process.env.UV_THREADPOOL_SIZE??null,execArgv:[...process.execArgv]},
  scenarios:[],plannedOrder:[],inputWitnesses:[],correctnessRuns:[],observations:[],pairedByteIdentityChecks:[],summary:null,errors:[],
  scope:"One actual awaited RawStore.list per independent copied store and fresh instance. Includes root/lock/scan/cleanup/sort. Excludes preparation, inventories, independent decoding, actual get readback, imports/startup and artifact writes.",
  interpretation:"Three pairs per scenario are a conservative continuation screen, not p95 or installed/native qualification. Copies and complete pre-call audits warm the filesystem. No old timing is reused or subtracted.",
  copyContract:"Each observation has a new existing empty-or-populated directory0700 with fresh files0600 owned by this process; logical IDs/timestamps and selected exact record bytes are preserved. Temporary stores are deleted after evidence checks, not archived as extra copies.",
  snapshotContract:"All file bytes, names, sizes, mode, owner/group, links, type, identity, mtime/ctime and complete decoded values are checked. Root identity/permissions are checked; directory mtime/ctime and access times change normally and are not equality gates.",
  readbackRule:"For each nonempty observation, new RawStore instances get positions0,floor(n/2),n-1 in original frozen input order; all returned UTF-8 bytes are archived. All other records receive full independent byte/decode checks.",
  measurementClockCallsInCorrectness:0,allObservationsRetained:true,warmupObservationsDiscarded:0,forcedGc:false,timingRetries:0,
  originalInputsUnchanged:false,productionSourceUnchanged:false,productionChanged:false,
  installedReducerMeasured:false,nativeOverheadMeasured:false,p95Qualified:false,productionQualified:false,modelCalls:0,providerCalls:0,nativeProducerCalls:0};
const save=()=>writeFileSync(join(out,"report.json"),JSON.stringify(report,null,2)+"\n");save();
const detail=(error,depth=0)=>({name:error?.name??"Error",message:String(error?.message??error).slice(0,2000),
  ...(error?.code===undefined?{}:{code:error.code}),...(depth>=3?{}:{
    ...(error instanceof AggregateError?{errors:[...error.errors].map(item=>detail(item,depth+1))}:{}),
    ...(error?.cause===undefined?{}:{cause:detail(error.cause,depth+1)})})});
const logical=entry=>({id:entry.id,createdAt:entry.createdAt});
const orderEntries=(a,b)=>a.createdAt-b.createdAt||a.id.localeCompare(b.id);
const fresh=(rows,marginMs=0)=>{
  const now=Date.now(),deadlines=rows.map(row=>Math.min(row.expiresAt,row.createdAt+TTL));
  for(const deadline of deadlines)assert.ok(deadline>now&&deadline-now>=marginMs,"EXPIRED_OR_INSUFFICIENT_MARGIN_DO_NOT_REFRESH");
  return {checkedAt:now,requiredMarginMs:marginMs,minimumRemainingMs:deadlines.length?Math.min(...deadlines)-now:null};
};
function independentDecode(bytes,expected){
  let decoded,format;
  if(bytes.subarray(0,16).equals(MAGIC)){
    assert.ok(bytes.length>=20);const length=bytes.readUInt32BE(16);
    assert.ok(length>=1&&length<=512&&length<=bytes.length-20);
    const headerBytes=bytes.subarray(20,20+length),payload=bytes.subarray(20+length);
    const header=JSON.parse(new TextDecoder("utf-8",{fatal:true,ignoreBOM:true}).decode(headerBytes));
    assert.deepEqual(header,{format:"hugr-lean/raw/3",id:expected.id,createdAt:expected.createdAt,
      expiresAt:expected.expiresAt,payloadBytes:payload.length});
    assert.ok(headerBytes.equals(Buffer.from(JSON.stringify(header))));
    decoded=new TextDecoder("utf-8",{fatal:true,ignoreBOM:true}).decode(payload);
    assert.ok(Buffer.from(decoded,"utf8").equals(payload));format="hugr-lean/raw/3";
  }else{
    const data=JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(bytes));
    assert.deepEqual(Object.keys(data).sort(),["createdAt","expiresAt","format","id","text"]);
    assert.equal(data.format,"hugr-lean/raw/2");assert.equal(data.id,expected.id);
    assert.equal(data.createdAt,expected.createdAt);assert.equal(data.expiresAt,expected.expiresAt);
    assert.equal(typeof data.text,"string");decoded=data.text;format=data.format;
  }
  assert.equal(decoded,expected.text);
  return {format,id:expected.id,createdAt:expected.createdAt,expiresAt:expected.expiresAt,bytes:bytes.length,textSha256:sha(Buffer.from(decoded,"utf8"))};
}
function snapshot(directory,rows){
  const result={root:null,files:[],errors:[]};
  try{
    const stat=lstatSync(directory);assert.ok(stat.isDirectory()&&!stat.isSymbolicLink());
    assert.equal(stat.mode&0o777,0o700);assert.equal(stat.uid,process.getuid());
    result.root={dev:stat.dev,ino:stat.ino,mode:stat.mode,uid:stat.uid,gid:stat.gid,nlink:stat.nlink};
    const names=readdirSync(directory).sort(),expectedNames=rows.map(row=>row.id+".json").sort();
    assert.deepEqual(names,expectedNames,"record names or lock residue changed");
    const expected=new Map(rows.map(row=>[row.id+".json",row]));
    for(const name of names){
      const path=join(directory,name),record=expected.get(name),file=lstatSync(path),bytes=readFileSync(path);
      assert.ok(file.isFile()&&!file.isSymbolicLink());assert.equal(file.mode&0o777,0o600);
      assert.equal(file.uid,process.getuid());assert.equal(file.nlink,1);assert.equal(file.size,record.bytes.length);
      assert.ok(bytes.equals(record.bytes),"complete current bytes differ: "+name);
      const decoded=independentDecode(bytes,record);assert.equal(decoded.format,record.format);
      result.files.push({name,bytes:bytes.length,sha256:sha(bytes),mode:file.mode,uid:file.uid,gid:file.gid,nlink:file.nlink,
        dev:file.dev,ino:file.ino,mtimeMs:file.mtimeMs,ctimeMs:file.ctimeMs,decoded});
    }
  }catch(error){result.errors.push(detail(error));}
  return result;
}
function compareSnapshots(before,after){
  const differences=[];
  for(const [label,a,b]of [["root identity/permissions",before.root,after.root],["all file facts",before.files,after.files]]){
    try{assert.deepEqual(a,b);}catch{differences.push(label);}
  }
  if(after.errors.length)differences.push("snapshot validation failed");return differences;
}
function verifyTap(){
  const path=process.env.BATCH_EIGHT_TEST_TAP;
  if(!path){assert.notEqual(phase,"list","timing requires preceding store-test TAP");report.externalBatchEightTests={present:false,requiredForTiming:true};return;}
  const bytes=readFileSync(resolve(path)),tap=bytes.toString("utf8"),counts={};
  for(const name of ["tests","pass","fail","cancelled","skipped","todo"]){
    const matches=[...tap.matchAll(new RegExp("^# "+name+" ([0-9]+)$","gm"))];
    assert.equal(matches.length,1,"one TAP summary for "+name);counts[name]=Number(matches[0][1]);
  }
  assert.equal(counts.tests,EXPECTED_TEST_COUNT,"the frozen focused suite count");assert.equal(counts.pass,EXPECTED_TEST_COUNT);
  for(const name of ["fail","cancelled","skipped","todo"])assert.equal(counts[name],0);
  assert.equal(/^\s*not ok\b/mu.test(tap),false);writeFileSync(join(out,"batch-eight-controls.tap"),bytes,{flag:"wx"});
  report.externalBatchEightTests={present:true,passed:true,sha256:sha(bytes),counts,testSourceSha256:report.sourceHashes[testPath],
    execution:"External preceding Node --test invocation; not rerun by this study."};
}
function selectedRows(scenario){
  return inputs.slice(0,scenario.records).map((row,index)=>{
    const newer=scenario.kind==="new"||(scenario.kind==="mixed"&&index%2===1);
    return {...row,bytes:newer?row.raw3:row.raw2,format:newer?"hugr-lean/raw/3":"hugr-lean/raw/2"};
  });
}
let stores;
async function observe(scenario,scenarioIndex,repeat,lane,order){
  const rows=selectedRows(scenario),stem=String(repeat)+"-"+scenario.name+"-"+lane;
  const expectedListing=rows.map(row=>({id:row.id,createdAt:row.createdAt,bytes:row.bytes.length})).sort(orderEntries);
  const positions=rows.length?[0,Math.floor(rows.length/2),rows.length-1]:[];
  const row={scenario:scenario.name,scenarioIndex,repeat,lane,scanConcurrency:lane==="baseline"?4:8,order:[...order],records:rows.length,
    physicalBytes:rows.reduce((sum,item)=>sum+item.bytes.length,0),formats:Object.fromEntries(["hugr-lean/raw/2","hugr-lean/raw/3"].map(format=>[format,rows.filter(item=>item.format===format).length])),
    state:"PREPARING",timed:phase==="list",elapsedMs:null,expectedListing,actualListing:null,
    before:null,afterList:null,afterGet:null,differences:null,readbackPositions:positions,readbacks:[],error:null,temporaryStoreRemoved:false};
  (phase==="list"?report.observations:report.correctnessRuns).push(row);save();
  let temporary,directory;
  try{
    fresh(rows);temporary=mkdtempSync(join(tmpdir(),"w05-batch-eight-list-"));directory=join(temporary,"raw");
    mkdirSync(directory,{mode:0o700});chmodSync(directory,0o700);
    for(const input of rows){const path=join(directory,input.id+".json");writeFileSync(path,input.bytes,{flag:"wx",mode:0o600});chmodSync(path,0o600);}
    row.before=snapshot(directory,rows);assert.deepEqual(row.before.errors,[]);
    const store=new stores[lane]({directory});fresh(rows);row.state="LIST_STARTED";save();
    if(phase==="list"){
      const began=performance.now();try{row.actualListing=await store.list();}finally{row.elapsedMs=performance.now()-began;}
    }else row.actualListing=await store.list();
    row.state="LIST_RETURNED";save();
    row.afterList=snapshot(directory,rows);row.differences={afterList:compareSnapshots(row.before,row.afterList)};
    assert.deepEqual(row.afterList.errors,[]);assert.deepEqual(row.differences.afterList,[]);
    assert.deepEqual(row.actualListing,expectedListing);assert.deepEqual(row.actualListing.map(logical),expectedListing.map(logical));
    fresh(rows);
    if(rows.length)mkdirSync(join(out,"readbacks",stem),{recursive:true});
    for(const position of positions){
      const input=rows[position],text=await new stores[lane]({directory}).get(input.id);
      assert.equal(text,input.text,"actual independent get must recover exact text");
      const bytes=Buffer.from(text,"utf8");assert.ok(bytes.equals(input.textBytes));
      const path="readbacks/"+stem+"/"+String(position).padStart(3,"0")+"-"+input.id+".bin";
      writeFileSync(join(out,path),bytes,{flag:"wx"});
      row.readbacks.push({position,id:input.id,format:input.format,path,bytes:bytes.length,sha256:sha(bytes),newStoreInstance:true,actualGet:true});save();
    }
    row.afterGet=snapshot(directory,rows);row.differences.afterGet=compareSnapshots(row.before,row.afterGet);
    assert.deepEqual(row.afterGet.errors,[]);assert.deepEqual(row.differences.afterGet,[]);fresh(rows);row.state="PASS";
  }catch(error){
    row.state="FAILED";row.error=detail(error);
    if(directory&&existsSync(directory))row.failureSnapshot=snapshot(directory,rows);
    report.errors.push({observation:stem,...detail(error)});
  }finally{
    // Persist every final snapshot/error before removing its disposable source files.
    save();
    try{if(temporary)rmSync(temporary,{recursive:true,force:true});row.temporaryStoreRemoved=true;}
    catch(error){row.cleanupError=detail(error);report.errors.push({observation:stem,stage:"temporary cleanup",...detail(error)});}
    save();
  }
  assert.equal(row.state,"PASS","failed observation stops this experiment");assert.equal(row.temporaryStoreRemoved,true);
  console.log("LIST "+JSON.stringify({scenario:scenario.name,repeat,lane,timed:row.timed,elapsedMs:row.elapsedMs,
    records:rows.length,physicalBytes:row.physicalBytes,readbacks:row.readbacks.length,state:row.state}));
}
try{
  assert.equal(process.platform,"linux","this prospective full-list protocol is Linux only");
  report.sourceCommit=execFileSync("git",["rev-parse","HEAD"],{encoding:"utf8"}).trim();report.sourceCommitted=true;
  for(const path of [loaderPath,testPath,studyPath,protocolPath,codecPath,parentLoaderPath,priorStudyPath]){
    const bytes=readFileSync(path);sourceBytes.set(path,bytes);report.sourceHashes[path]=sha(bytes);
    try{assert.ok(bytes.equals(execFileSync("git",["show","HEAD:"+path],{stdio:["ignore","pipe","ignore"]})));}catch{report.sourceCommitted=false;}
  }
  assert.equal(sha(readFileSync(new URL(import.meta.url))),report.sourceHashes[studyPath]);
  assert.equal(report.sourceHashes[parentLoaderPath],PARENT_LOADER_SHA);assert.equal(report.sourceHashes[priorStudyPath],PRIOR_STUDY_SHA);
  assert.equal(report.sourceHashes[codecPath],CODEC_SHA);
  if(phase==="list"){
    assert.equal(process.version,"v22.17.1");assert.equal(report.sourceCommitted,true,"freeze source/tests/protocol before timing");
    if(process.env.GITHUB_SHA)assert.equal(report.sourceCommit,process.env.GITHUB_SHA);
  }
  verifyTap();stores=await loadBatchEightStores();report.storeProof=stores.proof;
  const inherited=stores.proof.originalStoreProof;
  assert.equal(stores.proof.originalLoaderSha256,PARENT_LOADER_SHA);assert.equal(inherited.originalSourceSha256,RAW_SHA);
  assert.equal(inherited.originalCompiledSha256,COMPILED_SHA);assert.equal(inherited.codecSha256,CODEC_SHA);
  assert.equal(inherited.normalizedOriginalSha256,COMPILED_SHA);assert.equal(inherited.normalizationExact,true);
  assert.equal(inherited.filesystemAndLifecycleSourceUnchanged,true);assert.equal(inherited.descriptorSizeAccountingUnchanged,true);
  assert.equal(inherited.substitutions.length,4);assert.equal(inherited.generatedModuleSha256,BASELINE_MODULE_SHA);
  assert.equal(stores.proof.baselineConcurrency,4);assert.equal(stores.proof.candidateConcurrency,8);
  assert.equal(stores.proof.allOtherModuleBytesUnchanged,true);assert.equal(stores.proof.resourceContractChanged,true);
  assert.equal(stores.proof.normalizedBaselineSha256,BASELINE_MODULE_SHA);assert.equal(stores.proof.normalizationExact,true);
  const from="const SCAN_CONCURRENCY = 4;",to="const SCAN_CONCURRENCY = 8;";
  assert.deepEqual(stores.proof.substitutions,[{label:"fixed scan batch size only",from,to,occurrences:1}]);
  assert.equal(stores.modules.baseline.split(from).length,2);assert.equal(stores.modules.candidate.split(to).length,2);
  assert.equal(stores.modules.candidate.replace(to,from),stores.modules.baseline,"only the single fixed batch constant may differ");
  assert.equal(sha(stores.modules.baseline),BASELINE_MODULE_SHA);assert.equal(stores.proof.baselineModuleSha256,BASELINE_MODULE_SHA);
  assert.equal(sha(stores.modules.candidate),stores.proof.candidateModuleSha256);
  assert.equal(Buffer.byteLength(stores.modules.baseline),stores.proof.baselineModuleBytes);
  assert.equal(Buffer.byteLength(stores.modules.candidate),stores.proof.candidateModuleBytes);
  report.comparison.candidate.moduleSha256=stores.proof.candidateModuleSha256;
  mkdirSync(join(out,"generated"));writeFileSync(join(out,"generated/baseline.mjs"),stores.modules.baseline,{flag:"wx"});
  writeFileSync(join(out,"generated/candidate.mjs"),stores.modules.candidate,{flag:"wx"});
  const cpuBytes=readInput(join(cpuRoot,"study/report.json"));assert.equal(sha(cpuBytes),CPU_REPORT_SHA);
  const cpu=JSON.parse(cpuBytes);assert.equal(cpu.sourceCommit,report.input.cpuCandidate);assert.equal(cpu.sourceCommitted,true);
  assert.equal(cpu.disposition,"CONTINUE_TO_STORAGE_FEASIBILITY");assert.equal(cpu.phase,"cpu");assert.deepEqual(cpu.errors,[]);
  assert.equal(cpu.environment.node,"v22.17.1");assert.equal(cpu.observations.length,12);
  for(const dataset of ["repeated","distinct"]){
    const original=[],candidate=[];
    for(let repeat=0;repeat<3;repeat++){
      const a=cpu.observations.find(row=>row.dataset===dataset&&row.repeat===repeat&&row.lane==="baseline");
      const b=cpu.observations.find(row=>row.dataset===dataset&&row.repeat===repeat&&row.lane==="candidate");
      assert.ok(a.metadataMatched&&b.metadataMatched);assert.equal(a.records,176);assert.equal(b.records,176);
      assert.ok(b.elapsedMs<a.elapsedMs);original.push(a.elapsedMs);candidate.push(b.elapsedMs);
    }
    assert.ok(candidate.sort((a,b)=>a-b)[1]*3<=original.sort((a,b)=>a-b)[1]);
  }
  const sizedZip=readInput(join(cpuRoot,"input/sized.zip"));assert.equal(sizedZip.length,10227346);assert.equal(sha(sizedZip),SIZED_ZIP_SHA);
  const workerBytes=readInput(join(sizedRoot,"paired/baseline/growing-store/worker-report.json"));assert.equal(sha(workerBytes),WORKER_SHA);
  const worker=JSON.parse(workerBytes);assert.equal(worker.candidate,"1ebbb5aadb623570d3aee897a7d0600db1affe84");
  assert.equal(worker.scenario,"growing-store");assert.deepEqual(worker.errors,[]);
  const samples=worker.samples.filter(row=>row.accepted),witnesses=cpu.witnesses.filter(row=>row.dataset==="repeated");
  assert.equal(samples.length,176);assert.equal(witnesses.length,176);
  for(let index=0;index<176;index++){
    const sample=samples[index],w=witnesses[index];assert.equal(w.index,index);assert.equal(w.id,sample.recallId);
    assert.equal(w.sourcePath,sample.recordPath);assert.match(sample.recordPath,/^growing-store\/records\/[0-9]+-[0-9]+\.json$/u);
    assert.equal(w.candidatePath,"encoded/repeated/"+String(index).padStart(3,"0")+".bin");
    const raw2=readInput(join(sizedRoot,"paired/baseline",sample.recordPath)),raw3=readInput(join(cpuRoot,"study",w.candidatePath));
    assert.equal(sha(raw2),sample.recordWitness.sha256);assert.equal(sha(raw2),w.baselineSha256);
    assert.equal(raw2.length,sample.recordWitness.bytes);assert.equal(raw2.length,w.baselineBytes);
    assert.equal(sha(raw3),w.candidateSha256);assert.equal(raw3.length,w.candidateBytes);assert.equal(w.candidateFormat,"hugr-lean/raw/3");
    const data=JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(raw2)),textBytes=Buffer.from(data.text,"utf8");
    assert.equal(data.id,w.id);assert.match(data.id,/^[a-f0-9]{32}$/u);
    assert.equal(data.createdAt,w.logicalMetadata.createdAt);assert.equal(data.expiresAt,w.logicalMetadata.expiresAt);
    assert.ok(Number.isSafeInteger(data.createdAt)&&data.createdAt>=0&&Number.isSafeInteger(data.expiresAt));
    assert.equal(data.expiresAt-data.createdAt,TTL);assert.equal(sha(textBytes),w.originalTextSha256);assert.equal(sha(textBytes),sample.sourceSha);
    assert.equal(textBytes.length,w.originalTextBytes);assert.match(sample.recalledPath,/^growing-store\/recalls\/[0-9]+-[0-9]+\.bin$/u);
    const recall=readInput(join(sizedRoot,"paired/baseline",sample.recalledPath));
    assert.equal(sha(recall),sample.recalledSha);assert.ok(textBytes.equals(recall));
    const row={id:data.id,createdAt:data.createdAt,expiresAt:data.expiresAt,text:data.text,textBytes,raw2,raw3};
    assert.equal(independentDecode(raw2,row).format,"hugr-lean/raw/2");assert.equal(independentDecode(raw3,row).format,"hugr-lean/raw/3");inputs.push(row);
    report.inputWitnesses.push({index,id:row.id,createdAt:row.createdAt,expiresAt:row.expiresAt,raw2Path:sample.recordPath,
      raw2Sha256:sha(raw2),raw2Bytes:raw2.length,raw3Path:w.candidatePath,raw3Sha256:sha(raw3),raw3Bytes:raw3.length,
      originalRecallPath:sample.recalledPath,originalRecallSha256:sha(recall),textSha256:sha(textBytes),textBytes:textBytes.length});
  }
  assert.equal(new Set(inputs.map(row=>row.id)).size,176);report.input.initialExpiryAdmission=fresh(inputs,INITIAL_EXPIRY_MARGIN_MS);
  assert.equal(inputs.reduce((sum,row)=>sum+row.raw2.length,0),9074840);assert.equal(inputs.reduce((sum,row)=>sum+row.raw3.length,0),8188472);
  assert.equal(inputFiles.size,531);
  report.input.earliestExpiry=Math.min(...inputs.map(row=>row.expiresAt));report.input.timestampsPreserved=true;
  for(const scenario of SCENARIOS){
    const entry={...scenario,selection:"First n rows of the frozen original accepted-record order; both arms receive identical bytes. New uses raw3, mixed raw2 at even indices and raw3 at odd indices, legacy raw2.",arms:{}};
    for(const lane of ["baseline","candidate"]){const rows=selectedRows(scenario);entry.arms[lane]={records:rows.length,
      physicalBytes:rows.reduce((sum,row)=>sum+row.bytes.length,0),formats:Object.fromEntries(["hugr-lean/raw/2","hugr-lean/raw/3"].map(format=>[format,rows.filter(row=>row.format===format).length]))};}
    assert.deepEqual(entry.arms.baseline,entry.arms.candidate);entry.identicalPhysicalPopulation=true;
    report.scenarios.push(entry);
  }
  const repetitions=phase==="list"?3:1;
  for(let repeat=0;repeat<repetitions;repeat++)for(let index=0;index<SCENARIOS.length;index++){
    const order=(repeat+index)%2===0?["baseline","candidate"]:["candidate","baseline"];
    report.plannedOrder.push({repeat,scenario:SCENARIOS[index].name,scenarioIndex:index,order});
  }
  save();
  for(const pair of report.plannedOrder)for(const lane of pair.order)await observe(SCENARIOS[pair.scenarioIndex],pair.scenarioIndex,pair.repeat,lane,pair.order);
  const completed=phase==="list"?report.observations:report.correctnessRuns;
  assert.equal(completed.length,phase==="list"?30:10);assert.ok(completed.every(row=>row.state==="PASS"));
  assert.equal(completed.reduce((sum,row)=>sum+row.readbacks.length,0),phase==="list"?72:24);
  for(const pair of report.plannedOrder){
    const a=completed.find(row=>row.repeat===pair.repeat&&row.scenario===pair.scenario&&row.lane==="baseline");
    const b=completed.find(row=>row.repeat===pair.repeat&&row.scenario===pair.scenario&&row.lane==="candidate");
    assert.deepEqual(a.actualListing,b.actualListing);assert.equal(a.physicalBytes,b.physicalBytes);assert.deepEqual(a.formats,b.formats);
    const content=observation=>observation.before.files.map(({name,bytes,sha256,decoded})=>({name,bytes,sha256,decoded}));
    assert.deepEqual(content(a),content(b));
    report.pairedByteIdentityChecks.push({repeat:pair.repeat,scenario:pair.scenario,records:a.records,physicalBytes:a.physicalBytes,
      formats:a.formats,completeCurrentBytesMatchedSameInput:true,completeListingMatched:true,inventorySha256:sha(JSON.stringify(content(a)))});
  }
  assert.equal(report.pairedByteIdentityChecks.length,phase==="list"?15:5);
  if(phase==="list"){
    const median=values=>[...values].sort((a,b)=>a-b)[1];
    const scenarios=Object.fromEntries(SCENARIOS.map(scenario=>{
      const rows=report.observations.filter(row=>row.scenario===scenario.name);
      const pairs=[0,1,2].map(repeat=>{const a=rows.find(row=>row.repeat===repeat&&row.lane==="baseline").elapsedMs;
        const b=rows.find(row=>row.repeat===repeat&&row.lane==="candidate").elapsedMs;
        assert.ok(Number.isFinite(a)&&a>0&&Number.isFinite(b)&&b>0);
        return {repeat,baselineMs:a,candidateMs:b,differenceMs:b-a,ratio:b/a,candidateFaster:b<a};});
      const baselineMedianMs=median(pairs.map(row=>row.baselineMs)),candidateMedianMs=median(pairs.map(row=>row.candidateMs));
      return [scenario.name,{pairs,baselineMedianMs,candidateMedianMs,ratioOfMedians:candidateMedianMs/baselineMedianMs,
        wins:pairs.filter(row=>row.candidateFaster).length,candidateAllBelow10Ms:pairs.every(row=>row.candidateMs<10)}];
    }));
    const gates={new176EveryObservationBelow10Ms:scenarios.new176.candidateAllBelow10Ms,new176AllPairedWins:scenarios.new176.wins===3,
      mixedMedianNoHigher:scenarios.mixed176.candidateMedianMs<=scenarios.mixed176.baselineMedianMs,
      legacyMedianWithin15Percent:scenarios.legacy176.candidateMedianMs<=scenarios.legacy176.baselineMedianMs*1.15};
    report.summary={scenarios,gates,continueToInstalledFeasibility:Object.values(gates).every(Boolean),
      emptyAnd88AreDescriptiveOnly:true,primaryPairedFirstArmCounts:{baseline:8,candidate:7},
      interpretation:"Full-list screening only; no p95 or installed/native latency result."};
  }
  for(const [path,digest]of inputFiles)assert.equal(sha(readFileSync(path)),digest,"consumed input changed: "+path);
  assert.equal(inputFiles.size,531);report.input.unchangedConsumedFiles=inputFiles.size;report.originalInputsUnchanged=true;
}catch(error){report.errors.push({stage:"fatal",...detail(error)});}
try{
  assert.equal(sha(readFileSync(rawPath)),RAW_SHA);assert.equal(sha(readFileSync(compiledPath)),COMPILED_SHA);
  assert.equal(sha(readFileSync(codecPath)),CODEC_SHA);for(const [path,bytes]of sourceBytes)assert.ok(readFileSync(path).equals(bytes));
  assert.equal(sha(readFileSync(priorStudyPath)),PRIOR_STUDY_SHA);assert.equal(sha(readFileSync(parentLoaderPath)),PARENT_LOADER_SHA);
  report.methodReuse.priorSourceUnchanged=true;report.productionSourceUnchanged=true;
}catch(error){report.errors.push({stage:"source preservation",...detail(error)});}
report.disposition=report.errors.length?"HOLD_CORRECTNESS_FAILURE":phase==="correctness"?"CORRECTNESS_PASS_NO_TIMING":
  report.summary?.continueToInstalledFeasibility?"CONTINUE_TO_INSTALLED_FEASIBILITY":"HOLD_FULL_LIST_FEASIBILITY";
save();
console.log("STUDY "+JSON.stringify({disposition:report.disposition,timedObservations:report.observations.length,
  correctnessRuns:report.correctnessRuns.length,summary:report.summary,errors:report.errors}));
if(report.disposition.startsWith("HOLD_"))process.exitCode=1;
