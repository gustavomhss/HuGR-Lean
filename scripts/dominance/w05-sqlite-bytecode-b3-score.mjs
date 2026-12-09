// CSV-only B3 development replay. Both old corpora now serve as development data.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {createRequire} from "node:module";
import {readFileSync,writeFileSync,mkdirSync} from "node:fs";
import {join,resolve} from "node:path";
import {decodeRowsR3} from "./w05-r3-sql-rows-codec.mjs";
import {decodeBytecodeB2} from "./w05-sqlite-bytecode-b2-codec.mjs";
import {decodeTreeT1} from "./w05-sqlite-eqp-t1-codec.mjs";
import {encodeBytecodeB3,decodeBytecodeB3} from "./w05-sqlite-bytecode-b3-codec.mjs";
const [initialArg,b2Arg,holdoutArg,outArg,depsArg]=process.argv.slice(2);
assert.ok(initialArg&&b2Arg&&holdoutArg&&outArg&&depsArg);
const initial=resolve(initialArg),b2=resolve(b2Arg),holdout=resolve(holdoutArg),out=resolve(outArg);
const require=createRequire(join(resolve(depsArg),"package.json")),enc=require("@dqbd/tiktoken").get_encoding("o200k_base");
const count=s=>enc.encode(s,[],[]).length,sha=b=>createHash("sha256").update(b).digest("hex");
const exact=b=>{const s=new TextDecoder("utf-8",{fatal:true,ignoreBOM:true}).decode(b);assert.ok(Buffer.from(s).equals(b));return s;};
const read=(dir,name)=>JSON.parse(readFileSync(join(dir,name),"utf8"));
const originalCohorts=["lookup","join-report","window-report","recursive-report","union-report","correlated-report","distinct-report","invalid-column"];
const holdoutCohorts=["lookup","index-or","anti-join","rank-analytics","compound-set","cte-pivot","case-subqueries","invalid-column"];
const datasets=[
 {label:"initial",root:initial,cohorts:originalCohorts,candidate:"619bbc4f38babde9aca682406ec35d147cf5a81e",schema:"w05-sqlite-plans"},
 {label:"holdout",root:holdout,cohorts:holdoutCohorts,candidate:"d2fd29ac190a5c6f8a69ed4b24df050407b47904",schema:"w05-sqlite-plans-holdout"}
];
const results=[],controls=[];
function verifyView(dir,name,receipt,decode,source){
 const view=exact(readFileSync(join(dir,"views",name)));
 assert.equal(sha(view),receipt.viewSha);assert.equal(count(view),receipt.tokens??receipt.effectiveTokens);
 assert.equal(decode(view),source);
}
try{
 mkdirSync(join(out,"views"),{recursive:true});
 const b2report=read(b2,"report.json");
 assert.equal(b2report.candidate,"1eb9aa33b19060c107a8c48ce99c00b3de225c5b");
 assert.deepEqual(b2report.errors,[]);assert.equal(b2report.results.length,32);
 for(const d of datasets){
  const cap=join(d.root,"plan-captures"),prior=join(d.root,"plan-results");
  const m=read(cap,"captures.json"),old=read(prior,"report.json"),oracle=read(cap,"oracle.json");
  assert.equal(m.candidate,d.candidate);assert.equal(old.candidate,d.candidate);
  assert.equal(m.schema,"hugr-lean/dominance/"+d.schema+"-captures/1");assert.equal(old.schema,"hugr-lean/dominance/"+d.schema+"/1");
  assert.equal(m.cases.length,32);assert.equal(old.results.length,32);
  assert.deepEqual(m.failures,[]);assert.deepEqual(old.errors,[]);assert.deepEqual(old.captureFailures,[]);
  assert.deepEqual(m.identity,old.identity);assert.equal(Object.keys(oracle).length,14);
  for(const kind of ["bytecode","tree"])for(const format of ["json","csv"])for(const cohort of d.cohorts){
   const id=kind+"-"+format+"-"+cohort,eligible=cohort!=="lookup"&&cohort!=="invalid-column";
   const base={dataset:d.label,id,kind,format,cohort,eligible};
   try{
    const cs=m.cases.filter(r=>r.id===id),ps=old.results.filter(r=>r.id===id);
    assert.equal(cs.length,1);assert.equal(ps.length,1);
    const r=cs[0],p=ps[0];assert.equal(r.invocations,1);assert.equal(r.eligible,eligible);assert.equal(p.eligible,eligible);
    assert.equal(r.stdout,id+".stdout");assert.equal(r.stderr,id+".stderr");
    const raw=readFileSync(join(cap,r.stdout)),err=readFileSync(join(cap,r.stderr));
    assert.equal(raw.length,r.stdoutBytes);assert.equal(err.length,r.stderrBytes);
    assert.equal(sha(raw),r.stdoutSha);assert.equal(sha(err),r.stderrSha);
    const source=exact(raw),n=count(source),e=count(exact(err));
    for(const x of [p]){assert.equal(x.originalSha,sha(raw));assert.equal(x.stderrSha,sha(err));assert.equal(x.nativeTokens,n);assert.equal(x.stderrTokens,e);assert.equal(x.exit,r.exit);}
    let r3Tokens,b2Tokens;
    if(d.label==="initial"){
     r3Tokens=p.effectiveTokens;
     if(p.state==="REDUCED")verifyView(prior,id+".view",p,decodeRowsR3,source);
     else assert.equal(r3Tokens,n);
     const bs=b2report.results.filter(x=>x.id===id);assert.equal(bs.length,1);
     const q=bs[0];assert.equal(q.originalSha,sha(raw));assert.equal(q.stderrSha,sha(err));assert.equal(q.nativeTokens,n);assert.equal(q.stderrTokens,e);assert.equal(q.exit,r.exit);assert.equal(q.eligible,eligible);assert.equal(q.r3Tokens,r3Tokens);
     b2Tokens=q.effectiveTokens;
     if(kind==="bytecode"&&q.state==="REDUCED")verifyView(b2,id+".view",q,decodeBytecodeB2,source);
     else if(kind==="tree")assert.equal(b2Tokens,r3Tokens);
     else assert.equal(b2Tokens,n);
    }else{
     r3Tokens=p.r3Tokens;b2Tokens=p.effectiveTokens;
     if(eligible){
      assert.equal(p.r3.tokens,r3Tokens);assert.equal(p.candidate.tokens,b2Tokens);
      if(p.r3.state==="REDUCED")verifyView(prior,id+"-r3.view",p.r3,decodeRowsR3,source);else assert.equal(r3Tokens,n);
      if(p.candidate.state==="REDUCED")verifyView(prior,id+(kind==="bytecode"?"-b2.view":"-t1.view"),p.candidate,kind==="bytecode"?decodeBytecodeB2:decodeTreeT1,source);else assert.equal(b2Tokens,n);
     }else{assert.equal(r3Tokens,n);assert.equal(b2Tokens,n);}
    }
    const receipt={...base,exit:r.exit,nativeTokens:n,stderrTokens:e,originalSha:sha(raw),stderrSha:sha(err),r3Tokens,b2Tokens};
    if(cohort==="invalid-column"){
     assert.ok(r.exit>0&&err.length&&!raw.length);assert.equal(r.state,"NATIVE_CONTROL");
     assert.equal(r3Tokens,n);assert.equal(b2Tokens,n);
     results.push({...receipt,state:"NATIVE_CONTROL",effectiveTokens:n});continue;
    }
    assert.equal(r.exit,0);assert.equal(err.length,0);assert.equal(r.state,"CAPTURED");
    const facts=oracle[kind+"-"+cohort];assert.equal(facts.length,r.rows);assert.equal(sha(JSON.stringify(facts)),r.oracleSha);
    if(!eligible){assert.equal(r3Tokens,n);assert.equal(b2Tokens,n);results.push({...receipt,state:"NATIVE_CONTROL",effectiveTokens:n});continue;}
    // No new JSON/tree claim or per-observation winner selection. All prior views verified above.
    if(kind!=="bytecode"||format!=="csv"){results.push({...receipt,state:"UNCHANGED_REFERENCE",effectiveTokens:b2Tokens});continue;}
    const start=performance.now(),view=encodeBytecodeB3(source,format,count),elapsedMs=performance.now()-start;
    if(view===undefined){results.push({...receipt,state:"NATIVE",effectiveTokens:n,elapsedMs});continue;}
    const recovered=decodeBytecodeB3(view);assert.equal(recovered,source);assert.ok(Buffer.from(recovered).equals(raw));
    const c=count(view);assert.ok(c<n&&Buffer.byteLength(view)<raw.length);
    writeFileSync(join(out,"views",d.label+"-"+id+".view"),view);
    results.push({...receipt,state:"REDUCED",effectiveTokens:c,elapsedMs,viewSha:sha(view),recoveredSha:sha(recovered)});
   }catch(error){results.push({...base,state:"ERROR",error:String(error)});}
  }
 }
 const check=(name,fn)=>{fn();controls.push(name);};
 const csv="addr,opcode,p1,p2,p3,p4,p5,comment\r\n"+Array.from({length:240},(_,i)=>
   i+","+(i%5===0?"Column":"Next")+","+((i*7+i%3)%10)+","+(i+7)+',0,"quoted ""value"", 雪",0,__NULL__\r\n').join("");
 const view=encodeBytecodeB3(csv,"csv",count);
 check("CSV exact address and operand recovery",()=>{assert.ok(view);assert.equal(decodeBytecodeB3(view),csv);});
 check("Q and A modes",()=>{assert.ok(view.includes('["Q",'));assert.ok(view.includes('["A",'));});
 check("deterministic",()=>assert.equal(encodeBytecodeB3(csv,"csv",count),view));
 check("JSON out of scope",()=>assert.equal(encodeBytecodeB3('[{"addr":0}]',"json",count),undefined));
 check("address mismatch native",()=>assert.equal(encodeBytecodeB3(csv.replace("\r\n1,Next,","\r\n7,Next,"),"csv",count),undefined));
 check("malformed quote native",()=>assert.equal(encodeBytecodeB3(csv.replace('""value""','"value"'),"csv",count),undefined));
 check("invalid digit stream",()=>assert.equal(decodeBytecodeB3(view.replace(/(\["Q",")([0-9])/u,"$1x")),undefined));
 check("nested address expression",()=>assert.equal(decodeBytecodeB3(view.replace(/\["A",7\]/u,'["A",["A",7]]')),undefined));
 check("wrong offset",()=>assert.equal(decodeBytecodeB3(view.replace(/\["A",7\]/u,'["A",8]')),undefined));
 check("digest rejection",()=>assert.equal(decodeBytecodeB3(view.replace(/[a-f0-9]{64}/u,"0".repeat(64))),undefined));
 check("truncation rejection",()=>assert.equal(decodeBytecodeB3(view.slice(0,-1)),undefined));
 check("bad counter",()=>assert.equal(encodeBytecodeB3(csv,"csv",()=>NaN),undefined));
 const big="addr,opcode,p1,p2,p3,p4,p5,comment\n"+Array.from({length:80},(_,i)=>i+",Column,"+String(9007199254740993n+BigInt(i)*3n)+",0,0,__NULL__,0,__NULL__\n").join("");
 check("BigInt operand exact",()=>{const v=encodeBytecodeB3(big,"csv",count);assert.ok(v);assert.equal(decodeBytecodeB3(v),big);});
 const errors=results.filter(r=>r.state==="ERROR"),summary=[];
 for(const dataset of ["all","initial","holdout"])for(const format of ["csv","json"])for(const scope of ["eligible","global"]){
  const group=results.filter(r=>r.kind==="bytecode"&&r.format===format&&(dataset==="all"||r.dataset===dataset)&&(scope==="global"||r.eligible));
  const ok=group.filter(r=>r.state!=="ERROR"),sum=k=>ok.reduce((a,r)=>a+r[k],0),e=sum("stderrTokens");
  const before=sum("nativeTokens")+e,r3=sum("r3Tokens")+e,b2=sum("b2Tokens")+e,after=sum("effectiveTokens")+e,reduction=before?100*(1-after/before):null;
  summary.push({dataset,format,scope,planned:group.length,measured:ok.length,before,r3,b2,after,reduction,
   disposition:ok.length!==group.length?"INCOMPLETE":format==="json"?"B2_UNCHANGED":scope==="global"?"INFORMATIONAL":reduction===null?"NO_TOKENS":reduction<40?"FAIL_FLOOR":reduction<70?"MINIMUM_ONLY":"TARGET"});
 }
 const report={schema:"hugr-lean/dominance/w05-sqlite-bytecode-b3/1",candidate:process.env.GITHUB_SHA,scope:"CSV development replay; JSON B2 unchanged; tree reference only",controls,errors,results,summary};
 writeFileSync(join(out,"report.json"),JSON.stringify(report,null,2)+"\n");
 const md=["# W05 SQLite bytecode B3 — both frozen corpora","","| Dataset | Format | Scope | Cases | Native | R3 | B2 | Candidate | Reduction | Disposition |","|---|---|---|---:|---:|---:|---:|---:|---:|---|",
 ...summary.map(r=>"| "+[r.dataset,r.format,r.scope,r.measured+"/"+r.planned,r.before,r.r3,r.b2,r.after,r.reduction===null?"n/a":r.reduction.toFixed(2)+"%",r.disposition].join(" | ")+" |"),
 "","Errors: "+errors.length+"; observations: "+results.length+"; controls: "+controls.length,...errors.map(r=>r.dataset+" "+r.id+" "+r.error),""].join("\n");
 console.log(md);if(process.env.GITHUB_STEP_SUMMARY)writeFileSync(process.env.GITHUB_STEP_SUMMARY,md,{flag:"a"});
 if(errors.length||results.length!==64)process.exitCode=1;
}finally{enc.free();}
