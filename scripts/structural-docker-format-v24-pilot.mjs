// Replay only the immutable V23 winning documents and compare V24 candidates.
// Do not recompute the historical search or claim an unseen holdout.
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
import {proposeVectors} from "./structural-docker-format-v24-encoder-pilot.mjs";
import {decodeVectors} from "./structural-docker-format-v24-reader-pilot.mjs";
import {decodeCorrelated} from "./structural-docker-format-v23-reader-pilot.mjs";
const [root,out]=process.argv.slice(2);assert.ok(root&&out);
const enc=createRequire(import.meta.url)("../dist/cli/structural-tokenizer-assets/tokenizer.cjs").open();
const count=s=>enc.encode(s,[],[]).length;
const sha=s=>createHash("sha256").update(s,"utf8").digest("hex");
const bytes=s=>Buffer.byteLength(s,"utf8");
const read=p=>new TextDecoder("utf-8",{fatal:true,ignoreBOM:true}).decode(readFileSync(p));
const prior=JSON.parse(read(join(root,"v23-receipt.json")));
assert.equal(prior.schema,"hugr-lean/docker-v23-correlated-columns/1");
assert.equal(prior.rows.length,25);assert.equal(prior.exactCandidates,25);assert.equal(prior.retainedPassed,19);
const captured=JSON.parse(read(join(root,"v23-evidence/v22-evidence/v20-evidence/receipt.json")));
assert.equal(captured.rows.length,6);
const storeRoot=mkdtempSync(join(tmpdir(),"lean-vector-docker-")),store=new RawStore({directory:storeRoot,viewBound:true,maxBytes:8*1024*1024});
const rows=[];
const oldReader=k=>{const name=k.replace(/^v22-/,"");return name.startsWith("v19-")?decode:name.startsWith("dictionary")?decodeGeneral:name.startsWith("factored")?decodeFactored:name.startsWith("correlated")?decodeCorrelated:null};
try{
  for(const x of prior.rows){
    const old=x.candidates[0];assert.equal(old.tokens,x.bestTokens);
    const retained=x.cohort==="retained";
    const folder=retained?join(root,"v23-evidence/v22-evidence/v19-evidence/v19-input",x.label):join(root,"v23-evidence/v22-evidence/v20-evidence",x.name);
    const stem=retained?x.name.replace(".native.stdout",""):"report";
    const raw=read(join(folder,retained?x.name:"native.stdout"));
    const command=retained?(x.name.includes("running-8")?"docker ps":"docker ps -a"):captured.rows.find(r=>r.name===x.name).command;
    const n=count(raw),budget=Math.floor(n*3/10);
    assert.equal(sha(raw),x.rawHash);assert.equal(n,x.nativeTokens);assert.equal(budget,x.budget);
    const baseline=read(join(folder,stem+".v23-"+old.kind+".txt")),baselineReader=oldReader(old.kind);
    assert.ok(baselineReader);assert.equal(count(baseline),old.tokens);assert.equal(bytes(baseline),old.bytes);
    const expected=baselineReader(baseline);
    assert.equal(expected.raw,raw);
    if(!retained)assert.equal(expected.tsv,read(join(folder,"native.tsv")));
    if(x.pass){assert.equal(sha(baseline),x.selectedHash);assert.equal(count(baseline),x.selectedTokens);}
    const viable=[{kind:"v23-"+old.kind,view:baseline,reader:baselineReader,tokens:old.tokens,bytes:old.bytes}],rejected=[];
    const start=performance.now(),proposals=proposeVectors(raw,command,count);
    assert.deepEqual(proposeVectors(raw,command,count),proposals,"nondeterministic proposal");
    for(const p of proposals){
      try{
        const decoded=decodeVectors(p.view);
        assert.equal(decoded.raw,raw);assert.equal(decoded.tsv,expected.tsv);assert.equal(decoded.tsv,p.tsv);
        viable.push({kind:p.kind,view:p.view,reader:decodeVectors,tokens:count(p.view),bytes:bytes(p.view)});
      }catch(e){rejected.push({kind:p.kind,reason:e instanceof Error?e.message:String(e)})}
    }
    viable.sort((a,b)=>a.tokens-b.tokens||a.bytes-b.bytes||a.kind.localeCompare(b.kind));
    const best=viable[0];assert.ok(best.tokens<=x.bestTokens);
    const pass=best.tokens*10<=n*3&&best.bytes<bytes(raw);
    const selected=pass?best.view:raw;
    let boundReadback=false;
    if(pass){
      assert.equal(best.reader(best.view).raw,raw);assert.throws(()=>best.reader(best.view.slice(0,-1)));
      assert.equal(await store.putViewBound(best.view,raw),sha(best.view));
      assert.equal(await store.getViewBound(best.view),raw);boundReadback=true;
      const originalId=expected.tsv.split(/\r?\n/)[1].split("\t")[0];
      const bad=best.view.replace(originalId,(originalId[0]==="0"?"1":"0")+originalId.slice(1));
      assert.notEqual(bad,best.view);assert.equal(await store.getViewBound(bad),undefined);
    }
    if(x.pass)assert.ok(pass&&count(selected)<=x.selectedTokens,"prior admission regressed");
    for(const p of viable)writeFileSync(join(folder,stem+".v24-"+p.kind+".txt"),p.view);
    writeFileSync(join(folder,stem+".v24-selected.txt"),selected);
    const row={cohort:x.cohort,label:x.label,name:x.name,nativeTokens:n,budget,previousBestTokens:x.bestTokens,
      previousBestReductionPct:x.bestReductionPct,bestTokens:best.tokens,bestReductionPct:100*(1-best.tokens/n),
      remainingGap:Math.max(0,best.tokens-budget),idTokens:x.idTokens,tokenBudgetAfterStandaloneIds:budget-x.idTokens,
      bestKind:best.kind,selectedKind:pass?best.kind:"native",selectedTokens:count(selected),
      selectedReductionPct:100*(1-count(selected)/n),exactCandidate:true,selectedExact:pass?best.reader(selected).raw===raw:selected===raw,
      boundReadback,pass:pass&&boundReadback,rawHash:sha(raw),selectedHash:sha(selected),
      candidates:viable.map(({kind,tokens,bytes})=>({kind,tokens,bytes})),rejected,
      durationMs:Math.round((performance.now()-start)*100)/100};
    rows.push(row);console.log(JSON.stringify(row));
  }
  // Focused negative controls against the new independent reader.
  const sample=prior.rows.find(x=>x.name==="mixed-jobs-16");assert.ok(sample);
  const folder=join(root,"v23-evidence/v22-evidence/v20-evidence",sample.name);
  const raw=read(join(folder,"native.stdout")),ps=proposeVectors(raw,"docker ps -a",count);
  const valid=ps.filter(p=>{try{return decodeVectors(p.view).raw===raw}catch{return false}});
  assert.ok(valid.length>0);
  for(const p of valid){
    assert.throws(()=>decodeVectors(p.view.slice(0,-1)));
    assert.throws(()=>decodeVectors(p.view.replace(/(?:^|\n)IDs=/,"\nUnknown=")));
    assert.throws(()=>decodeVectors(p.view.replace(/([a-f0-9]{12}) ([a-f0-9]{12})(?= |[\r\n])/,"$1 $1")));
  }
  assert.equal(rows.length,25);
  const result={schema:"hugr-lean/docker-v24-vectors/1",researchOnly:true,providerCalls:0,floorPct:70,
    retainedPassed:rows.filter(r=>r.cohort==="retained"&&r.pass).length,
    v20DevelopmentPassed:rows.filter(r=>r.cohort==="v20-development"&&r.pass).length,
    exactCandidates:rows.filter(r=>r.exactCandidate).length,allLocalPass:rows.every(r=>r.pass),
    tests:{deterministic:true,exactNativeAndTsv:true,previousBestRetained:true,negativeReaderControls:true,missingMutatedView:true},
    limitations:["Retained development corpus only; fresh holdout still required","Literal IDs, all field values and exact recovery; local-only",
      "Unregistered recovery command and no native process admission or provider model comparison","Portable qualification remains separate"],rows};
  writeFileSync(out,JSON.stringify(result,null,2)+"\n");console.log(JSON.stringify(result));
}finally{rmSync(storeRoot,{recursive:true,force:true})}
