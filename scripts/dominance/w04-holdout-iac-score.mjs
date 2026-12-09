// Selected-format holdout, frozen J1/E1 only, never executes a producer.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {createRequire} from "node:module";
import {readFileSync,writeFileSync,mkdirSync} from "node:fs";
import {join,resolve} from "node:path";
import {encodeKubectlJsonV2,decodeKubectlJsonV2} from "../../src/profiles/kubectl-pods-json-v2-codec.ts";
import {encodeEvents,decodeEvents} from "./w04-iac-event-codec.mjs";
const [captureArg,outputArg,depsArg]=process.argv.slice(2);
if(!captureArg||!outputArg||!depsArg)throw Error("usage: <captures> <output> <tokenizer>");
const input=resolve(captureArg),output=resolve(outputArg);
const require=createRequire(join(resolve(depsArg),"package.json"));
const enc=require("@dqbd/tiktoken").get_encoding("o200k_base");
const tokens=s=>enc.encode(s,[],[]).length;
const bytes=s=>Buffer.byteLength(s,"utf8");
const sha=s=>createHash("sha256").update(s).digest("hex");
const exact=b=>{const s=new TextDecoder("utf-8",{fatal:true,ignoreBOM:true}).decode(b);assert.ok(Buffer.from(s).equals(b));return s;};
const engines=["terraform","tofu"],scenarios=["indexed","nested"],operations=["state","plan","events"];
function sourceIndex(source,row,truth){
  if(row.operation==="events"){
    const records=source.slice(0,-1).split("\n").map(s=>JSON.parse(s));
    assert.ok(source.endsWith("\n"));
    const counts={},actions={};
    for(const r of records){
      assert.equal(typeof r.type,"string");
      assert.notEqual(r.type,"diagnostic");assert.notEqual(r["@level"],"error");
      counts[r.type]=(counts[r.type]??0)+1;
      if(r.type==="planned_change"){
        const addr=r.change.resource.addr;
        assert.ok(!Object.hasOwn(actions,addr));
        actions[addr]=r.change.action;
      }
    }
    assert.deepEqual(actions,row.oracle.actions);
    const expected=Object.fromEntries(Object.entries(truth.actions).filter(([,a])=>a[0]!=="no-op").map(([addr,a])=>[addr,a.length===2?"replace":a[0]]));
    assert.deepEqual(actions,expected);
    const summaries=records.filter(r=>r.type==="change_summary");
    assert.equal(summaries.length,1);
    assert.deepEqual(summaries[0].changes,row.oracle.changes);
    for(const [k,v] of Object.entries(truth.summary))assert.equal(summaries[0].changes[k],v);
    assert.deepEqual(counts,row.oracle.eventTypes);
    return {records:records.length,eventTypes:counts,changes:summaries[0].changes};
  }
  const doc=JSON.parse(source),state=row.operation==="state",field=state?"values":"planned_values";
  const resources=[],modules=[];
  function walk(node,depth=0){
    assert.ok(depth<=32);
    if(depth)modules.push(node.address);
    for(const r of node.resources??[]){assert.equal(r.type,"terraform_data");assert.equal(r.mode,"managed");resources.push(r);}
    for(const child of node.child_modules??[])walk(child,depth+1);
  }
  walk(doc[field].root_module);
  const addresses=resources.map(r=>r.address),wanted=state?truth.before:truth.after;
  assert.equal(new Set(addresses).size,addresses.length);
  assert.deepEqual([...addresses].sort(),Object.keys(wanted).sort());
  assert.deepEqual([...addresses].sort(),row.oracle.addresses);
  assert.deepEqual(modules,row.oracle.modules);
  assert.equal(doc.format_version,row.oracle.formatVersion);
  for(const r of resources){
    assert.deepEqual(r.values.input,wanted[r.address].input);
    assert.deepEqual(r.values.triggers_replace,wanted[r.address].triggers_replace);
    if(state){assert.deepEqual(r.values.output,wanted[r.address].input);assert.ok(r.values.id);}
  }
  if(state)return {addresses,formatVersion:doc.format_version};
  const groups=new Map(),actions={};
  for(const r of doc.resource_changes??[]){
    const addr=r.address,a=r.change.actions;
    assert.ok(Object.hasOwn(truth.actions,addr)&&!Object.hasOwn(actions,addr));
    assert.deepEqual(a,truth.actions[addr]);actions[addr]=a;
    if(Object.hasOwn(truth.before,addr))assert.deepEqual(r.change.before.input,truth.before[addr].input);
    if(Object.hasOwn(truth.after,addr))assert.deepEqual(r.change.after.input,truth.after[addr].input);
    const key=JSON.stringify(a),list=groups.get(key)??[];list.push(addr);groups.set(key,list);
  }
  assert.deepEqual(actions,row.oracle.actions);
  for(const [addr,a] of Object.entries(truth.actions))if(!Object.hasOwn(actions,addr))assert.deepEqual(a,["no-op"]);
  return {plannedAddresses:addresses,changes:[...groups].map(([actions,addresses])=>({actions:JSON.parse(actions),addresses})),formatVersion:doc.format_version};
}
function heading(source,row,indexValue){
  return "# Exact local IaC report: "+row.engine+" "+row.operation+"; original "+bytes(source)+" bytes; SHA-256 "+sha(source)+"\n"+
    "# Index (original fields): "+JSON.stringify(indexValue)+"\n"+
    (row.operation==="events"?"# Exact body is a JSON array of native event records. Remove framing, emit each exact record followed by LF.\n":
      "# Exact body preserves the complete native JSON including original order, values and layout.\n");
}

