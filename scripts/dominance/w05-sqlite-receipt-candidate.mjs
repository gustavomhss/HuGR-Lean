// Archive-only receipt overhead and finite command recognition; not native route proof.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {createRequire} from "node:module";
import {readFileSync,writeFileSync,mkdirSync} from "node:fs";
import {mkdtemp,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join,resolve} from "node:path";
import {RawStore} from "../../dist/raw/index.js";
import {recognizeSqliteBytecodeCommand,admitSqliteBytecodeArgv} from "../../dist/cli/sqlite-bytecode-admission.js";
import {sqliteBytecodeShellReport,recoverSqliteBytecodeDocument,sqliteBytecodeRecallId} from "../../dist/cli/sqlite-bytecode-report.js";
const args=process.argv.slice(2);assert.equal(args.length,7);
const [first,second,third,fourth,selector,out,deps]=args.map(s=>resolve(s));
const enc=createRequire(join(deps,"package.json"))("@dqbd/tiktoken").get_encoding("o200k_base");
const tokens=s=>enc.encode(s,[],[]).length,sha=b=>createHash("sha256").update(b).digest("hex");
const exact=b=>{const s=new TextDecoder("utf-8",{fatal:true,ignoreBOM:true}).decode(b);assert.ok(Buffer.from(s).equals(b));return s;};
const read=(dir,name)=>JSON.parse(readFileSync(join(dir,name),"utf8"));
const quote=s=>"'"+s.replaceAll("'","'\\''")+"'";
const datasets=[
 {id:"initial",cap:join(first,"plan-captures"),head:"619bbc4f38babde9aca682406ec35d147cf5a81e",count:32,bytecode:16},
 {id:"holdout",cap:join(second,"plan-captures"),head:"d2fd29ac190a5c6f8a69ed4b24df050407b47904",count:32,bytecode:16},
 {id:"third",cap:join(third,"plan-captures"),head:"2dadc23b956806e680ccd5d77f61b96213e91d4c",count:20,bytecode:20},
 {id:"fourth",cap:join(fourth,"lexical-captures"),head:"3e82d54ca5e89d71e5f23e72143820f4db81f138",count:20,bytecode:20}
];
const results=[],errors=[];
const tmp=await mkdtemp(join(tmpdir(),"lean-sql-receipt-study-"));
try{
 mkdirSync(join(out,"views"),{recursive:true});
 const store=new RawStore({directory:join(tmp,"raw")});
 const prior=read(selector,"report.json");
 assert.equal(prior.candidate,"1a0437b233cc0d168e3dcce4d6c52a1822caaa9f");assert.deepEqual(prior.errors,[]);assert.equal(prior.results.length,72);
 for(const d of datasets){
  const m=read(d.cap,"captures.json");assert.equal(m.candidate,d.head);assert.equal(m.cases.length,d.count);
  assert.equal(m.identity.binarySha,"09bb641e4957ceb7733bc1f1627a18aa351b88d93f1fd6510cb19067ab17d573");
  const cases=m.cases.filter(x=>x.kind==="bytecode");assert.equal(cases.length,d.bytecode);
  for(const r of cases){
   const base={dataset:d.id,id:r.id,format:r.format,cohort:r.cohort,eligible:r.eligible};
   try{
    assert.equal(r.id,"bytecode-"+r.format+"-"+r.cohort);assert.equal(r.invocations,1);
    assert.equal(r.eligible,r.cohort!=="lookup"&&r.cohort!=="invalid-column");
    assert.equal(r.stdout,r.id+".stdout");assert.equal(r.stderr,r.id+".stderr");
    const raw=readFileSync(join(d.cap,r.stdout)),err=readFileSync(join(d.cap,r.stderr));
    assert.equal(raw.length,r.stdoutBytes);assert.equal(err.length,r.stderrBytes);assert.equal(sha(raw),r.stdoutSha);assert.equal(sha(err),r.stderrSha);
    const source=exact(raw),n=tokens(source),e=tokens(exact(err));
    const matches=prior.results.filter(x=>x.dataset===d.id&&x.id===r.id);assert.equal(matches.length,1);const p=matches[0];
    assert.equal(p.originalSha,r.stdoutSha);assert.equal(p.stderrSha,r.stderrSha);assert.equal(p.nativeTokens,n);assert.equal(p.stderrTokens,e);assert.equal(p.eligible,r.eligible);
    const record={...base,nativeTokens:n,stderrTokens:e,referenceTokens:p.effectiveTokens,originalSha:r.stdoutSha};
    // Test-only literal spellings of the observed argv. Never rewrite a user command.
    const cmd=r.argv.map((s,i)=>i===6||i===r.argv.length-1?quote(s):s).join(" ");
    const recognized=recognizeSqliteBytecodeCommand(cmd),admitted=admitSqliteBytecodeArgv(r.argv);
    assert.equal(!!recognized,!!admitted);
    if(recognized)assert.deepEqual(recognized.argv,r.argv);
    if(!r.eligible){
     assert.equal(p.state,"NATIVE_CONTROL");assert.equal(p.effectiveTokens,n);
     if(r.cohort==="invalid-column")assert.ok(r.exit>0&&err.length&&!raw.length);
     else assert.ok(r.exit===0&&!err.length);
     results.push({...record,state:"NATIVE_CONTROL",recognized:!!recognized,effectiveTokens:n});continue;
    }
    assert.ok(r.exit===0&&!err.length);
    // Unknown/unsupported admission or unprofitable full report remains in denominator.
    const report=sqliteBytecodeShellReport(cmd,store);
    assert.equal(!!report,!!recognized);
    let archived;
    if(p.state==="REDUCED"){
     archived=exact(readFileSync(join(selector,"views",d.id+"-"+r.id+".view")));
     assert.equal(sha(archived),p.viewSha);assert.equal(tokens(archived),p.effectiveTokens);
    }else{assert.equal(p.state,"NATIVE");assert.equal(p.effectiveTokens,n);}
    const view=await report?.reduce(source);
    if(view===undefined){results.push({...record,state:"NATIVE",recognized:!!recognized,effectiveTokens:n});continue;}
    assert.ok(archived&&view.startsWith(archived));assert.equal(recoverSqliteBytecodeDocument(view),source);
    const id=sqliteBytecodeRecallId(/sqlite-bytecode:[a-f0-9]{32}/u.exec(view.split("\n").at(-2))[0]);
    assert.ok(id);assert.equal(await store.get(id),source);
    const t=tokens(view);assert.ok(Buffer.byteLength(view)<raw.length);
    writeFileSync(join(out,"views",d.id+"-"+r.id+".view"),view);
    results.push({...record,state:"REDUCED",recognized:true,effectiveTokens:t,expanded:t>n,viewSha:sha(view),recoveredSha:sha(source)});
   }catch(error){errors.push({...base,error:String(error)});}
  }
 }
 const summary=[];
 for(const dataset of ["all",...datasets.map(d=>d.id)])for(const format of ["all","json","csv"])for(const scope of ["eligible","global"]){
  const group=results.filter(r=>(dataset==="all"||dataset===r.dataset)&&(format==="all"||format===r.format)&&(scope==="global"||r.eligible));
  const sum=k=>group.reduce((a,r)=>a+r[k],0),e=sum("stderrTokens"),before=sum("nativeTokens")+e,reference=sum("referenceTokens")+e,after=sum("effectiveTokens")+e;
  const reduction=before?100*(1-after/before):null;
  summary.push({dataset,format,scope,cases:group.length,recognized:group.filter(r=>r.recognized).length,reduced:group.filter(r=>r.state==="REDUCED").length,
   before,reference,after,reduction,expanded:group.filter(r=>r.expanded).length,disposition:scope==="global"?"INFORMATIONAL":reduction===null?"NO_TOKENS":reduction<40?"FAIL_FLOOR":reduction<70?"MINIMUM_ONLY":"TARGET"});
 }
 const report={schema:"hugr-lean/dominance/w05-sqlite-receipt-candidate/1",candidate:process.env.GITHUB_SHA,scope:"archive replay, test-only literal spellings, real local raw store; no installed native route or registered recall namespace",errors,results,summary};
 writeFileSync(join(out,"report.json"),JSON.stringify(report,null,2)+"\n");
 const md=["# W05 SQLite receipt candidate: complete visible output","","| Dataset | Format | Scope | Cases | Recognized | Reduced | Native | Codec only | Full receipt | Reduction | Expanded | Disposition |","|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---|",
 ...summary.map(r=>"| "+[r.dataset,r.format,r.scope,r.cases,r.recognized,r.reduced,r.before,r.reference,r.after,r.reduction===null?"n/a":r.reduction.toFixed(2)+"%",r.expanded,r.disposition].join(" | ")+" |"),
 "","Errors: "+errors.length+"; observations: "+results.length,...errors.map(r=>r.dataset+" "+r.id+" "+r.error),""].join("\n");
 console.log(md);if(process.env.GITHUB_STEP_SUMMARY)writeFileSync(process.env.GITHUB_STEP_SUMMARY,md,{flag:"a"});
 if(errors.length||results.length!==72||results.filter(r=>r.eligible).length!==56)process.exitCode=1;
}finally{enc.free();await rm(tmp,{recursive:true,force:true});}
