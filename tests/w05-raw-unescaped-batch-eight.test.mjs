// Untimed, disposable filesystem controls. Barriers hold actual record handles;
// none of these test-only hooks enter either generated experimental module.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import fs from "node:fs/promises";
import {syncBuiltinESMExports} from "node:module";
import {tmpdir} from "node:os";
import {basename,dirname,join} from "node:path";
import {setImmediate as nextTurn} from "node:timers/promises";
import {test} from "node:test";
import {loadBatchEightStores} from "../scripts/dominance/w05-raw-unescaped-batch-eight.mjs";
import {encodeUnescapedRecord,decodeUnescapedRecord} from "../scripts/dominance/w05-raw-unescaped-codec.mjs";

const EPOCH=1700000000000,FORMAT2="hugr-lean/raw/2",sha=bytes=>createHash("sha256").update(bytes).digest("hex");
const paths=["src/raw/index.ts","dist/raw/index.js","scripts/dominance/w05-raw-unescaped-codec.mjs",
  "tests/w05-raw-unescaped-codec.test.mjs","scripts/dominance/w05-raw-unescaped-store.mjs","tests/w05-raw-unescaped-store.test.mjs"]
  .map(path=>new URL("../"+path,import.meta.url));
const originalBytes=await Promise.all(paths.map(path=>fs.readFile(path)));
const {baseline:Batch4,candidate:Batch8,proof,modules}=await loadBatchEightStores();
const arms=[{Store:Batch4,size:4},{Store:Batch8,size:8}];
function gate(){let release;const promise=new Promise(resolve=>{release=resolve;});return {promise,release};}
function observe(promise){let settled=false;return {result:promise.then(value=>{settled=true;return {status:"fulfilled",value};},reason=>{settled=true;return {status:"rejected",reason};}),get settled(){return settled;}};}
function legacy(row){return Buffer.from(JSON.stringify({format:FORMAT2,id:row.id,createdAt:row.createdAt,expiresAt:row.expiresAt,text:row.text}));}
function encoded(row){return row.legacy?legacy(row):encodeUnescapedRecord(row);}
async function writeRow(directory,row){row.bytes=encoded(row);await fs.writeFile(join(directory,row.id+".json"),row.bytes,{mode:0o600});}
async function addRows(directory,start,count){
  const texts=["plain","\ufeffBOM\0\r\n🔥","high\ud800","low\udfff",'quotes"\\\n',"漢字é𝄞"],rows=[];
  for(let offset=0;offset<count;offset++){
    const index=start+offset,row={id:(index+1).toString(16).padStart(32,"0"),createdAt:EPOCH+index%3,expiresAt:EPOCH+10000,
      text:texts[index%texts.length]+" row "+index,legacy:index%2===0};
    await writeRow(directory,row);rows.push(row);
  }
  return rows;
}
async function fixture(t,count){
  t.mock.method(Date,"now",()=>EPOCH+100);
  const parent=await fs.realpath(await fs.mkdtemp(join(tmpdir(),"hugr-raw-batch-eight-"))),directory=join(parent,"raw");
  t.after(()=>fs.rm(parent,{recursive:true,force:true}));await fs.mkdir(directory,{mode:0o700});
  return {directory,rows:await addRows(directory,0,count)};
}
async function snapshot(directory){
  const rows=[];
  for(const name of (await fs.readdir(directory)).sort()){
    const path=join(directory,name),stat=await fs.lstat(path);assert.ok(stat.isFile(),"no lock or unexpected directory remains");
    rows.push({name,mode:stat.mode&0o777,nlink:stat.nlink,bytes:(await fs.readFile(path)).toString("hex")});
  }
  return rows;
}
const expectedRows=rows=>rows.map(row=>({id:row.id,createdAt:row.createdAt,bytes:row.bytes.length}))
  .sort((a,b)=>a.createdAt-b.createdAt||a.id.localeCompare(b.id));