const results=[];let errors=0;
try{
  const manifest=JSON.parse(readFileSync(join(input,"captures.json"),"utf8"));
  assert.equal(manifest.schema,"hugr-lean/dominance/w04-iac-holdout/1");
  assert.equal(manifest.candidate,process.env.GITHUB_SHA);
  mkdirSync(join(output,"views"),{recursive:true});
  const planned=engines.flatMap(engine=>[...scenarios.flatMap(scenario=>operations.map(operation=>({engine,scenario,operation}))),{engine,scenario:"indexed",operation:"diagnostic"}]);
  for(const base of planned){
    const {engine,scenario,operation}=base,id=engine+"-"+scenario+"-"+operation,eligible=operation!=="diagnostic",arm=operation==="events"?"E1":eligible?"J1":"CONTROL";
    const receipt={...base,id,eligible,arm};
    try{
      const rows=manifest.cases.filter(x=>x.id===id);assert.equal(rows.length,1,"missing or duplicate capture");
      const row=rows[0];assert.equal(row.invocations,1);assert.equal(row.eligible,eligible);
      const raw=readFileSync(join(input,row.stdout)),stderr=readFileSync(join(input,row.stderr));
      assert.equal(raw.length,row.stdoutBytes);assert.equal(stderr.length,row.stderrBytes);
      assert.equal(sha(raw),row.stdoutSha);assert.equal(sha(stderr),row.stderrSha);
      const source=exact(raw),n=tokens(source),e=tokens(exact(stderr));
      Object.assign(receipt,{nativeTokens:n,stderrTokens:e,sourceBytes:raw.length,originalSha:sha(raw),stderrSha:sha(stderr),exit:row.exit});
      if(!eligible){
        assert.equal(row.state,"CONTROL");assert.ok(row.exit>0);
        const records=source.trimEnd().split("\n").map(l=>JSON.parse(l));
        assert.ok(records.some(r=>r.type==="diagnostic"&&r["@level"]==="error"));
        assert.equal(encodeEvents(source),undefined);
        results.push({...receipt,state:"NATIVE_CONTROL",effectiveTokens:n});continue;
      }
      assert.equal(row.state,"CAPTURED");assert.equal(row.exit,0);assert.equal(stderr.length,0);
      const truth=JSON.parse(readFileSync(join(input,engine+"-"+scenario+"-expected.json"),"utf8"));
      const index=sourceIndex(source,row,truth);
      const start=performance.now(),body=arm==="J1"?encodeKubectlJsonV2(source)?.data:encodeEvents(source);
      const elapsedMs=performance.now()-start;
      if(body===undefined){results.push({...receipt,state:"PASSTHROUGH",effectiveTokens:n,elapsedMs});continue;}
      const restored=arm==="J1"?decodeKubectlJsonV2(body):decodeEvents(body);
      assert.equal(restored,source);assert.ok(Buffer.from(restored).equals(raw));
      assert.deepEqual(sourceIndex(restored,row,truth),index);
      const view=arm==="J1"?heading(source,row,index)+body:body,c=tokens(view),reduced=c<n&&bytes(view)<raw.length;
      if(reduced)writeFileSync(join(output,"views",id+".view"),view);
      results.push({...receipt,state:reduced?"REDUCED":"NOT_SMALLER",effectiveTokens:reduced?c:n,candidateTokens:c,elapsedMs,
        viewSha:sha(view),recoveredSha:sha(restored),typedRows:arm==="E1"?view.split("\n").filter(l=>l.startsWith("P ")).length:undefined});
    }catch(error){errors++;results.push({...receipt,state:"ERROR",error:String(error)});}
  }
  const summary=[];
  for(const engine of ["all",...engines])for(const scenario of ["all",...scenarios])for(const operation of ["all",...operations,"diagnostic"])for(const scope of ["eligible","global"]){
    const group=results.filter(x=>(engine==="all"||x.engine===engine)&&(scenario==="all"||x.scenario===scenario)&&(operation==="all"||x.operation===operation)&&(scope==="global"||x.eligible));
    if(!group.length)continue;
    const ok=group.filter(x=>Number.isInteger(x.effectiveTokens)),sum=k=>ok.reduce((a,x)=>a+x[k],0);
    const n=sum("nativeTokens"),c=sum("effectiveTokens"),e=sum("stderrTokens");
    summary.push({engine,scenario,operation,scope,planned:group.length,measured:ok.length,before:n,after:c,stderr:e,
      reduction:n?100*(1-c/n):null,combinedReduction:n+e?100*(1-(c+e)/(n+e)):null});
  }
  const report={schema:"hugr-lean/dominance/w04-iac-holdout-score/1",scope:"independent controlled local workloads; no native route",
    candidate:process.env.GITHUB_SHA,errors,captureFailures:manifest.failures,results,summary};
  writeFileSync(join(output,"holdout-report.json"),JSON.stringify(report,null,2)+"\n");
  const md=["# W04 indexed/nested IaC holdout","","| Engine | Scenario | Operation | Scope | Cases | Native | Effective | Reduction | Combined |",
    "|---|---|---|---|---:|---:|---:|---:|---:|",
    ...summary.filter(x=>x.scenario==="all"||x.operation!=="all"&&x.scope==="eligible").map(x=>"| "+x.engine+" | "+x.scenario+" | "+x.operation+" | "+x.scope+" | "+x.measured+"/"+x.planned+" | "+x.before+" | "+x.after+" | "+(x.reduction?.toFixed(2)??"n/a")+"% | "+(x.combinedReduction?.toFixed(2)??"n/a")+"% |"),
    "","Errors: "+errors+"; capture failures: "+manifest.failures.length+"; observations: "+results.length,
    ...results.filter(r=>r.state==="ERROR").map(r=>r.id+": "+r.error),""].join("\n");
  console.log(md);if(process.env.GITHUB_STEP_SUMMARY)writeFileSync(process.env.GITHUB_STEP_SUMMARY,md,{flag:"a"});
  if(errors||manifest.failures.length||manifest.cases.length!==14||results.length!==14)process.exitCode=1;
}finally{enc.free();}
