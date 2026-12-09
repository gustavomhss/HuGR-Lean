// Offline parity replay of bounded T3/T4. No runner reruns or runtime activation.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {createRequire} from "node:module";
import {readFileSync,writeFileSync,mkdirSync} from "node:fs";
import {join,resolve} from "node:path";
import {parseJson,nonnegativeInteger,scalar} from "../../src/core/structured-json.ts";
import {member} from "../../src/profiles/kubectl-pods-json-model.ts";
import {encodeBoundedT3} from "./w03-bounded-encoder-t3.mjs";
import {encodeBoundedT4} from "./w03-bounded-encoder-t4.mjs";
import {createPlanningBudget,MAX_SOURCE_BYTES} from "./w03-planning-budget.mjs";
import {inspectBoundedInverse} from "./w03-bounded-inverse.mjs";
const fields=["numTotalTestSuites","numPassedTestSuites","numFailedTestSuites","numPendingTestSuites","numTotalTests","numPassedTests","numFailedTests","numPendingTests","numTodoTests"];
const pwFields=["expected","unexpected","flaky","skipped"];
const headingPrefix="# Exact test report study ";
function heading(source,family){
  const root=parseJson(source);
  if(root?.kind!=="object")return;
  const values={};
  if(family==="playwright"){
    const stats=member(root,"stats");
    if(stats?.kind!=="object"||member(root,"suites")?.kind!=="array"||member(root,"errors")?.kind!=="array")return;
    for(const k of pwFields){
      const n=nonnegativeInteger(member(stats,k),source);
      if(n===undefined)return;
      values[k]=n;
    }
    if(values.unexpected!==0)return;
  }else{
    if(member(root,"testResults")?.kind!=="array"||scalar(member(root,"success"))!==true)return;
    for(const k of fields){
      const field=member(root,k);
      if(field===undefined)continue;
      const n=nonnegativeInteger(field,source);
      if(n===undefined)return;
      values[k]=n;
    }
    if(!Number.isSafeInteger(values.numTotalTests)||values.numFailedTests!==0)return;
    values.success=true;
  }
  return headingPrefix+family+"; counts from original reporter: "+JSON.stringify(values)+"\n";
}


