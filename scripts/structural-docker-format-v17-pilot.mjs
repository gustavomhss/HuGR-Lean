// Research only: quantify V16 scan overhead and compare a direct-read control.
// Direct-read control receives a known RawStore ID from the test driver; it is
// not a proposed user-visible format, recovery route, or installed CLI.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {readFileSync,readdirSync,writeFileSync,mkdtempSync,rmSync} from "node:fs";
import {join} from "node:path";
import {tmpdir} from "node:os";
import {spawnSync} from "node:child_process";
import {performance} from "node:perf_hooks";
import {fileURLToPath} from "node:url";
import {RawStore} from "../dist/raw/index.js";
import {decode} from "./structural-docker-format-v15-pilot.mjs";

const self=fileURLToPath(import.meta.url);
const v16=fileURLToPath(new URL("./structural-docker-format-v16-pilot.mjs",import.meta.url));
const schema="hugr-lean/structural-bound-research/1";
const cap=8*1024*1024,limit=64,rounds=9;
const sha=s=>createHash("sha256").update(s,"utf8").digest("base64url");
const rawStore=dir=>new RawStore({directory:dir,maxBytes:cap,evict:false});
function env(view,raw){
  const rawHash=sha(raw),viewHash=sha(view);
  assert.equal(decode(view,rawHash).raw,raw);
  return {schema,viewHash,rawHash,view,raw};
}
const read=path=>new TextDecoder("utf-8",{fatal:true,ignoreBOM:true}).decode(readFileSync(path));
const [mode,root,out,id]=process.argv.slice(2);
if(mode==="direct"){
  const view=read(out);
  const text=await rawStore(root).get(id);
  assert.equal(typeof text,"string");
  const r=JSON.parse(text);
  assert.ok(r&&Object.keys(r).length===5&&r.schema===schema);
  assert.equal(r.view,view);assert.equal(sha(r.view),r.viewHash);
  assert.equal(sha(r.raw),r.rawHash);assert.equal(decode(view,r.rawHash).raw,r.raw);
  process.stdout.write(r.raw);
}else if(mode==="measure"){
  const work=mkdtempSync(join(tmpdir(),"lean-bound-scale-")),dir=join(work,"records");
  const s=rawStore(dir),cases=[];
  const call=(file,...args)=>{
    const start=performance.now();
    const r=spawnSync(process.execPath,[file,...args],{timeout:20000,maxBuffer:1024*1024});
    return {r,ms:performance.now()-start};
  };
  const ok=(r,expected)=>{
    assert.ifError(r.error);assert.equal(r.status,0,r.stderr.toString());
    assert.equal(r.stderr.length,0);assert.deepEqual(r.stdout,Buffer.from(expected,"utf8"));
  };
  const refused=r=>{
    assert.ifError(r.error);assert.ok(r.status!==null&&r.status!==0);
    assert.equal(r.stdout.length,0);
  };
  const summary=values=>{
    assert.ok(values.length);
    const a=values.slice().sort((x,y)=>x-y);
    const percentile=p=>a[Math.ceil(p*a.length)-1];
    const round=x=>Math.round(x*100)/100;
    return {samples:values.map(round),p50Ms:round(percentile(0.5)),p95Ms:round(percentile(0.95)),maxMs:round(a.at(-1))};
  };
  try{
    for(const label of readdirSync(root).sort()){
      const d=join(root,label);
      for(const name of readdirSync(d).filter(n=>n.endsWith(".native.stdout")).sort()){
        const rawPath=join(d,name),viewPath=join(d,name.replace(".native.stdout",".v15-bound.txt"));
        const raw=read(rawPath),view=read(viewPath);
        cases.push({label,name,rawPath,viewPath,raw,view,record:env(view,raw)});
      }
    }
    assert.equal(cases.length,19);
    const target=cases.find(c=>c.label==="qualified"&&c.name==="docker-real-running-8.native.stdout");assert.ok(target);
    // Seed the actual target once. Fill with all other distinct retained
    // reports before repeating them, to model repeated invocations honestly.
    const targetId=await s.put(JSON.stringify(target.record));
    const others=cases.filter(c=>c!==target);
    let n=1,fill=0;
    const measurements=[];
    for(const requested of [1,19,32,63,64]){
      // Leave one slot to measure a real V16 publication except at size 1.
      const seedTo=requested===1?1:requested-1;
      while(n<seedTo){
        const c=others[fill++%others.length];
        const id=await s.put(JSON.stringify(c.record));
        assert.equal(await s.get(id),JSON.stringify(c.record));n++;
      }
      let publicationMs=null;
      if(n<requested){
        const c=others[fill++%others.length];
        const {r,ms}=call(v16,"publish",dir,c.viewPath,c.rawPath);
        ok(r,c.view);n++;
        publicationMs=Math.round(ms*100)/100;
      }
      const entries=await s.list();assert.equal(entries.length,requested);
      const linear=[],direct=[];
      // Alternate order to mitigate warm disk/page-cache bias. Every
      // sample is a fresh node process; both include startup and decode.
      for(let i=0;i<rounds;i++){
        const routes=i%2?["direct","linear"]:["linear","direct"];
        for(const route of routes){
          const x=route==="linear"?call(v16,"recover",dir,target.viewPath):
            call(self,"direct",dir,target.viewPath,targetId);
          ok(x.r,target.raw);(route==="linear"?linear:direct).push(x.ms);
        }
      }
      measurements.push({records:requested,serializedBytes:entries.reduce((v,e)=>v+e.bytes,0),
        publicationMs,linear:summary(linear),knownIdControl:summary(direct)});
    }
    // At the declared bound, a new publication must refuse before output.
    const atLimit=call(v16,"publish",dir,target.viewPath,target.rawPath);refused(atLimit.r);
    assert.equal((await s.list()).length,limit);
    // Seed an over-bound directory deliberately via the underlying store.
    // This is NOT a reproduced race. It proves that a separate count
    // precheck is not sufficient as a production invariant.
    await s.put(JSON.stringify(target.record));
    assert.equal((await s.list()).length,limit+1);
    refused(call(v16,"recover",dir,target.viewPath).r);
    refused(call(v16,"publish",dir,target.viewPath,target.rawPath).r);
    ok(call(self,"direct",dir,target.viewPath,targetId).r,target.raw);
    const result={schema:"hugr-lean/structural-bound-scale-research/1",
      researchOnly:true,providerCalls:0,corpus:19,localFloorPassed:19,portableFloorPassed:15,
      node:process.version,platform:process.platform,roundsPerRoute:rounds,
      measurements,tests:{exactReadbackSamples:measurements.length*rounds*2,
        publicationAtLimitRefused:true,overLimitLinearReadRefused:true,
        overLimitPublicationRefused:true,knownIdControlStillExact:true},
      limitations:["Timings are exploratory cold-process wall time on one Linux runner",
        "Repeated retained documents fill the larger sizes; not 64 fresh workloads",
        "Known-ID control is not a key lookup or model-visible recovery route",
        "No atomic record-count quota, native activation, installed CLI or semantic utility proof",
        "No latency admission threshold is approved"]};
    writeFileSync(out,JSON.stringify(result,null,2)+"\n");console.log(JSON.stringify(result));
  }finally{rmSync(work,{recursive:true,force:true})}
}else throw Error("unknown research mode");
