// Time only the frozen installed report.reduce(source), with no instrumentation.
// Inputs are archived strings; no producer, terminal, network or model invocation.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {spawnSync} from "node:child_process";
import {readFileSync,writeFileSync,mkdirSync,readdirSync,lstatSync,realpathSync,existsSync,rmSync} from "node:fs";
import {join,resolve,dirname,basename} from "node:path";
import {homedir} from "node:os";
import {performance} from "node:perf_hooks";
import {pathToFileURL} from "node:url";

const args=process.argv.slice(2);assert.equal(args.length,4);
const [packageArg,manifestArg,outputArg,scenario]=args;
const output=resolve(outputArg),outputDirectory=dirname(output),artifactRoot=dirname(outputDirectory);
mkdirSync(outputDirectory,{recursive:true});
const sha=value=>createHash("sha256").update(value).digest("hex");
const exact=bytes=>{const text=new TextDecoder("utf-8",{fatal:true,ignoreBOM:true}).decode(bytes);assert.ok(Buffer.from(text).equals(bytes));return text;};
const ROUNDS=8,MAX_BYTES=64*1024*1024,TTL_MS=7*24*60*60*1000;
const samples=[],pureDiagnostics=[],errors=[];
const report={protocol:"W05_PINNED_INSTALLED_REDUCER_COST_V1",candidate:null,scenario,rounds:ROUNDS,cases:38,expectedAccepted:22,
  uid:process.getuid?.()??null,manifestSha256:null,artifactRoot,samples,pureDiagnostics,errors,
  selectorOutsideTimer:true,sourceStringsPreloaded:true,tokenizationOutsideTimer:true,validationWarmsFilesystem:true,
  recordVerificationOutsideTimer:true,recallsOutsideTimer:true,producerCalls:0,modelCalls:0,activationCalls:0,
  scope:"Unmodified installed reducer cost only; excludes UTF-8 decoding, selector/import/startup, tokenization, independent record checks and CLI recall.",
  coldStartupQualified:false,nativeOverheadQualified:false,persistenceStagesInstrumented:false};
let stage="setup",rawDirectory,fixtureHome;
// BEGIN OUTSIDE-TIMER PAIR COORDINATION
let pairPending;
process.on("message",message=>{
  assert.ok(pairPending,"unexpected parent command outside a ready barrier");
  const pending=pairPending;pairPending=undefined;pending.resolve(message);
});
process.on("disconnect",()=>{
  if(pairPending){const pending=pairPending;pairPending=undefined;pending.reject(Error("paired parent disconnected"));}
});
function sendPair(message){
  assert.equal(typeof process.send,"function","paired worker requires an IPC channel");
  assert.equal(process.connected,true);
  return new Promise((resolveSend,rejectSend)=>process.send(message,error=>error?rejectSend(error):resolveSend()));
}
async function waitForPair(details){
  assert.equal(pairPending,undefined);
  const next=new Promise((resolveMessage,rejectMessage)=>{pairPending={resolve:resolveMessage,reject:rejectMessage};});
  void next.catch(()=>{}); // Observe an early disconnect while send completion is pending.
  await sendPair({type:"ready",...details});
  const command=await next;
  const expected=details.phase==="sample"?{type:"run",phase:"sample",round:details.round,position:details.position}:{type:"run",phase:"diagnostic"};
  assert.deepEqual(command,expected,"parent released a different trial");
}
// END OUTSIDE-TIMER PAIR COORDINATION