const args=process.argv.slice(2).map(resolvePath=>resolve(resolvePath));
if(args.length!==7)throw Error("usage: <fresh> <prior> <T3> <T4> <third> <output> <tokenizer>");
const [fresh,prior,t3,t4,third,out,deps]=args;
const require=createRequire(join(deps,"package.json")),enc=require("@dqbd/tiktoken").get_encoding("o200k_base");
const tokens=s=>enc.encode(s,[],[]).length,sha=b=>createHash("sha256").update(b).digest("hex"),bytes=s=>Buffer.byteLength(s);
const exact=b=>{const s=new TextDecoder("utf-8",{fatal:true,ignoreBOM:true}).decode(b);assert.ok(Buffer.from(s).equals(b));return s;};
const json=(dir,name)=>JSON.parse(readFileSync(join(dir,name),"utf8"));
const frozen3=json(t3,"table-t3-report.json"),frozen4=json(t4,"table-t4-report.json"),frozenNew=json(third,"third-holdout.json");
assert.equal(frozen3.candidate,"25d8a5fb0f5f7c8324123bc757780d0ac692d17d");
assert.equal(frozen4.candidate,"06e813b5bcb16adfd2693f06a064e5d8d7973ef7");
assert.equal(frozenNew.candidate,"cc15cd65dddce92e35d68240273332b06010d893");
assert.equal(frozen3.results.length,27);assert.equal(frozen4.results.length,27);assert.equal(frozenNew.results.length,36);
assert.equal(frozen3.errors+frozen4.errors+frozenNew.errors,0);
const results=[];let errors=0,controlSource,controlInner,controlFamily;
function runCase(dataset,dir,row,prev3,prev4,paths){
  const raw=readFileSync(join(dir,"captures",row.id+".stdout")),err=readFileSync(join(dir,"captures",row.id+".stderr"));
  assert.equal(sha(raw),row.originalSha);assert.equal(sha(err),row.stderrSha);
  const source=exact(raw),stderr=exact(err),n=tokens(source),e=tokens(stderr);
  assert.equal(n,row.nativeTokens);assert.equal(e,row.stderrTokens);
  const base={dataset,id:row.id,family:row.family,scenario:row.scenario,eligible:row.eligible,exit:row.exit,
    originalSha:sha(raw),nativeTokens:n,stderrTokens:e,sourceBytes:raw.length};
  const budget=createPlanningBudget(tokens),head=row.exit===0?heading(source,row.family):undefined;
  let t3Body,t4Body,v3,v4,c3=n,c4=n;
  const start=performance.now();
  if(head){
    t3Body=encodeBoundedT3(source,budget);
    if(t3Body!==undefined){
      assert.equal(inspectBoundedInverse(t3Body).source,source);
      try{const view=head+t3Body,c=budget.count(view);if(c<n&&bytes(view)<raw.length){v3=view;c3=c;}}
      catch{/* budget refuses output */}
    }
  }
  const t3Ms=performance.now()-start,t3Receipt=budget.receipt();
  const start4=performance.now();
  // Older T4 studies ran only on T3-reduced cases. The third cohort allowed
  // a profitable T4 over a nonprofitable T3. Keep those historical policies.
  if(head&&t3Body!==undefined&&!t3Receipt.refusal&&(dataset==="third"||v3!==undefined)){
    t4Body=encodeBoundedT4(t3Body,budget);
    if(t4Body!==undefined){
      assert.equal(inspectBoundedInverse(t4Body).source,source);
      try{
        const view=head+t4Body,c=budget.count(view);
        if(c<n&&bytes(view)<raw.length&&(v3===undefined||(c<c3&&bytes(view)<bytes(v3)))){v4=view;c4=c;}
      }catch{/* optional refinement refused */}
    }
  }
  if(v4===undefined){v4=v3;c4=c3;}
  const t4Ms=performance.now()-start4;
  for(const [arm,view,c,expected,path,elapsedMs,receipt] of [
    ["T3",v3,c3,prev3,paths[0],t3Ms,t3Receipt],
    ["T4",v4,c4,prev4,paths[1],t3Ms+t4Ms,budget.receipt()]
  ]){
    const record={...base,arm,effectiveTokens:c,priorEffectiveTokens:expected.effectiveTokens,
      elapsedMs,stageMs:arm==="T4"?t4Ms:t3Ms,...receipt,
      viewSha:view===undefined?null:sha(view),state:view===undefined?"NATIVE_UNCHANGED":"REDUCED"};
    try{
      assert.equal(expected.originalSha,base.originalSha);
      assert.equal(c,expected.effectiveTokens,"effective token parity");
      if(path){
        const archived=readFileSync(path);
        assert.ok(view!==undefined,"previously reduced view refused");
        assert.equal(sha(archived),expected.viewSha??prev3.viewSha);
        assert.ok(archived.equals(Buffer.from(view)),"serialized view drift");
        record.recoveredSha=base.originalSha;
      }else assert.equal(view,undefined,"previously native case changed");
      record.parity="PASS";
    }catch(error){errors++;record.parity="FAIL";record.error=String(error);}
    results.push(record);
  }
  if(!controlSource&&v3&&v4!==v3&&t3Body&&t4Body){controlSource=source;controlInner=t3Body;controlFamily=row.family;}
}
try{
  mkdirSync(out,{recursive:true});
  for(const [dataset,dir,name,head,count] of [
    ["initial",fresh,"report.json","e4606525af6050140a20d67eed86a183f53230e4",12],
    ["prior",prior,"holdout.json","df47651d785e85e048a502f0ab679095bf011aef",15]
  ]){
    const m=json(dir,name);assert.equal(m.candidate,head);assert.equal(m.results.length,count);
    for(const row of m.results){
      const key=dataset==="prior"?"holdout":dataset;
      const a=frozen3.results.find(x=>x.dataset===key&&x.id===row.id),b=frozen4.results.find(x=>x.dataset===key&&x.id===row.id);
      assert.ok(a&&b);
      const path3=a.state==="REDUCED"?join(t3,"views",key+"-"+row.id+".view"):undefined;
      const path4=b.state==="REDUCED"?join(t4,"views",key+"-"+row.id+".view"):path3;
      runCase(dataset,dir,row,a,b,[path3,path4]);
    }
  }
  for(const row of frozenNew.captures){
    const a=frozenNew.results.find(x=>x.id===row.id&&x.arm==="T3"),b=frozenNew.results.find(x=>x.id===row.id&&x.arm==="T4");
    assert.ok(a&&b);
    runCase("third",third,row,a,b,[a.state==="REDUCED"?join(third,"views",row.id+"-T3.view"):undefined,
      b.state==="REDUCED"?join(third,"views",row.id+"-T4.view"):undefined]);
  }
  assert.equal(results.length,78);
  const controls=[];
  // Independent known JSON, not a captured input; verify that forced refusal
  // does not publish a partial view or call the token counter after its cap.
  const sample=JSON.stringify({rows:Array.from({length:40},(_,i)=>({name:"bounded report case "+i,kind:"common",state:"passed",count:i}))})+"\n";
  const normal=createPlanningBudget(tokens),valid=encodeBoundedT3(sample,normal);
  assert.ok(valid);assert.equal(inspectBoundedInverse(valid).source,sample);
  function refuse(name,limits,counter,reason){
    const b=createPlanningBudget(counter,limits);
    assert.equal(encodeBoundedT3(sample,b),undefined);
    assert.equal(b.receipt().refusal,reason);controls.push({name,...b.receipt()});
  }
  refuse("low-work",{work:1},tokens,"WORK_LIMIT");
  refuse("low-token-calls",{tokenCalls:1},tokens,"TOKEN_CALL_LIMIT");
  refuse("low-token-bytes",{tokenBytes:1},tokens,"TOKEN_BYTE_LIMIT");
  refuse("invalid-token-count",{},()=>-1,"INVALID_TOKEN_COUNT");
  const oversized=createPlanningBudget(tokens);
  assert.equal(encodeBoundedT3(" ".repeat(MAX_SOURCE_BYTES+1),oversized),undefined);
  assert.equal(oversized.receipt().tokenCalls,0);controls.push({name:"oversized-input",...oversized.receipt()});
  // Force optional T4 to exhaust its budget. A known verified T3 remains available.
  const inner=controlInner??valid,original=controlSource??sample;
  const low=createPlanningBudget(tokens,{work:1});
  assert.equal(encodeBoundedT4(inner,low),undefined);
  assert.equal(low.receipt().refusal,"WORK_LIMIT");
  assert.equal(inspectBoundedInverse(inner).source,original);
  controls.push({name:"optional-stage-exhaustion",...low.receipt()});
  const summary={total:results.length,parity:results.filter(x=>x.parity==="PASS").length,
    reduced:results.filter(x=>x.state==="REDUCED").length,unchanged:results.filter(x=>x.state==="NATIVE_UNCHANGED").length,
    errors,budgetRefusals:results.filter(x=>x.refusal!==null).length,
    maxWork:Math.max(...results.map(x=>x.work)),maxTokenCalls:Math.max(...results.map(x=>x.tokenCalls)),
    maxTokenBytes:Math.max(...results.map(x=>x.tokenBytes)),maxElapsedMs:Math.max(...results.map(x=>x.elapsedMs)),
    controls:controls.length};
  const report={schema:"hugr-lean/dominance/w03-bounded-encoder/1",candidate:process.env.GITHUB_SHA,
    scope:"offline planning-budget parity; no installed route",summary,controls,results};
  writeFileSync(join(out,"bounded-encoder.json"),JSON.stringify(report,null,2)+"\n");
  const md=["# W03 bounded encoder","",...Object.entries(summary).map(([k,v])=>k+": "+v),"",
    ...results.filter(x=>x.parity==="FAIL"||x.refusal!==null).map(x=>x.dataset+" "+x.id+" "+x.arm+": "+(x.error??x.refusal)),
    ...controls.map(x=>x.name+": "+(x.refusal??"REFUSED_BEFORE_PLANNING")),""].join("\n");
  console.log(md);if(process.env.GITHUB_STEP_SUMMARY)writeFileSync(process.env.GITHUB_STEP_SUMMARY,md,{flag:"a"});
  if(errors||summary.reduced!==48||summary.unchanged!==30||summary.budgetRefusals!==0)process.exitCode=1;
}finally{enc.free();}
