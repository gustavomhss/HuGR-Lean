// Replay unchanged archived T3/T4 views through the bounded inverse, never rerun producers.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {readFileSync,writeFileSync,mkdirSync} from "node:fs";
import {join,resolve} from "node:path";
import {inspectBoundedInverse} from "./w03-bounded-inverse.mjs";
import {decodeTable3} from "./w03-table-codec-t3.mjs";
import {decodeTable4} from "./w03-table-codec-t4.mjs";
const [freshArg,priorArg,t3Arg,t4Arg,thirdArg,outArg]=process.argv.slice(2);
if(!freshArg||!priorArg||!t3Arg||!t4Arg||!thirdArg||!outArg)throw Error("usage: <fresh> <prior> <T3> <T4> <third> <output>");
const dirs=[freshArg,priorArg,t3Arg,t4Arg,thirdArg,outArg].map(x=>resolve(x));
const [fresh,prior,t3,t4,third,out]=dirs;
const sha=b=>createHash("sha256").update(b).digest("hex");
const exact=b=>{const s=new TextDecoder("utf-8",{fatal:true,ignoreBOM:true}).decode(b);assert.ok(Buffer.from(s).equals(b));return s;};
const json=(dir,name)=>JSON.parse(readFileSync(join(dir,name),"utf8"));
const report3=json(t3,"table-t3-report.json"),report4=json(t4,"table-t4-report.json"),reportNew=json(third,"third-holdout.json");
assert.equal(report3.candidate,"25d8a5fb0f5f7c8324123bc757780d0ac692d17d");
assert.equal(report4.candidate,"06e813b5bcb16adfd2693f06a064e5d8d7973ef7");
assert.equal(reportNew.candidate,"cc15cd65dddce92e35d68240273332b06010d893");
assert.equal(report3.errors,0);assert.equal(report4.errors,0);assert.equal(reportNew.errors,0);
assert.equal(report3.results.length,27);assert.equal(report4.results.length,27);
assert.equal(reportNew.captures.length,12);assert.equal(reportNew.results.length,36);
const results=[];let errors=0,controlSample;
function verify({dataset,row,arm,receipt,source,raw,viewPath}){
  const base={dataset,id:row.id,family:row.family,scenario:row.scenario,arm,exit:row.exit,
    originalSha:sha(raw),nativeTokens:row.nativeTokens,effectiveTokens:receipt.effectiveTokens};
  try{
    assert.equal(receipt.originalSha,base.originalSha);
    if(!viewPath){
      assert.equal(receipt.effectiveTokens,row.nativeTokens);
      results.push({...base,state:"NATIVE_UNCHANGED"});return;
    }
    assert.equal(row.exit,0);
    const view=exact(readFileSync(viewPath));
    assert.equal(sha(view),receipt.viewSha);
    const offset=view.indexOf("# Exact table JSON v");assert.ok(offset>0);
    const body=view.slice(offset),v4=body.startsWith("# Exact table JSON v3 ");
    const old=v4?decodeTable4:decodeTable3;
    const startOld=performance.now(),previous=old(body),oldMs=performance.now()-startOld;
    assert.equal(previous,source,"frozen inverse mismatch");
    const start=performance.now(),actual=inspectBoundedInverse(body),elapsedMs=performance.now()-start;
    assert.equal(actual.state,"RECOVERED",JSON.stringify({...actual,source:undefined}));
    assert.equal(actual.source,source);assert.ok(Buffer.from(actual.source).equals(raw));
    assert.equal(sha(actual.source),base.originalSha);
    assert.ok(actual.workBytes<=32*1024*1024);assert.ok(actual.steps<=200000);
    if(!controlSample&&v4)controlSample={body,source};
    results.push({...base,state:"RECOVERED",viewSha:sha(view),recoveredSha:sha(actual.source),
      format:v4?"T4":"T3",workBytes:actual.workBytes,steps:actual.steps,elapsedMs,oldMs});
  }catch(e){errors++;results.push({...base,state:"ERROR",error:String(e)});}
}
for(const [dataset,dir,name,expectedHead,count] of [
  ["initial",fresh,"report.json","e4606525af6050140a20d67eed86a183f53230e4",12],
  ["prior",prior,"holdout.json","df47651d785e85e048a502f0ab679095bf011aef",15]
]){
  const manifest=json(dir,name);
  assert.equal(manifest.candidate,expectedHead);assert.equal(manifest.results.length,count);
  for(const row of manifest.results){
    const raw=readFileSync(join(dir,"captures",row.id+".stdout")),err=readFileSync(join(dir,"captures",row.id+".stderr"));
    assert.equal(sha(raw),row.originalSha);assert.equal(sha(err),row.stderrSha);
    const source=exact(raw),key=dataset==="prior"?"holdout":dataset;
    const a=report3.results.find(x=>x.dataset===key&&x.id===row.id),
      b=report4.results.find(x=>x.dataset===key&&x.id===row.id);
    assert.ok(a&&b);
    const path3=a.state==="REDUCED"?join(t3,"views",key+"-"+row.id+".view"):undefined;
    const path4=b.state==="REDUCED"?join(t4,"views",key+"-"+row.id+".view"):path3;
    verify({dataset,row,arm:"T3",receipt:a,source,raw,viewPath:path3});
    // An exact T4 fallback uses the original frozen T3 receipt and view.
    verify({dataset,row,arm:"T4",receipt:b.state==="REDUCED"?b:{...b,viewSha:a.viewSha},source,raw,viewPath:path4});
  }
}
for(const row of reportNew.captures){
  const raw=readFileSync(join(third,"captures",row.id+".stdout")),err=readFileSync(join(third,"captures",row.id+".stderr"));
  assert.equal(sha(raw),row.originalSha);assert.equal(sha(err),row.stderrSha);
  const source=exact(raw);
  for(const arm of ["T3","T4"]){
    const receipt=reportNew.results.find(x=>x.id===row.id&&x.arm===arm);assert.ok(receipt);
    verify({dataset:"third",row,arm,receipt,source,raw,
      viewPath:receipt.state==="REDUCED"?join(third,"views",row.id+"-"+arm+".view"):undefined});
  }
}
assert.equal(results.length,78);
assert.ok(controlSample,"missing valid T4 control");
const {body,source}=controlSample;
const good=inspectBoundedInverse(body);assert.equal(good.source,source);
const controls=[];
function check(name,view,limits,expected){
  const result=inspectBoundedInverse(view,limits);
  assert.equal(result.state,expected);assert.equal(Object.hasOwn(result,"source"),false);
  controls.push({name,state:result.state,workBytes:result.workBytes,steps:result.steps});
}
check("valid-view-below-work-budget",body,{workBytes:Math.max(1,Math.floor(good.workBytes/2))},"BUDGET_REFUSAL");
check("valid-view-below-step-budget",body,{steps:Math.max(1,Math.floor(good.steps/2))},"BUDGET_REFUSAL");
check("modified-digest",body.replace(/[a-f0-9]{64}/u,"0".repeat(64)),undefined,"INVALID_OR_UNSUPPORTED");
check("truncated-view",body.slice(0,-1),undefined,"INVALID_OR_UNSUPPORTED");
check("extra-output",body+"extra\n",undefined,"INVALID_OR_UNSUPPORTED");
assert.throws(()=>inspectBoundedInverse(body,{workBytes:32*1024*1024+1}));
assert.throws(()=>inspectBoundedInverse(body,{steps:200001}));
const recovered=results.filter(x=>x.state==="RECOVERED"),unchanged=results.filter(x=>x.state==="NATIVE_UNCHANGED");
const summary={total:results.length,recovered:recovered.length,unchanged:unchanged.length,errors,
  maxWorkBytes:Math.max(0,...recovered.map(x=>x.workBytes)),maxSteps:Math.max(0,...recovered.map(x=>x.steps)),
  maxDecodeMs:Math.max(0,...recovered.map(x=>x.elapsedMs)),maxFrozenDecodeMs:Math.max(0,...recovered.map(x=>x.oldMs))};
mkdirSync(out,{recursive:true});
writeFileSync(join(out,"bounded-inverse.json"),JSON.stringify({schema:"hugr-lean/dominance/w03-bounded-inverse/1",
  candidate:process.env.GITHUB_SHA,scope:"offline decoder qualification; unchanged serialized views",summary,controls,results},null,2)+"\n");
const md=["# W03 bounded inverse replay","",...Object.entries(summary).map(([k,v])=>k+": "+v),"",
  ...controls.map(x=>x.name+": "+x.state),"","No encoder, installed route or runtime qualification claim."].join("\n")+"\n";
console.log(md);if(process.env.GITHUB_STEP_SUMMARY)writeFileSync(process.env.GITHUB_STEP_SUMMARY,md,{flag:"a"});
if(errors||recovered.length+unchanged.length!==78)process.exitCode=1;
