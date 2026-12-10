// Archive-only direct display comparison; exact originals via the existing RawStore.
// No runtime selector, no model calls, no new dependencies.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {createRequire} from "node:module";
import {readFileSync,writeFileSync,mkdirSync} from "node:fs";
import {mkdtemp,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join,resolve} from "node:path";
import {RawStore} from "../../dist/raw/index.js";
const [preparedArg,outArg,depsArg]=process.argv.slice(2);assert.ok(preparedArg&&outArg&&depsArg);
const prepared=resolve(preparedArg),out=resolve(outArg),deps=resolve(depsArg);
const enc=createRequire(join(deps,"package.json"))("@dqbd/tiktoken").get_encoding("o200k_base");
const tokens=s=>enc.encode(s,[],[]).length;
const sha=b=>createHash("sha256").update(b).digest("hex");
const exact=b=>{const s=new TextDecoder("utf-8",{fatal:true,ignoreBOM:true}).decode(b);assert.ok(Buffer.from(s).equals(b));return s;};
const m=JSON.parse(readFileSync(join(prepared,"prepared.json"),"utf8"));
assert.equal(m.schema,"hugr-lean/dominance/w05-sqlite-sparse-rows-preparation/1");
assert.equal(m.cases.length,72);assert.equal(m.controls.length,14);assert.deepEqual(m.arms,["sparse_csv","trimmed_space"]);
assert.equal(m.sourceCandidate,"ca42d87f9de6266350a5fabb25dd2af456c54fde");
const arms=["sparse_csv","trimmed_space"],results=[],errors=[];
const tmp=await mkdtemp(join(tmpdir(),"lean-sqlite-direct-"));
mkdirSync(join(out,"views"),{recursive:true});
try{
 const store=new RawStore({directory:join(tmp,"raw")});
 for(const r of m.cases){
  try{
   const dir=join(prepared,"cases",r.id),raw=readFileSync(join(dir,"native.stdout")),err=readFileSync(join(dir,"native.stderr"));
   const old=readFileSync(join(dir,"old.view"));
   assert.equal(sha(raw),r.sourceSha);assert.equal(sha(err),r.stderrSha);assert.equal(sha(old),r.oldSha);
   const source=exact(raw),n=tokens(source),e=tokens(exact(err)),o=tokens(exact(old));
   assert.equal(n,r.nativeTokens);assert.equal(e,r.stderrTokens);assert.equal(o,r.oldTokens);
   let id;
   if(r.eligible){
    assert.equal(r.state,"ELIGIBLE");
    id=await store.put(source);assert.match(id,/^[a-f0-9]{32}$/u);
    const recovered=await store.get(id);assert.equal(recovered,source);assert.equal(sha(Buffer.from(recovered)),r.sourceSha);
   }else{assert.equal(r.state,"NATIVE_CONTROL");assert.ok(raw.equals(old));}
   for(const arm of arms){
    const base={dataset:r.dataset,id:r.id,format:r.format,cohort:r.cohort,eligible:r.eligible,arm,
       nativeTokens:n,oldTokens:o,previousDirectTokens:r.previousDirectTokens,stderrTokens:e,sourceSha:r.sourceSha};
    if(!r.eligible){results.push({...base,state:"NATIVE_CONTROL",effectiveTokens:n});continue;}
    const bytes=readFileSync(join(dir,arm+".body"));assert.equal(sha(bytes),r.views[arm].sha);assert.equal(bytes.length,r.views[arm].bytes);
    const body=exact(bytes);
    const footer="# original "+raw.length+" bytes SHA-256 "+r.sourceSha+"\n[full output: hugr-lean recall sqlite-bytecode:"+id+"]\n";
    const candidate=body+footer,ct=tokens(candidate);
    // Fixed arm per cohort. Reject non-improvement; never cherry-pick a
    // winner per report. Actual-token comparison is offline measurement only.
    const profitable=ct<n&&Buffer.byteLength(candidate)<raw.length;
    if(!profitable){
     results.push({...base,state:"NATIVE",candidateTokens:ct,effectiveTokens:n});continue;
    }
    assert.equal(await store.get(id),source);
    writeFileSync(join(out,"views",arm+"-"+r.id+".view"),candidate);
    results.push({...base,state:"REDUCED",candidateTokens:ct,effectiveTokens:ct,viewSha:sha(candidate),factsSha:r.factsSha,recoveredSha:r.sourceSha});
   }
  }catch(error){errors.push({id:r.id,error:String(error)});}
 }
 const summary=[];
 for(const arm of arms)for(const dataset of ["all","initial","holdout","third","fourth"])for(const format of ["all","json","csv"])for(const scope of ["eligible","global"]){
  const group=results.filter(r=>r.arm===arm&&(dataset==="all"||r.dataset===dataset)&&(format==="all"||r.format===format)&&(scope==="global"||r.eligible));
  if(!group.length)continue;
  const sum=k=>group.reduce((a,r)=>a+r[k],0),e=sum("stderrTokens"),before=sum("nativeTokens")+e,old=sum("oldTokens")+e,after=sum("effectiveTokens")+e;
  const reduction=before?100*(1-after/before):null;
  summary.push({arm,dataset,format,scope,cases:group.length,reduced:group.filter(r=>r.state==="REDUCED").length,
   before,old,after,reduction,disposition:scope==="global"?"INFORMATIONAL":reduction===null?"NO_TOKENS":reduction<40?"FAIL_FLOOR":reduction<70?"MINIMUM_ONLY":"TARGET"});
 }
 const report={schema:"hugr-lean/dominance/w05-sqlite-sparse-rows-study/1",candidate:process.env.GITHUB_SHA,sourceCandidate:m.sourceCandidate,
  scope:"offline sparse ordered-row display, independent semantic equality, exact local raw-store recovery; not utility or runtime qualification",
  errors,controls:m.controls,results,summary,modelCalls:0};
 writeFileSync(join(out,"report.json"),JSON.stringify(report,null,2)+"\n");
 const md=["# W05 sparse ordered-row alternatives","","| Arm | Dataset | Format | Scope | Cases | Reduced | Native | Prior dense | Direct | Reduction | Disposition |",
 "|---|---|---|---|---:|---:|---:|---:|---:|---:|---|",
 ...summary.map(r=>"| "+[r.arm,r.dataset,r.format,r.scope,r.cases,r.reduced,r.before,r.old,r.after,r.reduction===null?"n/a":r.reduction.toFixed(2)+"%",r.disposition].join(" | ")+" |"),
 "","Errors: "+errors.length+"; observations: "+m.cases.length+"; evaluations: "+results.length+"; controls: "+m.controls.length,
 ...errors.map(r=>r.id+" "+r.error),""].join("\n");
 console.log(md);if(process.env.GITHUB_STEP_SUMMARY)writeFileSync(process.env.GITHUB_STEP_SUMMARY,md,{flag:"a"});
 if(errors.length||results.length!==144||results.filter(r=>r.eligible).length!==112)process.exitCode=1;
}finally{enc.free();await rm(tmp,{recursive:true,force:true});}
