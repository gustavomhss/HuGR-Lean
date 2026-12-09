// New controlled workload cohort; immutable T3, T4 and T5 research arms.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {createRequire} from "node:module";
import {mkdirSync,readFileSync,writeFileSync} from "node:fs";
import {join,resolve} from "node:path";
import {spawnSync} from "node:child_process";
import {parseJson,nonnegativeInteger,scalar} from "../../src/core/structured-json.ts";
import {member} from "../../src/profiles/kubectl-pods-json-model.ts";
import {encodeTable3,decodeTable3} from "./w03-table-codec-t3.mjs";
import {encodeTable4,decodeTable4,expandTable4} from "./w03-table-codec-t4.mjs";
import {encodeTable5,decodeTable5} from "./w03-table-codec-t5.mjs";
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


const [outputArg,tokenArg,runnersArg]=process.argv.slice(2);
if(!outputArg||!tokenArg||!runnersArg)throw Error("usage: <output> <tokenizer-prefix> <runners>");
const output=resolve(outputArg),runners=resolve(runnersArg);
const require=createRequire(join(resolve(tokenArg),"package.json"));
const encoder=require("@dqbd/tiktoken").get_encoding("o200k_base");
const tokens=s=>encoder.encode(s,[],[]).length;
const sha=b=>createHash("sha256").update(b).digest("hex");
const bytes=s=>Buffer.byteLength(s);
const exact=b=>{const s=new TextDecoder("utf-8",{fatal:true,ignoreBOM:true}).decode(b);assert.ok(Buffer.from(s).equals(b));return s;};
const families=["jest","vitest","playwright"],arms=["T3","T4","T5"];
const packages={jest:"jest",vitest:"vitest",playwright:"@playwright/test"};
const versions={jest:"30.2.0",vitest:"3.2.4",playwright:"1.56.1"};
const plans=[
  {scenario:"small",files:1,per:5,skips:0,failed:0,eligible:false},
  {scenario:"mixed",files:5,per:20,skips:10,failed:0,eligible:true},
  {scenario:"retry-dense",files:4,per:16,skips:4,failed:0,eligible:true},
  {scenario:"failure",files:1,per:5,skips:0,failed:1,eligible:false},
];
const implementation=String.raw`function reconcile(entries) {
  const seen=new Set(), ids=[], rejected=[];
  let total=0;
  for(const {id,quantity} of entries){
    if(typeof id!=="string"||!id||!Number.isSafeInteger(quantity)||quantity<0){rejected.push(id);continue;}
    if(seen.has(id))continue;
    seen.add(id);ids.push(id);total+=quantity;
  }
  return {ids,total,rejected};
}
module.exports={reconcile};
`;
const regions=["port records","São Paulo warehouse","Tokyo 雪 stock","returns: west","Δ reconciliation"];
const variants=["repeated receipt", "invalid quantity", "distinct order", "zero balance", "missing receipt", "Unicode identity"];
function testCase(f,i,failed){
  const a=["café","東京","north","Δ","côte","A-00"][i%6]+"-"+f+"-"+i;
  const b=["pallet","sku","rótulo","石","lot","B-04"][(i+f)%6]+"-"+i;
  const n=11+f*3+i;
  let entries,expected;
  switch(i%6){
    case 0: entries=[{id:a,quantity:n},{id:a,quantity:999},{id:b,quantity:2}];expected={ids:[a,b],total:n+2,rejected:[]};break;
    case 1: entries=[{id:a,quantity:-1},{id:b,quantity:n},{id:a,quantity:3}];expected={ids:[b,a],total:n+3,rejected:[a]};break;
    case 2: entries=[{id:b,quantity:3},{id:a,quantity:n}];expected={ids:[b,a],total:n+3,rejected:[]};break;
    case 3: entries=[{id:a,quantity:0},{id:b,quantity:0}];expected={ids:[a,b],total:0,rejected:[]};break;
    case 4: entries=[];expected={ids:[],total:0,rejected:[]};break;
    default: entries=[{id:a,quantity:2},{id:b,quantity:1.5},{id:b,quantity:n}];expected={ids:[a,b],total:n+2,rejected:[b]};break;
  }
  if(failed)expected={...expected,total:expected.total+1};
  return {entries,expected};
}
function generate(root,family,plan){
  mkdirSync(root,{recursive:true});
  const sources=[],expected=[],store=(name,source)=>{writeFileSync(join(root,name),source);sources.push({name,sha:sha(source)});};
  store("inventory.cjs",implementation);
  const retry=plan.scenario==="retry-dense",ext=family==="vitest"?"mjs":"cjs",desc=family==="playwright"?"test.describe":"describe";
  for(let f=0;f<plan.files;f++){
    const lines=[family==="playwright"?'const {test,expect}=require("@playwright/test");':
      family==="vitest"?'import {test,expect,describe} from "vitest"; import inventory from "./inventory.cjs"; const {reconcile}=inventory;':
      'const {reconcile}=require("./inventory.cjs");'];
    if(family==="playwright")lines.push('const {reconcile}=require("./inventory.cjs");');
    if(retry&&family==="jest")lines.push("jest.retryTimes(1,{logErrorsBeforeRetry:true});");
    if(retry&&family!=="playwright")lines.push("const attempts=new Map();");
    const outer="Inventory / "+regions[f%regions.length];
    lines.push(desc+"("+JSON.stringify(outer)+",()=>{");
    let index=0;
    for(const group of ["receipt validation","stock reconciliation"]){
      lines.push(desc+"("+JSON.stringify(group)+",()=>{");
      const end=group==="receipt validation"?Math.ceil(plan.per/2):plan.per;
      for(;index<end;index++){
        const i=index,skip=(plan.scenario==="mixed"&&(i===6||i===17))||(retry&&i===15),
          flaky=retry&&(i===3||i===11),fails=plan.scenario==="failure"&&i===2;
        const {entries,expected:answer}=testCase(f,i,fails);
        const title=variants[(i*5+f)%6]+" — "+regions[f%regions.length]+" ["+sha(JSON.stringify([f,i,entries])).slice(0,10)+"]";
        expected.push({title,ancestors:[outer,group],skip,flaky,fails});
        const invocation=JSON.stringify(title),body="expect(reconcile("+JSON.stringify(entries)+")).toEqual("+JSON.stringify(answer)+");";
        let fn="()=>{"+body+"}";
        if(flaky){
          fn=family==="playwright"?"({},info)=>{expect(info.retry).toBe(1);"+body+"}":
            "()=>{const n=attempts.get("+invocation+")||0;attempts.set("+invocation+",n+1);expect(n).toBe(1);"+body+"}";
        }
        const opts=flaky&&family==="vitest"?", {retry:1}":"";
        lines.push((skip?"test.skip":"test")+"("+invocation+opts+","+fn+");");
      }
      lines.push("});");
    }
    lines.push("});");
    store("inventory-"+f+".test."+ext,lines.join("\n")+"\n");
  }
  const cfg={
    jest:["jest.config.cjs","module.exports={testMatch:['<rootDir>/*.test.cjs'],testEnvironment:'node',cache:false};\n"],
    vitest:["vitest.config.mjs","export default {test:{include:['*.test.mjs'],pool:'forks',maxWorkers:1,minWorkers:1}};\n"],
    playwright:["playwright.config.cjs","module.exports={testDir:'.',testMatch:'*.test.cjs',workers:1,retries:"+(retry?1:0)+",reporter:'json'};\n"]
  };
  const [config,source]=cfg[family];store(config,source);
  assert.equal(expected.length,plan.files*plan.per);
  assert.equal(expected.filter(x=>x.skip).length,plan.skips);
  assert.equal(expected.filter(x=>x.flaky).length,retry?8:0);
  assert.equal(expected.filter(x=>x.fails).length,plan.failed);
  return {config,sources,expected};
}
function validate(source,family,plan,expected){
  const native=JSON.parse(source),total=expected.length;
  const facts={total,skips:plan.skips,failed:plan.failed,expectedFlaky:expected.filter(x=>x.flaky).length};
  if(family==="playwright"){
    const s=native.stats;
    assert.equal(s.expected+s.unexpected+s.flaky+s.skipped,total);
    assert.equal(s.skipped,plan.skips);assert.equal(s.unexpected,plan.failed);
    assert.equal(s.flaky,facts.expectedFlaky);
    const specs=[];
    function visit(suite,parents=[]){const path=[...parents,suite.title];for(const spec of suite.specs??[])specs.push({...spec,observedAncestors:path});for(const child of suite.suites??[])visit(child,path);}
    for(const suite of native.suites)visit(suite);
    assert.equal(specs.length,total);
    const map=new Map(specs.map(x=>[x.title,x]));assert.equal(map.size,total);
    for(const e of expected){
      const spec=map.get(e.title);assert.ok(spec);assert.deepEqual(spec.observedAncestors.slice(-2),e.ancestors);
      assert.equal(spec.tests.length,1);
      const t=spec.tests[0];
      if(e.flaky){assert.equal(t.status,"flaky");assert.deepEqual(t.results.map(r=>r.status),["failed","passed"]);assert.deepEqual(t.results.map(r=>r.retry),[0,1]);}
      else if(e.skip)assert.equal(t.status,"skipped");
      else if(e.fails)assert.equal(t.status,"unexpected");
      else assert.equal(t.status,"expected");
    }
    facts.reportedFlaky=s.flaky;facts.reportedAttempts=specs.reduce((n,s)=>n+s.tests[0].results.length,0);
  }else{
    assert.equal(native.numTotalTests,total);assert.equal(native.numPendingTests,plan.skips);
    assert.equal(native.numFailedTests,plan.failed);assert.equal(native.success,plan.failed===0);
    const tests=native.testResults.flatMap(x=>x.assertionResults);
    assert.equal(tests.length,total);
    const map=new Map(tests.map(x=>[x.title,x]));assert.equal(map.size,total);
    let invocations=0,retryFields=0,priorFailureMessages=0;
    for(const e of expected){
      const t=map.get(e.title);assert.ok(t);
      assert.deepEqual(t.ancestorTitles,e.ancestors);
      if(e.skip)assert.ok(["pending","skipped","disabled"].includes(t.status),"unexpected skipped status "+t.status);
      else assert.equal(t.status,e.fails?"failed":"passed");
      if(Number.isInteger(t.invocations)){
        retryFields++;
        if(e.flaky){assert.equal(t.invocations,2);invocations++;}
      }
      if(e.flaky&&Array.isArray(t.failureMessages)&&t.failureMessages.length)priorFailureMessages++;
    }
    if(family==="jest"&&plan.scenario==="retry-dense")assert.equal(invocations,facts.expectedFlaky);
    facts.exposedInvocationFields=retryFields;facts.exposedFlakyInvocations=invocations;facts.flakyWithFailureMessages=priorFailureMessages;
  }
  return facts;
}

