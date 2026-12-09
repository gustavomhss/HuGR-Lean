// Research-only. Score exact native local IaC report captures, not a process route.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {createRequire} from "node:module";
import {mkdirSync,readFileSync,writeFileSync} from "node:fs";
import {join,resolve} from "node:path";
import {parseJson} from "../../src/core/structured-json.ts";
import {encodeKubectlJsonV2,decodeKubectlJsonV2} from "../../src/profiles/kubectl-pods-json-v2-codec.ts";
import {safeJsonText} from "../../src/profiles/kubectl-pods-json-model.ts";
import {encodeTable3,decodeTable3} from "./.w04-iac-t3-frozen.mjs";

const [captureArg,outputArg,depsArg]=process.argv.slice(2);
if(!captureArg||!outputArg||!depsArg)throw Error("usage: <captures> <output> <tokenizer-prefix>");
const input=resolve(captureArg),output=resolve(outputArg);
const require=createRequire(join(resolve(depsArg),"package.json"));
const enc=require("@dqbd/tiktoken").get_encoding("o200k_base");
const tokens=s=>enc.encode(s,[],[]).length;
const bytes=s=>Buffer.byteLength(s);
const sha=b=>createHash("sha256").update(b).digest("hex");
const LIMIT=1024*1024;
const decoder=new TextDecoder("utf-8",{fatal:true,ignoreBOM:true});
const exact=b=>{const s=decoder.decode(b);assert.ok(Buffer.from(s).equals(b),"UTF-8 roundtrip");return s;};
const engines=["terraform","tofu"],scenarios=["small","repeated","varied"],operations=["state","events","plan"],arms=["J1","T3"];
const plans={small:{before:1,after:1,changes:{add:0,change:0,remove:0}},
  repeated:{before:32,after:32,changes:{add:8,change:12,remove:8}},
  varied:{before:24,after:24,changes:{add:6,change:8,remove:6}}};

