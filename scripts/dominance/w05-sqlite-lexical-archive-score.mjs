// Replay the immutable failed fourth corpus after narrow native-pointer validation.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {createRequire} from "node:module";
import {readFileSync,writeFileSync,mkdirSync} from "node:fs";
import {join,resolve} from "node:path";
import {encodeSqliteBytecode,decodeSqliteBytecode} from "../../dist/profiles/sqlite-bytecode.js";
const [capArg,validationArg,outArg,depsArg]=process.argv.slice(2);assert.ok(capArg&&validationArg&&outArg&&depsArg);
const cap=resolve(capArg),out=resolve(outArg),require=createRequire(join(resolve(depsArg),"package.json"));
const enc=require("@dqbd/tiktoken").get_encoding("o200k_base");
const tokens=s=>enc.encode(s,[],[]).length,bytes=s=>Buffer.byteLength(s,"utf8");
const sha=b=>createHash("sha256").update(b).digest("hex");
const exact=b=>{const s=new TextDecoder("utf-8",{fatal:true,ignoreBOM:true}).decode(b);assert.ok(Buffer.from(s).equals(b));return s;};
const read=name=>JSON.parse(readFileSync(join(cap,name),"utf8"));
function lexicalCost(s){
 let cost=0,prior="",run=0;
 function flush(){if(run){cost+=Math.ceil(run/(prior==="d"?3:prior==="w"?4:2));run=0;}}
 for(const c of s){
  const code=c.codePointAt(0);
  if(code>127){flush();prior="";cost++;continue;}
  const k=code>=48&&code<=57?"d":(code>=65&&code<=90)||(code>=97&&code<=122)||c==="_"?"w":
    c===" "||c==="\t"||c==="\r"||c==="\n"?"s":"p";
  if(k!==prior){flush();prior=k;}run++;
 }
 flush();return cost;
}
const arms=[{id:"exact",count:tokens},{id:"lexical",count:lexicalCost}];
const cohorts=["lookup","range-sort","expression-index","session-join","payment-exists","window-balance","recursive-calendar","compound-report","json-rows","invalid-column"];
const columns=["addr","opcode","p1","p2","p3","p4","p5","comment"];
const results=[],errors=[],controls=[];
const percentile=(a,p)=>a.length?[...a].sort((x,y)=>x-y)[Math.max(0,Math.ceil(a.length*p)-1)]:null;
const fmt=x=>x===null?"n/a":x.toFixed(2);
try{
 mkdirSync(join(out,"views"),{recursive:true});
 const m=read("captures.json"),v=JSON.parse(readFileSync(resolve(validationArg),"utf8"));
 const oracle=v.facts;
 assert.equal(m.schema,"hugr-lean/dominance/w05-sqlite-counter-holdout-captures/1");
 assert.equal(m.candidate,"3e82d54ca5e89d71e5f23e72143820f4db81f138");assert.equal(m.cases.length,20);
 assert.equal(m.identity.binarySha,"09bb641e4957ceb7733bc1f1627a18aa351b88d93f1fd6510cb19067ab17d573");
 assert.deepEqual(m.failures,[{id:"bytecode-csv-json-rows",error:"AssertionError('JSON/CSV plan facts differ')"}]);
 assert.equal(v.schema,"hugr-lean/dominance/w05-sqlite-lexical-archived-validation/1");
 assert.equal(v.sourceCandidate,m.candidate);assert.equal(v.sourceRun,48342232275);
 assert.equal(v.originalManifestSha,sha(readFileSync(join(cap,"captures.json"))));
 assert.deepEqual(v.originalFailure,m.failures);assert.equal(v.disposition,"VALIDATED_WITH_ONE_PROCESS_LOCAL_POINTER_DIFFERENCE");
 assert.equal(v.receipts.length,20);assert.equal(Object.keys(oracle).length,18);assert.equal(v.controls.length,6);
 assert.equal(v.mismatches.length,1);const mismatch=v.mismatches[0];
 assert.equal(mismatch.cohort,"json-rows");assert.equal(mismatch.row,94);assert.equal(mismatch.column,"p4");assert.equal(mismatch.opcode,"VOpen");
 assert.equal(oracle["bytecode-json-json-rows"][94][5],mismatch.json);
 assert.equal(oracle["bytecode-csv-json-rows"][94][5],mismatch.csv);
 for(const format of ["json","csv"])for(const cohort of cohorts){
  const id="bytecode-"+format+"-"+cohort,eligible=cohort!=="lookup"&&cohort!=="invalid-column";
  const base={id,format,cohort,eligible};
  try{
   const found=m.cases.filter(x=>x.id===id);assert.equal(found.length,1);
   const r=found[0];assert.equal(r.eligible,eligible);assert.equal(r.kind,"bytecode");assert.equal(r.invocations,1);
   const verified=v.receipts.filter(x=>x.id===id);assert.equal(verified.length,1);const receipt=verified[0];
   assert.equal(r.stdout,id+".stdout");assert.equal(r.stderr,id+".stderr");
   const raw=readFileSync(join(cap,r.stdout)),err=readFileSync(join(cap,r.stderr));
   assert.equal(raw.length,r.stdoutBytes);assert.equal(err.length,r.stderrBytes);
   assert.equal(sha(raw),r.stdoutSha);assert.equal(sha(err),r.stderrSha);
   assert.equal(receipt.stdoutSha,r.stdoutSha);assert.equal(receipt.stderrSha,r.stderrSha);
   const source=exact(raw),n=tokens(source),e=tokens(exact(err));
   const common={...base,nativeTokens:n,stderrTokens:e,sourceBytes:raw.length,originalSha:sha(raw),stderrSha:sha(err),exit:r.exit,
    sizeClass:raw.length<=4096?"small":raw.length<=32768?"common":"large"};
   if(cohort==="invalid-column"){assert.ok(r.exit>0&&err.length&&!raw.length);assert.equal(r.state,"NATIVE_CONTROL");assert.equal(receipt.state,"NATIVE_CONTROL");}
   else{
    assert.equal(r.exit,0);assert.equal(err.length,0);assert.equal(receipt.state,"VALIDATED_NATIVE");
    assert.deepEqual(receipt.columns,columns);
    const facts=oracle[id];assert.equal(facts.length,receipt.rows);assert.equal(sha(JSON.stringify(facts)),receipt.oracleSha);
    if(id!=="bytecode-csv-json-rows"){
     assert.equal(r.state,"CAPTURED");assert.equal(r.rows,receipt.rows);assert.equal(r.oracleSha,receipt.oracleSha);assert.deepEqual(r.columns,columns);
    }else{assert.equal(r.state,undefined);assert.equal(r.oracleSha,undefined);}
   }
   if(!eligible){
    for(const arm of arms)results.push({...common,arm:arm.id,state:"NATIVE_CONTROL",effectiveTokens:n,timings:[],tokenExpanded:false});
    continue;
   }
   for(const arm of arms){
    const view=encodeSqliteBytecode(source,format,arm.count),timings=[];
    for(let i=0;i<5;i++){
     const start=performance.now(),again=encodeSqliteBytecode(source,format,arm.count);
     timings.push(performance.now()-start);assert.equal(again,view);
    }
    if(view===undefined){results.push({...common,arm:arm.id,state:"NATIVE",effectiveTokens:n,timings,tokenExpanded:false});continue;}
    const recovered=decodeSqliteBytecode(view);assert.equal(recovered,source);assert.ok(Buffer.from(recovered).equals(raw));
    assert.ok(bytes(view)<raw.length);const c=tokens(view);
    writeFileSync(join(out,"views",arm.id+"-"+id+".view"),view);
    results.push({...common,arm:arm.id,state:"REDUCED",effectiveTokens:c,timings,tokenExpanded:c>n,viewSha:sha(view),recoveredSha:sha(recovered)});
   }
  }catch(error){errors.push({...base,error:String(error)});}
 }
 const check=(name,fn)=>{fn();controls.push(name);};
 check("frozen lexical examples",()=>{
  assert.equal(lexicalCost("1234567"),3);assert.equal(lexicalCost("abcd_"),2);
  assert.equal(lexicalCost("A12, xyz"),5);assert.equal(lexicalCost("雪😀"),2);assert.equal(lexicalCost(""),0);
 });
 const csv="addr,opcode,p1,p2,p3,p4,p5,comment\r\n"+Array.from({length:120},(_,i)=>
  i+","+(i%5?"Column":"Next")+","+(i%10)+","+(i+7)+',0,"quoted ""value"", 雪",0,__NULL__\r\n').join("");
 for(const arm of arms){
  check(arm.id+" CRLF exact recovery",()=>{const v=encodeSqliteBytecode(csv,"csv",arm.count);assert.ok(v);assert.equal(decodeSqliteBytecode(v),csv);});
  check(arm.id+" malformed or unsupported native",()=>{
   assert.equal(encodeSqliteBytecode(csv.slice(0,-1),"csv",arm.count),undefined);
   assert.equal(encodeSqliteBytecode(csv.replace("\r\n1,Column,","\r\n9,Column,"),"csv",arm.count),undefined);
   assert.equal(encodeSqliteBytecode(csv,"text",arm.count),undefined);
  });
 }
 const summary=[];
 for(const arm of arms)for(const format of ["all","json","csv"])for(const cohort of ["all",...cohorts])for(const scope of ["eligible","global"]){
  const group=results.filter(r=>r.arm===arm.id&&(format==="all"||r.format===format)&&(cohort==="all"||r.cohort===cohort)&&(scope==="global"||r.eligible));
  if(!group.length)continue;
  const sum=k=>group.reduce((a,r)=>a+r[k],0),e=sum("stderrTokens"),before=sum("nativeTokens")+e,after=sum("effectiveTokens")+e;
  const ref=results.filter(r=>r.arm==="exact"&&(format==="all"||r.format===format)&&(cohort==="all"||r.cohort===cohort)&&(scope==="global"||r.eligible));
  const refAfter=ref.reduce((a,r)=>a+r.effectiveTokens+r.stderrTokens,0);
  summary.push({arm:arm.id,format,cohort,scope,cases:group.length,before,after,referenceAfter:refAfter,
   reduction:before?100*(1-after/before):null,regressionPp:before?100*(after-refAfter)/before:null,
   expanded:group.filter(r=>r.tokenExpanded).length,nativeFallbacks:group.filter(r=>r.eligible&&r.state==="NATIVE").length,
   p95Ms:percentile(group.flatMap(r=>r.timings),.95)});
 }
 const latency=[];
 for(const arm of arms)for(const sizeClass of ["small","common","large"]){
  const group=results.filter(r=>r.arm===arm.id&&r.eligible&&r.sizeClass===sizeClass),samples=group.flatMap(r=>r.timings);
  latency.push({arm:arm.id,sizeClass,cases:group.length,samples:samples.length,p50Ms:percentile(samples,.5),p95Ms:percentile(samples,.95)});
 }
 const groups=summary.filter(r=>r.arm==="lexical"&&r.scope==="eligible"&&r.cohort==="all"&&r.format!=="all");
 const common=latency.find(r=>r.arm==="lexical"&&r.sizeClass==="common");
 const misses=groups.filter(r=>r.reduction<40||r.regressionPp>1||r.expanded>0);
 const latencyDisposition=common.p95Ms===null?"UNMEASURED":common.p95Ms<10?"TARGET":"ABOVE_TARGET";
 const disposition=errors.length||results.length!==40||groups.length!==2?"INCOMPLETE":misses.length?"HOLD":latencyDisposition!=="TARGET"?"HOLD_LATENCY":"INDEPENDENT_COUNTER_CANDIDATE";
 const report={schema:"hugr-lean/dominance/w05-sqlite-counter-holdout-archived/1",candidate:process.env.GITHUB_SHA,sourceCandidate:m.candidate,sourceRun:v.sourceRun,originalFailure:m.failures,validationDisposition:v.disposition,
  scope:"original fourth corpus; narrow cross-process pointer correction; no recapture or native route proof",identity:m.identity,controls,errors,results,summary,latency,disposition,misses,performance:latencyDisposition};
 writeFileSync(join(out,"report.json"),JSON.stringify(report,null,2)+"\n");
 const md=["# W05 independent lexical policy: original archive replay","","| Arm | Format | Cohort | Scope | Cases | Native | Effective | Reduction | Loss vs exact (pp) | Expanded |","|---|---|---|---|---:|---:|---:|---:|---:|---:|",
 ...summary.filter(r=>r.cohort==="all"||r.scope==="eligible"&&r.arm==="lexical").map(r=>"| "+[r.arm,r.format,r.cohort,r.scope,r.cases,r.before,r.after,fmt(r.reduction)+"%",fmt(r.regressionPp),r.expanded].join(" | ")+" |"),
 "","| Counter | Size | Cases | Samples | p50 ms | p95 ms |","|---|---|---:|---:|---:|---:|",
 ...latency.map(r=>"| "+[r.arm,r.sizeClass,r.cases,r.samples,fmt(r.p50Ms),fmt(r.p95Ms)].join(" | ")+" |"),
 "","Disposition: "+disposition+"; common p95 "+fmt(common.p95Ms)+" ms; misses: "+JSON.stringify(misses),
 "Errors: "+errors.length+"; captures: "+m.cases.length+"; evaluations: "+results.length+"; controls: "+controls.length,...errors.map(r=>r.id+" "+r.error),""].join("\n");
 console.log(md);if(process.env.GITHUB_STEP_SUMMARY)writeFileSync(process.env.GITHUB_STEP_SUMMARY,md,{flag:"a"});
 if(errors.length||results.length!==40||controls.length!==5)process.exitCode=1;
}finally{enc.free();}
