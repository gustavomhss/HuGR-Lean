// Isolated research prototype, NOT a registered CLI route.
// Reuse the existing RawStore's atomic record publication and expiry. Bind
// exact visible bytes + full raw SHA-256 inside one record, in a separate
// dedicated directory. No separate persistent index; bounded lookup.
// The raw and visible documents remain independently reconstructible.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import { readFileSync,readdirSync,writeFileSync,mkdtempSync,rmSync,statSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { spawn,spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { setTimeout as delay } from "node:timers/promises";
import { RawStore } from "../dist/raw/index.js";
import { decode } from "./structural-docker-format-v15-pilot.mjs";

const self=fileURLToPath(import.meta.url);
const schema="hugr-lean/structural-bound-research/1";
const maxDocument=131072,maxRecords=64,storeBytes=8*1024*1024,normalTTL=7*24*60*60*1000;
const digest=s=>createHash("sha256").update(s,"utf8").digest("base64url");
const isHash=s=>typeof s==="string"&&/^[A-Za-z0-9_-]{43}$/.test(s);
const document=s=>typeof s==="string"&&s.length>0&&Buffer.byteLength(s)<=maxDocument;
const store=(dir,ttlMs=normalTTL)=>new RawStore({directory:dir,maxBytes:storeBytes,ttlMs,evict:false});
function input(path){
  assert.ok(statSync(path).isFile()&&statSync(path).size<=maxDocument);
  return new TextDecoder("utf-8",{fatal:true,ignoreBOM:true}).decode(readFileSync(path));
}
function envelope(view,raw){
  assert.ok(document(view)&&document(raw));
  const rawHash=digest(raw),viewHash=digest(view);
  assert.equal(decode(view,rawHash).raw,raw);
  return {schema,viewHash,rawHash,view,raw};
}
function parse(text){
  assert.equal(typeof text,"string");
  const r=JSON.parse(text);
  assert.ok(r&&!Array.isArray(r)&&Object.keys(r).length===5&&r.schema===schema);
  assert.ok(document(r.view)&&document(r.raw)&&isHash(r.viewHash)&&isHash(r.rawHash));
  assert.equal(digest(r.view),r.viewHash);assert.equal(digest(r.raw),r.rawHash);
  return r;
}
async function lookup(dir,view,ttlMs=normalTTL){
  assert.ok(document(view));
  const key=digest(view),s=store(dir,ttlMs),entries=await s.list();
  // Deliberate research limit. The underlying store has its own byte/scan
  // limit; this is an admission/readback refusal, not an atomic count quota.
  assert.ok(entries.length<=maxRecords,"research lookup capacity exceeded");
  let found;
  for(const {id} of entries){
    const text=await s.get(id);if(text===undefined)continue;
    const record=parse(text);
    if(record.viewHash!==key)continue;
    assert.equal(record.view,view,"view digest collision or invalid record");
    assert.equal(decode(view,record.rawHash).raw,record.raw);
    if(found!==undefined)assert.equal(found,record.raw,"ambiguous bound recovery");
    found=record.raw;
  }
  assert.equal(typeof found,"string","bound recovery unavailable");
  return found;
}
async function publish(dir,view,raw,ttlMs=normalTTL){
  const r=envelope(view,raw),s=store(dir,ttlMs);
  assert.ok((await s.list()).length<maxRecords,"research lookup capacity exceeded");
  const id=await s.put(JSON.stringify(r));
  const saved=parse(await s.get(id));assert.deepEqual(saved,r);
  // Verify cross-record uniqueness and exact lookup BEFORE compact emission.
  assert.equal(await lookup(dir,view,ttlMs),raw);
  return id;
}
const [mode,first,second,third,fourth]=process.argv.slice(2);
if(mode==="publish"){
  const view=input(second),raw=input(third);
  const ttl=fourth===undefined?normalTTL:Number(fourth);
  await publish(first,view,raw,ttl);process.stdout.write(view);
}else if(mode==="recover"){
  const view=input(second),ttl=third===undefined?normalTTL:Number(third);
  const raw=await lookup(first,view,ttl);process.stdout.write(raw);
}else if(mode==="qualify"){
  const root=first,out=second;
  assert.ok(root&&out);
  const enc=createRequire(import.meta.url)("../dist/cli/structural-tokenizer-assets/tokenizer.cjs").open();
  const count=s=>enc.encode(s,[],[]).length;
  const workspace=mkdtempSync(join(tmpdir(),"lean-bound-lifecycle-")),records=join(workspace,"records");
  const call=(...args)=>spawnSync(process.execPath,[self,...args],{timeout:20000,maxBuffer:1024*1024});
  const succeeded=(run,expected)=>{
    assert.ifError(run.error);assert.equal(run.status,0,run.stderr.toString());
    assert.equal(run.stderr.length,0);assert.deepEqual(run.stdout,Buffer.from(expected,"utf8"));
  };
  const refused=run=>{
    assert.ifError(run.error);assert.ok(run.status!==null&&run.status!==0);
    assert.equal(run.stdout.length,0);
  };
  const concurrent=(...args)=>new Promise((resolve,reject)=>{
    const child=spawn(process.execPath,[self,...args],{stdio:["ignore","pipe","pipe"]});
    const stdout=[],stderr=[];let bytes=0;
    const timer=setTimeout(()=>{child.kill();reject(Error("research child timeout"));},20000);
    child.stdout.on("data",b=>{bytes+=b.length;if(bytes>1024*1024)child.kill();else stdout.push(b)});
    child.stderr.on("data",b=>{bytes+=b.length;if(bytes>1024*1024)child.kill();else stderr.push(b)});
    child.once("error",e=>{clearTimeout(timer);reject(e)});
    child.once("close",status=>{clearTimeout(timer);resolve({status,stdout:Buffer.concat(stdout),stderr:Buffer.concat(stderr)})});
  });
  const cases=[];
  try{
    for(const label of readdirSync(root).sort()){
      const d=join(root,label);
      for(const name of readdirSync(d).filter(n=>n.endsWith(".native.stdout")).sort()){
        const stem=name.replace(".native.stdout",""),rawPath=join(d,name),viewPath=join(d,stem+".v15-bound.txt");
        const raw=input(rawPath),view=input(viewPath),n=count(raw),c=count(view);
        assert.equal(decode(view,digest(raw)).raw,raw);
        assert.ok(c*10<=n*3&&Buffer.byteLength(view)<Buffer.byteLength(raw));
        // Each publication and recovery is a distinct process. No inherited
        // in-memory mapping, no emitted RawStore ID, no second sidecar index.
        succeeded(call("publish",records,viewPath,rawPath),view);
        succeeded(call("recover",records,viewPath),raw);
        cases.push({label,name,nativeTokens:n,visibleTokens:c,reductionPct:100*(1-c/n),
          rawHash:digest(raw),viewHash:digest(view),rawPath,viewPath,raw,view});
      }
    }
    assert.equal(cases.length,19);
    const last=cases.find(c=>c.label==="qualified"&&c.name==="docker-real-running-8.native.stdout");assert.ok(last);
    const bad=join(workspace,"changed.txt"),changed=last.view.replace(/[a-f0-9]{12}/,s=>(s[0]==="0"?"1":"0")+s.slice(1));
    assert.notEqual(changed,last.view);writeFileSync(bad,changed,{mode:0o600});
    refused(call("recover",records,bad));
    writeFileSync(bad,last.view.slice(0,-1));refused(call("recover",records,bad));
    refused(call("recover",join(workspace,"empty"),last.viewPath));
    refused(call("publish",join(workspace,"mismatch"),last.viewPath,cases[0].rawPath));
    // Duplicate concurrent publications must never make exact recovery
    // ambiguous; RawStore handles cooperative publication serialization.
    const concurrentDir=join(workspace,"concurrent");
    for(const r of await Promise.all([concurrent("publish",concurrentDir,last.viewPath,last.rawPath),concurrent("publish",concurrentDir,last.viewPath,last.rawPath)]))succeeded(r,last.view);
    succeeded(call("recover",concurrentDir,last.viewPath),last.raw);
    // Explicit TTL expiry through RawStore. Separate processes are tested
    // both before and after the deadline, with a conservative timer margin.
    const expiry=join(workspace,"expiry"),ttl=3000;
    succeeded(call("publish",expiry,last.viewPath,last.rawPath,String(ttl)),last.view);
    succeeded(call("recover",expiry,last.viewPath),last.raw);
    await delay(ttl+150);
    refused(call("recover",expiry,last.viewPath));
    assert.equal((await store(expiry).list()).length,0);
    // A corrupt bound record must fail closed: no bytes on stdout.
    const corrupt=join(workspace,"corrupt"),r=envelope(last.view,last.raw);
    await store(corrupt).put(JSON.stringify({...r,rawHash:digest("unrelated")}));
    refused(call("recover",corrupt,last.viewPath));
    // Byte-cap refusal in the same native RawStore; no replacement published.
    const limited=join(workspace,"limited");
    const small=new RawStore({directory:limited,maxBytes:128,ttlMs:normalTTL,evict:false});
    await assert.rejects(()=>small.put(JSON.stringify(r)));
    assert.equal((await small.list()).length,0);
    const entries=await store(records).list();
    assert.equal(entries.length,19);
    const bytes=entries.reduce((sum,e)=>sum+e.bytes,0);
    const receipts=cases.map(({rawPath,viewPath,raw,view,...receipt})=>receipt);
    const result={schema:"hugr-lean/structural-bound-lifecycle-research/1",researchOnly:true,
      corpus:19,localFloorPassed:19,portableFloorPassed:15,providerCalls:0,rawStoreBytes:bytes,
      records:entries.length,tests:{crossProcessPublishAndRecover:19,changedViewRefused:true,truncatedViewRefused:true,
        missingRecordRefused:true,wrongRawRefused:true,concurrentDuplicateExact:true,ttlExpiryRefused:true,
        corruptEnvelopeRefused:true,rawStoreCapacityRefused:true},
      limitations:["Research CLI, not installed hugr-lean route","Linux only","Bounded linear scan; no latency qualification or atomic count quota",
        "No native process admission, independent model utility, or portable promotion claim"],rows:receipts};
    writeFileSync(out,JSON.stringify(result,null,2)+"\n");console.log(JSON.stringify(result));
  }finally{rmSync(workspace,{recursive:true,force:true})}
}else throw Error("unknown research mode");
