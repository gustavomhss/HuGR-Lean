import test from "node:test";
import assert from "node:assert/strict";
import { decodeIacPlanEvents, proposeIacPlanEvents } from "../src/profiles/iac-plan-events.js";

const count=(s:string)=>Buffer.byteLength(s,"utf8");
const timestamp="2026-01-02T03:04:05.123456Z",ui="terraform.ui";
function fixture(action?:string, tailTransform?:(v:Record<string,unknown>)=>Record<string,unknown>):string {
  const lines=[JSON.stringify({"@level":"info","@message":"version","@module":ui,"@timestamp":timestamp,type:"version"})];
  for(let i=0;i<24;i++){
    const module=i%2?"module.warehouse[\"pátio\"]":"";
    const key=i%2===0?i:"雪 lot "+i,name="record";
    const resource="terraform_data."+name+"["+JSON.stringify(key)+"]",addr=module?module+"."+resource:resource;
    lines.push(JSON.stringify({"@level":"info","@message":addr+": Plan to update","@module":ui,"@timestamp":timestamp,
      change:{resource:{addr,module,resource,implied_provider:"terraform",resource_type:"terraform_data",resource_name:name,resource_key:key},
        action:"update"},type:"planned_change"}));
  }
  lines.push(JSON.stringify({"@level":"info","@message":"Plan: 0 to add, 24 to change, 0 to destroy.","@module":ui,"@timestamp":timestamp,
    changes:{add:0,change:24,remove:0,operation:"plan"},type:"change_summary"}));
  if(action!==undefined){
    const tail={"@level":"info","@message":"Outputs: 2","@module":ui,"@timestamp":timestamp,
      outputs:{unchanged:{sensitive:true,action},new_manifest:{sensitive:false,action:"create"}},type:"outputs"};
    lines.push(JSON.stringify(tailTransform?tailTransform(tail):tail));
  }
  return lines.join("\n")+"\n";
}
test("consolidated codec preserves version-specific wire grammar and exact original",()=>{
  for(const [action,version] of [[undefined,"E1"],["no-op","E2"],["noop","E3"]] as const){
    const source=fixture(action),proposal=proposeIacPlanEvents(source,count);
    assert.ok(proposal);
    assert.equal(proposal.version,version);
    assert.equal(proposal.originalTokens,count(source));
    assert.equal(proposal.viewTokens,count(proposal.text));
    assert.ok(proposal.viewTokens<proposal.originalTokens);
    assert.equal(decodeIacPlanEvents(proposal.text),source);
    if(action)assert.ok(proposal.text.includes("L "+source.trimEnd().split("\n").at(-1)));
  }
});
test("unknown canonical middle event stays literal, invalid stream falls back",()=>{
  const source=fixture("noop"),lines=source.trimEnd().split("\n");
  lines.splice(3,0,JSON.stringify({type:"additional_metadata",value:"keep @1 exactly 雪"}));
  const newSource=lines.join("\n")+"\n",p=proposeIacPlanEvents(newSource,count);
  assert.ok(p);assert.ok(p.text.includes("L "+lines[3]));assert.equal(decodeIacPlanEvents(p.text),newSource);
  assert.equal(proposeIacPlanEvents(source.replace('"@level":"info"','"@level":"error"'),count),undefined);
  assert.equal(proposeIacPlanEvents(source.replace('"@level":"info"','"@level":"info","@level":"info"'),count),undefined);
  assert.equal(proposeIacPlanEvents(source.replace('{"@level"','{ "@level"'),count),undefined);
  assert.equal(proposeIacPlanEvents(source.slice(0,-1),count),undefined);
  assert.equal(proposeIacPlanEvents(fixture("unknown-action"),count),undefined);
  assert.equal(proposeIacPlanEvents(fixture("noop",t=>({...t,"@message":"Outputs: 99"})),count),undefined);
  assert.equal(proposeIacPlanEvents(fixture("noop",t=>({...t,outputs:{unchanged:{sensitive:"false",action:"noop"}}})),count),undefined);
  assert.equal(proposeIacPlanEvents(source+lines[3]+"\n",count),undefined);
});
test("digest, version, groups and truncation are checked",()=>{
  const source=fixture("noop"),p=proposeIacPlanEvents(source,count);
  assert.ok(p);
  // A same-length valid digest mutation must not silently pass.
  const badHash=p.text.replace(/[a-f0-9]{64}/u,"0".repeat(64));
  assert.notEqual(badHash,p.text);
  assert.equal(decodeIacPlanEvents(badHash),undefined);
  assert.equal(decodeIacPlanEvents(p.text.replace("events E3 ","events E2 ")),undefined);
  assert.equal(decodeIacPlanEvents(p.text.replace(/^P \[\d+,/mu,"P [9999,")),undefined);
  assert.equal(decodeIacPlanEvents(p.text.slice(0,-1)),undefined);
  assert.equal(decodeIacPlanEvents(p.text+"extra\n"),undefined);
});
test("invalid count and input/row bounds refuse rather than invent a candidate",()=>{
  const source=fixture();
  for(const invalid of [()=>-1,()=>0,()=>NaN,()=>1.5,()=>Infinity,()=>Number.MAX_SAFE_INTEGER,()=>{throw Error("counter");}])
    assert.equal(proposeIacPlanEvents(source,invalid),undefined);
  assert.equal(proposeIacPlanEvents(source,()=>1),undefined);
  assert.equal(proposeIacPlanEvents(" ".repeat(1024*1024+1),count),undefined);
  assert.equal(decodeIacPlanEvents("\n".repeat(1024*1024+1)),undefined);
  assert.equal(proposeIacPlanEvents(source.replace('"version"','"version\ud800"'),count),undefined);
  const lines=source.trimEnd().split("\n"),row=lines[1]!;
  const dense=[lines[0],...Array(4097).fill(row),lines.at(-1),""].join("\n");
  assert.equal(proposeIacPlanEvents(dense,count),undefined);
});
