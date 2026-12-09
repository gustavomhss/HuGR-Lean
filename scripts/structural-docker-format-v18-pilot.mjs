// Candidate storage qualification only, no installed route or native activation.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {readFileSync,readdirSync,writeFileSync,mkdtempSync,rmSync} from "node:fs";
import {join} from "node:path";
import {tmpdir} from "node:os";
import {spawnSync} from "node:child_process";
import {performance} from "node:perf_hooks";
import {fileURLToPath} from "node:url";
import {createRequire} from "node:module";
import {RawStore} from "../dist/raw/index.js";
import {decode} from "./structural-docker-format-v15-pilot.mjs";
const self=fileURLToPath(import.meta.url),hash=s=>createHash("sha256").update(s).digest("base64url");
const make=directory=>new RawStore({directory,viewBound:true,maxBytes:8*1024*1024});
const read=path=>new TextDecoder("utf-8",{fatal:true,ignoreBOM:true}).decode(readFileSync(path));
const [mode,root,out,rawPath]=process.argv.slice(2);
if(mode==="publish"){
  const view=read(out),raw=read(rawPath);
  assert.equal(decode(view,hash(raw)).raw,raw);
  const s=make(root);await s.putViewBound(view,raw);
  assert.equal(await s.getViewBound(view),raw);
  process.stdout.write(view);
}else if(mode==="recover"){
  const view=read(out),raw=await make(root).getViewBound(view);
  assert.equal(typeof raw,"string");assert.equal(decode(view,hash(raw)).raw,raw);process.stdout.write(raw);
}else if(mode==="qualify"){
  const work=mkdtempSync(join(tmpdir(),"lean-keyed-pilot-")),directory=join(work,"raw");
  const store=make(directory),rows=[];
  const enc=createRequire(import.meta.url)("../dist/cli/structural-tokenizer-assets/tokenizer.cjs").open(),count=s=>enc.encode(s,[],[]).length;
  function call(action,...args){
    const start=performance.now();
    const r=spawnSync(process.execPath,[self,action,directory,...args],{timeout:20000,maxBuffer:1024*1024});
    assert.ifError(r.error);assert.equal(r.status,0,r.stderr.toString());assert.equal(r.stderr.length,0);
    return {raw:r.stdout,ms:Math.round((performance.now()-start)*100)/100};
  }
  try{
    for(const label of readdirSync(root).sort()){
      const dir=join(root,label);
      for(const name of readdirSync(dir).filter(n=>n.endsWith(".native.stdout")).sort()){
        const nativePath=join(dir,name),viewPath=join(dir,name.replace(".native.stdout",".v15-bound.txt"));
        const raw=read(nativePath),view=read(viewPath),n=count(raw),c=count(view);
        assert.ok(c*10<=n*3&&Buffer.byteLength(view)<Buffer.byteLength(raw));
        const published=call("publish",viewPath,nativePath);
        assert.deepEqual(published.raw,Buffer.from(view));
        const recovered=call("recover",viewPath);
        assert.deepEqual(recovered.raw,Buffer.from(raw));
        rows.push({label,name,rawHash:hash(raw),viewHash:hash(view),nativeTokens:n,visibleTokens:c,
          reductionPct:100*(1-c/n),publishMs:published.ms,recoverMs:recovered.ms,viewPath,raw,view,nativePath});
      }
    }
    assert.equal(rows.length,19);
    const target=rows.find(r=>r.label==="qualified"&&r.name==="docker-real-running-8.native.stdout");assert.ok(target);
    const before=await store.list(),beforeBytes=before.reduce((v,e)=>v+e.bytes,0);
    assert.equal(before.length,19);
    for(let i=0;i<64;i++)assert.equal(await store.putViewBound(target.view,target.raw),
      createHash("sha256").update(target.view).digest("hex"));
    const after=await store.list();assert.equal(after.length,19);assert.deepEqual(after,before);
    await assert.rejects(store.putViewBound(target.view,"conflict"),/conflict/);
    const samples=[];
    for(let i=0;i<9;i++){const r=call("recover",target.viewPath);assert.deepEqual(r.raw,Buffer.from(target.raw));samples.push(r.ms);}
    const changed=join(work,"changed.txt");writeFileSync(changed,target.view+"changed",{mode:0o600});
    const negative=spawnSync(process.execPath,[self,"recover",directory,changed],{timeout:20000,maxBuffer:1024*1024});
    assert.ifError(negative.error);assert.ok(negative.status!==null&&negative.status!==0);assert.equal(negative.stdout.length,0);
    const sorted=samples.slice().sort((a,b)=>a-b);
    const receipt={schema:"hugr-lean/structural-bound-keyed-research/1",researchOnly:true,
      localFloorPassed:19,portableFloorPassed:15,providerCalls:0,serializedBytes:beforeBytes,
      recordsBeforeRepeatedWrites:before.length,recordsAfterRepeatedWrites:after.length,
      targetRecovery:{samples,p50Ms:sorted[4],maxMs:sorted.at(-1)},
      tests:{exactCrossProcess:19,duplicateReuse:64,conflictRefused:true,changedViewRefused:true},
      rows:rows.map(({viewPath,raw,view,nativePath,...r})=>r),
      limitations:["Explicit candidate RawStore mode, no registered product recovery command",
        "Retained corpus only; no fresh holdout or provider/model utility",
        "Nine Linux recovery samples at 19 unique records; no latency threshold",
        "Namespace and API require persistence reviewer approval; no activation"]};
    writeFileSync(out,JSON.stringify(receipt,null,2)+"\n");console.log(JSON.stringify(receipt));
  }finally{rmSync(work,{recursive:true,force:true})}
}else throw Error("unknown keyed research mode");
