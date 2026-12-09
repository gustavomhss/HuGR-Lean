// Compiled fixed-cost policy, exact archived-view parity. No producer rerun.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {createRequire} from "node:module";
import {readFileSync,writeFileSync,mkdirSync} from "node:fs";
import {join,resolve} from "node:path";
import {selectSqliteBytecode,sqliteBytecodeSelectionCost} from "../../dist/profiles/sqlite-bytecode-selection.js";
import {decodeSqliteBytecode} from "../../dist/profiles/sqlite-bytecode.js";
const args=process.argv.slice(2);assert.equal(args.length,8);
const [first,second,third,fourth,historical,latest,out,deps]=args.map(s=>resolve(s));
const enc=createRequire(join(deps,"package.json"))("@dqbd/tiktoken").get_encoding("o200k_base");
const tokens=s=>enc.encode(s,[],[]).length,sha=b=>createHash("sha256").update(b).digest("hex");
const exact=b=>{const s=new TextDecoder("utf-8",{fatal:true,ignoreBOM:true}).decode(b);assert.ok(Buffer.from(s).equals(b));return s;};
const read=(dir,name)=>JSON.parse(readFileSync(join(dir,name),"utf8"));
const unique=(rows,pred)=>{const a=rows.filter(pred);assert.equal(a.length,1);return a[0];};
const datasets=[
 {id:"initial",cap:join(first,"plan-captures"),head:"619bbc4f38babde9aca682406ec35d147cf5a81e",schema:"w05-sqlite-plans",total:32,cohorts:["lookup","join-report","window-report","recursive-report","union-report","correlated-report","distinct-report","invalid-column"]},
 {id:"holdout",cap:join(second,"plan-captures"),head:"d2fd29ac190a5c6f8a69ed4b24df050407b47904",schema:"w05-sqlite-plans-holdout",total:32,cohorts:["lookup","index-or","anti-join","rank-analytics","compound-set","cte-pivot","case-subqueries","invalid-column"]},
 {id:"third",cap:join(third,"plan-captures"),head:"2dadc23b956806e680ccd5d77f61b96213e91d4c",schema:"w05-sqlite-b3-holdout",total:20,cohorts:["lookup","range","loan-join","rollup","membership","window-history","recursive-catalog","set-difference","json-aggregate","invalid-column"]},
 {id:"fourth",cap:join(fourth,"lexical-captures"),head:"3e82d54ca5e89d71e5f23e72143820f4db81f138",schema:"w05-sqlite-counter-holdout",total:20,cohorts:["lookup","range-sort","expression-index","session-join","payment-exists","window-balance","recursive-calendar","compound-report","json-rows","invalid-column"]}
];
const failure=[{id:"bytecode-csv-json-rows",error:"AssertionError('JSON/CSV plan facts differ')"}];
const results=[],errors=[];
try{
 mkdirSync(join(out,"views"),{recursive:true});
 const h=read(historical,"report.json"),l=read(join(latest,"lexical-results"),"report.json"),v=read(join(latest,"lexical-validation"),"validation.json");
 assert.equal(h.schema,"hugr-lean/dominance/w05-sqlite-bytecode-counter-policy/1");
 assert.equal(h.candidate,"c897ca5bdf3eefb9ef98e25723bcb91e88716fab");assert.equal(h.results.length,156);assert.deepEqual(h.errors,[]);
 assert.equal(unique(h.dispositions,x=>x.arm==="lexical").status,"DEVELOPMENT_CANDIDATE");
 assert.equal(l.schema,"hugr-lean/dominance/w05-sqlite-counter-holdout-archived/1");
 assert.equal(l.candidate,"5ddaf8f12548416700550a63dea362eecf0247cb");assert.equal(l.results.length,40);assert.deepEqual(l.errors,[]);
 assert.equal(l.disposition,"INDEPENDENT_COUNTER_CANDIDATE");assert.deepEqual(l.originalFailure,failure);
 assert.equal(v.schema,"hugr-lean/dominance/w05-sqlite-lexical-archived-validation/1");
 assert.equal(v.disposition,"VALIDATED_WITH_ONE_PROCESS_LOCAL_POINTER_DIFFERENCE");assert.deepEqual(v.originalFailure,failure);
 assert.equal(v.receipts.length,20);assert.equal(v.controls.length,6);assert.equal(v.mismatches.length,1);
 for(const d of datasets){
  const m=read(d.cap,"captures.json"),oracle=read(d.cap,"oracle.json"),isFourth=d.id==="fourth";
  assert.equal(m.schema,"hugr-lean/dominance/"+d.schema+"-captures/1");assert.equal(m.candidate,d.head);
  assert.equal(m.cases.length,d.total);assert.equal(m.identity.binarySha,"09bb641e4957ceb7733bc1f1627a18aa351b88d93f1fd6510cb19067ab17d573");
  assert.deepEqual(m.failures,isFourth?failure:[]);
  if(isFourth){
   assert.equal(v.sourceCandidate,d.head);assert.equal(v.sourceRun,48342232275);
   assert.equal(v.originalManifestSha,sha(readFileSync(join(d.cap,"captures.json"))));
   assert.deepEqual(l.identity,m.identity);
  }
  for(const format of ["json","csv"])for(const cohort of d.cohorts){
   const id="bytecode-"+format+"-"+cohort,eligible=cohort!=="lookup"&&cohort!=="invalid-column";
   const base={dataset:d.id,id,format,cohort,eligible};
   try{
    const r=unique(m.cases,x=>x.id===id),p=unique(isFourth?l.results:h.results,x=>x.arm==="lexical"&&x.id===id&&(isFourth||x.dataset===d.id));
    assert.equal(r.kind,"bytecode");assert.equal(r.eligible,eligible);assert.equal(r.invocations,1);
    assert.equal(r.stdout,id+".stdout");assert.equal(r.stderr,id+".stderr");
    const raw=readFileSync(join(d.cap,r.stdout)),err=readFileSync(join(d.cap,r.stderr));
    assert.equal(raw.length,r.stdoutBytes);assert.equal(err.length,r.stderrBytes);assert.equal(sha(raw),r.stdoutSha);assert.equal(sha(err),r.stderrSha);
    const source=exact(raw),n=tokens(source),e=tokens(exact(err));
    assert.equal(p.originalSha,r.stdoutSha);assert.equal(p.stderrSha,r.stderrSha);assert.equal(p.exit,r.exit);
    assert.equal(p.eligible,eligible);assert.equal(p.nativeTokens,n);assert.equal(p.stderrTokens,e);assert.equal(p.sourceBytes,raw.length);
    if(isFourth){
     const vr=unique(v.receipts,x=>x.id===id);
     assert.equal(vr.stdoutSha,r.stdoutSha);assert.equal(vr.stderrSha,r.stderrSha);
     if(cohort!=="invalid-column"){
      const facts=v.facts[id];assert.equal(vr.state,"VALIDATED_NATIVE");assert.equal(facts.length,vr.rows);
      assert.equal(sha(JSON.stringify(facts)),vr.oracleSha);
      if(id!=="bytecode-csv-json-rows"){assert.equal(vr.oracleSha,r.oracleSha);assert.deepEqual(facts,oracle["bytecode-"+cohort]);}
      else{assert.equal(facts[94][5],v.mismatches[0].csv);assert.equal(r.state,undefined);}
     }else assert.equal(vr.state,"NATIVE_CONTROL");
    }else if(cohort!=="invalid-column"){
     const facts=oracle["bytecode-"+cohort];assert.equal(r.state,"CAPTURED");
     assert.equal(facts.length,r.rows);assert.equal(sha(JSON.stringify(facts)),r.oracleSha);
    }
    const record={...base,nativeTokens:n,stderrTokens:e,referenceTokens:p.effectiveTokens,originalSha:sha(raw),stderrSha:sha(err)};
    if(cohort==="invalid-column")assert.ok(r.exit>0&&err.length&&!raw.length&&r.state==="NATIVE_CONTROL");
    else assert.ok(r.exit===0&&!err.length);
    if(!eligible){
     assert.equal(p.state,"NATIVE_CONTROL");assert.equal(p.effectiveTokens,n);
     // Native admission, not the codec alone, owns these predeclared controls.
     results.push({...record,state:"NATIVE_CONTROL",effectiveTokens:n});continue;
    }
    let archived;
    if(p.state==="REDUCED"){
     const name=isFourth?"lexical-"+id+".view":"lexical-"+d.id+"-"+id+".view";
     archived=exact(readFileSync(join(isFourth?join(latest,"lexical-results"):historical,"views",name)));
     assert.equal(sha(archived),p.viewSha);assert.equal(tokens(archived),p.effectiveTokens);
     assert.equal(decodeSqliteBytecode(archived),source);assert.equal(p.recoveredSha,r.stdoutSha);
    }else{assert.equal(p.state,"NATIVE");assert.equal(p.effectiveTokens,n);}
    const view=selectSqliteBytecode(source,format);
    assert.equal(view,archived,"compiled lexical policy changed archived selection");
    if(view===undefined){results.push({...record,state:"NATIVE",effectiveTokens:n});continue;}
    const recovered=decodeSqliteBytecode(view),t=tokens(view);
    assert.equal(recovered,source);assert.ok(Buffer.from(recovered).equals(raw));
    assert.ok(Buffer.byteLength(view)<raw.length&&sqliteBytecodeSelectionCost(view)<sqliteBytecodeSelectionCost(source));
    assert.equal(t,p.effectiveTokens);assert.ok(t<=n);assert.equal(sha(view),p.viewSha);
    writeFileSync(join(out,"views",d.id+"-"+id+".view"),view);
    results.push({...record,state:"REDUCED",effectiveTokens:t,viewSha:sha(view),recoveredSha:sha(recovered)});
   }catch(error){errors.push({...base,error:String(error)});}
  }
 }
 const summary=[];
 for(const dataset of ["all",...datasets.map(d=>d.id)])for(const format of ["all","json","csv"])for(const scope of ["eligible","global"]){
  const group=results.filter(r=>(dataset==="all"||r.dataset===dataset)&&(format==="all"||r.format===format)&&(scope==="global"||r.eligible));
  const sum=k=>group.reduce((a,r)=>a+r[k],0),e=sum("stderrTokens"),before=sum("nativeTokens")+e,after=sum("effectiveTokens")+e,reference=sum("referenceTokens")+e;
  assert.equal(after,reference);summary.push({dataset,format,scope,cases:group.length,before,after,reference,reduction:before?100*(1-after/before):null});
 }
 const report={schema:"hugr-lean/dominance/w05-sqlite-lexical-profile/1",candidate:process.env.GITHUB_SHA,
  scope:"compiled pure selector archive parity, not native-route proof",originalFourthFailure:failure,errors,results,summary};
 writeFileSync(join(out,"report.json"),JSON.stringify(report,null,2)+"\n");
 const md=["# W05 compiled dependency-free lexical selector parity","","| Dataset | Format | Scope | Cases | Native | Archived | Compiled | Reduction |","|---|---|---|---:|---:|---:|---:|---:|",
  ...summary.map(r=>"| "+[r.dataset,r.format,r.scope,r.cases,r.before,r.reference,r.after,r.reduction===null?"n/a":r.reduction.toFixed(2)+"%"].join(" | ")+" |"),
  "","Errors: "+errors.length+"; observations: "+results.length+"; eligible: "+results.filter(r=>r.eligible).length,
  ...errors.map(r=>r.dataset+" "+r.id+" "+r.error),""].join("\n");
 console.log(md);if(process.env.GITHUB_STEP_SUMMARY)writeFileSync(process.env.GITHUB_STEP_SUMMARY,md,{flag:"a"});
 if(errors.length||results.length!==72||results.filter(r=>r.eligible).length!==56)process.exitCode=1;
}finally{enc.free();}