function verifyRawParents(){
  for(const path of [join(fixtureHome,".cache"),join(fixtureHome,".cache","hugr-lean"),rawDirectory]){
    if(!existsSync(path))continue;
    const stat=lstatSync(path);assert.ok(stat.isDirectory()&&!stat.isSymbolicLink(),"unexpected raw ancestor type");
    assert.equal(stat.uid,report.uid);assert.equal(realpathSync(path),path);
  }
}
function inventory(){
  verifyRawParents();const result=new Map();
  if(!existsSync(rawDirectory))return result;
  const root=lstatSync(rawDirectory);assert.equal(root.mode&0o777,0o700);
  for(const name of readdirSync(rawDirectory).sort()){
    assert.match(name,/^[a-f0-9]{32}\.json$/u,"unexpected raw entry or leaked lock");
    const path=join(rawDirectory,name),before=lstatSync(path);
    assert.ok(before.isFile()&&!before.isSymbolicLink());assert.equal(before.nlink,1);
    assert.equal(before.mode&0o777,0o600);assert.equal(before.uid,report.uid);
    const bytes=readFileSync(path),after=lstatSync(path);
    assert.equal(after.dev,before.dev);assert.equal(after.ino,before.ino);
    assert.equal(after.size,before.size);assert.equal(bytes.length,after.size);
    result.set(name,{sha256:sha(bytes),bytes:bytes.length,buffer:bytes,mode:after.mode&0o777,uid:after.uid,nlink:after.nlink});
  }
  return result;
}
const byteCount=records=>[...records.values()].reduce((n,r)=>n+r.bytes,0);
const recordSetSha=records=>sha(JSON.stringify([...records.entries()].sort(([a],[b])=>a<b?-1:a>b?1:0).map(([name,r])=>[name,r.sha256,r.bytes])));
function sameRecords(expected,actual){
  assert.equal(actual.size,expected.size);
  for(const [name,record] of expected){const current=actual.get(name);assert.ok(current,name);assert.equal(current.sha256,record.sha256,name);assert.equal(current.bytes,record.bytes,name);}
}
function save(relative,bytes){
  assert.ok(relative.startsWith(scenario+"/")&&!relative.split("/").includes(".."));
  const path=join(artifactRoot,relative);mkdirSync(dirname(path),{recursive:true});writeFileSync(path,bytes);return relative;
}
function clearFreshRecords(){
  assert.equal(scenario,"fresh-store");verifyRawParents();
  assert.equal(rawDirectory,join(fixtureHome,".cache","hugr-lean","raw"));
  if(existsSync(rawDirectory)){inventory();rmSync(rawDirectory,{recursive:true,force:false});}
  assert.equal(existsSync(rawDirectory),false);
}

