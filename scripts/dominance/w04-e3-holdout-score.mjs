// Independent E3 holdout. Frozen exact codecs, local captures, no producer execution.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {createRequire} from "node:module";
import {mkdirSync,readFileSync,writeFileSync} from "node:fs";
import {join,resolve} from "node:path";
import {encodeEvents,decodeEvents} from "./w04-iac-event-codec.mjs";
import {encodeEventsE2,decodeEventsE2} from "./w04-e2-iac-event-codec.mjs";
import {encodeEventsE3,decodeEventsE3} from "./w04-e3-iac-event-codec.mjs";
const [capArg,outArg,depsArg]=process.argv.slice(2);
if(!capArg||!outArg||!depsArg)throw Error("usage: <captures> <output> <tokenizer>");
const cap=resolve(capArg),out=resolve(outArg),require=createRequire(join(resolve(depsArg),"package.json"));
const enc=require("@dqbd/tiktoken").get_encoding("o200k_base");
const tokens=s=>enc.encode(s,[],[]).length,sha=b=>createHash("sha256").update(b).digest("hex"),bytes=s=>Buffer.byteLength(s);
const exact=b=>{const s=new TextDecoder("utf-8",{fatal:true,ignoreBOM:true}).decode(b);assert.ok(Buffer.from(s).equals(b));return s;};
const json=n=>JSON.parse(readFileSync(join(cap,n),"utf8"));
const profitable=(v,s,n)=>typeof v==="string"&&bytes(v)<bytes(s)&&tokens(v)<n;
const results=[];let errors=0;
function read(row){
  const raw=readFileSync(join(cap,row.stdout)),err=readFileSync(join(cap,row.stderr));
  assert.equal(sha(raw),row.stdoutSha);assert.equal(sha(err),row.stderrSha);
  assert.equal(raw.length,row.stdoutBytes);assert.equal(err.length,row.stderrBytes);assert.equal(row.invocations,1);
  return {raw,source:exact(raw),stderr:exact(err)};
}
function verify(source,truth,row,plan){
  assert.ok(source.endsWith("\n"));
  const records=source.slice(0,-1).split("\n").map(l=>JSON.parse(l));
  assert.equal(records[0].type,"version");
  const actions={},counts={};
  for(const r of records){
    assert.notEqual(r.type,"diagnostic");assert.notEqual(r["@level"],"error");
    counts[r.type]=(counts[r.type]??0)+1;
    if(r.type==="planned_change"){
      const a=r.change.resource.addr;assert.ok(!Object.hasOwn(actions,a));actions[a]=r.change.action;
    }
  }
  assert.deepEqual(counts,row.oracle.eventTypes);
  const expected=Object.fromEntries(Object.entries(truth.actions).filter(([,a])=>a[0]!=="no-op")
    .map(([addr,a])=>[addr,a.length===2?"replace":a[0]]));
  assert.deepEqual(actions,expected);assert.deepEqual(actions,row.oracle.actions);
  const summary=records.filter(r=>r.type==="change_summary");assert.equal(summary.length,1);
  for(const [k,v] of Object.entries(truth.summary))assert.equal(summary[0].changes[k],v);
  const output=records.at(-1);assert.equal(output.type,"outputs");assert.equal(records.at(-2).type,"change_summary");
  assert.deepEqual(output.outputs,row.oracle.outputMetadata);
  for(const [name,action] of Object.entries(truth.outputActions)){
    const observed=output.outputs[name],saved=plan.output_changes[name];
    if(!observed){assert.equal(action,"no-op");continue;}
    assert.deepEqual(saved.actions,[action]);assert.equal(observed.action,action==="no-op"?"noop":action);assert.equal(typeof observed.sensitive,"boolean");
    assert.ok([saved.before_sensitive,saved.after_sensitive].includes(observed.sensitive));
    if(action!=="delete")assert.equal(observed.sensitive,truth.afterOutputs[name].sensitive);
  }
  assert.ok(Object.keys(output.outputs).every(x=>Object.hasOwn(truth.outputActions,x)));
  return output;
}
try{
  mkdirSync(join(out,"views"),{recursive:true});
  const m=json("captures.json");assert.equal(m.schema,"hugr-lean/dominance/w04-e3-holdout/1");
  assert.equal(m.candidate,process.env.GITHUB_SHA);
  const engines=["terraform","tofu"];
  for(const engine of engines)for(const [scenario,operation] of [["mixed-index","events"],["module-keys","events"],["output-only","events"],["mixed-index","diagnostic"]]){
    const id=engine+"-"+scenario+"-"+operation,eligible=scenario!=="output-only"&&operation==="events";
    const base={engine,scenario,operation,id,eligible};
    try{
      const found=m.cases.filter(x=>x.id===id);assert.equal(found.length,1);const row=found[0];
      assert.equal(row.eligible,eligible);
      const {raw,source,stderr}=read(row),n=tokens(source),e=tokens(stderr);
      const r={...base,nativeTokens:n,stderrTokens:e,sourceBytes:raw.length,originalSha:sha(raw),stderrSha:row.stderrSha,exit:row.exit};
      if(operation==="diagnostic"){
        assert.equal(row.state,"CONTROL");assert.ok(row.exit>0);
        assert.ok(source.trimEnd().split("\n").map(l=>JSON.parse(l)).some(x=>x.type==="diagnostic"&&x["@level"]==="error"));
        assert.equal(encodeEvents(source),undefined);assert.equal(encodeEventsE2(source),undefined);assert.equal(encodeEventsE3(source),undefined);
        results.push({...r,state:"NATIVE_CONTROL",e1Tokens:n,e2Tokens:n,e3Tokens:n,effectiveTokens:n});continue;
      }
      assert.equal(row.exit,0);assert.equal(stderr,"");assert.equal(row.state,"CAPTURED");
      const p=m.cases.filter(x=>x.id===engine+"-"+scenario+"-oracle-plan");assert.equal(p.length,1);
      assert.equal(p[0].state,"ORACLE");assert.equal(p[0].exit,0);
      const saved=read(p[0]);assert.equal(saved.stderr,"");
      const plan=JSON.parse(saved.source),truth=json(engine+"-"+scenario+"-expected.json");
      const tail=verify(source,truth,row,plan);
      const start=performance.now(),v1=encodeEvents(source),v2=encodeEventsE2(source),v3=encodeEventsE3(source),elapsedMs=performance.now()-start;
      if(v1!==undefined)assert.equal(decodeEvents(v1),source);
      if(v2!==undefined)assert.equal(decodeEventsE2(v2),source);
      if(v3!==undefined)assert.equal(decodeEventsE3(v3),source);
      const a=profitable(v1,source,n)?v1:undefined,b=profitable(v2,source,n)?v2:undefined,c=profitable(v3,source,n)?v3:undefined;
      const selected=a??b??c,format=a?"E1":b?"E2":c?"E3":"NATIVE";
      if(!eligible)assert.equal(selected,undefined,"output-only control must be native");
      const receipt={...r,elapsedMs,e1Tokens:a?tokens(a):n,e2Tokens:b?tokens(b):n,e3Tokens:c?tokens(c):n,
        effectiveTokens:selected?tokens(selected):n,format,outputMetadata:tail.outputs,savedPlanSha:sha(saved.raw)};
      if(selected===undefined){results.push({...receipt,state:"NATIVE"});continue;}
      const recovered=a?decodeEvents(selected):b?decodeEventsE2(selected):decodeEventsE3(selected);
      assert.equal(recovered,source);assert.ok(Buffer.from(recovered).equals(raw));
      assert.deepEqual(verify(recovered,truth,row,plan),tail);
      assert.ok(selected.includes("L "+source.slice(0,-1).split("\n").at(-1)),"missing literal outputs tail");
      writeFileSync(join(out,"views",id+".view"),selected);
      results.push({...receipt,state:"REDUCED",viewSha:sha(selected),recoveredSha:sha(recovered),typedRows:selected.split("\n").filter(l=>l.startsWith("P ")).length});
    }catch(error){errors++;results.push({...base,state:"ERROR",error:String(error)});}
  }
  const summary=[];
  for(const engine of ["all",...engines])for(const scenario of ["all","mixed-index","module-keys","output-only"])for(const scope of ["eligible","global"]){
    const group=results.filter(x=>(engine==="all"||x.engine===engine)&&(scenario==="all"||x.scenario===scenario)&&(scope==="global"||x.eligible));
    if(!group.length)continue;
    const measured=group.filter(x=>Number.isInteger(x.effectiveTokens)),sum=k=>measured.reduce((a,x)=>a+x[k],0),n=sum("nativeTokens"),e=sum("stderrTokens"),v=sum("effectiveTokens");
    summary.push({engine,scenario,scope,planned:group.length,measured:measured.length,before:n,e1:sum("e1Tokens"),e2:sum("e2Tokens"),e3:sum("e3Tokens"),after:v,stderr:e,
      reduction:n?100*(1-v/n):null,combinedReduction:n+e?100*(1-(v+e)/(n+e)):null});
  }
  const report={schema:"hugr-lean/dominance/w04-e3-holdout-score/1",candidate:process.env.GITHUB_SHA,scope:"independent frozen E1/E2/E3 mixed-index and module-key lifecycle; no installed route",
    errors,captureFailures:m.failures,results,summary};
  writeFileSync(join(out,"e3-holdout-report.json"),JSON.stringify(report,null,2)+"\n");
  const md=["# W04 independent E3 lifecycle","","| Engine | Scenario | Scope | Cases | Native | E1 | E2 | E3 | Effective | Reduction | Combined |","|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|",
    ...summary.map(x=>"| "+x.engine+" | "+x.scenario+" | "+x.scope+" | "+x.measured+"/"+x.planned+" | "+x.before+" | "+x.e1+" | "+x.e2+" | "+x.e3+" | "+x.after+" | "+(x.reduction?.toFixed(2)??"n/a")+"% | "+(x.combinedReduction?.toFixed(2)??"n/a")+"% |"),
    "","Errors: "+errors+"; native captures: "+m.cases.length+"; capture failures: "+m.failures.length+"; event observations: "+results.length,
    ...results.map(x=>x.id+": "+x.state+(x.error?" "+x.error: " "+(x.format??"CONTROL"))),""].join("\n");
  console.log(md);if(process.env.GITHUB_STEP_SUMMARY)writeFileSync(process.env.GITHUB_STEP_SUMMARY,md,{flag:"a"});
  if(errors||m.failures.length||m.cases.length!==14||results.length!==8)process.exitCode=1;
}finally{enc.free();}
