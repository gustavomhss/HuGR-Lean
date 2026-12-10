// Exact replay of V32 selected outputs and new bounded V33 proposals.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {createRequire} from "node:module";
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from "node:fs";
import {join} from "node:path";
import {tmpdir} from "node:os";
import {performance} from "node:perf_hooks";
import {RawStore} from "../dist/raw/index.js";
import {decodeBoundDocker} from "../dist/profiles/structural/docker-bound-decode.js";
import {decodePatterns} from "./structural-docker-format-v32-reader-pilot.mjs";
import {proposePatterns33} from "./structural-docker-format-v33-encoder-pilot.mjs";
import {decodePatterns33} from "./structural-docker-format-v33-reader-pilot.mjs";
const [root,out]=process.argv.slice(2);assert.ok(root&&out);
const enc=createRequire(import.meta.url)("../dist/cli/structural-tokenizer-assets/tokenizer.cjs").open(),count=s=>enc.encode(s,[],[]).length;
const sha=s=>createHash("sha256").update(s,"utf8").digest("hex");
const read=p=>new TextDecoder("utf-8",{fatal:true,ignoreBOM:true}).decode(readFileSync(p));
const receipt=JSON.parse(read(join(root,"v32-receipt.json")));
assert.equal(receipt.schema,"hugr-lean/docker-v32-component-patterns/1");assert.equal(receipt.cases,31);
assert.equal(receipt.archivedPassed,21);assert.equal(receipt.v31DevelopmentPassed,2);
assert.equal(receipt.exact,31);assert.equal(receipt.patternExact,31);
const dir=mkdtempSync(join(tmpdir(),"lean-patterns33-")),store=new RawStore({directory:dir,viewBound:true,maxBytes:8*1024*1024});
const rows=[],controls={};
try{
  for(const x of receipt.rows){
    const folder=join(root,"cases",x.key),raw=read(join(folder,"native.stdout")),baseline=read(join(folder,"baseline.stdout"));
    const old=read(join(folder,"v32-winner.txt")),n=count(raw),budget=Math.floor(n*3/10);
    assert.equal(n,x.nativeTokens);assert.equal(budget,x.budget);
    assert.equal(count(baseline),x.selectedTokens);assert.equal(count(old),x.patternTokens);
    const truth=decodePatterns(old);assert.equal(truth.raw,raw);
    const eol=truth.tsv.endsWith("\r\n")?"\r\n":"\n";
    const nativeRows=truth.tsv.slice(0,-eol.length).split(eol).slice(1).map(l=>l.split("\t"));
    assert.ok(nativeRows.length&&nativeRows.every(r=>r.length===7));
    const baselineReader=x.usedPatterns?decodePatterns:decodeBoundDocker;
    if(x.admitted){assert.equal(baselineReader(baseline)?.raw,raw);assert.equal(baselineReader(baseline)?.tsv,truth.tsv);}
    else assert.equal(baseline,raw);
    const start=performance.now(),viable=[],rejected=[];
    let proposals=[];
    try{
      proposals=proposePatterns33(nativeRows,eol,count);
      assert.deepEqual(proposePatterns33(nativeRows,eol,count),proposals);
    }catch(e){rejected.push({kind:"encoder",reason:String(e)});}
    for(const p of proposals){
      try{
        const t=decodePatterns33(p.view);assert.equal(t.raw,raw);assert.equal(t.tsv,truth.tsv);
        viable.push({...p,tokens:count(p.view),bytes:Buffer.byteLength(p.view)});
      }catch(e){rejected.push({kind:p.kind,reason:String(e).slice(0,400)});}
    }
    viable.sort((a,b)=>a.tokens-b.tokens||a.bytes-b.bytes||a.kind.localeCompare(b.kind));
    const best=viable[0],eligible=!!best&&best.tokens*10<=n*3&&best.bytes<Buffer.byteLength(raw);
    const use=eligible&&(!x.admitted||best.tokens<x.selectedTokens);
    const selected=use?best.view:baseline,admitted=use||x.admitted;
    let boundReadback=false;
    if(admitted){
      const decoder=use?decodePatterns33:baselineReader;
      assert.equal(decoder(selected)?.raw,raw);assert.equal(decoder(selected)?.tsv,truth.tsv);
      assert.ok(count(selected)*10<=n*3);
      assert.equal(await store.putViewBound(selected,raw),sha(selected));assert.equal(await store.getViewBound(selected),raw);
      const id=nativeRows[0][0],bad=selected.replace(id,(id[0]==="0"?"1":"0")+id.slice(1));
      assert.notEqual(bad,selected);assert.equal(await store.getViewBound(bad),undefined);boundReadback=true;
    }else assert.equal(selected,raw);
    if(x.admitted)assert.ok(admitted&&count(selected)<=x.selectedTokens);
    if(best){
      writeFileSync(join(folder,"v33-winner.txt"),best.view);
      assert.throws(()=>decodePatterns33(best.view.slice(0,-1)));controls.truncationRefused=true;
      const bad=best.view.replace(/(?:^|\n)IDs=/,"\nUnknown=");assert.notEqual(bad,best.view);assert.throws(()=>decodePatterns33(bad));controls.unknownLabelRefused=true;
      if(nativeRows.length>1){
        const [a,b]=nativeRows.map(r=>r[0]),duplicate=best.view.replace(a,b);
        assert.notEqual(duplicate,best.view);assert.throws(()=>decodePatterns33(duplicate));controls.duplicateIdRefused=true;
      }
    }
    writeFileSync(join(folder,"selected.stdout"),selected);
    const row={key:x.key,cohort:x.cohort,name:x.name,label:x.label,previousAdmitted:x.admitted,previousSelectedTokens:x.selectedTokens,
      nativeTokens:n,budget,priorPatternTokens:x.patternTokens,previousCandidateTokens:x.previousCandidateTokens,
      earlierResearchBestTokens:x.earlierResearchBestTokens,
      patternTokens:best?.tokens??null,patternReductionPct:best?100*(1-best.tokens/n):null,
      selectedTokens:count(selected),selectedReductionPct:100*(1-count(selected)/n),
      selectedKind:use?"v33":x.admitted?(x.usedPatterns?"v32":"typed"):"native",
      admitted,usedV33:use,boundReadback,exact:true,rejected,idTokens:x.idTokens,
      remainingGap:best?Math.max(0,best.tokens-budget):null,candidateKind:best?.kind??null,
      durationMs:Math.round((performance.now()-start)*100)/100,rawHash:sha(raw),selectedHash:sha(selected)};
    rows.push(row);console.log(JSON.stringify(row));
  }
  // Explicit controls for partial-cycle and block semantics, not just the
  // cases where the optimized document happened to win.
  const ids=["111111111111","222222222222","333333333333","444444444444","555555555555","666666666666"];
  const probe=["Docker patterns 33 (ID order)","[] cycle; Nx: repeat each N times",
    "Image=[alpine|busybox|alpine|busybox|alpine]",'Cmd="sleep 600"',"Created=1 second ago","Status=Created","Ports=",
    "Names=[2x:alpha|beta|gamma]-[a|b]","IDs="+ids.join(","),"hugr-lean recover structural<v"].join("\n")+"\n";
  const decoded=decodePatterns33(probe).tsv.split("\n").slice(1,-1).map(r=>r.split("\t"));
  assert.deepEqual(decoded.map(r=>r[1]),["alpine","busybox","alpine","busybox","alpine","alpine"]);
  assert.deepEqual(decoded.map(r=>r[6]),["alpha-a","alpha-b","beta-a","beta-b","gamma-a","gamma-b"]);
  assert.throws(()=>decodePatterns33(probe.replace("2x:","4x:")));
  assert.throws(()=>decodePatterns33(probe.replace(ids.join(","),ids[0]+" "+ids.slice(1).join(","))));
  controls.partialCycleAndBlocks=true;controls.malformedBlockRefused=true;controls.mixedIdDelimitersRefused=true;
  const result={schema:"hugr-lean/docker-v33-block-patterns/1",researchOnly:true,strictHold:true,nativeActivation:false,providerCalls:0,floorPct:70,
    cases:rows.length,exact:rows.filter(r=>r.exact).length,priorAdmissionsRetained:rows.filter(r=>r.previousAdmitted&&r.admitted).length,
    archivedPassed:rows.filter(r=>r.cohort==="archived"&&r.admitted).length,
    v31DevelopmentPassed:rows.filter(r=>r.cohort==="v31-development"&&r.admitted).length,
    newlyAdmitted:rows.filter(r=>!r.previousAdmitted&&r.admitted).length,patternExact:rows.filter(r=>r.patternTokens!==null).length,controls,rows,
    limitations:["All 31 are retained development observations","No new installed reader or native activation",
      "Literal IDs and full field values remain visible; complete framing counted","No model utility or fresh holdout proof"]};
  assert.equal(rows.length,31);assert.equal(result.priorAdmissionsRetained,23);
  assert.equal(Object.keys(controls).length,6);assert.ok(Object.values(controls).every(Boolean));
  writeFileSync(out,JSON.stringify(result,null,2)+"\n");console.log(JSON.stringify(result));
}finally{rmSync(dir,{recursive:true,force:true});}
