// Compare frozen typed admissions with a separately qualified research
// format. All six V31 holdouts are now development data. No activation.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {createRequire} from "node:module";
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from "node:fs";
import {join} from "node:path";
import {tmpdir} from "node:os";
import {performance} from "node:perf_hooks";
import {RawStore} from "../dist/raw/index.js";
import {dockerPsProfile} from "../dist/profiles/docker-ps.js";
import {renderReduction} from "../dist/core/structured-render.js";
import {decodeBoundDocker} from "../dist/profiles/structural/docker-bound-decode.js";
import {proposePatterns} from "./structural-docker-format-v32-encoder-pilot.mjs";
import {decodePatterns} from "./structural-docker-format-v32-reader-pilot.mjs";
const [root,out]=process.argv.slice(2);assert.ok(root&&out);
const enc=createRequire(import.meta.url)("../dist/cli/structural-tokenizer-assets/tokenizer.cjs").open(),count=s=>enc.encode(s,[],[]).length;
const bytes=s=>Buffer.byteLength(s,"utf8"),sha=s=>createHash("sha256").update(s,"utf8").digest("hex");
const read=p=>new TextDecoder("utf-8",{fatal:true,ignoreBOM:true}).decode(readFileSync(p));
const prior=JSON.parse(read(join(root,"v30-receipt.json"))),history=JSON.parse(read(join(root,"v26-receipt.json")));
const fresh=JSON.parse(read(join(root,"v31-receipt.json"))),cap=JSON.parse(read(join(root,"v20-receipt.json")));
assert.equal(prior.admitted,21);assert.equal(prior.exact,25);assert.equal(fresh.holdoutAdmissions,1);
assert.equal(fresh.holdoutCount,6);assert.equal(fresh.allHoldoutPass,false);
assert.equal(history.rows.length,25);assert.equal(cap.rows.length,6);
const cases=[...prior.rows.map((r,i)=>({r,key:"a"+String(i).padStart(2,"0"),cohort:"archived",
  rawHash:r.rawHash,selectedHash:r.selectedHash,oldTokens:r.selectedTokens,oldCandidate:r.candidateTokens,
  earlierBest:history.rows[i].bestTokens,
  command:history.rows[i].cohort==="retained"?(r.name.includes("running-8")?"docker ps":"docker ps -a"):cap.rows.find(x=>x.name===r.name).command})),
  ...fresh.rows.map((r,i)=>({r,key:"h"+String(i).padStart(2,"0"),cohort:"v31-development",rawHash:r.nativeSha256,
    selectedHash:r.selectedSha256,oldTokens:r.selectedTokens,oldCandidate:r.candidateTokens,earlierBest:null,command:r.command}))];
