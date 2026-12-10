// Conventional CSV projection of original JSON, raw CSV stays native/HOLD.
// Archive-only measurement and local original readback; no model or runtime.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {createRequire} from "node:module";
import {readFileSync,writeFileSync,mkdirSync} from "node:fs";
import {mkdtemp,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join,resolve} from "node:path";
import {RawStore} from "../../dist/raw/index.js";
const [prepArg,outArg,depsArg]=process.argv.slice(2);assert.ok(prepArg&&outArg&&depsArg);
const prep=resolve(prepArg),out=resolve(outArg);
const enc=createRequire(join(resolve(depsArg),"package.json"))("@dqbd/tiktoken").get_encoding("o200k_base");
const sha=b=>createHash("sha256").update(b).digest("hex"),tokens=s=>enc.encode(s,[],[]).length;
const exact=b=>{const s=new TextDecoder("utf-8",{fatal:true,ignoreBOM:true}).decode(b);assert.ok(Buffer.from(s).equals(b));return s;};
const m=JSON.parse(readFileSync(join(prep,"prepared.json"),"utf8"));
assert.equal(m.schema,"hugr-lean/dominance/w05-sqlite-standard-csv-preparation/1");
assert.equal(m.sourceCandidate,"0ebe46dd59334c802f921c787b71abfab3b1fe36");
assert.equal(m.cases.length,72);assert.equal(m.controls.length,7);
assert.equal(m.nativeCrossFormatDifferences.length,1);
mkdirSync(join(out,"views"),{recursive:true});
const temp=await mkdtemp(join(tmpdir(),"lean-standard-csv-"));
const results=[],errors=[];
try{
 const store=new RawStore({directory:join(temp,"raw")});
 for(const r of m.cases){
  try{
   const dir=join(prep,"cases",r.id),raw=readFileSync(join(dir,"native.stdout")),err=readFileSync(join(dir,"native.stderr"));
   assert.equal(sha(raw),r.sourceSha);assert.equal(sha(err),r.stderrSha);
   const source=exact(raw),n=tokens(source),e=tokens(exact(err));
   assert.equal(n,r.nativeTokens);assert.equal(e,r.stderrTokens);
   const common={id:r.id,dataset:r.dataset,format:r.format,cohort:r.cohort,eligible:r.eligible,nativeTokens:n,
      sparseTokens:r.sparseTokens,stderrTokens:e,sourceSha:r.sourceSha};
   if(r.state!=="PROJECTED"){
    assert.ok(["NATIVE_CONTROL","NATIVE_CSV_HOLD","NATIVE_SENTINEL_COLLISION"].includes(r.state));
    results.push({...common,state:r.state,effectiveTokens:n});continue;
   }
   assert.ok(r.eligible&&r.format==="json"&&!err.length);
   const bodyBytes=readFileSync(join(dir,"projection.csv"));
   assert.equal(bodyBytes.length,r.projectionBytes);assert.equal(sha(bodyBytes),r.projectionSha);
   const body=exact(bodyBytes);
   const id=await store.put(source);assert.match(id,/^[a-f0-9]{32}$/u);
   const original=await store.get(id);assert.equal(original,source);assert.equal(sha(Buffer.from(original)),r.sourceSha);
   const footer="# CSV null sentinel: __NULL__; empty strings are empty fields.\n# original "+raw.length+" bytes SHA-256 "+r.sourceSha+"\n[full output: hugr-lean recall sqlite-bytecode:"+id+"]\n";
   const view=body+footer,ct=tokens(view);
   if(ct>=n||Buffer.byteLength(view)>=raw.length){
    results.push({...common,state:"NATIVE_UNPROFITABLE",candidateTokens:ct,effectiveTokens:n});continue;
   }
   assert.equal(await store.get(id),source);
   writeFileSync(join(out,"views",r.id+".view"),view);
   results.push({...common,state:"REDUCED",candidateTokens:ct,effectiveTokens:ct,viewSha:sha(view),
    projectionSha:r.projectionSha,factsSha:r.factsSha,recoveredSha:r.sourceSha});
  }catch(error){errors.push({id:r.id,error:String(error)});}
 }
 const summary=[];
 for(const dataset of ["all","initial","holdout","third","fourth"])for(const format of ["all","json","csv"])for(const scope of ["eligible","global"]){
  const group=results.filter(r=>(dataset==="all"||r.dataset===dataset)&&(format==="all"||r.format===format)&&(scope==="global"||r.eligible));
  if(!group.length)continue;
  const sum=k=>group.reduce((a,r)=>a+r[k],0),e=sum("stderrTokens"),before=sum("nativeTokens")+e,prior=sum("sparseTokens")+e,after=sum("effectiveTokens")+e;
  const reduction=before?100*(1-after/before):null;
  summary.push({dataset,format,scope,cases:group.length,reduced:group.filter(r=>r.state==="REDUCED").length,before,prior,after,reduction,
   disposition:scope==="global"?"INFORMATIONAL":format==="csv"?"HOLD_NO_QUALIFIED_CANDIDATE":reduction===null?"NO_TOKENS":reduction<40?"FAIL_FLOOR":reduction<70?"MINIMUM_ONLY":"TARGET"});
 }
 const jsonGates=summary.filter(r=>r.dataset!=="all"&&r.format==="json"&&r.scope==="eligible");
 const status=errors.length||results.length!==72?"INCOMPLETE":jsonGates.length===4&&jsonGates.every(r=>r.reduction>=40)?"JSON_DEVELOPMENT_CANDIDATE_CSV_HOLD":"HOLD";
 const report={schema:"hugr-lean/dominance/w05-sqlite-standard-csv-study/1",candidate:process.env.GITHUB_SHA,sourceCandidate:m.sourceCandidate,
  scope:"research-only conventional CSV display of JSON input; native CSV held; not native or model qualification",disposition:status,errors,controls:m.controls,results,summary,modelCalls:0};
 writeFileSync(join(out,"report.json"),JSON.stringify(report,null,2)+"\n");
 const md=["# W05 conventional CSV projection of SQLite JSON","","| Dataset | Original format | Scope | Cases | Reduced | Native | Sparse | Projection | Reduction | Disposition |",
 "|---|---|---|---:|---:|---:|---:|---:|---:|---|",
 ...summary.map(r=>"| "+[r.dataset,r.format,r.scope,r.cases,r.reduced,r.before,r.prior,r.after,r.reduction===null?"n/a":r.reduction.toFixed(2)+"%",r.disposition].join(" | ")+" |"),
 "","Disposition: "+status+"; Errors: "+errors.length+"; observations: "+results.length+"; controls: "+m.controls.length,
 ...errors.map(r=>r.id+" "+r.error),""].join("\n");
 console.log(md);if(process.env.GITHUB_STEP_SUMMARY)writeFileSync(process.env.GITHUB_STEP_SUMMARY,md,{flag:"a"});
 if(errors.length||results.length!==72||results.filter(r=>r.eligible).length!==56)process.exitCode=1;
}finally{enc.free();await rm(temp,{recursive:true,force:true});}
