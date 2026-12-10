// Development-only selection policy study. No runtime tokenizer dependency or route registration.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { encodeSqliteBytecode, decodeSqliteBytecode } from "../../dist/profiles/sqlite-bytecode.js";

const [firstArg,secondArg,thirdArg,profileArg,outArg,depsArg]=process.argv.slice(2);
assert.ok(firstArg&&secondArg&&thirdArg&&profileArg&&outArg&&depsArg);
const [first,second,third,profile,out,deps]=[firstArg,secondArg,thirdArg,profileArg,outArg,depsArg].map(s=>resolve(s));
const require=createRequire(join(deps,"package.json")),enc=require("@dqbd/tiktoken").get_encoding("o200k_base");
const tokens=s=>enc.encode(s,[],[]).length,bytes=s=>Buffer.byteLength(s,"utf8");
const sha=b=>createHash("sha256").update(b).digest("hex");
const exact=b=>{const s=new TextDecoder("utf-8",{fatal:true,ignoreBOM:true}).decode(b);assert.ok(Buffer.from(s).equals(b));return s;};
const read=(dir,name)=>JSON.parse(readFileSync(join(dir,name),"utf8"));
const byteCost=s=>bytes(s);
// Fixed linear lexical cost, not a tokenizer or token-count guarantee.
// ASCII digits: groups of three; ASCII letters/underscore: groups of four;
// ASCII whitespace and punctuation: groups of two within their own class;
// every non-ASCII Unicode code point: one unit. Reset at each class transition.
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
const arms=[{id:"exact",count:tokens},{id:"bytes",count:byteCost},{id:"lexical",count:lexicalCost}];
const datasets=[
 {id:"initial",root:first,head:"619bbc4f38babde9aca682406ec35d147cf5a81e",schema:"w05-sqlite-plans",cases:32,bytecode:16},
 {id:"holdout",root:second,head:"d2fd29ac190a5c6f8a69ed4b24df050407b47904",schema:"w05-sqlite-plans-holdout",cases:32,bytecode:16},
 {id:"third",root:third,head:"2dadc23b956806e680ccd5d77f61b96213e91d4c",schema:"w05-sqlite-b3-holdout",cases:20,bytecode:20}
];
const results=[],controls=[],errors=[];
const unique=(a,p)=>{const v=a.filter(p);assert.equal(v.length,1);return v[0];};
const percentile=(a,p)=>a.length?[...a].sort((x,y)=>x-y)[Math.max(0,Math.ceil(a.length*p)-1)]:null;
const fmt=x=>x===null?"n/a":x.toFixed(2);
try{
 mkdirSync(join(out,"views"),{recursive:true});
 const reference=read(profile,"report.json");
 assert.equal(reference.candidate,"719c483436f28968cde81c31f4ba74e88a749f32");
 assert.equal(reference.schema,"hugr-lean/dominance/w05-sqlite-bytecode-profile/1");
 assert.equal(reference.results.length,52);assert.deepEqual(reference.errors,[]);
 for(const d of datasets){
  const cap=join(d.root,"plan-captures"),m=read(cap,"captures.json"),oracle=read(cap,"oracle.json");
  assert.equal(m.candidate,d.head);assert.equal(m.schema,"hugr-lean/dominance/"+d.schema+"-captures/1");
  assert.equal(m.cases.length,d.cases);assert.deepEqual(m.failures,[]);
  assert.equal(m.identity.binarySha,"09bb641e4957ceb7733bc1f1627a18aa351b88d93f1fd6510cb19067ab17d573");
  const cases=m.cases.filter(r=>r.kind==="bytecode");assert.equal(cases.length,d.bytecode);
  assert.equal(new Set(cases.map(r=>r.id)).size,d.bytecode);
  for(const r of cases){
   const base={dataset:d.id,id:r.id,format:r.format,cohort:r.cohort,eligible:r.eligible};
   try{
    assert.ok(["json","csv"].includes(r.format));assert.equal(r.id,"bytecode-"+r.format+"-"+r.cohort);
    assert.equal(r.eligible,r.cohort!=="lookup"&&r.cohort!=="invalid-column");assert.equal(r.invocations,1);
    assert.equal(r.stdout,r.id+".stdout");assert.equal(r.stderr,r.id+".stderr");
    const raw=readFileSync(join(cap,r.stdout)),err=readFileSync(join(cap,r.stderr));
    assert.equal(raw.length,r.stdoutBytes);assert.equal(err.length,r.stderrBytes);
    assert.equal(sha(raw),r.stdoutSha);assert.equal(sha(err),r.stderrSha);
    const source=exact(raw),native=tokens(source),stderr=tokens(exact(err));
    const old=unique(reference.results,x=>x.dataset===d.id&&x.id===r.id);
    assert.equal(old.originalSha,sha(raw));assert.equal(old.stderrSha,sha(err));assert.equal(old.nativeTokens,native);
    assert.equal(old.stderrTokens,stderr);assert.equal(old.exit,r.exit);assert.equal(old.eligible,r.eligible);
    const common={...base,sourceBytes:raw.length,nativeTokens:native,stderrTokens:stderr,originalSha:sha(raw),stderrSha:sha(err),exit:r.exit,
      sizeClass:raw.length<=4096?"small":raw.length<=32768?"common":"large"};
    if(r.cohort==="invalid-column"){assert.ok(r.exit>0&&err.length&&!raw.length);assert.equal(r.state,"NATIVE_CONTROL");}
    else{
     assert.equal(r.exit,0);assert.equal(err.length,0);assert.equal(r.state,"CAPTURED");
     assert.deepEqual(r.columns,["addr","opcode","p1","p2","p3","p4","p5","comment"]);
     const facts=oracle["bytecode-"+r.cohort];assert.equal(facts.length,r.rows);assert.equal(sha(JSON.stringify(facts)),r.oracleSha);
    }
    if(!r.eligible){
     assert.equal(old.state,"NATIVE_CONTROL");assert.equal(old.effectiveTokens,native);
     for(const arm of arms)results.push({...common,arm:arm.id,state:"NATIVE_CONTROL",effectiveTokens:native,effectiveBytes:raw.length,timings:[]});
     continue;
    }
    let archived;
    if(old.state==="REDUCED"){
     archived=exact(readFileSync(join(profile,"views",d.id+"-"+r.id+".view")));
     assert.equal(sha(archived),old.viewSha);assert.equal(tokens(archived),old.effectiveTokens);assert.equal(decodeSqliteBytecode(archived),source);
    }else{assert.equal(old.state,"NATIVE");assert.equal(old.effectiveTokens,native);}
    // Each arm is independent. Warm up once, then time five complete encode calls
    // (including exact inverse inside the codec). No tokenizer calls in proxy timings.
    for(const arm of arms){
     const view=encodeSqliteBytecode(source,r.format,arm.count);
     if(arm.id==="exact")assert.equal(view,archived,"exact oracle changed");
     const timings=[];
     for(let i=0;i<5;i++){
      const start=performance.now(),again=encodeSqliteBytecode(source,r.format,arm.count);
      timings.push(performance.now()-start);assert.equal(again,view,"non-deterministic view");
     }
     if(view===undefined){
      results.push({...common,arm:arm.id,state:"NATIVE",effectiveTokens:native,effectiveBytes:raw.length,timings,referenceTokens:old.effectiveTokens});continue;
     }
     const recovered=decodeSqliteBytecode(view);
     assert.equal(recovered,source);assert.ok(Buffer.from(recovered).equals(raw));assert.ok(bytes(view)<raw.length);
     // Retain token expansion as a failure, never replace it in the metric with native output.
     const effective=tokens(view);
     writeFileSync(join(out,"views",arm.id+"-"+d.id+"-"+r.id+".view"),view);
     results.push({...common,arm:arm.id,state:"REDUCED",effectiveTokens:effective,effectiveBytes:bytes(view),
       referenceTokens:old.effectiveTokens,tokenExpanded:effective>native,timings,viewSha:sha(view),recoveredSha:sha(recovered)});
    }
   }catch(e){errors.push({...base,error:String(e)});}
  }
 }
 const check=(name,fn)=>{fn();controls.push(name);};
 check("lexical counter fixed examples",()=>{
  assert.equal(lexicalCost("1234567"),3);assert.equal(lexicalCost("abcd_"),2);
  assert.equal(lexicalCost("A12, xyz"),5);assert.equal(lexicalCost("雪😀"),2);
  assert.equal(lexicalCost(""),0);
 });
 const csv="addr,opcode,p1,p2,p3,p4,p5,comment\r\n"+Array.from({length:120},(_,i)=>i+","+(i%5?"Column":"Next")+","+(i%10)+","+(i+7)+",0,__NULL__,0,__NULL__\r\n").join("");
 for(const arm of arms){
  check(arm.id+" exact CRLF inverse",()=>{const v=encodeSqliteBytecode(csv,"csv",arm.count);assert.ok(v);assert.equal(decodeSqliteBytecode(v),csv);});
  check(arm.id+" invalid/truncated stays native",()=>{
   assert.equal(encodeSqliteBytecode(csv.slice(0,-1),"csv",arm.count),undefined);
   assert.equal(encodeSqliteBytecode(csv.replace("\r\n1,Column,","\r\n9,Column,"),"csv",arm.count),undefined);
   assert.equal(encodeSqliteBytecode(csv,"text",arm.count),undefined);
  });
 }
 const summary=[];
 for(const arm of arms)for(const dataset of ["all",...datasets.map(d=>d.id)])for(const format of ["json","csv","all"])for(const scope of ["eligible","global"]){
  const group=results.filter(r=>r.arm===arm.id&&(dataset==="all"||r.dataset===dataset)&&(format==="all"||r.format===format)&&(scope==="global"||r.eligible));
  const sum=k=>group.reduce((a,r)=>a+r[k],0),e=sum("stderrTokens"),before=sum("nativeTokens")+e,after=sum("effectiveTokens")+e;
  const eligibleGroup=group.filter(r=>r.eligible),referenceAfter=eligibleGroup.reduce((a,r)=>a+r.referenceTokens,0)+group.filter(r=>!r.eligible).reduce((a,r)=>a+r.nativeTokens,0)+e;
  summary.push({arm:arm.id,dataset,format,scope,cases:group.length,native:before,after,referenceAfter,reduction:before?100*(1-after/before):null,
    regressionPp:before?100*(after-referenceAfter)/before:null,expanded:group.filter(r=>r.tokenExpanded).length,nativeFallbacks:eligibleGroup.filter(r=>r.state==="NATIVE").length,
    p50Ms:percentile(group.flatMap(r=>r.timings),.5),p95Ms:percentile(group.flatMap(r=>r.timings),.95)});
 }
 const latency=[];
 for(const arm of arms)for(const sizeClass of ["small","common","large"]){
  const group=results.filter(r=>r.arm===arm.id&&r.eligible&&r.sizeClass===sizeClass),samples=group.flatMap(r=>r.timings);
  latency.push({arm:arm.id,sizeClass,cases:group.length,samples:samples.length,p50Ms:percentile(samples,.5),p95Ms:percentile(samples,.95)});
 }
 const dispositions=[];
 for(const arm of arms.slice(1)){
  const groups=summary.filter(r=>r.arm===arm.id&&r.scope==="eligible"&&r.dataset!=="all"&&r.format!=="all");
  const common=latency.find(r=>r.arm===arm.id&&r.sizeClass==="common");
  const misses=groups.filter(r=>r.reduction<40||r.regressionPp>1||r.expanded>0);
  const performance=common.p95Ms===null?"UNMEASURED":common.p95Ms<10?"TARGET":"ABOVE_TARGET";
  dispositions.push({arm:arm.id,status:errors.length||groups.length!==6?"INCOMPLETE":misses.length?"HOLD":performance!=="TARGET"?"HOLD_LATENCY":"DEVELOPMENT_CANDIDATE",
    misses:misses.map(r=>({dataset:r.dataset,format:r.format,reduction:r.reduction,regressionPp:r.regressionPp,expanded:r.expanded})),performance,commonP95Ms:common.p95Ms});
 }
 const report={schema:"hugr-lean/dominance/w05-sqlite-bytecode-counter-policy/1",candidate:process.env.GITHUB_SHA,sourceCandidate:reference.candidate,scope:"three historical corpora only; no native route or production counter selection",controls,errors,results,summary,latency,dispositions};
 writeFileSync(join(out,"report.json"),JSON.stringify(report,null,2)+"\n");
 const md=["# W05 compiled codec counter-policy study","","| Counter | Dataset | Format | Eligible | Native tokens | Output tokens | Reduction | Loss vs exact (pp) | Expanded | p95 ms |","|---|---|---|---:|---:|---:|---:|---:|---:|---:|",
 ...summary.filter(r=>r.scope==="eligible"&&r.format!=="all").map(r=>"| "+[r.arm,r.dataset,r.format,r.cases,r.native,r.after,fmt(r.reduction)+"%",fmt(r.regressionPp),r.expanded,fmt(r.p95Ms)].join(" | ")+" |"),
 "","| Counter | Size | Cases | Samples | p50 ms | p95 ms |","|---|---|---:|---:|---:|---:|",
 ...latency.map(r=>"| "+[r.arm,r.sizeClass,r.cases,r.samples,fmt(r.p50Ms),fmt(r.p95Ms)].join(" | ")+" |"),
 "",...dispositions.map(r=>r.arm+": "+r.status+"; common p95 "+fmt(r.commonP95Ms)+" ms; "+JSON.stringify(r.misses)),
 "","Errors: "+errors.length+"; observations: "+results.length+" (52 x 3 arms); controls: "+controls.length,...errors.map(r=>r.dataset+" "+r.id+" "+r.error),""].join("\n");
 console.log(md);if(process.env.GITHUB_STEP_SUMMARY)writeFileSync(process.env.GITHUB_STEP_SUMMARY,md,{flag:"a"});
 if(errors.length||results.length!==156||controls.length!==7)process.exitCode=1;
}finally{enc.free();}
