// Offline, exact-output selection study. Never rewrite a runner invocation or output file.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {createRequire} from "node:module";
import {readFileSync,writeFileSync,mkdirSync} from "node:fs";
import {join,resolve} from "node:path";
import {spawnSync} from "node:child_process";
import {encodeKubectlJsonV2,decodeKubectlJsonV2} from "../../src/profiles/kubectl-pods-json-v2-codec.ts";
import {parseJson,nonnegativeInteger,scalar} from "../../src/core/structured-json.ts";
import {member,safeJsonText} from "../../src/profiles/kubectl-pods-json-model.ts";

const [outputArg,depsArg,mode,runnerArg]=process.argv.slice(2);
if(!outputArg||!depsArg||!["retained","fresh"].includes(mode))throw Error("usage: <output> <tokenizer-prefix> retained|fresh [runner-prefix]");
const output=resolve(outputArg);
const require=createRequire(join(resolve(depsArg),"package.json"));
const encoder=require("@dqbd/tiktoken").get_encoding("o200k_base");
const count=s=>encoder.encode(s,[],[]).length;
const sha=b=>createHash("sha256").update(b).digest("hex");
const bytes=s=>Buffer.byteLength(s);
const families=["jest","vitest","playwright"];
const versions={jest:"30.2.0",vitest:"3.2.4",playwright:"1.56.1"};
const packageNames={jest:"jest",vitest:"vitest",playwright:"@playwright/test"};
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
const decoder=new TextDecoder("utf-8",{fatal:true,ignoreBOM:true});
function text(b){const s=decoder.decode(b);assert.ok(Buffer.from(s).equals(b));return s;}
const results=[];let failures=0;
function score({family,id,scope,raw,err=Buffer.alloc(0),exit,eligible,expectedSha,details={}}){
  try{
    assert.ok(Buffer.isBuffer(raw)&&Buffer.isBuffer(err));
    if(expectedSha)assert.equal(sha(raw),expectedSha,"original manifest hash drift");
    const source=text(raw),stderr=text(err),n=count(source),e=count(stderr);
    const base={family,id,scope,exit,eligible,originalSha:sha(raw),stderrSha:sha(err),nativeTokens:n,stderrTokens:e,...details};
    let view;
    const start=performance.now();
    if(eligible&&exit===0)view=candidate(source,family);
    const elapsedMs=performance.now()-start;
    if(!view){results.push({...base,state:"PASSTHROUGH",effectiveTokens:n,combinedBefore:n+e,combinedAfter:n+e,elapsedMs});return;}
    verify(source,family,view);
    const c=count(view),accepted=c<n&&bytes(view)<raw.length;
    results.push({...base,state:accepted?"REDUCED":"NOT_SMALLER",candidateTokens:c,effectiveTokens:accepted?c:n,
      combinedBefore:n+e,combinedAfter:(accepted?c:n)+e,elapsedMs,viewSha:sha(view),recoveredSha:sha(raw)});
  }catch(error){failures++;results.push({family,id,scope,state:"ERROR",error:String(error)});}
}
function retained(){
  for(const family of families){
    const dir=resolve("fixtures/profiles",family),manifest=JSON.parse(readFileSync(join(dir,"cases.json"),"utf8"));
    for(const c of manifest.cases){
      const raw=c.file?readFileSync(join(dir,c.file)):Buffer.from(c.output);
      const exit=c.termination?.kind==="exited"?c.termination.code:null;
      const expectedSha=c.sha256??c.provenance?.sha256;
      assert.ok(expectedSha);
      const eligible=exit===0&&["R03-json-projects","R04-api-json","R04-browser-success-json"].includes(c.name);
      score({family,id:c.name,scope:"retained",raw,exit,eligible,expectedSha});
      if(c.name==="R02-json-default-log-snapshot"){
        const a=c.attachments.find(x=>x.file.endsWith("/result.json"));
        assert.ok(a);score({family,id:c.name+"-sidecar",scope:"sidecar",raw:readFileSync(join(dir,a.file)),exit,eligible:exit===0,expectedSha:a.sha256});
      }
    }
  }
}
function generate(root,family,scenario){
  mkdirSync(root,{recursive:true});
  const small=scenario==="small"||scenario==="failure",files=small?1:8,n=small?4:24;
  const sources=[];
  const runner=family==="playwright"?'const {test,expect}=require("@playwright/test");\n':
    family==="vitest"?'import {test,expect,describe} from "vitest";\n':'';
  const extension=family==="vitest"?"mjs":"cjs";
  for(let f=0;f<files;f++){
    const suite=scenario==="varied"?"component "+f+" domain "+["payments","inventory","accounts","dispatch"][f%4]:"shared service contract";
    const lines=[runner];
    if(family==="playwright")lines.push("test.describe("+JSON.stringify(suite)+",()=>{");
    else lines.push("describe("+JSON.stringify(suite)+",()=>{");
    for(let i=0;i<n;i++){
      const skip=!small&&i%11===10;
      const title=(scenario==="varied"?["validates total","checks ordering","retains ownership","normalizes names"][i%4]:"preserves expected application state")+" "+f+"-"+i;
      const expected=scenario==="failure"&&i===1?99:(i+f);
      lines.push((skip?"test.skip":"test")+"("+JSON.stringify(title)+",()=>{expect("+ (i+f)+").toBe("+expected+");});");
    }
    lines.push("});");
    const name="report-"+f+".test."+extension,source=lines.join("\n")+"\n";
    writeFileSync(join(root,name),source);sources.push({name,sha:sha(source)});
  }
  const configs={
    jest:["jest.config.cjs","module.exports={testMatch:['<rootDir>/*.test.cjs'],testEnvironment:'node',cache:false};\n"],
    vitest:["vitest.config.mjs","export default {test:{include:['*.test.mjs'],pool:'forks',maxWorkers:1,minWorkers:1}};\n"],
    playwright:["playwright.config.cjs","module.exports={testDir:'.',testMatch:'*.test.cjs',workers:1,retries:0,reporter:'json'};\n"]
  };
  const [config,contents]=configs[family];writeFileSync(join(root,config),contents);sources.push({name:config,sha:sha(contents)});
  return {config,files,n,sources};
}
function fresh(){
  const runnerPrefix=resolve(runnerArg),root=join(runnerPrefix,"workloads");
  mkdirSync(root,{recursive:true});
  for(const family of families){
    const pkg=JSON.parse(readFileSync(join(runnerPrefix,"node_modules",packageNames[family],"package.json"),"utf8"));
    assert.equal(pkg.version,versions[family]);
    const bin=join(runnerPrefix,"node_modules",".bin",family);
    for(const scenario of ["small","repeated","varied","failure"]){
      const area=join(root,family+"-"+scenario);
      const workload=generate(area,family,scenario);
      const argv=family==="jest"?["--runInBand","--json","--silent","--config",workload.config]:
        family==="vitest"?["run","--reporter=json","--config",workload.config]:
        ["test","--reporter=json","--config",workload.config];
      const env={...process.env,CI:"true",NO_COLOR:"1",TZ:"UTC",LC_ALL:"C",PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD:"1"};
      delete env.FORCE_COLOR;
      const r=spawnSync(bin,argv,{cwd:area,env,timeout:120000,maxBuffer:8*1024*1024,stdio:["ignore","pipe","pipe"]});
      const id=family+"-"+scenario;
      if(r.error||r.signal||r.status!==(scenario==="failure"?1:0)){
        failures++;results.push({family,id,scope:"fresh",state:"ERROR",error:String(r.error??("unexpected exit "+r.status)),stderrTail:r.stderr?.toString("utf8").slice(-1500)});continue;
      }
      const captures=join(output,"captures");mkdirSync(captures,{recursive:true});
      writeFileSync(join(captures,id+".stdout"),r.stdout);writeFileSync(join(captures,id+".stderr"),r.stderr);
      score({family,id,scope:"fresh",raw:r.stdout,err:r.stderr,exit:r.status,eligible:scenario!=="failure",
        details:{scenario,version:pkg.version,argv,workload}});
    }
  }
}
try{
  mkdirSync(output,{recursive:true});
  if(mode==="retained")retained();else fresh();
  const summary=[];
  for(const family of ["all",...families])for(const scope of ["eligible","global"]){
    const group=results.filter(r=>(family==="all"||r.family===family)&&(scope==="global"||r.eligible===true));
    const measured=group.filter(r=>Number.isInteger(r.effectiveTokens));
    const before=measured.reduce((a,r)=>a+r.nativeTokens,0),after=measured.reduce((a,r)=>a+r.effectiveTokens,0);
    const combinedBefore=measured.reduce((a,r)=>a+r.combinedBefore,0),combinedAfter=measured.reduce((a,r)=>a+r.combinedAfter,0);
    summary.push({family,scope,cases:measured.length,planned:group.length,before,after,combinedBefore,combinedAfter,
      reduction:before?100*(1-after/before):null,combinedReduction:combinedBefore?100*(1-combinedAfter/combinedBefore):null});
  }
  const report={schema:"hugr-lean/dominance/w03-report-pilot/1",mode,candidate:process.env.GITHUB_SHA,failures,results,summary};
  writeFileSync(join(output,"report.json"),JSON.stringify(report,null,2)+"\n");
  const md=["# W03 "+mode+" JSON report feasibility","",
    "| Family | Scope | Cases | Native | Effective | Stdout reduction | Combined reduction |",
    "|---|---|---:|---:|---:|---:|---:|",
    ...summary.filter(x=>x.planned).map(x=>"| "+x.family+" | "+x.scope+" | "+x.cases+"/"+x.planned+" | "+x.before+" | "+x.after+" | "+(x.reduction?.toFixed(2)??"n/a")+"% | "+(x.combinedReduction?.toFixed(2)??"n/a")+"% |"),
    "","Errors: "+failures+"; observations: "+results.length+"; no native coverage claims."].join("\n")+"\n";
  console.log(md);if(process.env.GITHUB_STEP_SUMMARY)writeFileSync(process.env.GITHUB_STEP_SUMMARY,md,{flag:"a"});
  if(failures||results.length!==(mode==="retained"?42:12))process.exitCode=1;
}finally{encoder.free();}
