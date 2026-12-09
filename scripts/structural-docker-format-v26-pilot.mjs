// V26: immutable V25 winners plus finite exact formula and block candidates.
import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {createHash} from "node:crypto";
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from "node:fs";
import {join} from "node:path";
import {tmpdir} from "node:os";
import {performance} from "node:perf_hooks";
import {RawStore} from "../dist/raw/index.js";
import {decode} from "./structural-docker-format-v19-reader-pilot.mjs";
import {decodeGeneral} from "./structural-docker-format-v21-reader-pilot.mjs";
import {decodeFactored} from "./structural-docker-format-v22-reader-pilot.mjs";
import {decodeCorrelated} from "./structural-docker-format-v23-reader-pilot.mjs";
import {decodeVectors} from "./structural-docker-format-v24-reader-pilot.mjs";
import {proposeAllFormula} from "./structural-docker-format-v26-encoder-pilot.mjs";
import {decodeScoped} from "./structural-docker-format-v25-reader-pilot.mjs";
import {decodeAllFormula} from "./structural-docker-format-v26-reader-pilot.mjs";
const [root,out]=process.argv.slice(2);assert.ok(root&&out);
const enc=createRequire(import.meta.url)("../dist/cli/structural-tokenizer-assets/tokenizer.cjs").open();
const count=s=>enc.encode(s,[],[]).length;
const bytes=s=>Buffer.byteLength(s,"utf8");
const sha=s=>createHash("sha256").update(s,"utf8").digest("hex");
const read=p=>new TextDecoder("utf-8",{fatal:true,ignoreBOM:true}).decode(readFileSync(p));
const prior=JSON.parse(read(join(root,"v25-receipt.json")));
assert.equal(prior.schema,"hugr-lean/docker-v25-scoped-columns/1");
assert.equal(prior.rows.length,25);assert.equal(prior.retainedPassed,19);assert.equal(prior.v20DevelopmentPassed,2);
const captured=JSON.parse(read(join(root,"v20-receipt.json")));assert.equal(captured.rows.length,6);
function oldReader(kind){
  const k=kind.replace(/^(?:v2[2345]-)+/,"");
  if(k.startsWith("v19-"))return decode;
  if(k.startsWith("dictionary"))return decodeGeneral;
  if(k.startsWith("factored"))return decodeFactored;
  if(k.startsWith("correlated"))return decodeCorrelated;
  if(k.startsWith("vectors"))return decodeVectors;
  if(k.startsWith("scoped"))return decodeScoped;
  throw Error("unknown retained reader "+kind);
}
const dir=mkdtempSync(join(tmpdir(),"lean-formula-")),store=new RawStore({directory:dir,viewBound:true,maxBytes:8*1024*1024});
const rows=[];
try{
  for(const [i,x] of prior.rows.entries()){
    const folder=join(root,"cases",String(i).padStart(2,"0")),raw=read(join(folder,"native.stdout")),baseline=read(join(folder,"baseline.txt"));
    const old=x.candidates[0],reader=oldReader(old.kind),truth=reader(baseline);
    const n=count(raw),budget=Math.floor(n*3/10);
    assert.equal(sha(raw),x.rawHash);assert.equal(n,x.nativeTokens);assert.equal(budget,x.budget);
    assert.equal(count(baseline),x.bestTokens);assert.equal(bytes(baseline),old.bytes);assert.equal(truth.raw,raw);
    const retained=x.cohort==="retained";
    if(!retained)assert.equal(truth.tsv,read(join(folder,"native.tsv")));
    if(x.pass)assert.equal(sha(baseline),x.selectedHash);
    const command=retained?(x.name.includes("running-8")?"docker ps":"docker ps -a"):captured.rows.find(r=>r.name===x.name).command;
    const viable=[{kind:"v25-"+old.kind,view:baseline,reader,tokens:old.tokens,bytes:old.bytes}],rejected=[];
    const start=performance.now(),proposals=proposeAllFormula(raw,command,count);
    assert.deepEqual(proposeAllFormula(raw,command,count),proposals);
    for(const p of proposals){
      try{
        const decoded=decodeAllFormula(p.view);assert.equal(decoded.raw,raw);assert.equal(decoded.tsv,truth.tsv);assert.equal(decoded.tsv,p.tsv);
        viable.push({kind:p.kind,view:p.view,reader:decodeAllFormula,tokens:count(p.view),bytes:bytes(p.view)});
      }catch(e){rejected.push({kind:p.kind,reason:e instanceof Error?e.message:String(e)})}
    }
    viable.sort((a,b)=>a.tokens-b.tokens||a.bytes-b.bytes||a.kind.localeCompare(b.kind));
    const best=viable[0],pass=best.tokens*10<=n*3&&best.bytes<bytes(raw);
    assert.ok(best.tokens<=x.bestTokens);assert.equal(best.reader(best.view).raw,raw);
    const selected=pass?best.view:raw;
    let boundReadback=false;
    if(pass){
      assert.throws(()=>best.reader(best.view.slice(0,-1)));
      assert.equal(await store.putViewBound(best.view,raw),sha(best.view));
      assert.equal(await store.getViewBound(best.view),raw);boundReadback=true;
      const id=truth.tsv.split(/\r?\n/)[1].split("\t")[0],bad=best.view.replace(id,(id[0]==="0"?"1":"0")+id.slice(1));
      assert.notEqual(bad,best.view);assert.equal(await store.getViewBound(bad),undefined);
    }
    if(x.pass)assert.ok(pass&&count(selected)<=x.selectedTokens,"prior admission regressed");
    // Keep a flat immutable evidence layout going forward.
    for(const p of viable)writeFileSync(join(folder,p.kind+".txt"),p.view);
    writeFileSync(join(folder,"winner.txt"),best.view);
    writeFileSync(join(folder,"selected.stdout"),selected);
    const row={cohort:x.cohort,label:x.label,name:x.name,caseIndex:i,nativeTokens:n,budget,
      previousBestTokens:x.bestTokens,bestTokens:best.tokens,bestReductionPct:100*(1-best.tokens/n),
      remainingGap:Math.max(0,best.tokens-budget),idTokens:x.idTokens,bestKind:best.kind,
      selectedTokens:count(selected),selectedReductionPct:100*(1-count(selected)/n),
      rawHash:sha(raw),selectedHash:sha(selected),winnerHash:sha(best.view),boundReadback,pass:pass&&boundReadback,
      exactCandidate:true,selectedExact:pass?best.reader(selected).raw===raw:selected===raw,
      candidates:viable.map(({kind,tokens,bytes})=>({kind,tokens,bytes})),rejected,durationMs:Math.round((performance.now()-start)*100)/100};
    rows.push(row);console.log(JSON.stringify(row));
    if(x.name==="mixed-jobs-16"){
      const valid=proposals.filter(p=>{try{return decodeAllFormula(p.view).raw===raw}catch{return false}});
      assert.ok(valid.length>0);
      for(const p of valid){
        assert.throws(()=>decodeAllFormula(p.view.slice(0,-1)));
        assert.throws(()=>decodeAllFormula(p.view.replace(/(?:^|\n)IDs=/,"\nUnknown=")));
        const bad=p.view.replace(/([a-f0-9]{12}) ([a-f0-9]{12})(?= |[\r\n])/,"$1 $1");
        assert.notEqual(bad,p.view);assert.throws(()=>decodeAllFormula(bad));
      }
    }
  }
  assert.equal(rows.length,25);
  const result={schema:"hugr-lean/docker-v26-formula-columns/1",researchOnly:true,providerCalls:0,floorPct:70,
    retainedPassed:rows.filter(r=>r.cohort==="retained"&&r.pass).length,
    v20DevelopmentPassed:rows.filter(r=>r.cohort==="v20-development"&&r.pass).length,
    exactCandidates:rows.filter(r=>r.exactCandidate).length,allLocalPass:rows.every(r=>r.pass),
    tests:{deterministic:true,exactNativeAndTsv:true,previousBestRetained:true,negativeReaderControls:true,missingMutatedView:true},
    limitations:["Development corpus; no fresh holdout","Literal IDs and full field semantics; local-only","No native route, installed recovery command, model utility or portable qualification"],rows};
  writeFileSync(out,JSON.stringify(result,null,2)+"\n");console.log(JSON.stringify(result));
}finally{rmSync(dir,{recursive:true,force:true})}