function frame(source,operation){
  if(!safeJsonText(source))return;
  if(operation!=="events")return parseJson(source)?source:undefined;
  if(!source.endsWith("\n")||source.includes("\r"))return;
  const lines=source.slice(0,-1).split("\n");
  if(lines.some(l=>!l||parseJson(l)?.kind!=="object"))return;
  const framed="["+lines.join(",")+"]\n";
  if(bytes(framed)>LIMIT)return;
  return unframe(framed,operation)===source?framed:undefined;
}
function unframe(framed,operation){
  if(operation!=="events")return framed;
  const root=parseJson(framed);
  if(root?.kind!=="array"||!root.items.length||root.items.some(x=>x.kind!=="object"))return;
  const values=root.items.map(n=>framed.slice(...n.span));
  if(values.some(x=>x.includes("\n")||x.includes("\r")))return;
  const restored=values.join("\n")+"\n";
  return "["+values.join(",")+"]\n"===framed?restored:undefined;
}
function index(source,operation){
  if(operation==="events"){
    const records=source.trimEnd().split("\n").map(s=>JSON.parse(s));
    const counts=new Map();
    for(const r of records){assert.equal(typeof r.type,"string");counts.set(r.type,(counts.get(r.type)??0)+1);}
    const summary=records.filter(r=>r.type==="change_summary");assert.equal(summary.length,1);
    return {records:records.length,eventTypes:Object.fromEntries(counts),changes:summary[0].changes};
  }
  const obj=JSON.parse(source);
  const resources=(operation==="state"?obj.values:obj.planned_values).root_module.resources??[];
  const addresses=resources.map(x=>x.address);
  if(operation==="state")return {addresses,formatVersion:obj.format_version};
  const groups=new Map();
  for(const row of obj.resource_changes??[]){
    const action=JSON.stringify(row.change.actions);
    const arr=groups.get(action)??[];arr.push(row.address);groups.set(action,arr);
  }
  return {plannedAddresses:addresses,changes:[...groups].map(([actions,addresses])=>({actions:JSON.parse(actions),addresses})),formatVersion:obj.format_version};
}
function checkOracle(source,row,truth){
  const x=index(source,row.operation),o=row.oracle,p=plans[row.scenario];
  assert.ok(o,"capture oracle absent");
  if(row.operation==="state"){
    assert.equal(x.addresses.length,p.before);assert.deepEqual([...x.addresses].sort(),o.addresses);
    assert.deepEqual([...x.addresses].sort(),[...truth.before].sort());assert.equal(x.formatVersion,o.formatVersion);
  }else if(row.operation==="plan"){
    assert.equal(x.plannedAddresses.length,p.after);assert.deepEqual([...x.plannedAddresses].sort(),o.addresses);
    assert.deepEqual([...x.plannedAddresses].sort(),[...truth.after].sort());
    const actions=Object.fromEntries(x.changes.flatMap(g=>g.addresses.map(a=>[a,g.actions])));
    assert.deepEqual(actions,o.actions);
    for(const [address,action] of Object.entries(actions))assert.deepEqual(action,truth.actions[address]);
    for(const address of Object.keys(truth.actions))if(!Object.hasOwn(actions,address))assert.deepEqual(truth.actions[address],["no-op"]);
    assert.equal(x.formatVersion,o.formatVersion);
  }else{
    assert.deepEqual(x.eventTypes,o.eventTypes);assert.deepEqual(x.changes,o.changes);
    assert.equal(x.records,o.records);
    for(const [k,v] of Object.entries(p.changes))assert.equal(x.changes[k],v);
    assert.equal(x.changes.operation,"plan");
  }
  return x;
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
  assert.equal(manifest.schema,"hugr-lean/dominance/w04-iac-captures/1");
  assert.equal(manifest.candidate,process.env.GITHUB_SHA);
  mkdirSync(output,{recursive:true});
  const views=join(output,"views");mkdirSync(views,{recursive:true});
  for(const engine of engines)for(const scenario of scenarios)for(const operation of operations){
    const id=engine+"-"+scenario+"-"+operation,base={id,engine,scenario,operation,eligible:scenario!=="small"};
    let raw,source,framed,head,n,e;
    try{
      const matches=manifest.cases.filter(c=>c.id===id);assert.equal(matches.length,1,"missing or duplicate capture");
      const row=matches[0];assert.equal(row.state,"CAPTURED");assert.equal(row.invocations,1);assert.equal(row.exit,0);
      raw=readFileSync(join(input,row.stdout));const stderr=readFileSync(join(input,row.stderr));
      assert.equal(raw.length,row.stdoutBytes);assert.equal(stderr.length,row.stderrBytes);
      assert.equal(sha(raw),row.stdoutSha);assert.equal(sha(stderr),row.stderrSha);assert.equal(stderr.length,0);
      source=exact(raw);n=tokens(source);e=tokens(exact(stderr));
      const truth=JSON.parse(readFileSync(join(input,engine+"-"+scenario+"-expected.json"),"utf8"));
      const summary=checkOracle(source,row,truth);
      head=heading(source,row,summary);framed=frame(source,operation);
      if(framed!==undefined)assert.equal(unframe(framed,operation),source);
    }catch(error){
      errors++;for(const arm of arms)results.push({...base,arm,state:"ERROR",error:String(error)});continue;
    }
    for(const arm of arms){
      const receipt={...base,arm,nativeTokens:n,stderrTokens:e,sourceBytes:raw.length,originalSha:sha(raw)};
      try{
        const start=performance.now();
        const body=framed===undefined?undefined:arm==="J1"?encodeKubectlJsonV2(framed)?.data:encodeTable3(framed,tokens);
        const elapsedMs=performance.now()-start;
        if(body===undefined){results.push({...receipt,state:"PASSTHROUGH",effectiveTokens:n,elapsedMs});continue;}
        const restored=arm==="J1"?decodeKubectlJsonV2(body):decodeTable3(body);
        assert.equal(restored,framed);
        const original=unframe(restored,operation);
        assert.equal(original,source);assert.ok(Buffer.from(original).equals(raw));
        const view=head+body,c=tokens(view),reduced=c<n&&bytes(view)<raw.length;
        if(reduced)writeFileSync(join(views,id+"-"+arm+".view"),view);
        results.push({...receipt,state:reduced?"REDUCED":"NOT_SMALLER",candidateTokens:c,effectiveTokens:reduced?c:n,
          viewSha:sha(view),recoveredSha:sha(original),elapsedMs});
      }catch(error){errors++;results.push({...receipt,state:"ERROR",error:String(error)});}
    }
  }
  // Explicit framing check: escaped newline stays inside a native record.
  const sample='{"type":"version","message":"one\\ntwo"}\n{"type":"summary","count":0.1250}\n';
  const framed=frame(sample,"events");assert.ok(framed);assert.equal(unframe(framed,"events"),sample);
  assert.equal(frame(sample.slice(0,-1),"events"),undefined);
  assert.equal(frame(sample.replace('"type":"summary"','"type":"summary","type":"duplicate"'),"events"),undefined);
  assert.equal(frame('{"type":}\n',"events"),undefined);
  const summary=[];
  for(const arm of arms)for(const engine of ["all",...engines])for(const operation of ["all",...operations])for(const scope of ["eligible","global"]){
    const planned=results.filter(x=>x.arm===arm&&(engine==="all"||x.engine===engine)&&(operation==="all"||x.operation===operation)&&(scope==="global"||x.eligible));
    const measured=planned.filter(x=>Number.isInteger(x.effectiveTokens));
    const sum=k=>measured.reduce((a,x)=>a+x[k],0),n=sum("nativeTokens"),c=sum("effectiveTokens"),e=sum("stderrTokens");
    summary.push({arm,engine,operation,scope,planned:planned.length,measured:measured.length,before:n,after:c,stderr:e,
      reduction:n?100*(1-c/n):null,combinedReduction:n+e?100*(1-(c+e)/(n+e)):null});
  }
  const report={schema:"hugr-lean/dominance/w04-iac-study/1",candidate:process.env.GITHUB_SHA,scope:"local controlled IaC; no native route",
    errors,captureFailures:manifest.failures,results,summary};
  writeFileSync(join(output,"iac-report.json"),JSON.stringify(report,null,2)+"\n");
  const md=["# W04 local IaC report feasibility","","| Arm | Engine | Operation | Scope | Cases | Native | Effective | Reduction | Combined |",
    "|---|---|---|---|---:|---:|---:|---:|---:|",
    ...summary.map(x=>"| "+x.arm+" | "+x.engine+" | "+x.operation+" | "+x.scope+" | "+x.measured+"/"+x.planned+" | "+x.before+" | "+x.after+" | "+(x.reduction?.toFixed(2)??"n/a")+"% | "+(x.combinedReduction?.toFixed(2)??"n/a")+"% |"),
    "","Errors: "+errors+"; capture failures: "+manifest.failures.length+"; observations: "+results.length,
    ...results.filter(r=>r.state==="ERROR").map(r=>r.id+" "+r.arm+": "+r.error),
    "","No runtime coverage or customer-cluster claims."].join("\n")+"\n";
  console.log(md);if(process.env.GITHUB_STEP_SUMMARY)writeFileSync(process.env.GITHUB_STEP_SUMMARY,md,{flag:"a"});
  if(errors||manifest.failures.length||manifest.cases.length!==18||results.length!==36)process.exitCode=1;
}finally{enc.free();}