// Preserve the real open/readFile/close operations. Only their completion is
// controlled, and every intercepted handle is actually closed before teardown.
function probe(t,store,directory,{read,beforeClose,afterClose}={}){
  const positions=new Map(),errors=new Map(),state={started:0,reads:0,live:0,peak:0,closed:[],cleanup:[]};
  const originalRead=store.read,originalCleanup=store.removeLock,originalOpen=fs.open;
  const readMock=t.mock.method(store,"read",async function(...args){
    const ordinal=++state.started;positions.set(args[1],ordinal);
    try{return await originalRead.apply(this,args);}catch(error){errors.set(ordinal,error);throw error;}
  });
  const cleanupMock=t.mock.method(store,"removeLock",async function(...args){
    state.cleanup.push({live:state.live,closed:state.closed.length,started:state.started});
    return originalCleanup.apply(this,args);
  });
  const openMock=t.mock.method(fs,"open",async(...args)=>{
    const handle=await originalOpen(...args),path=String(args[0]);
    if(dirname(path)!==directory||!(/^[a-f0-9]{32}\.json$/u).test(basename(path)))return handle;
    const ordinal=positions.get(basename(path,".json"));assert.ok(ordinal);
    state.live++;state.peak=Math.max(state.peak,state.live);
    return new Proxy(handle,{get(target,key){
      if(key==="readFile")return async(...options)=>{state.reads++;return read?read(target,ordinal,options):target.readFile(...options);};
      if(key==="close")return async()=>{
        if(beforeClose)await beforeClose(ordinal);await target.close();state.live--;state.closed.push(ordinal);
        if(afterClose)await afterClose(ordinal,state);
      };
      const value=Reflect.get(target,key,target);return typeof value==="function"?value.bind(target):value;
    }});
  });
  syncBuiltinESMExports();let active=true;
  const restore=()=>{if(active){active=false;openMock.mock.restore();syncBuiltinESMExports();readMock.mock.restore();cleanupMock.mock.restore();}};
  t.after(restore);return {state,positions,errors,restore};
}

async function boundWitness(t,Store,size){
  const {directory,rows}=await fixture(t,19),before=await snapshot(directory),entered=gate(),release=gate(),store=new Store({directory});
  let reads=0;const io=probe(t,store,directory,{read:async(handle,ordinal,options)=>{
    const bytes=await handle.readFile(...options);if(++reads===size)entered.release();if(ordinal<=size)await release.promise;return bytes;
  }}),pending=observe(store.list());
  try{
    await entered.promise;await nextTurn();
    assert.equal(io.state.started,size,"BATCH_LIMIT_REACHED_EXCESS_READER");
    assert.equal(io.state.reads,size);assert.equal(io.state.live,size);assert.equal(io.state.closed.length,0);assert.equal(pending.settled,false);
    release.release();const result=await pending.result;assert.equal(result.status,"fulfilled");
    assert.deepEqual(result.value,expectedRows(rows));assert.equal(io.state.started,rows.length);assert.equal(io.state.reads,rows.length);
    assert.equal(io.state.peak,size);assert.equal(io.state.live,0);assert.equal(io.state.closed.length,rows.length);
    assert.deepEqual(io.state.cleanup,[{live:0,closed:rows.length,started:rows.length}]);assert.deepEqual(await snapshot(directory),before);
  }finally{release.release();await pending.result;io.restore();}
}

async function failureWitness(t,Store,size,first){
  const {directory}=await fixture(t,19),before=await snapshot(directory),store=new Store({directory}),cache=store.validated;
  const start=Math.floor((first-1)/size)*size+1,end=start+size-1,later=first+1;
  const entered=gate(),earlyClosed=gate(),closeEntered=gate(),closeRelease=gate(),allClosed=gate();
  const releases=new Map(Array.from({length:size},(_,i)=>[start+i,gate()]));
  const firstRead=first===2?new Error("earlier input read failure"):0,firstClose=first===2?new Error("earlier input close failure"):undefined;
  const laterFailure=new Error("later input completes failure first");let readCount=0,closeCount=0;
  const io=probe(t,store,directory,{read:async(handle,ordinal,options)=>{
    const bytes=await handle.readFile(...options);
    if(ordinal>=start&&ordinal<=end){if(++readCount===size)entered.release();await releases.get(ordinal).promise;}
    if(ordinal===first)throw firstRead;if(ordinal===later)throw laterFailure;return bytes;
  },beforeClose:async ordinal=>{
    if(ordinal>=start&&ordinal<=end&&ordinal!==later){if(++closeCount===size-1)closeEntered.release();await closeRelease.promise;}
  },afterClose:async(ordinal,state)=>{
    if(ordinal===later)earlyClosed.release();if(state.closed.length===end)allClosed.release();if(ordinal===first&&firstClose)throw firstClose;
  }}),pending=observe(store.list());
  try{
    await entered.promise;const lock=await fs.lstat(join(directory,".lock"));
    releases.get(later).release();await earlyClosed.promise;await nextTurn();
    assert.equal(pending.settled,false,"FAILURE_ESCAPED_BEFORE_DRAIN");assert.equal(io.state.cleanup.length,0);
    assert.equal(io.state.started,end);assert.equal(io.state.closed.length,start);assert.equal(store.validated,cache);
    for(const release of releases.values())release.release();await closeEntered.promise;await nextTurn();
    assert.equal(pending.settled,false,"FAILURE_ESCAPED_BEFORE_CLOSES");assert.equal(io.state.cleanup.length,0);
    const retained=await fs.lstat(join(directory,".lock"));assert.equal(retained.ino,lock.ino);assert.equal(retained.dev,lock.dev);
    closeRelease.release();const result=await pending.result;assert.equal(result.status,"rejected");
    assert.equal(result.reason,io.errors.get(first),"input order retains the exact first rejection object/value");
    assert.equal(io.errors.get(later),laterFailure);
    if(firstClose){assert.ok(result.reason instanceof AggregateError);assert.deepEqual(result.reason.errors,[firstRead,firstClose]);}
    else assert.equal(result.reason,0,"a falsy earlier rejection is not skipped");
    assert.equal(io.state.started,end);assert.equal(io.state.reads,end);assert.equal(io.state.closed.length,end);assert.equal(io.state.live,0);
    assert.deepEqual(io.state.cleanup,[{live:0,closed:end,started:end}]);assert.equal(store.validated,cache);assert.equal(cache.size,0);
    assert.deepEqual(await snapshot(directory),before);
  }finally{
    for(const release of releases.values())release.release();closeRelease.release();await pending.result;await allClosed.promise;io.restore();
  }
}

