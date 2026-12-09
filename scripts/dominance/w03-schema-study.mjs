// Development replay of the exact 12 archived runner observations; no production route.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { parseJson, nonnegativeInteger, scalar } from "../../src/core/structured-json.ts";
import { member } from "../../src/profiles/kubectl-pods-json-model.ts";
import { encodeSchema, decodeSchema } from "./w03-schema-codec.mjs";

const [artifactArg, outputArg, depsArg]=process.argv.slice(2);
if(!artifactArg||!outputArg||!depsArg)throw Error("usage: <artifact-directory> <output> <tokenizer-prefix>");
const artifact=resolve(artifactArg),output=resolve(outputArg);
const require=createRequire(join(resolve(depsArg),"package.json"));
const encoding=require("@dqbd/tiktoken").get_encoding("o200k_base");
const tokens=s=>encoding.encode(s,[],[]).length;
const sha=b=>createHash("sha256").update(b).digest("hex");
const families=["jest","vitest","playwright"],scenarios=["small","repeated","varied","failure"];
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
function verifyCounts(source,family,scenario){
  const data=JSON.parse(source),large=scenario==="repeated"||scenario==="varied",failed=scenario==="failure";
  const wanted=[large?192:4,large?16:0,failed?1:0];
  if(family==="playwright"){
    const s=data.stats;assert.equal(s.flaky,0);
    assert.deepEqual([s.expected+s.unexpected+s.skipped+s.flaky,s.skipped,s.unexpected],wanted);
  }else{
    assert.equal(data.success,!failed);
    assert.deepEqual([data.numTotalTests,data.numPendingTests,data.numFailedTests],wanted);
  }
}
function controls(){
  const source=JSON.stringify({rows:Array.from({length:20},(_,i)=>({
    ancestorTitles:["suite"],title:"test "+i,fullName:"suite test "+i,
    status:"passed",message:"a repeated constant in the same ordered object schema",duration:i+0.125,
    nested:{raw:"preserve escaped characters \n and quotation marks \""}
  }))},null,2)+"\n";
  for(const arm of ["S1","S2"]){
    const view=encodeSchema(source,arm);
    assert.ok(view);assert.equal(decodeSchema(view),source);
    assert.equal(decodeSchema(view.replace(/([a-f0-9]{64})/u,"0".repeat(64))),undefined);
    assert.equal(decodeSchema(view.slice(0,-1)),undefined);
    assert.equal(decodeSchema(view+"extra\n"),undefined);
    assert.equal(decodeSchema(view.replace("# Body\n","# Body\n%9999[]")),undefined);
    if(arm==="S2")assert.ok(view.includes('["J","fullName"'));
  }
  const mismatched=source.replace('"fullName": "suite test 0"','"fullName": "unrelated"');
  const s2=encodeSchema(mismatched,"S2");
  assert.ok(s2);assert.equal(decodeSchema(s2),mismatched);
  assert.ok(!s2.includes('["J","fullName"'));
  assert.equal(encodeSchema('{"a":1,"a":2}',"S1"),undefined);
  const lexical=source.replace("0.125","0.1250");
  const lexicalView=encodeSchema(lexical,"S2");
  assert.ok(lexicalView);assert.equal(decodeSchema(lexicalView),lexical);
}
const results=[];let errors=0;
try{
  controls();
  const initial=JSON.parse(readFileSync(join(artifact,"report.json"),"utf8"));
  assert.equal(initial.schema,"hugr-lean/dominance/w03-report-pilot/1");
  assert.equal(initial.mode,"fresh");assert.equal(initial.candidate,"e4606525af6050140a20d67eed86a183f53230e4");
  assert.equal(initial.failures,0);assert.equal(initial.results.length,12);
  for(const family of families)for(const scenario of scenarios){
    const id=family+"-"+scenario;
    try{
      const rows=initial.results.filter(x=>x.id===id);
      assert.equal(rows.length,1);const baseline=rows[0];
      const raw=readFileSync(join(artifact,"captures",id+".stdout")),stderrRaw=readFileSync(join(artifact,"captures",id+".stderr"));
      assert.equal(sha(raw),baseline.originalSha);assert.equal(sha(stderrRaw),baseline.stderrSha);
      const decoder=new TextDecoder("utf-8",{fatal:true,ignoreBOM:true});
      const source=decoder.decode(raw),stderr=decoder.decode(stderrRaw);
      assert.ok(Buffer.from(source).equals(raw)&&Buffer.from(stderr).equals(stderrRaw));
      verifyCounts(source,family,scenario);
      const n=tokens(source),e=tokens(stderr);
      assert.equal(n,baseline.nativeTokens);assert.equal(e,baseline.stderrTokens);
      assert.equal(baseline.exit,scenario==="failure"?1:0);
      const eligible=scenario!=="failure";
      for(const arm of ["S1","S2"]){
        const base={id,family,scenario,arm,eligible,nativeTokens:n,stderrTokens:e,originalSha:sha(raw),baselineEffectiveTokens:baseline.effectiveTokens};
        const head=eligible?heading(source,family):undefined;
        const start=performance.now(),body=head?encodeSchema(source,arm):undefined,elapsedMs=performance.now()-start;
        if(!body){results.push({...base,state:"PASSTHROUGH",effectiveTokens:n,elapsedMs});continue;}
        const view=head+body;
        const recovered=decodeSchema(body);
        assert.equal(recovered,source);assert.equal(heading(recovered,family),head);
        const c=tokens(view),smaller=c<n&&Buffer.byteLength(view)<raw.length;
        results.push({...base,state:smaller?"REDUCED":"NOT_SMALLER",candidateTokens:c,effectiveTokens:smaller?c:n,
          elapsedMs,viewSha:sha(view),recoveredSha:sha(recovered)});
      }
    }catch(e){errors++;results.push({id,family,scenario,state:"ERROR",error:String(e)});}
  }
  const summary=[];
  for(const arm of ["S1","S2"])for(const family of ["all",...families])for(const scope of ["eligible","global"]){
    const group=results.filter(x=>x.arm===arm&&(family==="all"||x.family===family)&&(scope==="global"||x.eligible));
    const before=group.reduce((a,x)=>a+x.nativeTokens,0),after=group.reduce((a,x)=>a+x.effectiveTokens,0);
    const stderr=group.reduce((a,x)=>a+x.stderrTokens,0),baseline=group.reduce((a,x)=>a+x.baselineEffectiveTokens,0);
    summary.push({arm,family,scope,cases:group.length,before,after,baseline,stderr,
      reduction:before?100*(1-after/before):null,combinedReduction:before+stderr?100*(1-(after+stderr)/(before+stderr)):null});
  }
  mkdirSync(output,{recursive:true});
  const report={schema:"hugr-lean/dominance/w03-schema-pilot/1",scope:"development replay; not holdout, installed route or product",
    sourceArtifact:16239342786,sourceCandidate:initial.candidate,candidate:process.env.GITHUB_SHA,errors,results,summary};
  writeFileSync(join(output,"schema-report.json"),JSON.stringify(report,null,2)+"\n");
  const md=["# W03 schema factoring development replay","","| Arm | Family | Scope | Cases | Native | Initial effective | Effective | Reduction | Combined |","|---|---|---|---:|---:|---:|---:|---:|---:|",
    ...summary.map(x=>"| "+x.arm+" | "+x.family+" | "+x.scope+" | "+x.cases+" | "+x.before+" | "+x.baseline+" | "+x.after+" | "+(x.reduction?.toFixed(2)??"n/a")+"% | "+(x.combinedReduction?.toFixed(2)??"n/a")+"% |"),
    "","Errors: "+errors+"; candidate observations: "+results.length+"; no production claim."].join("\n")+"\n";
  console.log(md);
  if(process.env.GITHUB_STEP_SUMMARY)writeFileSync(process.env.GITHUB_STEP_SUMMARY,md,{flag:"a"});
  if(errors||results.length!==24)process.exitCode=1;
}finally{encoding.free();}
