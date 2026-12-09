// Frozen development replay of T4 definition factoring on all 27 prior observations.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {createRequire} from "node:module";
import {mkdirSync,readFileSync,writeFileSync} from "node:fs";
import {join,resolve} from "node:path";
import {decodeTable3} from "./w03-table-codec-t3.mjs";
import {encodeTable4,decodeTable4,expandTable4} from "./w03-table-codec-t4.mjs";

const [freshArg,holdoutArg,t3Arg,outArg,depsArg]=process.argv.slice(2);
if(!freshArg||!holdoutArg||!t3Arg||!outArg||!depsArg)throw Error("usage: <fresh> <holdout> <T3> <output> <tokenizer>");
const out=resolve(outArg),t3=resolve(t3Arg);
const require=createRequire(join(resolve(depsArg),"package.json"));
const encoder=require("@dqbd/tiktoken").get_encoding("o200k_base");
const tokens=s=>encoder.encode(s,[],[]).length;
const sha=b=>createHash("sha256").update(b).digest("hex");
const decoder=new TextDecoder("utf-8",{fatal:true,ignoreBOM:true});
function exact(b){const s=decoder.decode(b);assert.ok(Buffer.from(s).equals(b));return s;}
function controls(legend){
  const shared="    at report execution (/home/runner/work/project/node_modules/framework/runner/build/index.js:123:45)\n";
  const values=Array.from({length:12},(_,i)=>"Diagnostic "+i+"\n"+shared.repeat(3)+"final diagnostic "+i);
  const source=JSON.stringify({values})+"\n";
  const inner="# Exact table JSON v2 "+Buffer.byteLength(source)+" "+sha(source)+" 0 lf 1\n"+legend+"\n"+
    values.map((v,i)=>"@"+(i+1)+" = "+JSON.stringify(v)).join("\n")+
    '\n# Body\n{"values":['+values.map((_,i)=>"@"+(i+1)).join(",")+"]}\n";
  assert.equal(decodeTable3(inner),source);
  const view=encodeTable4(inner,tokens);
  assert.ok(view,"T4 control did not reduce");
  assert.equal(expandTable4(view),inner);
  assert.equal(decodeTable4(view),source);
  assert.equal(decodeTable4(view.replace(/[a-f0-9]{64}/u,"0".repeat(64))),undefined);
  assert.equal(decodeTable4(view.slice(0,-1)),undefined);
  assert.equal(decodeTable4(view+"extra\n"),undefined);
  const wrong=view.replace(/S\[\+([1-9][0-9]*)/u,"S[+999999").replace(/,\+([1-9][0-9]*)(?=[,\]])/u,",+999999");
  assert.notEqual(wrong,view);assert.equal(decodeTable4(wrong),undefined);
}
const results=[];let errors=0;
try{
  const prior=JSON.parse(readFileSync(join(t3,"table-t3-report.json"),"utf8"));
  assert.equal(prior.candidate,"25d8a5fb0f5f7c8324123bc757780d0ac692d17d");
  assert.equal(prior.errors,0);assert.equal(prior.results.length,27);
  const sample=exact(readFileSync(join(t3,"views","holdout-vitest-retry.view")));
  const marker=sample.indexOf("# Exact table JSON v2 ");
  assert.ok(marker>0);
  controls(sample.slice(marker).split("\n").slice(1,5).join("\n"));
  for(const [dataset,dir,reportName,head,expectedCount] of [
    ["initial",resolve(freshArg),"report.json","e4606525af6050140a20d67eed86a183f53230e4",12],
    ["holdout",resolve(holdoutArg),"holdout.json","df47651d785e85e048a502f0ab679095bf011aef",15]
  ]){
    const report=JSON.parse(readFileSync(join(dir,reportName),"utf8"));
    assert.equal(report.candidate,head);assert.equal(report.errors??report.failures,0);assert.equal(report.results.length,expectedCount);
    for(const r of report.results){
      const {id,family,scenario,eligible}=r;
      try{
        const raw=readFileSync(join(dir,"captures",id+".stdout")),err=readFileSync(join(dir,"captures",id+".stderr"));
        assert.equal(sha(raw),r.originalSha);assert.equal(sha(err),r.stderrSha);
        const source=exact(raw),stderr=exact(err),n=tokens(source),e=tokens(stderr);
        assert.equal(n,r.nativeTokens);assert.equal(e,r.stderrTokens);
        const old=prior.results.find(x=>x.dataset===dataset&&x.id===id);
        assert.ok(old);assert.equal(old.originalSha,sha(raw));assert.equal(old.nativeTokens,n);
        const receipt={dataset,id,family,scenario,eligible,exit:r.exit,nativeTokens:n,stderrTokens:e,
          originalSha:sha(raw),baselineEffectiveTokens:old.effectiveTokens};
        if(old.state!=="REDUCED"){
          assert.equal(old.effectiveTokens,n);
          results.push({...receipt,state:"PASSTHROUGH",effectiveTokens:n});continue;
        }
        assert.equal(r.exit,0);
        const base=exact(readFileSync(join(t3,"views",dataset+"-"+id+".view")));
        assert.equal(sha(base),old.viewSha);assert.equal(tokens(base),old.effectiveTokens);
        const offset=base.indexOf("# Exact table JSON v2 ");assert.ok(offset>0);
        const heading=base.slice(0,offset),inner=base.slice(offset);
        assert.equal(decodeTable3(inner),source);
        const start=performance.now(),body=encodeTable4(inner,tokens),elapsedMs=performance.now()-start;
        if(body===undefined){
          results.push({...receipt,state:"T3_FALLBACK",effectiveTokens:old.effectiveTokens,elapsedMs});continue;
        }
        assert.equal(expandTable4(body),inner);assert.equal(decodeTable4(body),source);
        const view=heading+body,c=tokens(view);
        if(c>=old.effectiveTokens||Buffer.byteLength(view)>=Buffer.byteLength(base)){
          results.push({...receipt,state:"T3_FALLBACK",effectiveTokens:old.effectiveTokens,elapsedMs});continue;
        }
        mkdirSync(join(out,"views"),{recursive:true});writeFileSync(join(out,"views",dataset+"-"+id+".view"),view);
        results.push({...receipt,state:"REDUCED",effectiveTokens:c,viewSha:sha(view),recoveredSha:sha(raw),elapsedMs});
      }catch(e){errors++;results.push({dataset,id,family,scenario,state:"ERROR",error:String(e)});}
    }
  }
  const summary=[];
  for(const dataset of ["initial","holdout"])for(const family of ["all","jest","vitest","playwright"])for(const scope of ["eligible","retry","global"]){
    const group=results.filter(x=>x.dataset===dataset&&Number.isInteger(x.effectiveTokens)&&(family==="all"||x.family===family)&&
      (scope==="global"||(scope==="retry"?x.scenario==="retry":x.eligible)));
    if(!group.length)continue;
    const sum=k=>group.reduce((a,x)=>a+x[k],0),n=sum("nativeTokens"),c=sum("effectiveTokens"),b=sum("baselineEffectiveTokens"),e=sum("stderrTokens");
    summary.push({dataset,family,scope,cases:group.length,nativeTokens:n,baselineEffectiveTokens:b,effectiveTokens:c,stderrTokens:e,
      reduction:n?100*(1-c/n):null,baselineReduction:n?100*(1-b/n):null,combinedReduction:n+e?100*(1-(c+e)/(n+e)):null});
  }
  mkdirSync(out,{recursive:true});
  const report={schema:"hugr-lean/dominance/w03-table-t4-study/1",candidate:process.env.GITHUB_SHA,scope:"development replay only",
    sourceCandidate:prior.candidate,errors,results,summary};
  writeFileSync(join(out,"table-t4-report.json"),JSON.stringify(report,null,2)+"\n");
  const md=["# W03 T4 dictionary definition factoring","","| Dataset | Family | Scope | Cases | Native | T3 | T4 | Reduction | Combined |","|---|---|---|---:|---:|---:|---:|---:|---:|",
    ...summary.map(x=>"| "+x.dataset+" | "+x.family+" | "+x.scope+" | "+x.cases+" | "+x.nativeTokens+" | "+x.baselineEffectiveTokens+" | "+x.effectiveTokens+" | "+(x.reduction?.toFixed(2)??"n/a")+"% | "+(x.combinedReduction?.toFixed(2)??"n/a")+"% |"),
    "","Errors: "+errors+"; observations: "+results.length+"; development only."].join("\n")+"\n";
  console.log(md);if(process.env.GITHUB_STEP_SUMMARY)writeFileSync(process.env.GITHUB_STEP_SUMMARY,md,{flag:"a"});
  if(errors||results.length!==27)process.exitCode=1;
}finally{encoder.free();}