const HEAD=["CONTAINER ID","IMAGE","COMMAND","CREATED","STATUS","PORTS","NAMES"];
const dir=mkdtempSync(join(tmpdir(),"lean-component-patterns-")),store=new RawStore({directory:dir,viewBound:true,maxBytes:8*1024*1024});
const rows=[],controls={};
try{
  for(const x of cases){
    const folder=join(root,"cases",x.key),raw=read(join(folder,"native.stdout")),baseline=read(join(folder,"baseline.stdout"));
    const n=count(raw),budget=Math.floor(n*3/10);
    assert.equal(sha(raw),x.rawHash);assert.equal(sha(baseline),x.selectedHash);
    assert.equal(n,x.r.nativeTokens);assert.equal(count(baseline),x.oldTokens);
    const o={source:"shell",command:x.command,output:raw,termination:{kind:"exited",code:0},completeness:"complete",presentation:"unknown"};
    const reduction=dockerPsProfile.reduce(raw,o);assert.ok(reduction);
    const tsv=renderReduction(raw,reduction),eol=raw.endsWith("\r\n")?"\r\n":"\n";
    const lines=raw.slice(0,-eol.length).split(eol),header=lines.shift(),starts=HEAD.map(h=>header.indexOf(h));
    assert.ok(starts.every((v,i)=>v>=0&&(i===0||v>starts[i-1])));
    const parse=line=>starts.map((p,i)=>line.slice(p,starts[i+1]??line.length).trimEnd());
    assert.deepEqual(parse(header),HEAD);
    const nativeRows=lines.map(parse);
    assert.equal([HEAD,...nativeRows].map(r=>r.join("\t")).join(eol)+eol,tsv);
    if(x.cohort==="v31-development"||history.rows.find(r=>r.name===x.r.name&&r.cohort==="v20-development"))
      assert.equal(tsv,read(join(folder,"native.tsv")));
    if(x.r.admitted){assert.equal(decodeBoundDocker(baseline)?.raw,raw);assert.equal(decodeBoundDocker(baseline)?.tsv,tsv);}
    else assert.equal(baseline,raw);
    const start=performance.now(),viable=[],rejected=[];
    let proposals=[];
    try{proposals=proposePatterns(nativeRows,eol,count);assert.deepEqual(proposePatterns(nativeRows,eol,count),proposals);}
    catch(e){rejected.push({kind:"encoder",reason:String(e)});}
    for(const p of proposals){
      try{
        const exact=decodePatterns(p.view);assert.equal(exact.raw,raw);assert.equal(exact.tsv,tsv);
        viable.push({...p,tokens:count(p.view),bytes:bytes(p.view)});
      }catch(e){rejected.push({kind:p.kind,reason:String(e).slice(0,400)});}
    }
    viable.sort((a,b)=>a.tokens-b.tokens||a.bytes-b.bytes||a.kind.localeCompare(b.kind));
    const best=viable[0],eligible=!!best&&best.tokens*10<=n*3&&best.bytes<bytes(raw);
    const use=eligible&&(!x.r.admitted||best.tokens<x.oldTokens);
    const selected=use?best.view:baseline,admitted=use||x.r.admitted;
    let bound=false;
    if(admitted){
      const decode=use?decodePatterns:decodeBoundDocker;
      assert.equal(decode(selected)?.raw,raw);assert.equal(decode(selected)?.tsv,tsv);
      assert.ok(count(selected)*10<=n*3&&bytes(selected)<bytes(raw));
      assert.equal(await store.putViewBound(selected,raw),sha(selected));assert.equal(await store.getViewBound(selected),raw);
      const id=nativeRows[0][0],bad=selected.replace(id,(id[0]==="0"?"1":"0")+id.slice(1));
      assert.notEqual(bad,selected);assert.equal(await store.getViewBound(bad),undefined);bound=true;
    }else assert.equal(selected,raw);
    if(x.r.admitted)assert.ok(admitted&&count(selected)<=x.oldTokens);
    if(best){
      writeFileSync(join(folder,"patterns-winner.txt"),best.view);
      assert.throws(()=>decodePatterns(best.view.slice(0,-1)));controls.truncationRefused=true;
      const bad=best.view.replace(/(?:^|\n)IDs=/,"\nUnknown=");assert.notEqual(bad,best.view);assert.throws(()=>decodePatterns(bad));controls.unknownLabelRefused=true;
      if(nativeRows.length>1){
        const a=nativeRows[0][0],b=nativeRows[1][0],duplicate=best.view.replace(a,b);
        assert.notEqual(duplicate,best.view);assert.throws(()=>decodePatterns(duplicate));controls.duplicateIdRefused=true;
      }
    }
    writeFileSync(join(folder,"selected.stdout"),selected);
    const idTokens=count(nativeRows.map(r=>r[0]).join(" "));
    const row={key:x.key,cohort:x.cohort,name:x.r.name,label:x.r.label??null,nativeTokens:n,budget,
      previousAdmitted:x.r.admitted,previousSelectedTokens:x.oldTokens,previousCandidateTokens:x.oldCandidate,earlierResearchBestTokens:x.earlierBest,
      patternTokens:best?.tokens??null,patternReductionPct:best?100*(1-best.tokens/n):null,
      selectedTokens:count(selected),selectedReductionPct:100*(1-count(selected)/n),
      admitted,usedPatterns:use,exact:true,boundReadback:bound,
      remainingGap:best?Math.max(0,best.tokens-budget):null,idTokens,standaloneBudgetAfterIds:budget-idTokens,
      candidateKind:best?.kind??null,rejected,durationMs:Math.round((performance.now()-start)*100)/100};
    rows.push(row);console.log(JSON.stringify(row));
  }
  const receipt={schema:"hugr-lean/docker-v32-component-patterns/1",researchOnly:true,strictHold:true,nativeActivation:false,providerCalls:0,floorPct:70,
    cases:rows.length,archivedPassed:rows.filter(r=>r.cohort==="archived"&&r.admitted).length,
    v31DevelopmentPassed:rows.filter(r=>r.cohort==="v31-development"&&r.admitted).length,
    priorAdmissionsRetained:rows.filter(r=>r.previousAdmitted&&r.admitted).length,
    exact:rows.filter(r=>r.exact).length,patternExact:rows.filter(r=>r.patternTokens!==null).length,
    newlyAdmitted:rows.filter(r=>!r.previousAdmitted&&r.admitted).length,controls,rows,
    limitations:["All 31 reports are now retained development observations, not unseen holdout",
      "Independent full-field decoder, literal IDs and complete document costs",
      "Standalone ID token accounting is diagnostic, not a mathematical lower bound",
      "New grammar is not registered with the installed recovery command or native capture",
      "No model utility proof or production promotion"]};
  assert.equal(rows.length,31);assert.equal(receipt.priorAdmissionsRetained,22);assert.equal(receipt.exact,31);
  assert.equal(Object.keys(controls).length,3);assert.ok(Object.values(controls).every(Boolean));
  writeFileSync(out,JSON.stringify(receipt,null,2)+"\n");console.log(JSON.stringify(receipt));
}finally{rmSync(dir,{recursive:true,force:true});}
