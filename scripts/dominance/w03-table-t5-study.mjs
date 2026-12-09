// Direct table development study: compare immutable raw captures to L2, not a holdout.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {createRequire} from "node:module";
import {mkdirSync,readFileSync,writeFileSync} from "node:fs";
import {join,resolve} from "node:path";
import {parseJson,nonnegativeInteger,scalar} from "../../src/core/structured-json.ts";
import {member} from "../../src/profiles/kubectl-pods-json-model.ts";
import {encodeTable5 as encodeTable,decodeTable5 as decodeTable} from "./w03-table-codec-t5.mjs";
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

const [freshArg,holdoutArg,lexicalArg,outputArg,depsArg]=process.argv.slice(2);
if(!freshArg||!holdoutArg||!lexicalArg||!outputArg||!depsArg)throw Error("usage: <fresh> <holdout> <lexical> <output> <tokenizer>");
const output=resolve(outputArg),require=createRequire(join(resolve(depsArg),"package.json"));
const encoding=require("@dqbd/tiktoken").get_encoding("o200k_base"),tokens=s=>encoding.encode(s,[],[]).length;
const sha=b=>createHash("sha256").update(b).digest("hex");
const decoder=new TextDecoder("utf-8",{fatal:true,ignoreBOM:true});
const exact=b=>{const s=decoder.decode(b);assert.ok(Buffer.from(s).equals(b));return s;};
function controls(){
  const source=JSON.stringify({rows:Array.from({length:40},(_,i)=>({
    ancestorTitles:["repeated suite for exact structural test","nested group"],
    title:"a shared readable name for row "+i,fullName:"repeated suite for exact structural test nested group a shared readable name for row "+i,
    status:i===17?"failed":"passed",time:1796781046000+i,
    decimal:0.125,details:[{count:1,code:"ok",text:"same literal message for all except an actual exception "+(i===17?"different":"common")}],
    message:i%2?"a repeated stack header\n    at /some/repeated/path/to/shared/file.js:10:2\n    at /some/repeated/path/to/other/file.js:11:3\n"+i:"",
    marker:"literal @3 %4 and T5:6 inside a string café 雪 😀"}))},null,2)+"\n";
  const view=encodeTable(source,tokens);
  assert.ok(view,"table control did not reduce");assert.equal(decodeTable(view),source);
  assert.ok(/T[1-9][0-9]*:40\[|Q\(40,/u.test(view),"missing table control");
  assert.ok(view.includes("N("),"missing numeric offset control");
  for(const altered of [view.replace(/[a-f0-9]{64}/u,"0".repeat(64)),view.slice(0,-1),view+"extra\n",
    view.replace(/T([1-9][0-9]*):40\[|Q\(40,/u,m=>m.startsWith("T")?m.replace(":40",":999999"):"Q(999999,"),view.replace("# Body\n","# Body\n@999999")]){
    assert.notEqual(altered,view);assert.equal(decodeTable(altered),undefined);
  }
  const mismatched=source.replace('"fullName": "repeated suite for exact structural test nested group a shared readable name for row 0"','"fullName": "independent title"');
  const v=encodeTable(mismatched,tokens);
  assert.ok(v);assert.equal(decodeTable(v),mismatched);
  const precise=source.replace('"decimal": 0.125','"decimal": 0.125000');
  const v2=encodeTable(precise,tokens);assert.ok(v2);assert.equal(decodeTable(v2),precise);
  assert.equal(encodeTable('{"x":1,"x":2}',tokens),undefined);
  // Dedicated exact lexical controls: canonical sequential suffixes and
  // fixed-point values with a nonzero signed residual.
  const sequenceRows=Array.from({length:60},(_,i)=>'{"name":'+JSON.stringify("a shared long title suffix "+i)+',"duration":0.'+String(234567+i*103).padStart(6,"0")+'00000000000'+String(i%9+1)+',"status":"passed"}');
  const sequenceSource='{"rows":['+sequenceRows.join(",")+']}\n';
  const sv=encodeTable(sequenceSource,tokens);
  assert.ok(sv);assert.equal(decodeTable(sv),sequenceSource);
  assert.ok(sv.includes("I("),"numbered-name control not selected");
  // Directly exercise the F inverse using a hand-built, lexically exact source.
  const legend=sv.split("\n").slice(1,6).join("\n");
  const decSource='[{"duration":0.10000000000000001,"label":"a"},{"duration":0.19999999999999999,"label":"b"},{"duration":0.3,"label":"c"}]\n';
  const dv="# Exact table JSON v4 "+Buffer.byteLength(decSource)+" "+sha(decSource)+" 0 lf 1\n"+legend+
    '\n%1 = [["V","duration"],["V","label"]]\n# Body\n[T1:3[F(1,17,[1,2,3],[1,-1,0]),["a","b","c"]]]\n';
  assert.equal(decodeTable(dv),decSource);
  assert.equal(decodeTable(dv.replace("[1,-1,0]","[1,0,0]")),undefined);
  assert.equal(decodeTable(dv.replace("F(1,17,","F(1,25,")),undefined);
  assert.equal(decodeTable(dv.replace("[1,-1,0]","[1,-1]")),undefined);
  // Independent explicit inverse for all four new grammar constructs.
  const grouped='[[{"name":"a","ok":true},{"status":"b","detail":1}],[],[{"name":"c","ok":true},{"status":"d","detail":1}]]\n';
  const grammar="# Exact table JSON v4 "+Buffer.byteLength(grouped)+" "+sha(grouped)+" 0 lf 1\n"+legend+
    '\n%1 = [["V","name"],["C","ok","true"]]\n%2 = [["V","status"],["C","detail","1"]]\n# Body\n'+
    'Q(3,A([2,0,2],G([0,2],O1[["a","c"]],[1,3],O2[K(["b","d"],"01")])))\n';
  assert.equal(decodeTable(grammar),grouped);
  for(const altered of [grammar.replace("[0,2]","[0,1]"),grammar.replace("[1,3]","[1,1]"),
    grammar.replace("[1,3]","[3]"),grammar.replace("[2,0,2]","[2,0,3]"),
    grammar.replace('"01"','"02"'),grammar.replace("Q(3,","Q(999999,"),grammar.slice(0,-1)])
    assert.equal(decodeTable(altered),undefined);

}
const results=[];let errors=0;
try{
  controls();
  const lex=JSON.parse(readFileSync(join(resolve(lexicalArg),"table-t4-report.json"),"utf8"));
  assert.equal(lex.candidate,"06e813b5bcb16adfd2693f06a064e5d8d7973ef7");assert.equal(lex.errors,0);assert.equal(lex.results.length,27);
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
        const prev=lex.results.find(x=>x.dataset===dataset&&x.id===id);
        assert.ok(prev);assert.equal(prev.originalSha,sha(raw));assert.equal(prev.nativeTokens,n);
        const base={dataset,id,family,scenario,eligible,exit:r.exit,nativeTokens:n,stderrTokens:e,originalSha:sha(raw),
          baselineEffectiveTokens:prev.effectiveTokens};
        const start=performance.now(),head=r.exit===0?heading(source,family):undefined;
        const body=head?encodeTable(source,tokens):undefined;
        const elapsedMs=performance.now()-start;
        if(!body){results.push({...base,state:"PASSTHROUGH",effectiveTokens:n,elapsedMs});continue;}
        const recovered=decodeTable(body);assert.equal(recovered,source);assert.equal(heading(recovered,family),head);
        const facts=JSON.parse(head.trimEnd().slice((headingPrefix+family+"; counts from original reporter: ").length));
        const orig=JSON.parse(source);
        for(const [k,v] of Object.entries(facts))assert.equal(v,family==="playwright"?orig.stats[k]:orig[k]);
        const view=head+body,c=tokens(view),reduced=c<n&&Buffer.byteLength(view)<raw.length;
        if(reduced){
          mkdirSync(join(output,"views"),{recursive:true});writeFileSync(join(output,"views",dataset+"-"+id+".view"),view);
        }
        results.push({...base,state:reduced?"REDUCED":"NOT_SMALLER",effectiveTokens:reduced?c:n,
          candidateTokens:c,viewSha:sha(view),recoveredSha:sha(recovered),elapsedMs});
      }catch(e){errors++;results.push({dataset,id,family,scenario,state:"ERROR",error:String(e)});}
    }
  }
  const summary=[];
  for(const dataset of ["initial","holdout"])for(const family of ["all","jest","vitest","playwright"])for(const scope of ["eligible","retry","global"]){
    const group=results.filter(x=>x.dataset===dataset&&Number.isInteger(x.effectiveTokens)&&(family==="all"||x.family===family)&&
      (scope==="global"||(scope==="retry"?x.scenario==="retry":x.eligible)));
    if(!group.length)continue;
    const sum=k=>group.reduce((a,x)=>a+x[k],0),n=sum("nativeTokens"),c=sum("effectiveTokens"),b=sum("baselineEffectiveTokens"),e=sum("stderrTokens");
    summary.push({dataset,family,scope,cases:group.length,nativeTokens:n,effectiveTokens:c,baselineEffectiveTokens:b,stderrTokens:e,
      reduction:n?100*(1-c/n):null,baselineReduction:n?100*(1-b/n):null,combinedReduction:n+e?100*(1-(c+e)/(n+e)):null});
  }
  mkdirSync(output,{recursive:true});
  const report={schema:"hugr-lean/dominance/w03-table-t5-study/1",candidate:process.env.GITHUB_SHA,scope:"development replay only",errors,results,summary};
  writeFileSync(join(output,"table-t5-report.json"),JSON.stringify(report,null,2)+"\n");
  const md=["# W03 direct T5 table codec","", "| Dataset | Family | Scope | Cases | Native | T4 | T5 | Reduction | Combined |","|---|---|---|---:|---:|---:|---:|---:|---:|",
    ...summary.map(x=>"| "+x.dataset+" | "+x.family+" | "+x.scope+" | "+x.cases+" | "+x.nativeTokens+" | "+x.baselineEffectiveTokens+" | "+x.effectiveTokens+" | "+(x.reduction?.toFixed(2)??"n/a")+"% | "+(x.combinedReduction?.toFixed(2)??"n/a")+"% |"),
    "","Errors: "+errors+"; observations: "+results.length+"; development only."].join("\n")+"\n";
  console.log(md);if(process.env.GITHUB_STEP_SUMMARY)writeFileSync(process.env.GITHUB_STEP_SUMMARY,md,{flag:"a"});
  if(errors||results.length!==27)process.exitCode=1;
}finally{encoding.free();}
