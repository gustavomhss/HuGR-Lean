// Research qualification: retained corpus only. No old pilot imports.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {createRequire} from "node:module";
import {readFileSync,readdirSync,writeFileSync,mkdtempSync,rmSync} from "node:fs";
import {join} from "node:path";
import {tmpdir} from "node:os";
import {RawStore} from "../dist/raw/index.js";
import {propose} from "./structural-docker-format-v19-encoder-pilot.mjs";
import {decode} from "./structural-docker-format-v19-reader-pilot.mjs";
const [root,out]=process.argv.slice(2);assert.ok(root&&out);
const enc=createRequire(import.meta.url)("../dist/cli/structural-tokenizer-assets/tokenizer.cjs").open();
const count=s=>enc.encode(s,[],[]).length;
const hash=s=>createHash("sha256").update(s,"utf8").digest("hex");
const read=path=>new TextDecoder("utf-8",{fatal:true,ignoreBOM:true}).decode(readFileSync(path));
const tmp=mkdtempSync(join(tmpdir(),"lean-frozen-docker-")),store=new RawStore({directory:tmp,viewBound:true,maxBytes:8*1024*1024});
const rows=[];
try{
  for(const label of readdirSync(root).sort()){
    const d=join(root,label);
    for(const name of readdirSync(d).filter(n=>n.endsWith(".native.stdout")).sort()){
      const stem=name.replace(".native.stdout",""),raw=read(join(d,name)),old=read(join(d,stem+".v15-bound.txt"));
      const command=name.includes("running-8")?"docker ps":"docker ps -a";
      const candidates=propose(raw,command);
      assert.deepEqual(propose(raw,command),candidates,"nondeterministic encoding");
      const viable=[],rejected=[];
      for(const p of candidates){
        try{
          const decoded=decode(p.view);
          assert.equal(decoded.raw,raw);assert.equal(decoded.tsv,p.tsv);
          viable.push({kind:p.kind,view:p.view,tokens:count(p.view)});
        }catch(e){rejected.push({kind:p.kind,reason:e instanceof Error?e.message:String(e)})}
      }
      viable.sort((a,b)=>a.tokens-b.tokens||Buffer.byteLength(a.view)-Buffer.byteLength(b.view)||a.kind.localeCompare(b.kind));
      const best=viable[0],n=count(raw),budget=Math.floor(n*3/10);
      const pass=!!best&&best.tokens*10<=n*3&&Buffer.byteLength(best.view)<Buffer.byteLength(raw);
      const r={label,name,nativeTokens:n,budget,previousTokens:count(old),visibleTokens:best?.tokens??n,
        selected:best?.kind??"native",reductionPct:100*(1-(best?.tokens??n)/n),
        exactInverse:!!best,pass,candidates:viable.map(({kind,tokens})=>({kind,tokens})),rejected,
        rawHash:hash(raw),viewHash:best?hash(best.view):null};
      if(best){
        assert.equal(decode(best.view).raw,raw);
        assert.throws(()=>decode(best.view.slice(0,-1)));
        // The local record binds the complete visible bytes and full raw hash.
        // A syntactically valid mutation is not necessarily a parser error,
        // but it must never recover the original under a different view.
        const changed=best.view.replace(/[a-f0-9]{12}/,s=>(s[0]==="0"?"1":"0")+s.slice(1));
        assert.notEqual(changed,best.view);
        if(pass){
          const id=await store.putViewBound(best.view,raw);
          assert.equal(id,hash(best.view));
          assert.equal(await store.getViewBound(best.view),raw);
          assert.equal(await store.getViewBound(changed),undefined);
          r.boundReadback=true;
        }else r.boundReadback=false;
        writeFileSync(join(d,stem+".v19-candidate.txt"),best.view);
      }
      rows.push(r);
    }
  }
  assert.equal(rows.length,19);
  const result={schema:"hugr-lean/docker-v19-frozen-codec/1",researchOnly:true,floorPct:70,providerCalls:0,
    oldPilotImports:0,deterministicGrammarCount:3,localPassed:rows.filter(r=>r.pass&&r.boundReadback).length,
    allLocalPass:rows.every(r=>r.pass&&r.boundReadback),exactCandidates:rows.filter(r=>r.exactInverse).length,
    limitations:["Retained development corpus, not unseen holdout","Existing compact recovery command is still not registered",
      "No semantic model comparison or native activation","A rejected candidate is not silently replaced by an older dialect"],rows};
  writeFileSync(out,JSON.stringify(result,null,2)+"\n");console.log(JSON.stringify(result));
}finally{rmSync(tmp,{recursive:true,force:true})}
