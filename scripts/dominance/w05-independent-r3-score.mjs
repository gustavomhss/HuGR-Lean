// Independent R3 holdout: no codec changes, all captured cases remain in the denominator.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {createRequire} from "node:module";
import {readFileSync,writeFileSync,mkdirSync} from "node:fs";
import {join,resolve} from "node:path";
import {encodeRowsR2,decodeRowsR2} from "./w05-r2-sql-rows-codec.mjs";
import {encodeRowsR3,decodeRowsR3} from "./w05-r3-sql-rows-codec.mjs";
const [capArg,outArg,depsArg]=process.argv.slice(2);
assert.ok(capArg&&outArg&&depsArg);
const cap=resolve(capArg),out=resolve(outArg),require=createRequire(join(resolve(depsArg),"package.json"));
const tokenizer=require("@dqbd/tiktoken").get_encoding("o200k_base");
const count=s=>tokenizer.encode(s,[],[]).length;
const sha=b=>createHash("sha256").update(b).digest("hex");
const exact=b=>{const s=new TextDecoder("utf-8",{fatal:true,ignoreBOM:true}).decode(b);assert.ok(Buffer.from(s).equals(b));return s;};
const nrows={categorical:192,linked:176,stride:144,independent:160,tiny:3,empty:0,"over-row-limit":513};
const projection={
 categorical:["currency","category, class","warehouse","unit","enabled","descrição","catalog item","stock","row_id","serial","ticket",'external "id"',"source"],
 linked:["ticket","descrição",'external "id"',"source","serial","catalog item","row_id","category, class","stock","currency"],
 stride:["serial","row_id","stock","warehouse","catalog item","category, class","currency","enabled"],
 default:['external "id"',"descrição","ticket","stock","serial","source","row_id"]
};
const scenarios=[...Object.keys(nrows),"invalid-column"],eligible=new Set(["categorical","linked","stride","independent"]);
const engines=["sqlite3","duckdb"],formats=["json","csv"];
const arms=[["R2",encodeRowsR2,decodeRowsR2],["R3",encodeRowsR3,decodeRowsR3]];
const results=[];
try{
 mkdirSync(join(out,"views"),{recursive:true});
 const m=JSON.parse(readFileSync(join(cap,"captures.json"),"utf8"));
 assert.equal(m.schema,"hugr-lean/dominance/w05-sql-r3-holdout-captures/1");
 assert.equal(m.candidate,process.env.GITHUB_SHA);
 assert.equal(m.recipes.length,2);
 assert.equal(m.cases.length,32);
 for(const engine of engines)for(const format of formats)for(const scenario of scenarios){
  const id=engine+"-"+format+"-"+scenario;
  for(const [arm,encode,decode] of arms){
   const base={id,engine,format,scenario,eligible:eligible.has(scenario),arm};
   try{
    const found=m.cases.filter(x=>x.id===id);assert.equal(found.length,1);
    const row=found[0];assert.equal(row.eligible,base.eligible);assert.equal(row.invocations,1);
    assert.equal(row.stdout,id+".stdout");assert.equal(row.stderr,id+".stderr");
    const raw=readFileSync(join(cap,row.stdout)),err=readFileSync(join(cap,row.stderr));
    assert.equal(raw.length,row.stdoutBytes);assert.equal(err.length,row.stderrBytes);
    assert.equal(sha(raw),row.stdoutSha);assert.equal(sha(err),row.stderrSha);
    const source=exact(raw),stderr=exact(err),n=count(source),e=count(stderr);
    const receipt={...base,exit:row.exit,nativeTokens:n,stderrTokens:e,sourceBytes:raw.length,originalSha:sha(raw),stderrSha:sha(err)};
    if(scenario==="invalid-column"){
     assert.ok(row.exit>0&&err.length>0);assert.equal(row.state,"NATIVE_CONTROL");
     results.push({...receipt,state:"NATIVE_CONTROL",effectiveTokens:n});continue;
    }
    assert.equal(row.exit,0);assert.equal(err.length,0);assert.equal(row.state,"CAPTURED");
    assert.equal(row.oracle.rows,nrows[scenario]);
    assert.deepEqual(row.oracle.columns,row.oracle.emptyOutput?[]:(projection[scenario]??projection.default));
    const begin=performance.now(),view=encode(source,format,count),elapsedMs=performance.now()-begin;
    if(!base.eligible)assert.equal(view,undefined,"preservation control modified");
    if(view===undefined){results.push({...receipt,state:"NATIVE",effectiveTokens:n,elapsedMs});continue;}
    const decoded=decode(view);
    assert.equal(decoded,source);assert.ok(Buffer.from(decoded).equals(raw));
    const tokens=count(view);assert.ok(tokens<n&&Buffer.byteLength(view)<raw.length);
    writeFileSync(join(out,"views",id+"-"+arm+".view"),view);
    results.push({...receipt,state:"REDUCED",effectiveTokens:tokens,viewSha:sha(view),recoveredSha:sha(decoded),elapsedMs});
   }catch(error){results.push({...base,state:"ERROR",error:String(error)});}
  }
 }
 const errors=results.filter(r=>r.state==="ERROR");
 const summary=[];
 for(const [arm] of arms)for(const scenario of ["all",...scenarios])for(const format of ["all",...formats])for(const scope of ["eligible","global"]){
  const group=results.filter(r=>r.arm===arm&&(scenario==="all"||r.scenario===scenario)&&(format==="all"||r.format===format)&&(scope==="global"||r.eligible));
  if(!group.length)continue;
  const ok=group.filter(r=>r.state!=="ERROR");
  const sum=k=>ok.reduce((a,r)=>a+r[k],0),n=sum("nativeTokens")+sum("stderrTokens"),c=sum("effectiveTokens")+sum("stderrTokens");
  const reduction=n?100*(1-c/n):null;
  const disposition=ok.length!==group.length?"INCOMPLETE":scope==="global"?"INFORMATIONAL":reduction===null?"NO_TOKENS":reduction<40?"FAIL_FLOOR":reduction<70?"MINIMUM_ONLY":"TARGET";
  summary.push({arm,scenario,format,scope,planned:group.length,measured:ok.length,before:n,after:c,reduction,disposition});
 }
 const report={schema:"hugr-lean/dominance/w05-sql-r3-holdout/1",candidate:process.env.GITHUB_SHA,errors,captureFailures:m.failures,results,summary};
 writeFileSync(join(out,"r3-holdout-report.json"),JSON.stringify(report,null,2)+"\n");
 const md=["# W05 R3 independent holdout","","| Arm | Cohort | Format | Scope | Cases | Native | Effective | Reduction | Disposition |","|---|---|---|---|---:|---:|---:|---:|---|",...summary.filter(r=>r.scenario==="all"||r.scope==="eligible").map(r=>[r.arm,r.scenario,r.format,r.scope,r.measured+"/"+r.planned,r.before,r.after,r.reduction===null?"n/a":r.reduction.toFixed(2)+"%",r.disposition].join(" | ")).map(s=>"| "+s+" |"),"","Errors: "+errors.length+"; captures: "+m.cases.length+"; capture failures: "+m.failures.length,...errors.map(r=>r.id+" "+r.arm+" "+r.error),""].join("\n");
 console.log(md);if(process.env.GITHUB_STEP_SUMMARY)writeFileSync(process.env.GITHUB_STEP_SUMMARY,md,{flag:"a"});
 if(errors.length||m.failures.length||results.length!==64)process.exitCode=1;
}finally{tokenizer.free();}
