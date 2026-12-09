// Exact E1/E2 replay over three immutable cohorts; no producer invocation.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {createRequire} from "node:module";
import {readFileSync,writeFileSync,mkdirSync} from "node:fs";
import {join,resolve} from "node:path";
import {encodeEvents,decodeEvents} from "./w04-iac-event-codec.mjs";
import {encodeEventsE2,decodeEventsE2} from "./w04-e2-iac-event-codec.mjs";

const args=process.argv.slice(2).map(x=>resolve(x));
if(args.length!==6)throw Error("usage: <initial> <initial E1> <second> <third> <output> <tokenizer>");
const [initial,firstE1,second,third,out,deps]=args;
const require=createRequire(join(deps,"package.json")),encoder=require("@dqbd/tiktoken").get_encoding("o200k_base");
const tokens=s=>encoder.encode(s,[],[]).length,sha=s=>createHash("sha256").update(s).digest("hex"),bytes=s=>Buffer.byteLength(s);
const exact=b=>{const s=new TextDecoder("utf-8",{fatal:true,ignoreBOM:true}).decode(b);assert.ok(Buffer.from(s).equals(b));return s;};
const json=(d,n)=>JSON.parse(readFileSync(join(d,n),"utf8"));
const profitable=(v,s,n)=>typeof v==="string"&&bytes(v)<bytes(s)&&tokens(v)<n;
const results=[];let errors=0,control;
function verifyRecords(source,row,truth){
  const records=source.slice(0,-1).split("\n").map(l=>JSON.parse(l));
  assert.ok(source.endsWith("\n"));
  const changes=records.filter(r=>r.type==="planned_change"),actual={};
  for(const r of changes){const a=r.change.resource.addr;assert.ok(!Object.hasOwn(actual,a));actual[a]=r.change.action;}
  const expected=Object.fromEntries(Object.entries(truth.actions).filter(([,a])=>a[0]!=="no-op")
    .map(([addr,a])=>[addr,a.length===2?"replace":a[0]]));
  assert.deepEqual(actual,expected);
  const summary=records.filter(r=>r.type==="change_summary");assert.equal(summary.length,1);
  assert.deepEqual(summary[0].changes,row.oracle.changes);
  for(const [k,v] of Object.entries(truth.summary))assert.equal(summary[0].changes[k],v);
  const counts={};for(const r of records)counts[r.type]=(counts[r.type]??0)+1;
  assert.deepEqual(counts,row.oracle.eventTypes);
  if(truth.afterOutputs&&Object.keys(truth.afterOutputs).length){
    const output=records.filter(r=>r.type==="outputs");assert.equal(output.length,1);
    assert.deepEqual(output[0].outputs,Object.fromEntries(Object.entries(truth.afterOutputs).map(([name,e])=>
      [name,{sensitive:e.sensitive,action:"update"}])));
  }
  return records;
}
try{
  mkdirSync(join(out,"views"),{recursive:true});
  const first=json(firstE1,"event-report.json");
  assert.equal(first.candidate,"b8cd177c7a1f543d282f62579e307f2fe1078535");assert.equal(first.errors,0);
  const datasets=[
    ["initial",initial,first,"a34ad9a987c8427c78140515294fd497243f081a",6],
    ["second",second,json(join(second,"iac-results"),"holdout-report.json"),"90660a154a403fe446cbcff66c5572351e3c1a9b",6],
    ["third",third,json(join(third,"iac-results"),"third-report.json"),"5d753655d2eb5fab452ad4257a379d17bf5def4a",6]
  ];
  for(const [dataset,dir,prior,head,expectedCount] of datasets){
    const cap=join(dir,"iac-captures"),manifest=json(cap,"captures.json");
    assert.equal(manifest.candidate,head);assert.equal(manifest.failures.length,0);assert.equal(prior.errors,0);
    if(dataset!=="initial")assert.equal(prior.candidate,head);
    const rows=manifest.cases.filter(x=>x.operation==="events"||x.operation==="diagnostic");
    assert.equal(rows.length,expectedCount);
    for(const row of rows){
      const receipt={dataset,id:row.id,engine:row.engine,scenario:row.scenario,operation:row.operation,eligible:row.eligible};
      try{
        const raw=readFileSync(join(cap,row.stdout)),err=readFileSync(join(cap,row.stderr));
        assert.equal(sha(raw),row.stdoutSha);assert.equal(sha(err),row.stderrSha);
        assert.equal(raw.length,row.stdoutBytes);assert.equal(err.length,row.stderrBytes);assert.equal(row.invocations,1);
        const source=exact(raw),n=tokens(source),e=tokens(exact(err));
        Object.assign(receipt,{nativeTokens:n,stderrTokens:e,sourceBytes:raw.length,originalSha:sha(raw),stderrSha:sha(err),exit:row.exit});
        if(row.operation==="diagnostic"){
          assert.ok(row.exit>0);assert.ok(source.trimEnd().split("\n").map(l=>JSON.parse(l)).some(r=>r.type==="diagnostic"&&r["@level"]==="error"));
          assert.equal(encodeEvents(source),undefined);assert.equal(encodeEventsE2(source),undefined);
          results.push({...receipt,state:"NATIVE_CONTROL",e1Tokens:n,e2Tokens:n});continue;
        }
        assert.equal(row.exit,0);assert.equal(err.length,0);
        const truth=json(cap,row.engine+"-"+row.scenario+"-expected.json");
        const records=verifyRecords(source,row,truth);
        const previous=prior.results.find(x=>x.id===row.id&&(dataset==="initial"||x.arm==="E1"));assert.ok(previous);
        assert.equal(previous.originalSha,sha(raw));assert.equal(previous.nativeTokens,n);
        const start=performance.now();let v1=encodeEvents(source);
        if(v1!==undefined)assert.equal(decodeEvents(v1),source);
        if(!profitable(v1,source,n))v1=undefined;
        const c1=v1===undefined?n:tokens(v1);
        assert.equal(c1,previous.effectiveTokens,"frozen E1 disposition");
        if(v1!==undefined)assert.equal(sha(v1),previous.viewSha,"frozen E1 view");
        let v=v1,format=v1===undefined?"NATIVE":"E1",decoded=v1===undefined?undefined:source;
        if(v1===undefined){
          const v2=encodeEventsE2(source);
          if(v2!==undefined){
            const recovered=decodeEventsE2(v2);assert.equal(recovered,source);
            assert.deepEqual(verifyRecords(recovered,row,truth),records);
            if(profitable(v2,source,n)){
              v=v2;format="E2";decoded=recovered;
              if(!control)control={source,view:v2};
            }
          }
        }
        const elapsedMs=performance.now()-start;
        if(v===undefined){
          results.push({...receipt,state:"NATIVE",e1Tokens:c1,e2Tokens:n,elapsedMs});continue;
        }
        assert.equal(decoded,source);assert.ok(Buffer.from(decoded).equals(raw));
        const c=tokens(v);
        writeFileSync(join(out,"views",dataset+"-"+row.id+".view"),v);
        results.push({...receipt,state:"REDUCED",format,e1Tokens:c1,e2Tokens:c,elapsedMs,viewSha:sha(v),recoveredSha:sha(decoded),
          typedRows:v.split("\n").filter(l=>l.startsWith("P ")).length});
      }catch(error){errors++;results.push({...receipt,state:"ERROR",error:String(error)});}
    }
  }
  assert.equal(results.length,18);assert.ok(control,"no valid E2 tail control");
  const {source,view}=control,lines=source.slice(0,-1).split("\n"),tail=JSON.parse(lines.at(-1));
  assert.equal(tail.type,"outputs");assert.equal(decodeEventsE2(view),source);
  const controls=[];
  function rejectSource(name,lines){
    assert.equal(encodeEventsE2(lines.join("\n")+"\n"),undefined,name);controls.push(name);
  }
  rejectSource("unknown-tail",[...lines.slice(0,-1),JSON.stringify({...tail,type:"unknown_event"})]);
  rejectSource("duplicate-output-tail",[...lines,lines.at(-1)]);
  rejectSource("output-before-summary",[...lines.slice(0,-2),lines.at(-1),lines.at(-2)]);
  rejectSource("duplicate-summary",[...lines.slice(0,-1),lines.at(-2),lines.at(-1)]);
  const bad=structuredClone(tail);bad.outputs[Object.keys(bad.outputs)[0]].sensitive="false";
  rejectSource("nonboolean-sensitivity",[...lines.slice(0,-1),JSON.stringify(bad)]);
  rejectSource("bad-output-count",[...lines.slice(0,-1),JSON.stringify({...tail,"@message":"Outputs: 999"})]);
  rejectSource("native-diagnostic",[...lines.slice(0,-2),'{"type":"diagnostic","@level":"warn","message":"native warning"}',...lines.slice(-2)]);
  for(const [name,v] of [["digest",view.replace(/[a-f0-9]{64}/u,"0".repeat(64))],["truncate",view.slice(0,-1)],["extra",view+"extra\n"]]){
    assert.equal(decodeEventsE2(v),undefined,name);controls.push(name);
  }
  const summary=[];
  for(const dataset of ["all","initial","second","third"])for(const engine of ["all","terraform","tofu"])for(const scope of ["eligible","global"]){
    const group=results.filter(x=>(dataset==="all"||x.dataset===dataset)&&(engine==="all"||x.engine===engine)&&(scope==="global"||x.eligible));
    if(!group.length)continue;
    const measured=group.filter(x=>Number.isInteger(x.e2Tokens)),sum=k=>measured.reduce((a,x)=>a+x[k],0),
      n=sum("nativeTokens"),a=sum("e1Tokens"),b=sum("e2Tokens"),e=sum("stderrTokens");
    summary.push({dataset,engine,scope,planned:group.length,measured:measured.length,before:n,e1:a,e2:b,stderr:e,
      oldReduction:n?100*(1-a/n):null,reduction:n?100*(1-b/n):null,combinedReduction:n+e?100*(1-(b+e)/(n+e)):null});
  }
  const report={schema:"hugr-lean/dominance/w04-iac-e2/1",scope:"development replay; frozen E1 plus E2 literal tail",candidate:process.env.GITHUB_SHA,errors,controls,results,summary};
  writeFileSync(join(out,"e2-report.json"),JSON.stringify(report,null,2)+"\n");
  const md=["# W04 exact E2 output-tail replay","","| Dataset | Engine | Scope | Cases | Native | E1 | E1+E2 | Reduction |",
    "|---|---|---|---:|---:|---:|---:|---:|",...summary.map(x=>"| "+x.dataset+" | "+x.engine+" | "+x.scope+" | "+x.measured+"/"+x.planned+" | "+x.before+" | "+x.e1+" | "+x.e2+" | "+(x.reduction?.toFixed(2)??"n/a")+"% |"),
    "","Errors: "+errors+"; observations: "+results.length+"; controls: "+controls.length,
    ...results.filter(x=>x.state==="ERROR").map(x=>x.id+": "+x.error),""].join("\n");
  console.log(md);if(process.env.GITHUB_STEP_SUMMARY)writeFileSync(process.env.GITHUB_STEP_SUMMARY,md,{flag:"a"});
  if(errors||results.length!==18)process.exitCode=1;
}finally{encoder.free();}
