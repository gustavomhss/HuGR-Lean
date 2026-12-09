// Compare fixed V19 and new generic dictionaries on all 25 retained reports.
// V20 data is now development data, not a fresh independent holdout.
import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {createHash} from "node:crypto";
import {readFileSync,readdirSync,writeFileSync,mkdtempSync,rmSync} from "node:fs";
import {join} from "node:path";
import {tmpdir} from "node:os";
import {performance} from "node:perf_hooks";
import {RawStore} from "../dist/raw/index.js";
import {propose} from "./structural-docker-format-v19-encoder-pilot.mjs";
import {decode} from "./structural-docker-format-v19-reader-pilot.mjs";
import {proposeGeneral} from "./structural-docker-format-v21-encoder-pilot.mjs";
import {decodeGeneral} from "./structural-docker-format-v21-reader-pilot.mjs";
import {proposeFactored} from "./structural-docker-format-v22-encoder-pilot.mjs";
import {decodeFactored} from "./structural-docker-format-v22-reader-pilot.mjs";
const [root,out]=process.argv.slice(2);assert.ok(root&&out);
const retained=join(root,"v19-evidence"),fresh=join(root,"v20-evidence");
const enc=createRequire(import.meta.url)("../dist/cli/structural-tokenizer-assets/tokenizer.cjs").open();
const count=s=>enc.encode(s,[],[]).length;
const sha=s=>createHash("sha256").update(s,"utf8").digest("hex");
const bytes=s=>Buffer.byteLength(s,"utf8");
const read=p=>new TextDecoder("utf-8",{fatal:true,ignoreBOM:true}).decode(readFileSync(p));
const old=JSON.parse(read(join(retained,"v19-receipt.json")));
const freshReceipt=JSON.parse(read(join(fresh,"receipt.json")));
const baseline=JSON.parse(read(join(root,"v21-receipt.json")));
assert.equal(baseline.schema,"hugr-lean/docker-v21-general-dictionary/1");
assert.equal(baseline.rows.length,25);assert.equal(baseline.retainedPassed,19);assert.equal(baseline.v20DevelopmentPassed,1);
assert.equal(old.rows.length,19);assert.equal(old.localPassed,19);
assert.equal(freshReceipt.rows.length,6);assert.equal(freshReceipt.localPassed,1);assert.equal(freshReceipt.finished,true);
const inputs=[];
for(const r of old.rows){
  const folder=join(retained,"v19-input",r.label),stem=r.name.replace(".native.stdout","");
  inputs.push({cohort:"retained",label:r.label,name:r.name,raw:read(join(folder,r.name)),
    previous:read(join(folder,stem+".v19-candidate.txt")),previousTokens:r.visibleTokens,
    command:r.name.includes("running-8")?"docker ps":"docker ps -a",folder,stem,
    nativeTokens:r.nativeTokens,expectedHash:r.rawHash,priorPass:true});
}
for(const r of freshReceipt.rows){
  const folder=join(fresh,r.name);
  inputs.push({cohort:"v20-development",name:r.name,label:"v20",raw:read(join(folder,"native.stdout")),
    tsv:read(join(folder,"native.tsv")),command:r.command,folder,stem:"report",
    previousTokens:r.selectedTokens,nativeTokens:r.nativeTokens,expectedHash:r.nativeSha256,priorPass:r.pass});
}
const tmp=mkdtempSync(join(tmpdir(),"lean-dict-docker-")),store=new RawStore({directory:tmp,viewBound:true,maxBytes:8*1024*1024});
const rows=[];
try{
  for(const x of inputs){
    const raw=x.raw,n=count(raw);assert.equal(n,x.nativeTokens);assert.equal(sha(raw),x.expectedHash);
    const start=performance.now(),viable=[],rejected=[];
    const offer=(p,reader)=>{
      try{
        const actual=reader(p.view);assert.equal(actual.raw,raw);
        assert.equal(actual.tsv,p.tsv);if(x.tsv)assert.equal(actual.tsv,x.tsv);
        viable.push({kind:p.kind,view:p.view,reader,tokens:count(p.view),bytes:bytes(p.view)});
      }catch(e){rejected.push({kind:p.kind,reason:e instanceof Error?e.message:String(e)})}
    };
    for(const p of propose(raw,x.command))offer({...p,kind:"v19-"+p.kind},decode);
    const generic=proposeGeneral(raw,x.command,count);
    assert.deepEqual(proposeGeneral(raw,x.command,count),generic);
    for(const p of generic)offer(p,decodeGeneral);
    const factored=proposeFactored(raw,x.command,count);
    assert.deepEqual(proposeFactored(raw,x.command,count),factored);
    for(const p of factored)offer(p,decodeFactored);
    // Preserve exact V19 admission, not a historical dialect substitution.
    if(x.previous){const decoded=decode(x.previous);assert.equal(decoded.raw,raw);assert.equal(count(x.previous),x.previousTokens)}
    viable.sort((a,b)=>a.tokens-b.tokens||a.bytes-b.bytes||a.kind.localeCompare(b.kind));
    const best=viable[0],budget=Math.floor(n*3/10),pass=!!best&&best.tokens*10<=n*3&&best.bytes<bytes(raw);
    const previous=baseline.rows.find(r=>r.cohort===x.cohort&&r.label===x.label&&r.name===x.name);
    assert.ok(previous&&previous.rawHash===sha(raw)&&previous.nativeTokens===n);
    assert.ok(best&&best.tokens<=previous.bestTokens,"V21 exact candidate regression");
    const lines=raw.trimEnd().split(/\r?\n/).slice(1),literalIds=lines.map(l=>l.slice(0,12)).join(" ");
    assert.match(literalIds,/^[a-f0-9]{12}(?: [a-f0-9]{12})*$/);
    // Diagnostics only: component token counts are not additive lower bounds.
    const idTokens=count(literalIds);
    const selected=pass?best.view:raw;
    let boundReadback=false;
    if(pass){
      assert.equal(best.reader(best.view).raw,raw);assert.throws(()=>best.reader(best.view.slice(0,-1)));
      assert.equal(await store.putViewBound(best.view,raw),sha(best.view));assert.equal(await store.getViewBound(best.view),raw);
      boundReadback=true;
    }
    for(const p of viable)writeFileSync(join(x.folder,x.stem+".v22-"+p.kind+".txt"),p.view);
    writeFileSync(join(x.folder,x.stem+".v22-selected.txt"),selected);
    const row={cohort:x.cohort,label:x.label,name:x.name,nativeTokens:n,budget,previousTokens:x.previousTokens,
      previousBestTokens:previous.bestTokens,previousBestReductionPct:previous.bestReductionPct,
      bestTokens:best?.tokens??null,bestReductionPct:best?100*(1-best.tokens/n):null,
      remainingGap:Math.max(0,(best?.tokens??n)-budget),idTokens,tokenBudgetAfterStandaloneIds:budget-idTokens,
      selectedTokens:count(selected),selectedReductionPct:100*(1-count(selected)/n),selectedKind:pass?best.kind:"native",
      exactCandidate:!!best,boundReadback,pass:pass&&boundReadback,selectedExact:pass?best.reader(selected).raw===raw:selected===raw,
      rawHash:sha(raw),selectedHash:sha(selected),durationMs:Math.round((performance.now()-start)*100)/100,
      candidates:viable.map(({kind,tokens,bytes})=>({kind,tokens,bytes})),rejected};
    if(previous.pass)assert.ok(row.pass&&row.selectedTokens<=previous.selectedTokens,"prior admission regressed");
    rows.push(row);console.log(JSON.stringify(row));
  }
  const result={schema:"hugr-lean/docker-v22-factored-columns/1",researchOnly:true,providerCalls:0,floorPct:70,
    retainedPassed:rows.filter(r=>r.cohort==="retained"&&r.pass).length,
    v20DevelopmentPassed:rows.filter(r=>r.cohort==="v20-development"&&r.pass).length,
    exactCandidates:rows.filter(r=>r.exactCandidate).length,allLocalPass:rows.length===25&&rows.every(r=>r.pass),
    limitations:["V20 is now development data; no fresh holdout","No installed native activation or semantic model comparison",
      "Full literal IDs and reversible column grammar; no truncation or denominator change","Portable admission remains separate"],rows};
  assert.equal(rows.length,25);writeFileSync(out,JSON.stringify(result,null,2)+"\n");console.log(JSON.stringify(result));
}finally{rmSync(tmp,{recursive:true,force:true})}
