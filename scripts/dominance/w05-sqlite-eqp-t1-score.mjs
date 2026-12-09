// Replay the original 32 captures, including all R3 receipts; never rerun a producer.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {createRequire} from "node:module";
import {readFileSync,writeFileSync,mkdirSync} from "node:fs";
import {join,resolve} from "node:path";
import {decodeRowsR3} from "./w05-r3-sql-rows-codec.mjs";
import {encodeTreeT1,decodeTreeT1} from "./w05-sqlite-eqp-t1-codec.mjs";
const [rootArg,outArg,depsArg]=process.argv.slice(2);
assert.ok(rootArg&&outArg&&depsArg);
const root=resolve(rootArg),cap=join(root,"plan-captures"),prior=join(root,"plan-results"),out=resolve(outArg);
const require=createRequire(join(resolve(depsArg),"package.json")),enc=require("@dqbd/tiktoken").get_encoding("o200k_base");
const count=s=>enc.encode(s,[],[]).length,sha=b=>createHash("sha256").update(b).digest("hex");
const exact=b=>{const s=new TextDecoder("utf-8",{fatal:true,ignoreBOM:true}).decode(b);assert.ok(Buffer.from(s).equals(b));return s;};
const read=(dir,name)=>JSON.parse(readFileSync(join(dir,name),"utf8"));
const cohorts=["lookup","join-report","window-report","recursive-report","union-report","correlated-report","distinct-report","invalid-column"];
const eligible=new Set(cohorts.slice(1,-1)),formats=["json","csv"],kinds=["bytecode","tree"];
const results=[],controls=[];
try{
 mkdirSync(join(out,"views"),{recursive:true});
 const m=read(cap,"captures.json"),old=read(prior,"report.json"),oracle=read(cap,"oracle.json");
 const pinned="619bbc4f38babde9aca682406ec35d147cf5a81e";
 assert.equal(m.candidate,pinned);assert.equal(old.candidate,pinned);
 assert.equal(m.schema,"hugr-lean/dominance/w05-sqlite-plans-captures/1");assert.equal(old.schema,"hugr-lean/dominance/w05-sqlite-plans/1");
 assert.equal(m.cases.length,32);assert.equal(old.results.length,32);
 assert.deepEqual(m.failures,[]);assert.deepEqual(old.errors,[]);assert.deepEqual(old.captureFailures,[]);
 assert.equal(Object.keys(oracle).length,14);
 assert.deepEqual(m.identity,old.identity);
 for(const kind of kinds)for(const format of formats)for(const cohort of cohorts){
  const id=kind+"-"+format+"-"+cohort,base={id,kind,format,cohort,eligible:eligible.has(cohort)};
  try{
   const cases=m.cases.filter(r=>r.id===id),previous=old.results.filter(r=>r.id===id);
   assert.equal(cases.length,1);assert.equal(previous.length,1);
   const r=cases[0],p=previous[0];assert.equal(r.invocations,1);
   assert.equal(r.eligible,base.eligible);assert.equal(p.eligible,base.eligible);
   assert.equal(r.stdout,id+".stdout");assert.equal(r.stderr,id+".stderr");
   const raw=readFileSync(join(cap,r.stdout)),err=readFileSync(join(cap,r.stderr));
   assert.equal(raw.length,r.stdoutBytes);assert.equal(err.length,r.stderrBytes);
   assert.equal(sha(raw),r.stdoutSha);assert.equal(sha(err),r.stderrSha);
   const source=exact(raw),n=count(source),e=count(exact(err));
   assert.equal(p.originalSha,sha(raw));assert.equal(p.stderrSha,sha(err));assert.equal(p.nativeTokens,n);assert.equal(p.stderrTokens,e);assert.equal(p.exit,r.exit);
   const receipt={...base,nativeTokens:n,stderrTokens:e,exit:r.exit,originalSha:sha(raw),stderrSha:sha(err),r3Tokens:p.effectiveTokens};
   let previousView;
   if(p.state==="REDUCED"){
    previousView=exact(readFileSync(join(prior,"views",id+".view")));
    assert.equal(sha(previousView),p.viewSha);assert.equal(count(previousView),p.effectiveTokens);
    assert.equal(decodeRowsR3(previousView),source);
   }else{assert.ok(["NATIVE","NATIVE_CONTROL"].includes(p.state));assert.equal(p.effectiveTokens,n);}
   if(cohort==="invalid-column"){
    assert.ok(r.exit>0&&err.length&&!raw.length);assert.equal(r.state,"NATIVE_CONTROL");assert.equal(p.state,"NATIVE_CONTROL");
    results.push({...receipt,state:"NATIVE_CONTROL",effectiveTokens:n});continue;
   }
   assert.equal(r.exit,0);assert.equal(err.length,0);assert.equal(r.state,"CAPTURED");
   const facts=oracle[kind+"-"+cohort];assert.equal(facts.length,r.rows);assert.equal(sha(JSON.stringify(facts)),r.oracleSha);
   if(!base.eligible){
    assert.equal(p.state,"NATIVE_CONTROL");
    results.push({...receipt,state:"NATIVE_CONTROL",effectiveTokens:n});continue;
   }
   // For bytecode R3 is retained verbatim; T1 is measured only on tree.
   if(kind==="bytecode"){
    results.push({...receipt,state:p.state,effectiveTokens:p.effectiveTokens,rows:r.rows,unchangedR3:true});continue;
   }
   const start=performance.now(),view=encodeTreeT1(source,format,count),elapsedMs=performance.now()-start;
   if(view===undefined){results.push({...receipt,state:"NATIVE",effectiveTokens:n,rows:r.rows,elapsedMs});continue;}
   const recovered=decodeTreeT1(view);assert.equal(recovered,source);assert.ok(Buffer.from(recovered).equals(raw));
   const c=count(view);assert.ok(c<n&&Buffer.byteLength(view)<raw.length);
   writeFileSync(join(out,"views",id+".view"),view);
   results.push({...receipt,state:"REDUCED",effectiveTokens:c,rows:r.rows,elapsedMs,viewSha:sha(view),recoveredSha:sha(recovered)});
  }catch(error){results.push({...base,state:"ERROR",error:String(error)});}
 }
 const check=(name,fn)=>{fn();controls.push(name);};
 const sample=Array.from({length:40},(_,i)=>({id:i+1,parent:i?i:0,notused:0,detail:'SCAN "table", filter '+i+' 雪'}));
 const json="["+sample.map(r=>JSON.stringify(r)).join(",\n")+"]\n";
 const view=encodeTreeT1(json,"json",count);
 check("native JSON layout and ordered rows",()=>{assert.ok(view);assert.equal(decodeTreeT1(view),json);});
 check("deterministic",()=>assert.equal(encodeTreeT1(json,"json",count),view));
 check("variable aux native",()=>assert.equal(encodeTreeT1(json.replace('"notused":0','"notused":1'),"json",count),undefined));
 check("unknown key native",()=>assert.equal(encodeTreeT1(json.replace('"notused":0','"aux":0'),"json",count),undefined));
 check("duplicate id native",()=>assert.equal(encodeTreeT1(json.replace('"id":2,','"id":1,'),"json",count),undefined));
 check("parent cycle native",()=>assert.equal(encodeTreeT1(json.replace('"parent":0,','"parent":1,'),"json",count),undefined));
 check("missing parent native",()=>assert.equal(encodeTreeT1(json.replace('"parent":0,','"parent":999,'),"json",count),undefined));
 check("one row native",()=>assert.equal(encodeTreeT1(JSON.stringify([sample[0]]),"json",count),undefined));
 check("digest rejection",()=>assert.equal(decodeTreeT1(view.replace(/[a-f0-9]{64}/u,"0".repeat(64))),undefined));
 check("truncated",()=>assert.equal(decodeTreeT1(view.slice(0,-1)),undefined));
 check("extra row",()=>assert.equal(decodeTreeT1(view+'41,40,"extra"\n'),undefined));
 check("bad counter",()=>assert.equal(encodeTreeT1(json,"json",()=>NaN),undefined));
 // A large CSV fixture makes header/digest overhead measurable, not a scored workload.
 const csv="id,parent,notused,detail\r\n"+Array.from({length:320},(_,i)=>
   (i+1)+","+i+',0,"SCAN ""x"", filter '+i+'"\r\n').join("");
 check("CSV quote and CRLF exact or native",()=>{
  const v=encodeTreeT1(csv,"csv",count);if(v!==undefined)assert.equal(decodeTreeT1(v),csv);
 });
 check("CSV malformed quote native",()=>assert.equal(encodeTreeT1(csv.replace('""x""','"x"'),"csv",count),undefined));
 const errors=results.filter(r=>r.state==="ERROR"),summary=[];
 for(const kind of ["all",...kinds])for(const format of ["all",...formats])for(const cohort of ["all",...cohorts])for(const scope of ["eligible","global"]){
  const group=results.filter(r=>(kind==="all"||r.kind===kind)&&(format==="all"||r.format===format)&&(cohort==="all"||r.cohort===cohort)&&(scope==="global"||r.eligible));
  if(!group.length)continue;
  const ok=group.filter(r=>r.state!=="ERROR"),sum=k=>ok.reduce((a,r)=>a+r[k],0);
  const e=sum("stderrTokens"),n=sum("nativeTokens")+e,a=sum("r3Tokens")+e,b=sum("effectiveTokens")+e,reduction=n?100*(1-b/n):null;
  summary.push({kind,format,cohort,scope,planned:group.length,measured:ok.length,before:n,r3:a,after:b,reduction,
    disposition:ok.length!==group.length?"INCOMPLETE":scope==="global"?"INFORMATIONAL":reduction===null?"NO_TOKENS":reduction<40?"FAIL_FLOOR":reduction<70?"MINIMUM_ONLY":"TARGET"});
 }
 const report={schema:"hugr-lean/dominance/w05-sqlite-eqp-t1/1",candidate:process.env.GITHUB_SHA,sourceCandidate:pinned,controls,errors,results,summary};
 writeFileSync(join(out,"report.json"),JSON.stringify(report,null,2)+"\n");
 const md=["# W05 SQLite EQP T1 replay (bytecode R3 unchanged)","","| Operation | Format | Cohort | Scope | Cases | Native | R3 | Candidate | Reduction | Disposition |","|---|---|---|---|---:|---:|---:|---:|---:|---|",
 ...summary.filter(r=>r.cohort==="all"||r.scope==="eligible"&&r.kind==="tree"&&r.format==="all").map(r=>"| "+[r.kind,r.format,r.cohort,r.scope,r.measured+"/"+r.planned,r.before,r.r3,r.after,r.reduction===null?"n/a":r.reduction.toFixed(2)+"%",r.disposition].join(" | ")+" |"),
 "","Errors: "+errors.length+"; observations: "+results.length+"; controls: "+controls.length,...errors.map(r=>r.id+" "+r.error),""].join("\n");
 console.log(md);if(process.env.GITHUB_STEP_SUMMARY)writeFileSync(process.env.GITHUB_STEP_SUMMARY,md,{flag:"a"});
 if(errors.length||results.length!==32)process.exitCode=1;
}finally{enc.free();}