try{
  assert.ok(["fresh-store","growing-store"].includes(scenario));assert.equal(basename(outputDirectory),scenario);
  assert.equal(process.platform,"linux");assert.ok(Number.isSafeInteger(report.uid));
  const pkg=realpathSync(resolve(packageArg));assert.equal(pkg,resolve(packageArg));
  const fixtureRoot=dirname(dirname(dirname(pkg)));
  assert.equal(pkg,join(fixtureRoot,"candidate-install","node_modules","hugr-lean"));
  fixtureHome=realpathSync(homedir());assert.equal(fixtureHome,join(fixtureRoot,"candidate-home"));
  assert.equal(resolve(process.env.HOME??""),fixtureHome);assert.equal(realpathSync(process.cwd()),join(fixtureRoot,"work"));
  const raw=await import(pathToFileURL(join(pkg,"dist/raw/index.js")).href);
  rawDirectory=resolve(raw.defaultRawDirectory());assert.equal(rawDirectory,join(fixtureHome,".cache","hugr-lean","raw"));
  verifyRawParents();assert.equal(existsSync(rawDirectory),false,"scenario must start with absent fixture raw directory");
  report.fixtureIsolationVerified=true;
  const manifestBytes=readFileSync(resolve(manifestArg)),manifest=JSON.parse(exact(manifestBytes));
  report.manifestSha256=sha(manifestBytes);report.candidate=manifest.candidate;assert.match(report.candidate,/^[a-f0-9]{40}$/u);
  assert.equal(manifest.rounds,ROUNDS);
  assert.equal(manifest.cases.length,38);assert.equal(manifest.cases.filter(c=>c.eligible).length,24);
  assert.equal(manifest.cases.filter(c=>c.accepted).length,22);
  assert.equal(new Set(manifest.cases.map(c=>c.corpus+"/"+c.id)).size,38);
  const cases=manifest.cases.map((c,index)=>{
    assert.ok(["development","holdout","v3"].includes(c.corpus));assert.match(c.id,/^[A-Za-z0-9_-]+$/u);
    assert.ok(["compact","pretty"].includes(c.layout));assert.equal(typeof c.eligible,"boolean");assert.equal(typeof c.accepted,"boolean");
    assert.ok(!c.accepted||c.eligible);assert.ok(Number.isSafeInteger(c.nativeTokens)&&c.nativeTokens>=0);
    const bytes=readFileSync(resolve(c.sourcePath)),source=exact(bytes);assert.equal(sha(bytes),c.sourceSha);
    if(c.accepted){assert.match(c.bodySha,/^[a-f0-9]{64}$/u);assert.equal(c.refusal,null);}
    else{assert.equal(c.bodySha,null);assert.equal(typeof c.refusal,"string");}
    return {...c,index,identity:c.corpus+"/"+c.id,bytes,source};
  });
  const selectorPath=join(pkg,"dist/cli/curl-json.js"),projectionPath=join(pkg,"dist/profiles/w05-graphql-pinned-contract.mjs");
  const {curlJsonTerminalReport}=await import(pathToFileURL(selectorPath).href);
  const {verifiedPinnedCompactProjection}=await import(pathToFileURL(projectionPath).href);
  const {isFrozenQuery}=await import(pathToFileURL(join(pkg,"dist/profiles/w05-graphql-inverse.mjs")).href);
  const {END}=await import(pathToFileURL(join(pkg,"dist/profiles/w05-graphql-direct-render.mjs")).href);
  assert.ok(isFrozenQuery(manifest.query));
  const address="https://127.0.0.1/?"+new URLSearchParams([["query",manifest.query]]).toString();
  const invocationArgs=["-q","-fsS",address],realReport=curlJsonTerminalReport(invocationArgs);
  assert.equal(typeof realReport?.reduce,"function");
  report.querySha256=sha(manifest.query);report.selectorArgsSha256=sha(JSON.stringify(invocationArgs));
  report.installedSelectorSha256=sha(readFileSync(selectorPath));report.installedProjectionSha256=sha(readFileSync(projectionPath));
  report.installedRawSha256=sha(readFileSync(join(pkg,"dist/raw/index.js")));
  const ids=new Set();let expectedRecords=new Map();
  for(let round=0;round<ROUNDS;round++){
    const offset=(round*7)%cases.length;
    for(let position=0;position<cases.length;position++){
      const c=cases[(position+offset)%cases.length];stage="actual "+round+"/"+position+" "+c.identity;
      await waitForPair({phase:"sample",scenario,round,position,index:c.index,identity:c.identity});
      if(scenario==="fresh-store")assert.equal(existsSync(rawDirectory),false);
      const before=inventory();sameRecords(expectedRecords,before);
      const row={round,position,index:c.index,corpus:c.corpus,id:c.id,identity:c.identity,layout:c.layout,eligible:c.eligible,
        expectedAccepted:c.accepted,accepted:false,state:"STARTED",sourceSha:c.sourceSha,nativeTokens:c.nativeTokens,
        bodySha:null,footer:null,footerSha:null,recallId:null,recalledSha:null,recalledPath:null,recordPath:null,recordWitness:null,
        refusal:null,reduceMs:null,viewPath:null,viewSha:null,viewBytes:null,recordsBefore:before.size,bytesBefore:byteCount(before),
        recordSetBeforeSha:recordSetSha(before),recordsAfter:null,bytesAfter:null,recordSetAfterSha:null,existingRecordsPreserved:false};
      samples.push(row);
      let reduced;const started=performance.now();
      try{reduced=await realReport.reduce(c.source);}finally{row.reduceMs=performance.now()-started;}
      assert.ok(Number.isFinite(row.reduceMs)&&row.reduceMs>=0);
      assert.ok(reduced===undefined||typeof reduced==="string");row.accepted=reduced!==undefined;
      assert.equal(row.accepted,c.accepted,"installed admission changed");
      const view=reduced??c.source,viewBytes=Buffer.from(view,"utf8"),stem=round+"-"+position;
      row.viewPath=save(scenario+"/views/"+stem+".txt",viewBytes);row.viewSha=sha(viewBytes);row.viewBytes=viewBytes.length;
      if(row.accepted){
        assert.ok(viewBytes.length<c.bytes.length);const edge=view.lastIndexOf(END)+END.length;assert.ok(edge>=END.length);
        const body=view.slice(0,edge),footer=view.slice(edge);assert.equal(sha(body),c.bodySha);
        const match=/^# original ([0-9]+) bytes SHA-256 ([a-f0-9]{64})\n\[full output: hugr-lean recall ([a-f0-9]{32})\]\n$/u.exec(footer);
        assert.ok(match);assert.equal(Number(match[1]),c.bytes.length);assert.equal(match[2],c.sourceSha);
        const id=match[3];assert.ok(!ids.has(id),"reused recall ID");ids.add(id);
        Object.assign(row,{bodySha:sha(body),footer,footerSha:sha(footer),recallId:id});
        const recalled=spawnSync(process.execPath,[join(pkg,"dist/cli/index.js"),"recall",id],{
          cwd:process.cwd(),env:process.env,stdio:["ignore","pipe","pipe"],timeout:20000,maxBuffer:8*1024*1024
        });
        assert.equal(recalled.error,undefined);assert.equal(recalled.signal,null);assert.equal(recalled.status,0);
        assert.equal(recalled.stderr.length,0);assert.ok(recalled.stdout.equals(c.bytes));
        row.recalledSha=sha(recalled.stdout);row.recalledPath=save(scenario+"/recalls/"+stem+".bin",recalled.stdout);
      }else{
        assert.ok(viewBytes.equals(c.bytes));row.refusal=c.refusal;
      }
      // This inventory is after the independent CLI recall as well as reduce;
      // both operations must leave every earlier record intact and no lock.
      const after=inventory();
      for(const [name,old] of before){const now=after.get(name);assert.ok(now,name);assert.equal(now.sha256,old.sha256,name);assert.equal(now.bytes,old.bytes,name);}
      assert.equal(after.size,before.size+(row.accepted?1:0));
      Object.assign(row,{recordsAfter:after.size,bytesAfter:byteCount(after),recordSetAfterSha:recordSetSha(after),existingRecordsPreserved:true});
      assert.ok(row.bytesAfter<MAX_BYTES);assert.ok(after.size<=176);
      if(row.accepted){
        const name=row.recallId+".json";assert.equal(before.has(name),false);const record=after.get(name);assert.ok(record);
        const parsed=JSON.parse(exact(record.buffer));assert.deepEqual(Object.keys(parsed).sort(),["createdAt","expiresAt","format","id","text"]);
        assert.equal(parsed.format,"hugr-lean/raw/2");assert.equal(parsed.id,row.recallId);assert.equal(parsed.text,c.source);
        assert.ok(Number.isSafeInteger(parsed.createdAt)&&parsed.createdAt>=0);assert.ok(Number.isSafeInteger(parsed.expiresAt));
        assert.equal(parsed.expiresAt-parsed.createdAt,TTL_MS);
        row.recordPath=save(scenario+"/records/"+stem+".json",record.buffer);
        row.recordWitness={id:parsed.id,path:row.recordPath,sha256:record.sha256,bytes:record.bytes,mode:record.mode,uid:record.uid,nlink:record.nlink,
          createdAt:parsed.createdAt,expiresAt:parsed.expiresAt,format:parsed.format};
        assert.equal(row.bytesAfter,row.bytesBefore+record.bytes);row.state="REDUCED";
      }else{
        sameRecords(before,after);assert.equal(row.bytesAfter,row.bytesBefore);row.state="NATIVE_REFUSAL";
      }
      expectedRecords=after;
      if(scenario==="fresh-store"){clearFreshRecords();expectedRecords=new Map();}
      await sendPair({type:"done",phase:"sample",scenario,round,position});
    }
    console.log("COST_ROUND "+JSON.stringify({scenario,round,samples:samples.length,records:expectedRecords.size,serializedBytes:byteCount(expectedRecords)}));
  }
  assert.equal(samples.length,304);assert.equal(ids.size,176);
  assert.equal(samples.filter(s=>s.accepted).length,176);assert.equal(samples.filter(s=>s.eligible).length,192);
  await waitForPair({phase:"diagnostic",scenario});
  const finalRecords=inventory();sameRecords(expectedRecords,finalRecords);
  assert.equal(finalRecords.size,scenario==="growing-store"?176:0);
  if(scenario==="fresh-store")assert.equal(existsSync(rawDirectory),false);
  report.finalRecordCount=finalRecords.size;report.finalSerializedBytes=byteCount(finalRecords);report.finalRecordSetSha=recordSetSha(finalRecords);
  // Separate one-pass diagnostic after all timed trials. It cannot warm up or
  // enter their denominators, and its quantiles must not be subtracted from them.
  for(const c of cases){
    stage="pure diagnostic "+c.identity;let refusal=null;
    const started=performance.now(),body=verifiedPinnedCompactProjection(c.source,manifest.query,r=>{refusal=r;});
    const pureProjectionMs=performance.now()-started,accepted=body!==undefined;
    assert.equal(accepted,c.accepted);assert.equal(refusal,c.refusal);
    const bodySha=accepted?sha(body):null;assert.equal(bodySha,c.bodySha);
    pureDiagnostics.push({index:c.index,corpus:c.corpus,id:c.id,identity:c.identity,layout:c.layout,eligible:c.eligible,
      accepted,sourceSha:c.sourceSha,bodySha,refusal,pureProjectionMs});
  }
  assert.equal(pureDiagnostics.length,38);sameRecords(finalRecords,inventory());
}catch(error){
  errors.push({stage,error:String(error).slice(0,1800)});
}finally{
  report.disposition=errors.length===0&&samples.length===304&&pureDiagnostics.length===38?"INSTALLED_REDUCER_COST_WORKER_PASS":"HOLD_COST_MEASUREMENT";
  report.refusalReasonSource="Expected manifest refusal; installed report has no diagnostic channel. Verified separately in the trailing pure pass.";
  writeFileSync(output,JSON.stringify(report,null,2)+"\n");
  console.log("COST_WORKER "+JSON.stringify({scenario,disposition:report.disposition,samples:samples.length,pureDiagnostics:pureDiagnostics.length,errors:errors.length}));
  if(errors.length)process.exitCode=1;
  if(process.connected)process.disconnect();
}
