// Independent third-cohort evaluation, with frozen source codecs and full index.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {createRequire} from "node:module";
import {readFileSync,writeFileSync,mkdirSync} from "node:fs";
import {join,resolve} from "node:path";
import {encodeKubectlJsonV2,decodeKubectlJsonV2} from "../../src/profiles/kubectl-pods-json-v2-codec.ts";
import {encodeJ2,expandJ2} from "./w04-j2-iac-codec.mjs";
import {encodeStateJ4} from "./w04-j4-state-encoder.mjs";
import {decodeStateJ3} from "./w04-j3-state-codec.mjs";
import {encodeEvents,decodeEvents} from "./w04-iac-event-codec.mjs";
const [captureArg,outputArg,depsArg]=process.argv.slice(2);
if(!captureArg||!outputArg||!depsArg)throw Error("usage: <captures> <output> <tokenizer>");
const input=resolve(captureArg),output=resolve(outputArg);
const require=createRequire(join(resolve(depsArg),"package.json")),enc=require("@dqbd/tiktoken").get_encoding("o200k_base");
const tokens=s=>enc.encode(s,[],[]).length,bytes=s=>Buffer.byteLength(s,"utf8");
const sha=s=>createHash("sha256").update(s).digest("hex");
const exact=b=>{const s=new TextDecoder("utf-8",{fatal:true,ignoreBOM:true}).decode(b);assert.ok(Buffer.from(s).equals(b));return s;};
const engines=["terraform","tofu"],scenarios=["dependency","fleet"],operations=["state","plan","events"];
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
  const out=Object.fromEntries(Object.entries(doc[field].outputs??{}).map(([name,e])=>[name,{value:e.value,sensitive:e.sensitive}]));
  assert.deepEqual(out,state?truth.beforeOutputs:truth.afterOutputs);
  assert.deepEqual(out,row.oracle.outputs);
  for(const r of resources){
    assert.deepEqual(r.values.input,wanted[r.address].input);
    assert.deepEqual(r.values.triggers_replace,wanted[r.address].triggers_replace);
    if(state){assert.deepEqual(r.values.output,wanted[r.address].input);assert.ok(r.values.id);}
  }
  if(state){
    const deps=Object.fromEntries(resources.filter(r=>Object.hasOwn(truth.dependencies,r.address)).map(r=>[r.address,r.depends_on??[]]));
    assert.deepEqual(deps,row.oracle.dependencies);
    return {addresses,formatVersion:doc.format_version};
  }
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
  for(const [name,e] of Object.entries(truth.afterOutputs)){
    const c=doc.output_changes[name];assert.deepEqual(c.before,truth.beforeOutputs[name].value);assert.deepEqual(c.after,e.value);
    assert.equal(c.before_sensitive,truth.beforeOutputs[name].sensitive);assert.equal(c.after_sensitive,e.sensitive);assert.deepEqual(c.actions,["update"]);
  }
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
function profitable(view,source,n){return typeof view==="string"&&bytes(view)<bytes(source)&&tokens(view)<n;}
function recordView(receipt,source,view,decoded,elapsedMs,details={}){
  if(view===undefined){
    results.push({...receipt,...details,state:"NATIVE",effectiveTokens:receipt.nativeTokens,elapsedMs});return;
  }
  assert.equal(decoded,source);assert.equal(sha(decoded),receipt.originalSha);
  assert.ok(profitable(view,source,receipt.nativeTokens));
  const c=tokens(view);
  writeFileSync(join(output,"views",receipt.id+"-"+receipt.arm+".view"),view);
  results.push({...receipt,...details,state:"REDUCED",effectiveTokens:c,elapsedMs,viewSha:sha(view),recoveredSha:sha(decoded)});
}
try{
  mkdirSync(join(output,"views"),{recursive:true});
  const manifest=JSON.parse(readFileSync(join(input,"captures.json"),"utf8"));
  assert.equal(manifest.schema,"hugr-lean/dominance/w04-iac-third/1");assert.equal(manifest.candidate,process.env.GITHUB_SHA);
  const planned=engines.flatMap(engine=>[...scenarios.flatMap(scenario=>operations.map(operation=>({engine,scenario,operation}))),{engine,scenario:"dependency",operation:"diagnostic"}]);
  for(const base of planned){
    const {engine,scenario,operation}=base,id=engine+"-"+scenario+"-"+operation,eligible=operation!=="diagnostic";
    const arms=operation==="state"?["J2","J4"]:operation==="plan"?["J2"]:operation==="events"?["E1"]:["CONTROL"];
    const meta={...base,id,eligible};let receipt=meta;
    try{
      const rows=manifest.cases.filter(x=>x.id===id);assert.equal(rows.length,1);
      const row=rows[0];assert.equal(row.invocations,1);assert.equal(row.eligible,eligible);
      const raw=readFileSync(join(input,row.stdout)),err=readFileSync(join(input,row.stderr));
      assert.equal(raw.length,row.stdoutBytes);assert.equal(err.length,row.stderrBytes);
      assert.equal(sha(raw),row.stdoutSha);assert.equal(sha(err),row.stderrSha);
      const source=exact(raw),n=tokens(source),e=tokens(exact(err));
      receipt={...meta,nativeTokens:n,stderrTokens:e,sourceBytes:raw.length,originalSha:sha(raw),stderrSha:sha(err),exit:row.exit};
      if(!eligible){
        assert.equal(row.state,"CONTROL");assert.ok(row.exit>0);
        const records=source.trimEnd().split("\n").map(l=>JSON.parse(l));
        assert.ok(records.some(r=>r.type==="diagnostic"&&r["@level"]==="error"));
        assert.equal(encodeEvents(source),undefined);
        results.push({...receipt,arm:"CONTROL",state:"NATIVE_CONTROL",effectiveTokens:n});continue;
      }
      assert.equal(row.state,"CAPTURED");assert.equal(row.exit,0);assert.equal(err.length,0);
      const truth=JSON.parse(readFileSync(join(input,engine+"-"+scenario+"-expected.json"),"utf8"));
      const idx=sourceIndex(source,row,truth);
      if(operation==="events"){
        const start=performance.now(),view=encodeEvents(source),elapsedMs=performance.now()-start;
        if(view!==undefined){
          const recovered=decodeEvents(view);assert.equal(recovered,source);
          assert.deepEqual(sourceIndex(recovered,row,truth),idx);
          if(profitable(view,source,n))recordView({...receipt,arm:"E1"},source,view,recovered,elapsedMs,{typedRows:view.split("\n").filter(l=>l.startsWith("P ")).length});
          else recordView({...receipt,arm:"E1"},source,undefined,undefined,elapsedMs);
        }else recordView({...receipt,arm:"E1"},source,undefined,undefined,elapsedMs);
        continue;
      }
      const head=heading(source,row,idx),start=performance.now();
      const inner=encodeKubectlJsonV2(source)?.data;
      let j1,j2,restored,j1Tokens=n;
      if(inner!==undefined){
        assert.equal(decodeKubectlJsonV2(inner),source);
        if(profitable(head+inner,source,n)){
          j1=head+inner;j1Tokens=tokens(j1);
          const outer=encodeJ2(j1,tokens);
          if(outer!==undefined){
            const expanded=expandJ2(outer);assert.equal(expanded,j1);
            assert.equal(decodeKubectlJsonV2(expanded),source);
            if(bytes(outer)<bytes(j1)&&tokens(outer)<j1Tokens)j2=outer;
          }
          if(j2===undefined)j2=j1;
          restored=decodeKubectlJsonV2(j2===j1?j1:expandJ2(j2));
          assert.deepEqual(sourceIndex(restored,row,truth),idx);
        }
      }
      recordView({...receipt,arm:"J2"},source,j2,restored,performance.now()-start,
        {j1Tokens,representation:j2===undefined?"NATIVE":j2===j1?"J1":"J2"});
      if(operation==="state"){
        const t0=performance.now(),body=encodeStateJ4(source,tokens),elapsedMs=performance.now()-t0;
        if(body!==undefined){
          const decoded=decodeStateJ3(body);assert.equal(decoded,source);
          assert.deepEqual(sourceIndex(decoded,row,truth),idx);
          const view=head+body;
          if(profitable(view,source,n))recordView({...receipt,arm:"J4"},source,view,decoded,elapsedMs);
          else recordView({...receipt,arm:"J4"},source,undefined,undefined,elapsedMs);
        }else recordView({...receipt,arm:"J4"},source,undefined,undefined,elapsedMs);
      }
    }catch(error){
      errors++;
      for(const arm of arms)if(!results.some(r=>r.id===id&&r.arm===arm))results.push({...receipt,arm,state:"ERROR",error:String(error)});
    }
  }
  const summary=[];
  for(const arm of ["J2","J4","E1","CONTROL"])for(const engine of ["all",...engines])for(const scenario of ["all",...scenarios])for(const operation of ["all",...operations,"diagnostic"])for(const scope of ["eligible","global"]){
    const group=results.filter(r=>r.arm===arm&&(engine==="all"||r.engine===engine)&&(scenario==="all"||r.scenario===scenario)&&(operation==="all"||r.operation===operation)&&(scope==="global"||r.eligible));
    if(!group.length)continue;
    const ok=group.filter(x=>Number.isInteger(x.effectiveTokens)),sum=k=>ok.reduce((a,x)=>a+x[k],0),n=sum("nativeTokens"),c=sum("effectiveTokens"),e=sum("stderrTokens");
    summary.push({arm,engine,scenario,operation,scope,planned:group.length,measured:ok.length,before:n,after:c,stderr:e,
      reduction:n?100*(1-c/n):null,combinedReduction:n+e?100*(1-(c+e)/(n+e)):null});
  }
  // Predeclared J2/E1 policy only: J4 is a separate comparison, never a per-case replacement.
  const totals=[];
  for(const scope of ["eligible","global"]){
    const planned=results.filter(x=>x.arm!=="J4"&&(scope==="global"||x.eligible));
    const measured=planned.filter(x=>Number.isInteger(x.effectiveTokens)),sum=k=>measured.reduce((a,x)=>a+x[k],0);
    const n=sum("nativeTokens"),c=sum("effectiveTokens"),e=sum("stderrTokens");
    totals.push({scope,planned:planned.length,measured:measured.length,before:n,after:c,stderr:e,reduction:n?100*(1-c/n):null,combinedReduction:n+e?100*(1-(c+e)/(n+e)):null});
  }
  const report={schema:"hugr-lean/dominance/w04-iac-third-score/1",scope:"new controlled local dependency and module fleet; no installed route",
    candidate:process.env.GITHUB_SHA,errors,captureFailures:manifest.failures,results,summary,totals};
  writeFileSync(join(output,"third-report.json"),JSON.stringify(report,null,2)+"\n");
  const md=["# W04 third IaC controlled cohort","","| Arm | Engine | Scenario | Operation | Scope | Cases | Native | Effective | Reduction | Combined |",
    "|---|---|---|---|---|---:|---:|---:|---:|---:|",
    ...summary.filter(x=>x.operation!=="all"&&(x.scenario==="all"||x.engine==="all"&&x.scope==="eligible")).map(x=>"| "+x.arm+" | "+x.engine+" | "+x.scenario+" | "+x.operation+" | "+x.scope+" | "+x.measured+"/"+x.planned+" | "+x.before+" | "+x.after+" | "+(x.reduction?.toFixed(2)??"n/a")+"% | "+(x.combinedReduction?.toFixed(2)??"n/a")+"% |"),
    "","Policy totals (J2/E1; no J4 substitutions): "+JSON.stringify(totals),"Errors: "+errors+"; captures: "+manifest.cases.length+"; capture failures: "+manifest.failures.length+"; arm observations: "+results.length,
    ...results.filter(x=>x.state==="ERROR").map(x=>x.id+" "+x.arm+": "+x.error),""].join("\n");
  console.log(md);if(process.env.GITHUB_STEP_SUMMARY)writeFileSync(process.env.GITHUB_STEP_SUMMARY,md,{flag:"a"});
  if(errors||manifest.failures.length||manifest.cases.length!==14||results.length!==18)process.exitCode=1;
}finally{enc.free();}