test("loader changes only the pinned raw/3 scan batch constant and declares the raised resource cap",()=>{
  assert.equal(sha(modules.baseline),"b724420a1fad2097edb8b2b9da5c9a5d1a42c5ee5e0173e6bc7f3b16279d2d5d");
  assert.equal(sha(modules.baseline),proof.baselineModuleSha256);assert.equal(sha(modules.candidate),proof.candidateModuleSha256);
  assert.equal(proof.normalizedBaselineSha256,proof.baselineModuleSha256);assert.equal(proof.normalizationExact,true);
  assert.equal(proof.substitutions.length,1);const [{from,to,occurrences}]=proof.substitutions;
  assert.equal(occurrences,1);assert.equal(modules.candidate.replace(to,from),modules.baseline);
  assert.equal(proof.originalStoreProof.generatedModuleSha256,proof.baselineModuleSha256);
  assert.equal(proof.resourceContractChanged,true);assert.equal(proof.productionQualified,false);
  assert.equal(proof.baselineConcurrency,4);assert.equal(proof.candidateConcurrency,8);
});

for(const {Store,size} of arms){
  test("batch "+size+" holds exactly "+size+" real record handles with no next reader",{timeout:10000},t=>boundWitness(t,Store,size));
  for(const first of [2,5])test("batch "+size+" drains real closes and preserves ordered failure at input "+first,{timeout:10000},t=>failureWitness(t,Store,size,first));
  test("batch "+size+" publishes cache only after every later batch succeeds",{timeout:10000},async t=>{
    const {directory,rows}=await fixture(t,1),store=new Store({directory});await store.list();
    const previous=store.validated,previousRows=[...previous];rows.push(...await addRows(directory,1,18));const before=await snapshot(directory);
    const failure=new Error("later batch cache rejection"),io=probe(t,store,directory,{read:async(handle,ordinal,options)=>{
      const bytes=await handle.readFile(...options);if(ordinal===size+1)throw failure;return bytes;
    }});
    await assert.rejects(store.list(),error=>error===failure);assert.ok(io.state.started>size);assert.equal(io.state.live,0);
    assert.equal(store.validated,previous);assert.deepEqual([...previous],previousRows);assert.deepEqual(await snapshot(directory),before);
    io.restore();assert.deepEqual(await store.list(),expectedRows(rows));assert.notEqual(store.validated,previous);
    assert.equal(store.validated.size,rows.length);assert.deepEqual(await snapshot(directory),before);
  });
}

for(const operation of ["list","purge","putVerified"])test(operation+" rejects complete-frame corruption before cleanup or eviction in both arms",async t=>{
  for(const {Store} of arms){
    const {directory,rows}=await fixture(t,17);
    for(const row of rows.slice(0,4)){row.expiresAt=EPOCH+10;await writeRow(directory,row);}
    const bad=rows[8];bad.legacy=false;bad.text="x".repeat(4097);await writeRow(directory,bad);
    bad.bytes[bad.bytes.length-1]=0xff;await fs.writeFile(join(directory,bad.id+".json"),bad.bytes);
    const before=await snapshot(directory),store=new Store({directory,maxBytes:rows.reduce((n,row)=>n+row.bytes.length,0),evict:true}),cache=store.validated;
    await assert.rejects(operation==="putVerified"?store.putVerified("replacement".repeat(100)):store[operation](),
      {name:"TypeError",message:"Invalid raw/3 payload UTF-8"});
    assert.equal(store.validated,cache);assert.equal(cache.size,0);assert.deepEqual(await snapshot(directory),before);
  }
});

