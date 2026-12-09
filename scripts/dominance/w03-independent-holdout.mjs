// Independent W03 holdout: frozen candidate fragments copied verbatim from development sources.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {createRequire} from "node:module";
import {mkdirSync,readFileSync,writeFileSync} from "node:fs";
import {resolve,join} from "node:path";
import {spawnSync} from "node:child_process";
import {parseJson,nonnegativeInteger,scalar} from "../../src/core/structured-json.ts";
import {member,safeJsonText} from "../../src/profiles/kubectl-pods-json-model.ts";
import {encodeKubectlJsonV2,decodeKubectlJsonV2} from "../../src/profiles/kubectl-pods-json-v2-codec.ts";
import {encodeSchema,decodeSchema} from "./w03-schema-codec.mjs";
const fields=["numTotalTestSuites","numPassedTestSuites","numFailedTestSuites","numPendingTestSuites","numTotalTests","numPassedTests","numFailedTests","numPendingTests","numTodoTests"];
const pwFields=["expected","unexpected","flaky","skipped"];
const object=x=>x?.kind==="object";
const headerPrefix="# Exact test report study ";
function index(source,family){
  if(!safeJsonText(source))return;
  const root=parseJson(source);
  if(!object(root))return;
  const values={};
  if(family==="playwright"){
    const stats=member(root,"stats");
    if(!object(stats)||member(root,"suites")?.kind!=="array"||member(root,"errors")?.kind!=="array")return;
    for(const key of pwFields){
      const n=nonnegativeInteger(member(stats,key),source);
      if(n===undefined)return;
      values[key]=n;
    }
    if(values.unexpected!==0)return;
  }else{
    if(member(root,"testResults")?.kind!=="array"||scalar(member(root,"success"))!==true)return;
    for(const key of fields){
      const node=member(root,key);
      if(node===undefined)continue;
      const n=nonnegativeInteger(node,source);
      if(n===undefined)return;
      values[key]=n;
    }
    if(!Number.isSafeInteger(values.numTotalTests)||values.numFailedTests!==0)return;
    values.success=true;
  }
  return headerPrefix+family+"; counts from original reporter: "+JSON.stringify(values)+"\n"+
    "Exact body below preserves every original field; @ references and ordinal deltas reconstruct the original JSON.\n";
}
function candidate(source,family){
  const head=index(source,family);
  if(!head)return;
  const enc=encodeKubectlJsonV2(source);
  if(!enc)return;
  return head+enc.data;
}
function verify(source,family,view){
  const offset=view.indexOf("# Exact JSON v2 ");
  assert.ok(offset>0);
  const heading=view.slice(0,offset);
  assert.equal(decodeKubectlJsonV2(view.slice(offset)),source);
  const original=JSON.parse(source);
  const found=JSON.parse(heading.split("\n")[0].slice((headerPrefix+family+"; counts from original reporter: ").length));
  const expected={};
  if(family==="playwright"){
    for(const key of pwFields)expected[key]=original.stats[key];
  }else{
    for(const key of fields)if(Object.hasOwn(original,key))expected[key]=original[key];
    expected.success=original.success;
  }
  assert.deepEqual(found,expected);
  assert.equal(heading,index(source,family));
}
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
if(!outputArg||!tokenArg||!runnersArg)throw Error("usage: <output> <tokenizer-prefix> <runner-prefix>");
const output=resolve(outputArg),runners=resolve(runnersArg);
const require=createRequire(join(resolve(tokenArg),"package.json"));
const encoder=require("@dqbd/tiktoken").get_encoding("o200k_base");
const tokens=s=>encoder.encode(s,[],[]).length;
const sha=b=>createHash("sha256").update(b).digest("hex");
const decoder=new TextDecoder("utf-8",{fatal:true,ignoreBOM:true});
const exact=b=>{const s=decoder.decode(b);assert.ok(Buffer.from(s).equals(b));return s;};
const families=["jest","vitest","playwright"];
const packages={jest:"jest",vitest:"vitest",playwright:"@playwright/test"};
const versions={jest:"30.2.0",vitest:"3.2.4",playwright:"1.56.1"};
const plans=[
  {scenario:"compact",files:1,groups:1,per:3,skips:0,failed:0,eligible:false},
  {scenario:"nested",files:6,groups:3,per:10,skips:18,failed:0,eligible:true},
  {scenario:"parameterized",files:4,groups:3,per:8,skips:12,failed:0,eligible:true},
  {scenario:"retry",files:3,groups:1,per:12,skips:3,failed:0,eligible:true},
  {scenario:"failure",files:1,groups:1,per:4,skips:0,failed:1,eligible:false},
];
const domains=["finance","fulfillment","catalog","billing","identity","reporting"];
const strings=["Δ ποσό","雪の記録","café correto","ação concluída","order \"quoted\"","résumé"];
function generate(root,family,plan){
  mkdirSync(root,{recursive:true});
  const sources=[],expected=[];
  const store=(name,source)=>{writeFileSync(join(root,name),source);sources.push({name,sha:sha(source)});};
  const retry=plan.scenario==="retry";
  const extension=family==="vitest"?"mjs":"cjs";
  const desc=family==="playwright"?"test.describe":"describe";
  for(let f=0;f<plan.files;f++){
    const lines=[family==="playwright"?'const {test,expect}=require("@playwright/test");':
      family==="vitest"?'import {test,expect,describe} from "vitest";':""];
    if(retry&&family==="jest")lines.push("jest.retryTimes(1,{logErrorsBeforeRetry:true});");
    if(retry&&family!=="playwright")lines.push("let attempts=0;");
    const outer="contract "+domains[f%domains.length]+" "+f;
    lines.push(desc+"("+JSON.stringify(outer)+",()=>{");
    for(let g=0;g<plan.groups;g++){
      const inner="scenario "+strings[(f+g)%strings.length]+" "+g;
      lines.push(desc+"("+JSON.stringify(inner)+",()=>{");
      for(let i=0;i<plan.per;i++){
        const skip=["nested","parameterized","retry"].includes(plan.scenario)&&i===plan.per-1;
        const flaky=retry&&i===2;
        const fails=plan.scenario==="failure"&&i===1;
        const title=["conserva o identificador","verifica cardinalidade","retains the exact value","valida a ordem"][i%4]+" "+strings[(f+g+i)%strings.length]+" "+f+"."+g+"."+i;
        expected.push({title,ancestors:[outer,inner],skip,flaky,fails});
        const n=f*100+g*10+i;
        const actual={id:n,items:[n,n+1],label:strings[(i+g)%strings.length],active:i%2===0};
        const desired={...actual,id:fails?n+1:n};
        const body="expect("+JSON.stringify(actual)+").toEqual("+JSON.stringify(desired)+");";
        let fn="()=>{"+body+"}";
        if(flaky)fn=family==="playwright"?"({},info)=>{expect(info.retry).toBe(1);"+body+"}":
          "()=>{expect(attempts++).toBe(1);"+body+"}";
        const opts=flaky&&family==="vitest"?", {retry:1}":"";
        lines.push((skip?"test.skip":"test")+"("+JSON.stringify(title)+opts+","+fn+");");
      }
      lines.push("});");
    }
    lines.push("});");
    store("holdout-"+f+".test."+extension,lines.join("\n")+"\n");
  }
  const cfg={
    jest:["jest.config.cjs","module.exports={testMatch:['<rootDir>/*.test.cjs'],testEnvironment:'node',cache:false};\n"],
    vitest:["vitest.config.mjs","export default {test:{include:['*.test.mjs'],pool:'forks',maxWorkers:1,minWorkers:1}};\n"],
    playwright:["playwright.config.cjs","module.exports={testDir:'.',testMatch:'*.test.cjs',workers:1,retries:"+(retry?1:0)+",reporter:'json'};\n"]
  };
  const [config,source]=cfg[family];store(config,source);
  assert.equal(expected.length,plan.files*plan.groups*plan.per);
  assert.equal(expected.filter(x=>x.skip).length,plan.skips);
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
    function visit(suite){for(const spec of suite.specs??[])specs.push(spec);for(const child of suite.suites??[])visit(child);}
    for(const suite of native.suites)visit(suite);
    assert.equal(specs.length,total);
    const map=new Map(specs.map(x=>[x.title,x]));assert.equal(map.size,total);
    for(const e of expected){
      const spec=map.get(e.title);assert.ok(spec);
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
    if(family==="jest"&&plan.scenario==="retry")assert.equal(invocations,facts.expectedFlaky);
    facts.exposedInvocationFields=retryFields;facts.exposedFlakyInvocations=invocations;facts.flakyWithFailureMessages=priorFailureMessages;
  }
  return facts;
}
const results=[];let errors=0;
try{
  // Check the copied heading/verification functions literally against frozen source files.
  const initial=readFileSync("scripts/dominance/w03-test-report-pilot.mjs","utf8");
  const schema=readFileSync("scripts/dominance/w03-schema-study.mjs","utf8");
  const self=readFileSync(new URL(import.meta.url),"utf8");
  const initialPart=initial.slice(initial.indexOf("const fields="),initial.indexOf("const decoder="));
  const schemaPart=schema.slice(schema.indexOf("const headingPrefix="),schema.indexOf("function verifyCounts("));
  assert.ok(self.includes(initialPart+schemaPart),"candidate functions differ from frozen sources");
  mkdirSync(output,{recursive:true});
  const cap=join(output,"captures");mkdirSync(cap,{recursive:true});
  for(const family of families){
    const pkg=JSON.parse(readFileSync(join(runners,"node_modules",packages[family],"package.json"),"utf8"));
    assert.equal(pkg.version,versions[family]);
    for(const plan of plans){
      const id=family+"-"+plan.scenario,root=join(runners,"holdout",id);
      const base={id,family,scenario:plan.scenario,eligible:plan.eligible,arm:family==="playwright"?"initial":"S2"};
      try{
        const workload=generate(root,family,plan);
        const argv=family==="jest"?["--runInBand","--json","--silent","--config",workload.config]:
          family==="vitest"?["run","--reporter=json","--config",workload.config]:
          ["test","--reporter=json","--config",workload.config];
        const env={...process.env,CI:"true",NO_COLOR:"1",TZ:"UTC",LC_ALL:"C",PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD:"1"};
        delete env.FORCE_COLOR;
        const binary=join(runners,"node_modules",".bin",family);
        const result=spawnSync(binary,argv,{cwd:root,env,stdio:["ignore","pipe","pipe"],timeout:120000,maxBuffer:8*1024*1024});
        if(Buffer.isBuffer(result.stdout))writeFileSync(join(cap,id+".stdout"),result.stdout);
        if(Buffer.isBuffer(result.stderr))writeFileSync(join(cap,id+".stderr"),result.stderr);
        assert.ok(!result.error&&!result.signal, String(result.error??result.signal));
        assert.equal(result.status,plan.failed?1:0,"native exit");
        const source=exact(result.stdout),stderr=exact(result.stderr);
        const facts=validate(source,family,plan,workload.expected);
        const n=tokens(source),e=tokens(stderr),originalSha=sha(result.stdout),stderrSha=sha(result.stderr);
        const receipt={...base,version:pkg.version,argv,invocations:1,exit:result.status,originalSha,stderrSha,
          nativeTokens:n,stderrTokens:e,facts,workload};
        let view,body;
        const start=performance.now();
        // Compact is measured but explicitly excluded from eligible cohort; failure never transforms.
        if(plan.failed===0){
          if(family==="playwright")view=candidate(source,family);
          else {
            const head=heading(source,family);
            if(head){body=encodeSchema(source,"S2");if(body)view=head+body;}
          }
        }
        const elapsedMs=performance.now()-start;
        if(view===undefined){
          results.push({...receipt,state:"PASSTHROUGH",effectiveTokens:n,elapsedMs});continue;
        }
        if(family==="playwright")verify(source,family,view);
        else{
          const restored=decodeSchema(body);
          assert.equal(restored,source);assert.equal(view.slice(0,view.length-body.length),heading(restored,family));
          const original=JSON.parse(source);
          const countFields=JSON.parse(view.split("\n")[0].slice((headingPrefix+family+"; counts from original reporter: ").length));
          for(const [key,value] of Object.entries(countFields))assert.equal(value,original[key]);
        }
        const c=tokens(view),reduced=c<n&&Buffer.byteLength(view)<result.stdout.length;
        if(reduced)writeFileSync(join(cap,id+".view"),view);
        results.push({...receipt,state:reduced?"REDUCED":"NOT_SMALLER",candidateTokens:c,effectiveTokens:reduced?c:n,
          elapsedMs,viewSha:sha(view),recoveredSha:originalSha});
      }catch(error){errors++;results.push({...base,state:"ERROR",error:String(error)});}
    }
  }
  const summary=[];
  for(const family of ["all",...families])for(const scope of ["eligible","global"]){
    const group=results.filter(x=>(family==="all"||x.family===family)&&(scope==="global"||x.eligible));
    const measured=group.filter(x=>Number.isInteger(x.effectiveTokens));
    const before=measured.reduce((a,x)=>a+x.nativeTokens,0),after=measured.reduce((a,x)=>a+x.effectiveTokens,0);
    const stderr=measured.reduce((a,x)=>a+x.stderrTokens,0);
    summary.push({family,scope,planned:group.length,measured:measured.length,before,after,stderr,
      reduction:before?100*(1-after/before):null,combinedReduction:before+stderr?100*(1-(after+stderr)/(before+stderr)):null});
  }
  const report={schema:"hugr-lean/dominance/w03-independent-holdout/1",scope:"new controlled runner workloads, not production or installed route",
    candidate:process.env.GITHUB_SHA,errors,results,summary};
  writeFileSync(join(output,"holdout.json"),JSON.stringify(report,null,2)+"\n");
  const md=["# W03 independent holdout","","| Family | Scope | Cases | Original | Effective | Reduction | Combined |","|---|---|---:|---:|---:|---:|---:|",
    ...summary.map(x=>"| "+x.family+" | "+x.scope+" | "+x.measured+"/"+x.planned+" | "+x.before+" | "+x.after+" | "+(x.reduction?.toFixed(2)??"n/a")+"% | "+(x.combinedReduction?.toFixed(2)??"n/a")+"% |"),
    "","Errors: "+errors+"; intended observations: 15; no native route claim."].join("\n")+"\n";
  console.log(md);
  if(process.env.GITHUB_STEP_SUMMARY)writeFileSync(process.env.GITHUB_STEP_SUMMARY,md,{flag:"a"});
  if(errors||results.length!==15)process.exitCode=1;
}finally{encoder.free();}
