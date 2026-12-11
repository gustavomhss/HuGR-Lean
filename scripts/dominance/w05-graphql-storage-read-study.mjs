// Exploratory fresh-process list() diagnostic; never an installed/native qualification.
// Both alternate readers retain full validation. Only the synchronous lane blocks
// the event loop, and its byte limit does not bound filesystem syscall duration.
import assert from "node:assert/strict";
import fs, {constants} from "node:fs";
import {mkdtemp,rm} from "node:fs/promises";
import {createHash} from "node:crypto";
import {spawnSync,execFileSync} from "node:child_process";
import {tmpdir} from "node:os";
import {join,resolve} from "node:path";
import {performance} from "node:perf_hooks";
import {setImmediate as nextTurn} from "node:timers/promises";
import {RawStore} from "../../src/raw/index.ts";

const sha=value=>createHash("sha256").update(value).digest("hex");
const MAX_BYTES=64*1024*1024,SYNC_BYTES=256*1024,FLAGS=constants.O_RDONLY|(constants.O_NOFOLLOW??0)|(constants.O_NONBLOCK??0);
const lanes=["control","callback","sync-bounded"];
function checkFile(stat){
 if(!stat.isFile()||stat.nlink!==1)throw Error("Raw record must be a regular, single-link file");
 if(process.platform!=="win32"&&((stat.mode&0o777)!==0o600||stat.uid!==process.getuid?.()))throw Error("Raw record must be owned by the current user with mode 0600");
}
function descriptor(before,stat){
 checkFile(stat);
 if(before.dev!==stat.dev||before.ino!==stat.ino)throw Error("Raw record changed during access");
 if(!Number.isSafeInteger(stat.size)||stat.size>MAX_BYTES)throw Error("Raw record exceeds maxBytes");
}
function decode(id,stat,bytes){
 const data=JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(bytes));
 if(typeof data!=="object"||data===null||Array.isArray(data)||!("format"in data)||data.format!=="hugr-lean/raw/2"||
    !("id"in data)||data.id!==id||!("createdAt"in data)||typeof data.createdAt!=="number"||
    !Number.isSafeInteger(data.createdAt)||data.createdAt<0||!("expiresAt"in data)||typeof data.expiresAt!=="number"||
    !Number.isSafeInteger(data.expiresAt)||data.expiresAt<=data.createdAt||!("text"in data)||typeof data.text!=="string"||Object.keys(data).length!==5)throw Error("Invalid raw record");
 return {id,createdAt:data.createdAt,expiresAt:data.expiresAt,bytes:stat.size,stat,text:data.text};
}
// Callback APIs keep every filesystem stage asynchronous and use one outer
// Promise per record. The number of OS operations is not assumed to decrease.
function callbackRead(root,id){
 const path=join(root,id+".json");
 return new Promise((resolve,reject)=>{
  fs.lstat(path,(error,before)=>{
   if(error){if(error.code==="ENOENT")resolve(undefined);else reject(error);return;}
   try{checkFile(before);}catch(error){reject(error);return;}
   fs.open(path,FLAGS,(error,fd)=>{
    if(error){reject(error);return;}
    const finish=(failed,error,value)=>fs.close(fd,closeError=>{
     if(failed)reject(closeError?new AggregateError([error,closeError],"Raw read and close failed"):error);
     else if(closeError)reject(closeError);else resolve(value);
    });
    fs.fstat(fd,(error,stat)=>{
     if(error){finish(true,error);return;}
     try{descriptor(before,stat);}catch(error){finish(true,error);return;}
     fs.readFile(fd,(error,bytes)=>{
      if(error){finish(true,error);return;}
      let value;try{value=decode(id,stat,bytes);}catch(error){finish(true,error);return;}
      finish(false,undefined,value);
     });
    });
   });
  });
 });
}
function syncRead(root,id,original,counters){
 const path=join(root,id+".json");let before;
 try{before=fs.lstatSync(path);}catch(error){if(error.code==="ENOENT")return undefined;throw error;}
 checkFile(before);
 if(before.size>SYNC_BYTES){counters.asyncFallbacks++;return original(root,id);}
 const fd=fs.openSync(path,FLAGS);let result;
 try{
  const stat=fs.fstatSync(fd);descriptor(before,stat);
  if(stat.size>SYNC_BYTES){counters.asyncFallbacks++;result={fallback:true};}
  else{counters.syncReads++;result={value:decode(id,stat,fs.readFileSync(fd))};}
 }catch(error){try{fs.closeSync(fd);}catch(closeError){throw new AggregateError([error,closeError],"Raw read and close failed");}throw error;}
 fs.closeSync(fd);
 return result.fallback?original(root,id):result.value;
}
async function worker(directory,lane){
 assert.ok(lanes.includes(lane));assert.equal(process.platform,"linux");
 const store=new RawStore({directory}),original=store.read.bind(store),counters={readCalls:0,syncReads:0,asyncFallbacks:0};
 store.read=async(root,id)=>{
  counters.readCalls++;
  if(lane==="callback")return callbackRead(root,id);
  if(lane==="sync-bounded"){try{return await syncRead(root,id,original,counters);}finally{await nextTurn();}}
  return original(root,id);
 };
 const beats=[];let start,end,entries,error;
 const heartbeat=setInterval(()=>beats.push(performance.now()),1);
 await nextTurn();
 start=performance.now();
 try{entries=await store.list();}catch(e){error={name:e?.name??typeof e,message:String(e?.message??e),code:e?.code??null};}
 finally{end=performance.now();clearInterval(heartbeat);}
 const times=[start,...beats.filter(t=>t>=start&&t<=end),end];
 const gaps=times.slice(1).map((time,index)=>time-times[index]);
 console.log(JSON.stringify({lane,pid:process.pid,node:process.version,elapsedMs:end-start,heartbeatTicks:times.length-2,
  maxObservedHeartbeatGapMs:Math.max(...gaps),counters,entries:entries??null,error:error??null}));
}
if(process.argv[2]==="--worker"){
 assert.equal(process.argv.length,5);await worker(resolve(process.argv[3]),process.argv[4]);
}else{
 assert.equal(process.argv.length,4);
 const artifact=resolve(process.argv[2]),out=resolve(process.argv[3]),repo=process.cwd();
 const read=p=>JSON.parse(fs.readFileSync(p,"utf8"));
 const rawSource=fs.readFileSync(join(repo,"src/raw/index.ts"));
 assert.equal(sha(rawSource),"fd91d1de941a69be23d563d4928a0a7b1e19c7375a3a6a87a1a2ee0573b8c7b4");
 const reportPath=join(artifact,"paired/baseline/growing-store/worker-report.json"),reportBytes=fs.readFileSync(reportPath),prior=JSON.parse(reportBytes);
 assert.equal(prior.candidate,"1ebbb5aadb623570d3aee897a7d0600db1affe84");assert.equal(prior.scenario,"growing-store");assert.deepEqual(prior.errors,[]);
 const records=prior.samples.filter(s=>s.accepted).map(s=>{
  assert.match(s.recordPath,/^growing-store\/records\/[0-9]+-[0-9]+\.json$/u);
  const path=join(artifact,"paired/baseline",s.recordPath),bytes=fs.readFileSync(path),record=JSON.parse(bytes);
  assert.equal(sha(bytes),s.recordWitness.sha256);assert.equal(record.id,s.recallId);assert.equal(bytes.length,s.recordWitness.bytes);
  assert.ok(Date.now()<record.expiresAt);return {name:record.id+".json",bytes,record,sha256:sha(bytes)};
 });
 assert.equal(records.length,176);assert.equal(new Set(records.map(r=>r.name)).size,176);
 const rows=[],controls=[],errors=[],temporary=await mkdtemp(join(tmpdir(),"lean-w05-read-study-"));
 const writeStore=(directory,selected)=>{
  fs.mkdirSync(directory,{mode:0o700});for(const r of selected)fs.writeFileSync(join(directory,r.name),r.bytes,{mode:0o600,flag:"wx"});
 };
 const snapshot=directory=>fs.readdirSync(directory).sort().map(name=>{
  const path=join(directory,name),stat=fs.lstatSync(path);
  return {name,mode:stat.mode&0o777,uid:stat.uid,nlink:stat.nlink,size:stat.size,symlink:stat.isSymbolicLink(),
   digest:stat.isSymbolicLink()?sha(fs.readlinkSync(path)):sha(fs.readFileSync(path))};
 });
 const invoke=(directory,lane)=>{
  const child=spawnSync(process.execPath,["--import","tsx",new URL(import.meta.url).pathname,"--worker",directory,lane],
   {cwd:repo,encoding:"utf8",timeout:30000,maxBuffer:1024*1024});
  assert.ifError(child.error);assert.equal(child.signal,null);assert.equal(child.status,0,child.stderr);assert.equal(child.stderr,"");
  return JSON.parse(child.stdout);
 };
 try{
  for(const count of [0,88,176])for(let repeat=0;repeat<3;repeat++){
   const order=lanes.slice(repeat).concat(lanes.slice(0,repeat));
   for(const lane of order){
    const selected=records.slice(0,count),directory=join(temporary,`${count}-${repeat}-${lane}`);writeStore(directory,selected);
    const before=snapshot(directory),row=invoke(directory,lane);assert.deepEqual(snapshot(directory),before);
    assert.equal(row.error,null);assert.equal(row.counters.readCalls,count);
    const expected=selected.map(r=>({id:r.record.id,createdAt:r.record.createdAt,bytes:r.bytes.length})).sort((a,b)=>a.createdAt-b.createdAt||a.id.localeCompare(b.id));
    assert.deepEqual(row.entries,expected);delete row.entries;
    rows.push({count,repeat,firstLane:order[0],...row,unchanged:true});await rm(directory,{recursive:true,force:false});
   }
  }
  const scenarios=[
   ["bad-json",()=>Buffer.from("{invalid"),{name:"SyntaxError"}],
   ["bad-utf8",()=>Buffer.from([0xff]),{name:"TypeError"}],
   ["bad-schema",()=>Buffer.from("{}"),{name:"Error",message:"Invalid raw record"}],
   ["unsafe-mode",()=>records[0].bytes,{name:"Error",message:"Raw record must be owned by the current user with mode 0600"}],
   ["oversized-sync-fallback",()=>Buffer.from(JSON.stringify({...records[0].record,text:"x".repeat(SYNC_BYTES+100)})),null]
  ];
  for(const [label,make,expected] of scenarios)for(const lane of lanes){
   const directory=join(temporary,label+"-"+lane),item={...records[0],bytes:make()};writeStore(directory,[item]);
   if(label==="unsafe-mode")fs.chmodSync(join(directory,item.name),0o644);
   const before=snapshot(directory),row=invoke(directory,lane);assert.deepEqual(snapshot(directory),before);
   if(expected){assert.equal(row.error?.name,expected.name);if(expected.message)assert.equal(row.error.message,expected.message);}
   else{assert.equal(row.error,null);assert.equal(row.entries.length,1);assert.equal(row.entries[0].bytes,item.bytes.length);
    if(lane==="sync-bounded")assert.deepEqual(row.counters,{readCalls:1,syncReads:0,asyncFallbacks:1});}
   controls.push({label,...row,unchanged:true});await rm(directory,{recursive:true,force:false});
  }
 }catch(error){errors.push(String(error?.stack??error));process.exitCode=1;}
 finally{await rm(temporary,{recursive:true,force:true});assert.equal(sha(fs.readFileSync(join(repo,"src/raw/index.ts"))),sha(rawSource));assert.equal(sha(fs.readFileSync(reportPath)),sha(reportBytes));}
 const summaries=[];
 for(const count of [0,88,176])for(const lane of lanes){
  const selected=rows.filter(r=>r.count===count&&r.lane===lane);if(selected.length!==3)continue;
  const median=values=>[...values].sort((a,b)=>a-b)[1];
  summaries.push({count,lane,calls:3,medianListMs:median(selected.map(r=>r.elapsedMs)),maxObservedHeartbeatGapMs:Math.max(...selected.map(r=>r.maxObservedHeartbeatGapMs)),
   totalReadCalls:selected.reduce((n,r)=>n+r.counters.readCalls,0),totalAsyncFallbacks:selected.reduce((n,r)=>n+r.counters.asyncFallbacks,0)});
 }
 const result={schema:"hugr-lean/dominance/w05-storage-read-study/1",candidate:execFileSync("git",["rev-parse","HEAD"],{encoding:"utf8"}).trim(),
  disposition:errors.length===0&&rows.length===27&&controls.length===15?"EXPLORATORY_READ_STUDY_PASS":"HOLD_EXPLORATORY_READ_STUDY",
  scope:"Fresh child process and new RawStore for every list(). Copied actual prior CI records. Read-only full validation, lock setup/cleanup and listing included; process/import/setup/inventories excluded. Local exploratory timing, not installed reducer/native qualification.",
  synchronousLimit:"At most 256KiB per synchronous record and four such readers before setImmediate yields. Byte/count bounds do not bound filesystem syscall latency; native deadline/signal behavior is not qualified.",
  failureScope:"Actual malformed JSON/UTF8/schema, unsafe mode and large-record async fallback; callback/sync syscall fault injection and crash/native lifecycle proof remain pending.",
  inputsWarmFilesystem:true,node:process.version,platform:process.platform,sourceSha256:sha(fs.readFileSync(new URL(import.meta.url))),rawSourceSha256:sha(rawSource),inputReportSha256:sha(reportBytes),
  recordBytes:records.reduce((n,r)=>n+r.bytes.length,0),syncThresholdBytes:SYNC_BYTES,rows,summaries,controls,errors,
  originalProductionSourceUnchanged:true,payloadValidationSkipped:false,persistentCacheAdded:false,modelCalls:0,producerCalls:0,productionQualified:false,latencyTargetQualified:false};
 fs.mkdirSync(out,{recursive:true});fs.writeFileSync(join(out,"report.json"),JSON.stringify(result,null,2)+"\n");
 console.log(JSON.stringify({disposition:result.disposition,summaries,controls:controls.length,errors}));
}