test("both arms read every mixed/legacy/Unicode record on fresh instances with identical exact recovery",async t=>{
  const {directory,rows}=await fixture(t,19),special=rows[0];special.text="\ufeff\ud800";
  special.bytes=Buffer.from('\ufeff {"text":"discarded","id":"'+special.id+'","format":"hugr-lean/raw/2","createdAt":'+special.createdAt+',"expiresAt":'+special.expiresAt+',"text":"\\uFEFF\\ud800"}\n');
  await fs.writeFile(join(directory,special.id+".json"),special.bytes);const before=await snapshot(directory);
  for(const {Store} of arms){
    const store=new Store({directory}),io=probe(t,store,directory);
    assert.deepEqual(await store.list(),expectedRows(rows));assert.equal(io.state.reads,rows.length);assert.equal(io.state.closed.length,rows.length);io.restore();
    for(const row of rows)assert.equal(await new Store({directory}).get(row.id),row.text);
    assert.deepEqual(await snapshot(directory),before);
  }
});

test("both arms enforce identical physical quotas and chronological verified eviction",async t=>{
  for(const {Store} of arms){
    const {directory,rows}=await fixture(t,9),text='new"\\\n🔥',newBytes=encodeUnescapedRecord({id:"f".repeat(32),createdAt:EPOCH+100,expiresAt:EPOCH+100+604800000,text}).length;
    const originalTotal=rows.reduce((n,row)=>n+row.bytes.length,0),cap=originalTotal+newBytes;
    const id=await new Store({directory,maxBytes:cap}).putVerified(text);assert.equal((await fs.stat(join(directory,id+".json"))).size,newBytes);
    assert.equal((await new Store({directory,maxBytes:cap}).list()).reduce((n,row)=>n+row.bytes,0),cap);
    const before=await snapshot(directory);await assert.rejects(new Store({directory,maxBytes:cap}).putVerified("extra"),/Raw store is full/u);
    assert.deepEqual(await snapshot(directory),before);await assert.rejects(new Store({directory,maxBytes:newBytes-1}).get(id),/Raw record exceeds maxBytes/u);
    const kept=expectedRows(rows);let total=cap;while(total>cap-newBytes)total-=kept.shift().bytes;
    const replacement=await new Store({directory,maxBytes:cap,evict:true}).putVerified(text);
    assert.deepEqual((await fs.readdir(directory)).sort(),[...kept.map(row=>row.id),id,replacement].map(id=>id+".json").sort());
    assert.equal(await new Store({directory}).get(replacement),text);
    for(const row of rows.filter(row=>kept.some(entry=>entry.id===row.id)))assert.deepEqual(await fs.readFile(join(directory,row.id+".json")),row.bytes);
  }
});

test("both arms honor mixed writer deadlines and shortened reader TTL identically",async t=>{
  for(const {Store} of arms){
    const {directory,rows}=await fixture(t,12);let now=EPOCH+99;t.mock.method(Date,"now",()=>now);
    for(let i=0;i<rows.length;i++){rows[i].expiresAt=EPOCH+(i<4?100:1000);await writeRow(directory,rows[i]);}
    assert.deepEqual(await new Store({directory,ttlMs:5000}).list(),expectedRows(rows));now++;
    assert.deepEqual(await new Store({directory,ttlMs:5000}).list(),expectedRows(rows.slice(4)));
    for(const row of rows.slice(4))assert.deepEqual(await fs.readFile(join(directory,row.id+".json")),row.bytes);
    now=EPOCH+199;assert.equal((await new Store({directory,ttlMs:200}).list()).length,8);now=EPOCH+203;
    assert.deepEqual(await new Store({directory,ttlMs:200}).list(),[]);assert.deepEqual(await fs.readdir(directory),[]);
  }
});

test("the same eight-reader witness rejects an isolated in-memory ninth-reader mutation",{timeout:10000},async t=>{
  const from="const SCAN_CONCURRENCY = 8;",to="const SCAN_CONCURRENCY = 9;";
  assert.equal(modules.candidate.split(from).length,2);const mutated=modules.candidate.replace(from,to);
  const {RawStore:Mutant}=await import("data:text/javascript;base64,"+Buffer.from(mutated).toString("base64"));
  await assert.rejects(boundWitness(t,Mutant,8),error=>error.code==="ERR_ASSERTION"&&error.message.includes("BATCH_LIMIT_REACHED_EXCESS_READER")&&error.actual===9&&error.expected===8);
  assert.equal(sha(modules.candidate),proof.candidateModuleSha256);assert.equal(mutated.replace(to,from),modules.candidate);
});

test("all controls and the in-memory mutant preserve every frozen source and compiled module",async()=>{
  assert.deepEqual(await Promise.all(paths.map(path=>fs.readFile(path))),originalBytes);
});