const captures=[],results=[];let errors=0;
try{
  mkdirSync(output,{recursive:true});const cap=join(output,"captures"),views=join(output,"views");
  mkdirSync(cap,{recursive:true});mkdirSync(views,{recursive:true});
  for(const family of families){
    const pkg=JSON.parse(readFileSync(join(runners,"node_modules",packages[family],"package.json"),"utf8"));
    assert.equal(pkg.version,versions[family]);
    for(const plan of plans){
      const id=family+"-"+plan.scenario,root=join(runners,"third",id);
      const base={id,family,scenario:plan.scenario,eligible:plan.eligible};
      try{
        const workload=generate(root,family,plan);
        const argv=family==="jest"?["--runInBand","--json","--silent","--config",workload.config]:
          family==="vitest"?["run","--reporter=json","--config",workload.config]:
          ["test","--reporter=json","--config",workload.config];
        const env={...process.env,CI:"true",NO_COLOR:"1",TZ:"UTC",LC_ALL:"C",PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD:"1"};
        delete env.FORCE_COLOR;
        const result=spawnSync(join(runners,"node_modules",".bin",family),argv,{
          cwd:root,env,stdio:["ignore","pipe","pipe"],timeout:180000,maxBuffer:8*1024*1024});
        if(Buffer.isBuffer(result.stdout))writeFileSync(join(cap,id+".stdout"),result.stdout);
        if(Buffer.isBuffer(result.stderr))writeFileSync(join(cap,id+".stderr"),result.stderr);
        assert.ok(!result.error&&!result.signal,String(result.error??result.signal));
        assert.equal(result.status,plan.failed?1:0,"native exit");
        const source=exact(result.stdout),stderr=exact(result.stderr),facts=validate(source,family,plan,workload.expected);
        const n=tokens(source),e=tokens(stderr),originalSha=sha(result.stdout);
        const receipt={...base,exit:result.status,version:pkg.version,argv,invocations:1,originalSha,
          stderrSha:sha(result.stderr),nativeTokens:n,stderrTokens:e,facts,workload};
        captures.push(receipt);
        const head=result.status===0?heading(source,family):undefined;
        if(head){
          const fields=JSON.parse(head.trimEnd().slice((headingPrefix+family+"; counts from original reporter: ").length));
          const orig=JSON.parse(source);
          for(const [k,v] of Object.entries(fields))assert.equal(v,family==="playwright"?orig.stats[k]:orig[k]);
        }
        const t0=performance.now(),t3=head?encodeTable3(source,tokens):undefined,t3Ms=performance.now()-t0;
        if(t3!==undefined)assert.equal(decodeTable3(t3),source);
        const t4start=performance.now();let t4=t3?encodeTable4(t3,tokens):undefined;
        if(t4!==undefined){assert.equal(expandTable4(t4),t3);assert.equal(decodeTable4(t4),source);if(tokens(head+t4)>=tokens(head+t3)||bytes(head+t4)>=bytes(head+t3))t4=undefined;}
        const t4Ms=performance.now()-t4start;
        const t5start=performance.now(),t5=head?encodeTable5(source,tokens):undefined,t5Ms=performance.now()-t5start;
        if(t5!==undefined)assert.equal(decodeTable5(t5),source);
        for(const [arm,body,elapsedMs] of [["T3",t3,t3Ms],["T4",t4??t3,t3Ms+t4Ms],["T5",t5,t5Ms]]){
          const meta={...base,arm,nativeTokens:n,stderrTokens:e,originalSha,exit:result.status,elapsedMs};
          if(!body||!head){results.push({...meta,state:"PASSTHROUGH",effectiveTokens:n});continue;}
          const view=head+body,c=tokens(view),reduced=c<n&&bytes(view)<result.stdout.length;
          if(reduced)writeFileSync(join(views,id+"-"+arm+".view"),view);
          results.push({...meta,state:reduced?"REDUCED":"NOT_SMALLER",effectiveTokens:reduced?c:n,candidateTokens:c,
            viewSha:sha(view),recoveredSha:originalSha,definitionFallback:arm==="T4"&&t4===undefined});
        }
      }catch(error){errors++;const record=captures.find(x=>x.id===id);if(record){record.state="ERROR";record.error=String(error);}else captures.push({...base,state:"ERROR",error:String(error)});
        for(const arm of arms)if(!results.some(x=>x.id===id&&x.arm===arm))results.push({...base,arm,state:"ERROR",error:String(error)});
      }
    }
  }
  const summary=[];
  for(const arm of arms)for(const family of ["all",...families])for(const scope of ["eligible","retry","global"]){
    const planned=captures.filter(x=>(family==="all"||x.family===family)&&(scope==="global"||(scope==="retry"?x.scenario==="retry-dense":x.eligible)));
    const measured=results.filter(x=>Number.isInteger(x.effectiveTokens)&&x.arm===arm&&(family==="all"||x.family===family)&&(scope==="global"||(scope==="retry"?x.scenario==="retry-dense":x.eligible)));
    const sum=k=>measured.reduce((a,x)=>a+x[k],0),n=sum("nativeTokens"),e=sum("stderrTokens"),c=sum("effectiveTokens");
    summary.push({arm,family,scope,planned:planned.length,measured:measured.length,before:n,after:c,stderr:e,
      reduction:n?100*(1-c/n):null,combinedReduction:n+e?100*(1-(c+e)/(n+e)):null});
  }
  const report={schema:"hugr-lean/dominance/w03-third-holdout/1",candidate:process.env.GITHUB_SHA,scope:"controlled newly designed runner workloads",
    errors,captures,results,summary};
  writeFileSync(join(output,"third-holdout.json"),JSON.stringify(report,null,2)+"\n");
  const md=["# W03 third controlled holdout","","| Arm | Family | Scope | Cases | Native | Effective | Reduction | Combined |",
    "|---|---|---|---:|---:|---:|---:|---:|",
    ...summary.map(x=>"| "+x.arm+" | "+x.family+" | "+x.scope+" | "+x.measured+"/"+x.planned+" | "+x.before+" | "+x.after+" | "+(x.reduction?.toFixed(2)??"n/a")+"% | "+(x.combinedReduction?.toFixed(2)??"n/a")+"% |"),
    "","Errors: "+errors+"; captures: "+captures.length+"; arm observations: "+results.length+"; no native route claim."].join("\n")+"\n";
  console.log(md);if(process.env.GITHUB_STEP_SUMMARY)writeFileSync(process.env.GITHUB_STEP_SUMMARY,md,{flag:"a"});
  if(errors||captures.length!==12||results.length!==36)process.exitCode=1;
}finally{encoder.free();}
