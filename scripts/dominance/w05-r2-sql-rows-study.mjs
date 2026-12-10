// Development replay of all original R1 observations; no producer reruns.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {createRequire} from "node:module";
import {readFileSync,writeFileSync,mkdirSync} from "node:fs";
import {join,resolve} from "node:path";
import {encodeRows,decodeRows} from "./w05-sql-rows-codec.mjs";
import {encodeRowsR2,decodeRowsR2} from "./w05-r2-sql-rows-codec.mjs";
const [initialArg,holdoutArg,outArg,depsArg]=process.argv.slice(2);
if(!initialArg||!holdoutArg||!outArg||!depsArg)throw Error("usage: <initial> <holdout> <output> <tokenizer>");
const out=resolve(outArg),require=createRequire(join(resolve(depsArg),"package.json"));
const enc=require("@dqbd/tiktoken").get_encoding("o200k_base");
const tokens=s=>enc.encode(s,[],[]).length,sha=b=>createHash("sha256").update(b).digest("hex"),bytes=s=>Buffer.byteLength(s);
const exact=b=>{const s=new TextDecoder("utf-8",{fatal:true,ignoreBOM:true}).decode(b);assert.ok(Buffer.from(s).equals(b));return s;};
const json=(d,n)=>JSON.parse(readFileSync(join(d,n),"utf8"));
const results=[];let errors=0;
try{
  mkdirSync(join(out,"views"),{recursive:true});
  for(const [dataset,dir,report,head,expected] of [
    ["initial",resolve(initialArg),"r1-report.json","cd1d0b8579b40b532ffa743a1b3c4f4ee33e829b",20],
    ["holdout",resolve(holdoutArg),"holdout-report.json","a4bccd913a545ea9e61973b4c4dda9a68c6dd0dd",28]
  ]){
    const cap=join(dir,"sql-captures"),scores=join(dir,"sql-results"),m=json(cap,"captures.json"),prior=json(scores,report);
    assert.equal(m.candidate,head);assert.equal(prior.candidate,head);
    assert.equal(m.failures.length,0);assert.equal(prior.errors,0);
    assert.equal(m.cases.length,expected);assert.equal(prior.results.length,expected);
    for(const row of m.cases){
      const base={dataset,id:row.id,engine:row.engine,format:row.format,scenario:row.scenario,eligible:row.eligible};
      try{
        const raw=readFileSync(join(cap,row.stdout)),err=readFileSync(join(cap,row.stderr));
        assert.equal(raw.length,row.stdoutBytes);assert.equal(err.length,row.stderrBytes);
        assert.equal(sha(raw),row.stdoutSha);assert.equal(sha(err),row.stderrSha);assert.equal(row.invocations,1);
        const source=exact(raw),n=tokens(source),e=tokens(exact(err));
        const old=prior.results.find(r=>r.id===row.id);assert.ok(old);
        assert.equal(old.originalSha,sha(raw));assert.equal(old.stderrSha,sha(err));
        assert.equal(old.nativeTokens,n);assert.equal(old.stderrTokens,e);
        const receipt={...base,exit:row.exit,nativeTokens:n,stderrTokens:e,sourceBytes:raw.length,
          originalSha:sha(raw),stderrSha:sha(err),r1Tokens:old.effectiveTokens};
        if(row.exit!==0){
          assert.equal(row.state,"NATIVE_CONTROL");assert.ok(err.length>0);assert.equal(old.effectiveTokens,n);
          results.push({...receipt,state:"NATIVE_CONTROL",effectiveTokens:n});continue;
        }
        assert.equal(err.length,0);assert.equal(row.state,"CAPTURED");
        const v1=encodeRows(source,row.format,tokens);
        if(old.state==="REDUCED"){
          assert.ok(v1);const archived=readFileSync(join(scores,"views",row.id+".view"));
          assert.equal(sha(archived),old.viewSha);assert.ok(Buffer.from(v1).equals(archived));
          assert.equal(decodeRows(v1),source);assert.equal(tokens(v1),old.effectiveTokens);
        }else{assert.equal(v1,undefined);assert.equal(old.effectiveTokens,n);}
        const start=performance.now(),view=encodeRowsR2(source,row.format,tokens),elapsedMs=performance.now()-start;
        if(!row.eligible)assert.equal(view,undefined,"native control disposition");
        if(view===undefined){results.push({...receipt,state:"NATIVE",effectiveTokens:n,elapsedMs});continue;}
        const recovered=decodeRowsR2(view);assert.equal(recovered,source);assert.ok(Buffer.from(recovered).equals(raw));
        const c=tokens(view);assert.ok(c<n&&bytes(view)<raw.length);
        writeFileSync(join(out,"views",dataset+"-"+row.id+".view"),view);
        results.push({...receipt,state:"REDUCED",effectiveTokens:c,viewSha:sha(view),recoveredSha:sha(recovered),elapsedMs,
          modes:view.slice(0,-1).split("\n").slice(3).map(l=>JSON.parse(l)[0])});
      }catch(error){errors++;results.push({...base,state:"ERROR",error:String(error)});}
    }
  }
  assert.equal(results.length,48);
  const controls=[],check=(name,fn)=>{fn();controls.push(name);};
  // Non-fixture lexical relations, variable suffix, mixed matching rows,
  // signed exact integers and quoted CSV text. No derived numeric conversion.
  const rows=Array.from({length:80},(_,i)=>{
    const id=sha("independent lexical relation/"+i);
    return '{"id":'+JSON.stringify(id)+',"full":'+JSON.stringify("ref/"+id)+
      ',"partial":'+JSON.stringify(i%4===0?"trace/"+id.slice(5,39)+"/"+i:"other value")+
      ',"tail":'+JSON.stringify("tail/"+id.slice(13,46)+"/"+i)+
      ',"number":'+String((9007199254740999n+BigInt(i*13))*BigInt(i%2?-1:1))+'}';
  });
  const sample="["+rows.join(",\n")+"]\n",view=encodeRowsR2(sample,"json",tokens);
  check("independent-relations",()=>{
    assert.ok(view);assert.equal(decodeRowsR2(view),sample);
    const modes=view.trimEnd().split("\n").slice(3).map(l=>JSON.parse(l)[0]);
    assert.equal(modes[1],"B");assert.equal(modes[2],"B");assert.equal(modes[3],"B");
  });
  function mutate(name,fn){
    check(name,()=>{
      const lines=view.slice(0,-1).split("\n"),at=lines.findIndex(l=>l.startsWith('["B",'));
      assert.ok(at>=3);
      const spec=JSON.parse(lines[at]);fn(spec,at);lines[at]=JSON.stringify(spec);
      const changed=lines.join("\n")+"\n";assert.notEqual(changed,view);
      assert.equal(decodeRowsR2(changed),undefined);
    });
  }
  mutate("forward-reference",(x,at)=>{x[1]=at-3;});
  mutate("invalid-offset",x=>{x[2]=999;});
  mutate("invalid-mask",x=>{x[5]="010";});
  mutate("changed-prefix",x=>{x[4]+="wrong";});
  check("wrong-digest",()=>assert.equal(decodeRowsR2(view.replace(/[a-f0-9]{64}/u,"0".repeat(64))),undefined));
  check("truncated",()=>assert.equal(decodeRowsR2(view.slice(0,-1)),undefined));
  check("extra",()=>assert.equal(decodeRowsR2(view+"extra\n"),undefined));
  check("csv-quoted-signed-precision",()=>{
    const csv="num,note,category\r\n"+Array.from({length:80},(_,i)=>
      String((9007199254740999n+BigInt(i*13))*BigInt(i%2?-1:1))+','+
      (i%2?'"two\r\nlines, ""quoted"""':"")+',common\r\n').join("");
    const v=encodeRowsR2(csv,"csv",tokens);assert.ok(v);assert.equal(decodeRowsR2(v),csv);
  });
  check("lexical-number",()=>{
    const src=sample.replace('"number":9007199254740999','"number":9007199254740999.0');
    const v=encodeRowsR2(src,"json",tokens);assert.ok(v);assert.equal(decodeRowsR2(v),src);
  });
  check("duplicate-key",()=>assert.equal(encodeRowsR2(sample.replace(',"full":',',"id":"duplicate","full":'),"json",tokens),undefined));
  check("bad-csv",()=>assert.equal(encodeRowsR2('a,b\n"unclosed,x\n',"csv",tokens),undefined));
  check("invalid-counter",()=>assert.equal(encodeRowsR2(sample,"json",()=>NaN),undefined));
  check("row-bound",()=>assert.equal(encodeRowsR2("["+Array(513).fill('{"a":1}').join(",")+"]","json",tokens),undefined));
  const summary=[];
  for(const dataset of ["all","initial","holdout"])for(const engine of ["all","sqlite3","duckdb"])for(const format of ["all","json","csv"])for(const scenario of ["all","repeated","varied","grouped","mixed","high-cardinality"])for(const scope of ["eligible","global"]){
    const group=results.filter(x=>(dataset==="all"||x.dataset===dataset)&&(engine==="all"||x.engine===engine)&&(format==="all"||x.format===format)&&(scenario==="all"||x.scenario===scenario)&&(scope==="global"||x.eligible));
    if(!group.length)continue;
    const ok=group.filter(x=>Number.isInteger(x.effectiveTokens)),sum=k=>ok.reduce((a,x)=>a+x[k],0),n=sum("nativeTokens"),a=sum("r1Tokens"),b=sum("effectiveTokens"),e=sum("stderrTokens");
    summary.push({dataset,engine,format,scenario,scope,planned:group.length,measured:ok.length,before:n,r1:a,after:b,stderr:e,
      r1Reduction:n?100*(1-a/n):null,reduction:n?100*(1-b/n):null,combinedReduction:n+e?100*(1-(b+e)/(n+e)):null});
  }
  const report={schema:"hugr-lean/dominance/w05-sql-rows-r2/1",candidate:process.env.GITHUB_SHA,scope:"development replay only; no runtime route",
    errors,controls,results,summary};
  writeFileSync(join(out,"r2-report.json"),JSON.stringify(report,null,2)+"\n");
  const md=["# W05 R2 exact cross-column and integer replay","","| Dataset | Engine | Format | Scenario | Scope | Cases | Native | R1 | R2 | Reduction |",
    "|---|---|---|---|---|---:|---:|---:|---:|---:|",
    ...summary.filter(x=>x.engine==="all"&&(x.scenario==="all"||x.scope==="eligible")).map(x=>"| "+x.dataset+" | "+x.engine+" | "+x.format+" | "+x.scenario+" | "+x.scope+" | "+x.measured+"/"+x.planned+" | "+x.before+" | "+x.r1+" | "+x.after+" | "+(x.reduction?.toFixed(2)??"n/a")+"% |"),
    "","Errors: "+errors+"; observations: "+results.length+"; controls: "+controls.length,
    ...results.filter(x=>x.state==="ERROR").map(x=>x.id+": "+x.error),""].join("\n");
  console.log(md);if(process.env.GITHUB_STEP_SUMMARY)writeFileSync(process.env.GITHUB_STEP_SUMMARY,md,{flag:"a"});
  if(errors||results.length!==48)process.exitCode=1;
}finally{enc.free();}
