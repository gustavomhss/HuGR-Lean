// Independent holdout of frozen codecs. Compare R3 and B2 (bytecode) / T1 (tree).
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {createRequire} from "node:module";
import {readFileSync,writeFileSync,mkdirSync} from "node:fs";
import {join,resolve} from "node:path";
import {encodeRowsR3,decodeRowsR3} from "./w05-r3-sql-rows-codec.mjs";
import {encodeBytecodeB2,decodeBytecodeB2} from "./w05-sqlite-bytecode-b2-codec.mjs";
import {encodeTreeT1,decodeTreeT1} from "./w05-sqlite-eqp-t1-codec.mjs";
const [cArg,oArg,dArg]=process.argv.slice(2);assert.ok(cArg&&oArg&&dArg);
const cap=resolve(cArg),out=resolve(oArg),require=createRequire(join(resolve(dArg),"package.json"));
const enc=require("@dqbd/tiktoken").get_encoding("o200k_base");
const count=s=>enc.encode(s,[],[]).length,sha=b=>createHash("sha256").update(b).digest("hex");
const exact=b=>{const s=new TextDecoder("utf-8",{fatal:true,ignoreBOM:true}).decode(b);assert.ok(Buffer.from(s).equals(b));return s;};
const cohorts=["lookup","index-or","anti-join","rank-analytics","compound-set","cte-pivot","case-subqueries","invalid-column"];
const kinds=["bytecode","tree"],formats=["json","csv"],eligible=new Set(cohorts.slice(1,-1));
const columns={bytecode:["addr","opcode","p1","p2","p3","p4","p5","comment"],tree:["id","parent","notused","detail"]};
const results=[];
try{
 mkdirSync(join(out,"views"),{recursive:true});
 const m=JSON.parse(readFileSync(join(cap,"captures.json"),"utf8"));
 const oracle=JSON.parse(readFileSync(join(cap,"oracle.json"),"utf8"));
 assert.equal(m.schema,"hugr-lean/dominance/w05-sqlite-plans-holdout-captures/1");
 assert.equal(m.candidate,process.env.GITHUB_SHA);
 assert.equal(m.identity.binarySha,"09bb641e4957ceb7733bc1f1627a18aa351b88d93f1fd6510cb19067ab17d573");
 for(const kind of kinds)for(const format of formats)for(const cohort of cohorts){
  const id=kind+"-"+format+"-"+cohort,base={id,kind,format,cohort,eligible:eligible.has(cohort)};
  try{
   const found=m.cases.filter(r=>r.id===id);assert.equal(found.length,1);
   const r=found[0];assert.equal(r.invocations,1);assert.equal(r.eligible,base.eligible);
   assert.equal(r.stdout,id+".stdout");assert.equal(r.stderr,id+".stderr");
   const raw=readFileSync(join(cap,r.stdout)),err=readFileSync(join(cap,r.stderr));
   assert.equal(raw.length,r.stdoutBytes);assert.equal(err.length,r.stderrBytes);
   assert.equal(sha(raw),r.stdoutSha);assert.equal(sha(err),r.stderrSha);
   const source=exact(raw),e=count(exact(err)),n=count(source);
   const receipt={...base,exit:r.exit,nativeTokens:n,stderrTokens:e,originalSha:sha(raw),stderrSha:sha(err),sourceBytes:raw.length};
   if(cohort==="invalid-column"){
    assert.ok(r.exit>0&&err.length>0&&!raw.length);assert.equal(r.state,"NATIVE_CONTROL");
    results.push({...receipt,state:"NATIVE_CONTROL",r3Tokens:n,effectiveTokens:n});continue;
   }
   assert.equal(r.exit,0);assert.equal(err.length,0);assert.equal(r.state,"CAPTURED");
   assert.deepEqual(r.columns,columns[kind]);
   const facts=oracle[kind+"-"+cohort];assert.equal(facts.length,r.rows);
   assert.equal(sha(JSON.stringify(facts)),r.oracleSha);
   if(!base.eligible){
    // Predeclared small lookup remains native; no post-hoc reclassification.
    results.push({...receipt,rows:r.rows,state:"NATIVE_CONTROL",r3Tokens:n,effectiveTokens:n});continue;
   }
   function arm(label,encode,decode){
    const start=performance.now(),view=encode(source,format,count),elapsedMs=performance.now()-start;
    if(view===undefined)return {state:"NATIVE",tokens:n,elapsedMs};
    const recovered=decode(view);assert.equal(recovered,source);assert.ok(Buffer.from(recovered).equals(raw));
    const c=count(view);assert.ok(c<n&&Buffer.byteLength(view)<raw.length);
    writeFileSync(join(out,"views",id+"-"+label+".view"),view);
    return {state:"REDUCED",tokens:c,elapsedMs,viewSha:sha(view),recoveredSha:sha(recovered)};
   }
   const r3=arm("r3",encodeRowsR3,decodeRowsR3);
   const candidate=kind==="bytecode"?arm("b2",encodeBytecodeB2,decodeBytecodeB2):arm("t1",encodeTreeT1,decodeTreeT1);
   results.push({...receipt,rows:r.rows,state:candidate.state,r3Tokens:r3.tokens,effectiveTokens:candidate.tokens,r3,candidate});

  }catch(error){results.push({...base,state:"ERROR",error:String(error)});}
 }
 const errors=results.filter(r=>r.state==="ERROR");
 const summary=[];
 for(const kind of ["all",...kinds])for(const format of ["all",...formats])for(const cohort of ["all",...cohorts])for(const scope of ["eligible","global"]){
  const group=results.filter(r=>(kind==="all"||r.kind===kind)&&(format==="all"||r.format===format)&&(cohort==="all"||r.cohort===cohort)&&(scope==="global"||r.eligible));
  if(!group.length)continue;
  const ok=group.filter(r=>r.state!=="ERROR"),sum=k=>ok.reduce((a,r)=>a+r[k],0);
  const before=sum("nativeTokens")+sum("stderrTokens"),after=sum("effectiveTokens")+sum("stderrTokens"),r3=sum("r3Tokens")+sum("stderrTokens");
  const reduction=before?100*(1-after/before):null;
  summary.push({kind,format,cohort,scope,planned:group.length,measured:ok.length,before,r3,after,reduction,
   disposition:ok.length!==group.length?"INCOMPLETE":scope==="global"?"INFORMATIONAL":reduction===null?"NO_TOKENS":reduction<40?"FAIL_FLOOR":reduction<70?"MINIMUM_ONLY":"TARGET"});
 }
 const report={schema:"hugr-lean/dominance/w05-sqlite-plans-holdout/1",scope:"independent controlled local native CLI captures; frozen R3 versus B2/T1; not installed Lean route",candidate:process.env.GITHUB_SHA,identity:m.identity,errors,captureFailures:m.failures,results,summary};
 writeFileSync(join(out,"report.json"),JSON.stringify(report,null,2)+"\n");
 const md=["# W05 independent SQLite plan holdout: R3 vs B2/T1","","| Operation | Format | Cohort | Scope | Cases | Native | R3 | Candidate | Reduction | Disposition |","|---|---|---|---|---:|---:|---:|---:|---:|---|",
 ...summary.filter(r=>r.cohort==="all"||r.scope==="eligible"&&r.kind!=="all"&&r.format==="all").map(r=>"| "+[r.kind,r.format,r.cohort,r.scope,r.measured+"/"+r.planned,r.before,r.r3,r.after,r.reduction===null?"n/a":r.reduction.toFixed(2)+"%",r.disposition].join(" | ")+" |"),
 "","Errors: "+errors.length+"; captures: "+m.cases.length+"; capture failures: "+m.failures.length,...errors.map(r=>r.id+" "+r.error),""].join("\n");
 console.log(md);if(process.env.GITHUB_STEP_SUMMARY)writeFileSync(process.env.GITHUB_STEP_SUMMARY,md,{flag:"a"});
 if(errors.length||m.failures.length||m.cases.length!==32||Object.keys(oracle).length!==14||results.length!==32)process.exitCode=1;
}finally{enc.free();}
