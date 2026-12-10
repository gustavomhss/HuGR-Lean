// Exact parity of consolidated candidate against immutable archives; no producer reruns.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {createRequire} from "node:module";
import {readFileSync,writeFileSync,mkdirSync} from "node:fs";
import {join,resolve} from "node:path";
import {encodeBytecodeB2,decodeBytecodeB2} from "./w05-sqlite-bytecode-b2-codec.mjs";
import {encodeBytecodeB3,decodeBytecodeB3} from "./w05-sqlite-bytecode-b3-codec.mjs";
import {encodeSqliteBytecodeCandidate,decodeSqliteBytecodeCandidate} from "./w05-sqlite-bytecode-candidate-codec.mjs";
import {encodeSqliteBytecode,decodeSqliteBytecode} from "../../dist/profiles/sqlite-bytecode.js";
const [firstArg,b2Arg,secondArg,b3Arg,thirdArg,outArg,depsArg]=process.argv.slice(2);
assert.ok(firstArg&&b2Arg&&secondArg&&b3Arg&&thirdArg&&outArg&&depsArg);
const [first,b2,second,b3,third,out]=[firstArg,b2Arg,secondArg,b3Arg,thirdArg,outArg].map(resolveOne);
function resolveOne(s){return resolve(s);}
const require=createRequire(join(resolve(depsArg),"package.json")),enc=require("@dqbd/tiktoken").get_encoding("o200k_base");
const count=s=>enc.encode(s,[],[]).length,sha=b=>createHash("sha256").update(b).digest("hex");
const exact=b=>{const s=new TextDecoder("utf-8",{fatal:true,ignoreBOM:true}).decode(b);assert.ok(Buffer.from(s).equals(b));return s;};
const read=(dir,name)=>JSON.parse(readFileSync(join(dir,name),"utf8"));
const datasets=[
 {label:"initial",root:first,head:"619bbc4f38babde9aca682406ec35d147cf5a81e",schema:"w05-sqlite-plans",captureCount:32,cohorts:["lookup","join-report","window-report","recursive-report","union-report","correlated-report","distinct-report","invalid-column"]},
 {label:"holdout",root:second,head:"d2fd29ac190a5c6f8a69ed4b24df050407b47904",schema:"w05-sqlite-plans-holdout",captureCount:32,cohorts:["lookup","index-or","anti-join","rank-analytics","compound-set","cte-pivot","case-subqueries","invalid-column"]},
 {label:"third",root:third,head:"2dadc23b956806e680ccd5d77f61b96213e91d4c",schema:"w05-sqlite-b3-holdout",captureCount:20,cohorts:["lookup","range","loan-join","rollup","membership","window-history","recursive-catalog","set-difference","json-aggregate","invalid-column"]}
];
const results=[],controls=[];
function unique(rows,pred){const a=rows.filter(pred);assert.equal(a.length,1);return a[0];}
function verifyReceipt(r,raw,err,n,e,eligible,exit){
 assert.equal(r.originalSha,sha(raw));assert.equal(r.stderrSha,sha(err));
 assert.equal(r.nativeTokens,n);assert.equal(r.stderrTokens,e);assert.equal(r.eligible,eligible);assert.equal(r.exit,exit);
}
try{
 mkdirSync(join(out,"views"),{recursive:true});
 const b2report=read(b2,"report.json"),b3report=read(b3,"report.json");
 assert.equal(b2report.candidate,"1eb9aa33b19060c107a8c48ce99c00b3de225c5b");assert.deepEqual(b2report.errors,[]);assert.equal(b2report.results.length,32);
 assert.equal(b3report.candidate,"10a7b78c4551d3efc125e8d157859367a824a5e2");assert.deepEqual(b3report.errors,[]);assert.equal(b3report.results.length,64);
 for(const d of datasets){
  const cap=join(d.root,"plan-captures"),prior=join(d.root,"plan-results");
  const m=read(cap,"captures.json"),p=read(prior,"report.json"),oracle=read(cap,"oracle.json");
  assert.equal(m.candidate,d.head);assert.equal(p.candidate,d.head);assert.equal(m.schema,"hugr-lean/dominance/"+d.schema+"-captures/1");
  assert.equal(p.schema,"hugr-lean/dominance/"+d.schema+"/1");assert.equal(m.cases.length,d.captureCount);assert.equal(p.results.length,d.captureCount);
  assert.deepEqual(m.failures,[]);assert.deepEqual(p.errors,[]);assert.deepEqual(p.captureFailures,[]);assert.deepEqual(m.identity,p.identity);
  assert.equal(m.identity.binarySha,"09bb641e4957ceb7733bc1f1627a18aa351b88d93f1fd6510cb19067ab17d573");
  for(const format of ["json","csv"])for(const cohort of d.cohorts){
   const id="bytecode-"+format+"-"+cohort,eligible=cohort!=="lookup"&&cohort!=="invalid-column";
   const base={dataset:d.label,id,format,cohort,eligible};
   try{
    const r=unique(m.cases,x=>x.id===id),o=unique(p.results,x=>x.id===id);
    assert.equal(r.invocations,1);assert.equal(r.eligible,eligible);
    assert.equal(r.stdout,id+".stdout");assert.equal(r.stderr,id+".stderr");
    const raw=readFileSync(join(cap,r.stdout)),err=readFileSync(join(cap,r.stderr));
    assert.equal(raw.length,r.stdoutBytes);assert.equal(err.length,r.stderrBytes);assert.equal(sha(raw),r.stdoutSha);assert.equal(sha(err),r.stderrSha);
    const source=exact(raw),n=count(source),e=count(exact(err));
    verifyReceipt(o,raw,err,n,e,eligible,r.exit);
    let receipt,viewPath,tokens;
    if(d.label==="third"){
     receipt=o.candidate??o;tokens=o.effectiveTokens;
     viewPath=join(prior,"views",id+(format==="csv"?"-b3.view":"-b2.view"));
    }else if(format==="csv"){
     receipt=unique(b3report.results,x=>x.dataset===d.label&&x.id===id);
     verifyReceipt(receipt,raw,err,n,e,eligible,r.exit);tokens=receipt.effectiveTokens;
     viewPath=join(b3,"views",d.label+"-"+id+".view");
    }else if(d.label==="initial"){
     receipt=unique(b2report.results,x=>x.id===id);verifyReceipt(receipt,raw,err,n,e,eligible,r.exit);
     tokens=receipt.effectiveTokens;viewPath=join(b2,"views",id+".view");
    }else{
     receipt=o.candidate??o;tokens=o.effectiveTokens;viewPath=join(prior,"views",id+"-b2.view");
    }
    const record={...base,nativeTokens:n,stderrTokens:e,originalSha:sha(raw),stderrSha:sha(err),exit:r.exit,referenceTokens:tokens};
    if(cohort==="invalid-column"){
     assert.ok(r.exit>0&&err.length&&!raw.length);assert.equal(r.state,"NATIVE_CONTROL");
     assert.equal(receipt.state,"NATIVE_CONTROL");assert.equal(tokens,n);
     results.push({...record,state:"NATIVE_CONTROL",effectiveTokens:n});continue;
    }
    assert.equal(r.exit,0);assert.equal(err.length,0);assert.equal(r.state,"CAPTURED");
    assert.deepEqual(r.columns,["addr","opcode","p1","p2","p3","p4","p5","comment"]);
    const facts=oracle["bytecode-"+cohort];assert.equal(facts.length,r.rows);assert.equal(sha(JSON.stringify(facts)),r.oracleSha);
    if(!eligible){assert.equal(receipt.state,"NATIVE_CONTROL");assert.equal(tokens,n);results.push({...record,state:"NATIVE_CONTROL",effectiveTokens:n});continue;}
    const donorEncode=format==="csv"?encodeBytecodeB3:encodeBytecodeB2,donorDecode=format==="csv"?decodeBytecodeB3:decodeBytecodeB2;
    const oldView=receipt.state==="REDUCED"?exact(readFileSync(viewPath)):undefined;
    if(oldView!==undefined){
     assert.equal(sha(oldView),receipt.viewSha);assert.equal(count(oldView),tokens);assert.equal(donorDecode(oldView),source);
    }else{assert.equal(receipt.state,"NATIVE");assert.equal(tokens,n);}
    assert.equal(donorEncode(source,format,count),oldView,"frozen donor parity");
    assert.equal(encodeSqliteBytecodeCandidate(source,format,count),oldView,"consolidated frozen parity");
    const start=performance.now(),view=encodeSqliteBytecode(source,format,count),elapsedMs=performance.now()-start;
    assert.equal(view,oldView,"compiled profile visible bytes differ");
    if(view===undefined){results.push({...record,state:"NATIVE",effectiveTokens:n,elapsedMs});continue;}
    assert.equal(decodeSqliteBytecodeCandidate(view),source);
    const recovered=decodeSqliteBytecode(view);
    assert.equal(recovered,source);assert.ok(Buffer.from(recovered).equals(raw));assert.equal(count(view),tokens);
    writeFileSync(join(out,"views",d.label+"-"+id+".view"),view);
    results.push({...record,state:"REDUCED",effectiveTokens:tokens,elapsedMs,viewSha:sha(view),recoveredSha:sha(recovered)});
   }catch(error){results.push({...base,state:"ERROR",error:String(error)});}
  }
 }
 const check=(name,fn)=>{fn();controls.push(name);};
 const json="["+Array.from({length:160},(_,i)=>JSON.stringify({addr:i,opcode:i%5?"Column":"Next",p1:i%10,p2:i+7,p3:0,p4:null,p5:0,comment:null})).join(",\n")+"]\n";
 const csv="addr,opcode,p1,p2,p3,p4,p5,comment\r\n"+Array.from({length:160},(_,i)=>i+","+(i%5?"Column":"Next")+","+(i%10)+","+(i+7)+",0,__NULL__,0,__NULL__\r\n").join("");
 const j=encodeSqliteBytecode(json,"json",count),c=encodeSqliteBytecode(csv,"csv",count);
 check("synthetic JSON parity",()=>{assert.ok(j);assert.equal(j,encodeBytecodeB2(json,"json",count));assert.equal(decodeSqliteBytecode(j),json);});
 check("synthetic CSV parity",()=>{assert.ok(c);assert.equal(c,encodeBytecodeB3(csv,"csv",count));assert.equal(decodeSqliteBytecode(c),csv);});
 check("unsupported format",()=>assert.equal(encodeSqliteBytecode(csv,"text",count),undefined));
 check("format mismatch",()=>assert.equal(encodeSqliteBytecode(csv,"json",count),undefined));
 check("bad counter",()=>assert.equal(encodeSqliteBytecode(json,"json",()=>NaN),undefined));
 check("cross-version header",()=>assert.equal(decodeSqliteBytecode(j.replace("bytecode B2","bytecode B3")),undefined));
 check("CSV B2 is historical only",()=>{const v=encodeBytecodeB2(csv,"csv",count);assert.ok(v);assert.equal(decodeSqliteBytecode(v),undefined);});
 check("digest rejection",()=>assert.equal(decodeSqliteBytecode(c.replace(/[a-f0-9]{64}/u,"0".repeat(64))),undefined));
 check("truncation rejection",()=>assert.equal(decodeSqliteBytecode(j.slice(0,-1)),undefined));
 const errors=results.filter(r=>r.state==="ERROR"),summary=[];
 for(const dataset of ["all","initial","holdout","third"])for(const format of ["json","csv","all"])for(const scope of ["eligible","global"]){
  const group=results.filter(r=>(dataset==="all"||dataset===r.dataset)&&(format==="all"||format===r.format)&&(scope==="global"||r.eligible));
  const ok=group.filter(r=>r.state!=="ERROR"),sum=k=>ok.reduce((a,r)=>a+r[k],0),e=sum("stderrTokens");
  const before=sum("nativeTokens")+e,reference=sum("referenceTokens")+e,after=sum("effectiveTokens")+e;
  assert.equal(after,reference);summary.push({dataset,format,scope,planned:group.length,measured:ok.length,before,reference,after,reduction:before?100*(1-after/before):null});
 }
 const report={schema:"hugr-lean/dominance/w05-sqlite-bytecode-profile/1",candidate:process.env.GITHUB_SHA,scope:"compiled internal pure profile parity; no native admission",controls,errors,results,summary};
 writeFileSync(join(out,"report.json"),JSON.stringify(report,null,2)+"\n");
 const md=["# W05 compiled internal SQLite bytecode profile parity","","| Dataset | Format | Scope | Cases | Native | Frozen | Compiled | Reduction |","|---|---|---|---:|---:|---:|---:|---:|",
 ...summary.map(r=>"| "+[r.dataset,r.format,r.scope,r.measured+"/"+r.planned,r.before,r.reference,r.after,r.reduction===null?"n/a":r.reduction.toFixed(2)+"%"].join(" | ")+" |"),
 "","Errors: "+errors.length+"; observations: "+results.length+"; controls: "+controls.length,...errors.map(r=>r.dataset+" "+r.id+" "+r.error),""].join("\n");
 console.log(md);if(process.env.GITHUB_STEP_SUMMARY)writeFileSync(process.env.GITHUB_STEP_SUMMARY,md,{flag:"a"});
 if(errors.length||results.length!==52)process.exitCode=1;
}finally{enc.free();}
