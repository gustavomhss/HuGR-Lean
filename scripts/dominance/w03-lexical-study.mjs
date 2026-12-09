// Development replay. Two immutable capture sets; no producer rerun, no runtime changes.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {createRequire} from "node:module";
import {readFileSync,writeFileSync,mkdirSync} from "node:fs";
import {join,resolve} from "node:path";
import {parseJson,nonnegativeInteger,scalar} from "../../src/core/structured-json.ts";
import {member,safeJsonText} from "../../src/profiles/kubectl-pods-json-model.ts";
import {encodeKubectlJsonV2,decodeKubectlJsonV2} from "../../src/profiles/kubectl-pods-json-v2-codec.ts";
import {encodeSchema,decodeSchema} from "./w03-schema-codec.mjs";
import {encodeLexical,decodeLexical} from "./w03-lexical-codec.mjs";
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

const [freshArg,holdoutArg,schemaArg,outputArg,depsArg]=process.argv.slice(2);
if(!freshArg||!holdoutArg||!schemaArg||!outputArg||!depsArg)throw Error("usage: <fresh> <holdout> <schema> <output> <tokenizer>");
const output=resolve(outputArg);
const require=createRequire(join(resolve(depsArg),"package.json"));
const encoding=require("@dqbd/tiktoken").get_encoding("o200k_base");
const tokens=s=>encoding.encode(s,[],[]).length;
const sha=b=>createHash("sha256").update(b).digest("hex");
const decoder=new TextDecoder("utf-8",{fatal:true,ignoreBOM:true});
function exact(b){const s=decoder.decode(b);assert.ok(Buffer.from(s).equals(b));return s;}
function inner(source,family){
  if(family==="playwright")return candidate(source,family);
  const head=heading(source,family);
  if(!head)return;
  const body=encodeSchema(source,"S2");
  return body?head+body:undefined;
}
function inverse(source,family,view){
  if(family==="playwright"){verify(source,family,view);return source;}
  const at=view.indexOf("# Exact schema JSON v1 ");
  assert.ok(at>0);
  const recovered=decodeSchema(view.slice(at));
  assert.equal(recovered,source);assert.equal(view.slice(0,at),heading(recovered,family));
  return recovered;
}
function controls(){
  const sample=JSON.stringify({cases:Array.from({length:30},(_,i)=>({
    ancestors:["repeated long group title that must remain visible","repeated long suite name"],
    description:"exact first line of the common stack trace\n    at /fixture/path/to/another/shared/module/worker.js:55:1\nindividual "+i,
    title:"a repeated readable prefix for case "+i,marker:"literal ^12 and ~s[escaped marker]",
    value:i+0.125}))});
  const original="# Body\n"+sample+"\n";
  for(const arm of ["L1","L2"]){
    const view=encodeLexical(original,arm,tokens);
    assert.ok(view,arm+" did not reduce control");
    assert.equal(decodeLexical(view),original);
    assert.equal(decodeLexical(view.replace(/[a-f0-9]{64}/u,"0".repeat(64))),undefined);
    assert.equal(decodeLexical(view.slice(0,-1)),undefined);
    assert.equal(decodeLexical(view+"extra\n"),undefined);
    assert.equal(decodeLexical(view.replace("# Body\n","# Body\n^999999")),undefined);
    assert.equal(decodeLexical(view.replace(/(# Exact lexical view v1 L[12] )\d+/u,"$1"+"1")),undefined);
    if(arm==="L2")assert.ok(view.includes("~s["),"fragment control missing");
  }
  // Quoted marker spellings, escaped values and noncanonical JSON lexemes are not rewritten.
  const odd='# Body\n{"string":"literal ^999 ~s[not a reference]","other":"\\u0061","n":0.1250}\n';
  assert.equal(encodeLexical(odd,"L2",tokens),undefined);
}
const results=[];let errors=0;
try{
  controls();
  const fresh=resolve(freshArg),holdout=resolve(holdoutArg),schema=resolve(schemaArg);
  const prior=JSON.parse(readFileSync(join(schema,"schema-report.json"),"utf8"));
  assert.equal(prior.candidate,"93e68760adb68a410aecdeb9d6e4c4654c7b0860");
  assert.equal(prior.errors,0);assert.equal(prior.results.length,24);
  for(const [dataset,dir,reportName,head,expectedCount] of [
    ["initial",fresh,"report.json","e4606525af6050140a20d67eed86a183f53230e4",12],
    ["holdout",holdout,"holdout.json","df47651d785e85e048a502f0ab679095bf011aef",15]
  ]){
    const report=JSON.parse(readFileSync(join(dir,reportName),"utf8"));
    assert.equal(report.candidate,head);assert.equal(report.errors??report.failures,0);assert.equal(report.results.length,expectedCount);
    for(const row of report.results){
      const {id,family,scenario,eligible}=row;
      try{
        const raw=readFileSync(join(dir,"captures",id+".stdout")),err=readFileSync(join(dir,"captures",id+".stderr"));
        assert.equal(sha(raw),row.originalSha);assert.equal(sha(err),row.stderrSha);
        const source=exact(raw),stderr=exact(err),n=tokens(source),e=tokens(stderr);
        assert.equal(n,row.nativeTokens);assert.equal(e,row.stderrTokens);
        const selected=dataset==="initial"&&family!=="playwright"
          ?prior.results.find(x=>x.id===id&&x.arm==="S2"):row;
        assert.ok(selected&&Number.isInteger(selected.effectiveTokens));
        const start=performance.now();
        let base=row.exit===0?inner(source,family):undefined;
        if(base!==undefined){
          inverse(source,family,base);
          if(tokens(base)>=n||Buffer.byteLength(base)>=raw.length)base=undefined;
        }
        const before=base===undefined?n:tokens(base);
        assert.equal(before,selected.effectiveTokens,"selected baseline drift");
        if(base!==undefined){
          assert.equal(sha(base),selected.viewSha,"selected view hash drift");
          if(dataset==="holdout")assert.ok(readFileSync(join(dir,"captures",id+".view")).equals(Buffer.from(base)));
        }
        for(const arm of ["L1","L2"]){
          const encoded=base===undefined?undefined:encodeLexical(base,arm,tokens);
          const receipt={dataset,id,family,scenario,eligible,arm,exit:row.exit,originalSha:sha(raw),stderrSha:sha(err),
            nativeTokens:n,stderrTokens:e,baselineEffectiveTokens:before,baseSha:base===undefined?null:sha(base)};
          if(encoded===undefined){
            results.push({...receipt,state:base===undefined?"PASSTHROUGH":"BASE_FALLBACK",effectiveTokens:before,elapsedMs:performance.now()-start});continue;
          }
          const expanded=decodeLexical(encoded);
          assert.equal(expanded,base);assert.equal(inverse(source,family,expanded),source);
          const c=tokens(encoded);
          assert.ok(c<before&&Buffer.byteLength(encoded)<Buffer.byteLength(base));
          results.push({...receipt,state:"REDUCED",effectiveTokens:c,viewSha:sha(encoded),recoveredSha:sha(raw),
            elapsedMs:performance.now()-start});
          const dirOut=join(output,"views");mkdirSync(dirOut,{recursive:true});
          writeFileSync(join(dirOut,dataset+"-"+id+"-"+arm+".view"),encoded);
        }
      }catch(e){errors++;results.push({dataset,id,family,scenario,state:"ERROR",error:String(e)});}
    }
  }
  const summary=[];
  for(const dataset of ["initial","holdout"])for(const arm of ["L1","L2"])for(const family of ["all","jest","vitest","playwright"])for(const scope of ["eligible","retry","global"]){
    const group=results.filter(x=>x.dataset===dataset&&x.arm===arm&&(family==="all"||x.family===family)&&
      (scope==="global"||(scope==="retry"?x.scenario==="retry":x.eligible)));
    if(!group.length)continue;
    const sum=key=>group.reduce((a,x)=>a+x[key],0);
    const n=sum("nativeTokens"),base=sum("baselineEffectiveTokens"),c=sum("effectiveTokens"),e=sum("stderrTokens");
    summary.push({dataset,arm,family,scope,cases:group.length,nativeTokens:n,baselineEffectiveTokens:base,effectiveTokens:c,stderrTokens:e,
      baselineReduction:n?100*(1-base/n):null,reduction:n?100*(1-c/n):null,combinedReduction:n+e?100*(1-(c+e)/(n+e)):null});
  }
  mkdirSync(output,{recursive:true});
  const report={schema:"hugr-lean/dominance/w03-lexical-study/1",candidate:process.env.GITHUB_SHA,
    scope:"development replay, not independent holdout or native route",errors,results,summary};
  writeFileSync(join(output,"lexical-report.json"),JSON.stringify(report,null,2)+"\n");
  const md=["# W03 lexical dictionary development replay","","| Dataset | Arm | Family | Scope | Cases | Original | Baseline | Effective | Reduction | Combined |","|---|---|---|---|---:|---:|---:|---:|---:|---:|",
    ...summary.map(x=>"| "+x.dataset+" | "+x.arm+" | "+x.family+" | "+x.scope+" | "+x.cases+" | "+x.nativeTokens+" | "+x.baselineEffectiveTokens+" | "+x.effectiveTokens+" | "+(x.reduction?.toFixed(2)??"n/a")+"% | "+(x.combinedReduction?.toFixed(2)??"n/a")+"% |"),
    "","Errors: "+errors+"; observations: "+results.length+"; no product claim."].join("\n")+"\n";
  console.log(md);
  if(process.env.GITHUB_STEP_SUMMARY)writeFileSync(process.env.GITHUB_STEP_SUMMARY,md,{flag:"a"});
  if(errors||results.length!==54)process.exitCode=1;
}finally{encoding.free();}
