// Internal typed candidate qualification, not an installed native route.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {createRequire} from "node:module";
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from "node:fs";
import {join,resolve} from "node:path";
import {tmpdir} from "node:os";
import {pathToFileURL,fileURLToPath} from "node:url";
import {spawnSync} from "node:child_process";
import {performance} from "node:perf_hooks";

const [mode,root,arg,installedPath,out]=process.argv.slice(2);
const load=async(root,path)=>import(pathToFileURL(resolve(root,path)).href);
if(mode==="recover"){
  const {recoverBoundDocker}=await load(root,"cli/structural-bound-docker.js");
  const view=new TextDecoder("utf-8",{fatal:true,ignoreBOM:true}).decode(readFileSync(0));
  const original=await recoverBoundDocker(view,arg);
  if(original===undefined)process.exitCode=1;
  else process.stdout.write(original);
}else if(mode==="qualify"){
  assert.ok(root&&arg&&installedPath&&out);
  const read=path=>new TextDecoder("utf-8",{fatal:true,ignoreBOM:true}).decode(readFileSync(path));
  const hash=s=>createHash("sha256").update(s,"utf8").digest("hex");
  const prior=JSON.parse(read(join(root,"v26-receipt.json")));
  const captured=JSON.parse(read(join(root,"v20-receipt.json")));
  assert.equal(prior.schema,"hugr-lean/docker-v26-formula-columns/1");
  assert.equal(prior.rows.length,25);assert.equal(prior.allLocalPass,false);
  assert.equal(prior.rows.filter(r=>r.pass).length,21);assert.equal(captured.rows.length,6);
  const enc=createRequire(import.meta.url)("../dist/cli/structural-tokenizer-assets/tokenizer.cjs").open();
  const count=s=>enc.encode(s,[],[]).length;
  const compiled=await load(arg,"profiles/structural/docker-bound-admission.js");
  const installed=await load(installedPath,"profiles/structural/docker-bound-admission.js");
  const inverse=await load(installedPath,"profiles/structural/docker-bound-decode.js");
  const composition=await load(installedPath,"cli/structural-bound-docker.js");
  const self=fileURLToPath(import.meta.url);
  const privateDir=mkdtempSync(join(tmpdir(),"lean-installed-bound-"));
  const rows=[],controls={};
  function recover(view,directory=privateDir){
    const p=spawnSync(process.execPath,[self,"recover",installedPath,directory],{input:Buffer.from(view),timeout:20000,maxBuffer:1024*1024});
    assert.ifError(p.error);assert.ok(p.status!==null);assert.equal(p.stderr.length,0);
    return p;
  }
  try{
    for(const [i,x] of prior.rows.entries()){
      assert.equal(x.caseIndex,i);
      const dir=join(root,"cases",String(i).padStart(2,"0")),raw=read(join(dir,"native.stdout"));
      assert.equal(hash(raw),x.rawHash);assert.equal(count(raw),x.nativeTokens);
      const command=x.cohort==="retained"?(x.name.includes("running-8")?"docker ps":"docker ps -a"):captured.rows.find(r=>r.name===x.name).command;
      const obs={source:"shell",command,output:raw,termination:{kind:"exited",code:0},completeness:"complete",presentation:"unknown"};
      const start=performance.now(),a=compiled.selectBoundDocker(obs,count);
      const elapsed=Math.round((performance.now()-start)*100)/100;
      const b=installed.selectBoundDocker(obs,count);
      assert.deepEqual(b,a);assert.deepEqual(installed.selectBoundDocker(obs,count),b);
      const published=await composition.prepareBoundDocker(obs,count,privateDir);
      let exact=false,negative=false;
      if(b.admitted){
        assert.deepEqual(published,b);
        assert.equal(inverse.decodeBoundDocker(b.selected)?.raw,raw);
        assert.equal(b.originalTokens,x.nativeTokens);assert.equal(b.viewTokens,count(b.selected));
        assert.ok(b.viewTokens*10<=b.originalTokens*3);
        assert.ok(Buffer.byteLength(b.selected)<Buffer.byteLength(raw));
        if(x.cohort!=="retained")assert.equal(inverse.decodeBoundDocker(b.selected).tsv,read(join(dir,"native.tsv")));
        const r=recover(b.selected);assert.equal(r.status,0);assert.deepEqual(r.stdout,Buffer.from(raw));
        exact=true;
        const bad=b.selected.slice(0,-1),missing=recover(bad);
        assert.notEqual(missing.status,0);assert.equal(missing.stdout.length,0);
        const absent=recover(b.selected,join(privateDir,"absent"));assert.notEqual(absent.status,0);assert.equal(absent.stdout.length,0);
        negative=true;
      }else{
        assert.equal(b.selected,raw);assert.equal(published.selected,raw);assert.equal(published.admitted,false);
        exact=true;
      }
      if(i===0){
        for(const [key,change] of [
          ["failedExit",{termination:{kind:"exited",code:17}}],
          ["unknownExit",{termination:{kind:"unknown"}}],
          ["truncated",{completeness:"truncated"}],
          ["unsupportedCommand",{command:"docker ps | cat"}],
          ["unknownGrammar",{output:raw+"unknown trailer\n"}]
        ]){
          const input={...obs,...change},r=await composition.prepareBoundDocker(input,count,privateDir);
          assert.equal(r.admitted,false);assert.equal(r.selected,input.output);controls[key]=true;
        }
        const unavailable=join(privateDir,"regular-file");writeFileSync(unavailable,"preserved");
        // Positive storage-failure control uses a known admitted view.
        assert.equal(b.admitted,true);
        const refusal=await composition.prepareBoundDocker(obs,count,unavailable);
        assert.equal(refusal.admitted,false);assert.equal(refusal.reason,"bound-storage");assert.equal(refusal.selected,raw);
        assert.equal(read(unavailable),"preserved");controls.storageFailure=true;
      }
      writeFileSync(join(dir,"selected.stdout"),b.selected);
      const row={caseIndex:i,cohort:x.cohort,label:x.label,name:x.name,priorAdmitted:x.pass,
        admitted:b.admitted,kind:b.admitted?b.kind:null,reason:b.reason,nativeTokens:x.nativeTokens,
        candidateTokens:b.viewTokens??null,selectedTokens:count(b.selected),selectedReductionPct:100*(1-count(b.selected)/x.nativeTokens),
        exact,negative,compiledInstalledMatch:true,warmSelectionMs:elapsed,rawHash:hash(raw),selectedHash:hash(b.selected)};
      rows.push(row);console.log(JSON.stringify(row));
    }
    const receipt={schema:"hugr-lean/docker-bound-typed-candidate/1",researchOnly:true,strictHold:true,
      nativeActivation:false,registeredRecoveryCommand:false,providerCalls:0,floorPct:70,
      previousAdmissions:21,admitted:rows.filter(r=>r.admitted).length,
      priorAdmissionsRetained:rows.filter(r=>r.priorAdmitted&&r.admitted).length,
      refusedNative:rows.filter(r=>!r.admitted&&r.exact).length,exact:rows.filter(r=>r.exact).length,
      crossProcessReadback:rows.filter(r=>r.admitted&&r.exact&&r.negative).length,controls,rows,
      limitations:["Same immutable development observations; no fresh holdout",
        "Internal compiled/installed candidate composition, not registered CLI recovery or native capture",
        "Warm local tokenizer timings, no model utility or cold native latency evidence",
        "Strict release remains HOLD; no prior admission may silently regress"]};
    assert.equal(rows.length,25);assert.equal(Object.keys(controls).length,6);
    writeFileSync(out,JSON.stringify(receipt,null,2)+"\n");console.log(JSON.stringify(receipt));
  }finally{rmSync(privateDir,{recursive:true,force:true});}
}else throw Error("unsupported candidate qualification mode");
