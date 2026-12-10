import assert from "node:assert/strict";
import {mkdtemp,rm,writeFile,mkdir} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {test,type TestContext} from "node:test";
import type {Observation} from "../src/core/types.js";
import {RawStore,defaultRawDirectory} from "../src/raw/index.js";
import {prepareHybridDocker} from "../src/cli/structural-hybrid-docker.js";
import {recoverBoundDocker,defaultBoundDockerDirectory} from "../src/cli/structural-bound-docker.js";
import {buildDockerOperationalBodies,attachDockerRecall} from "../src/profiles/structural/docker-operational-encode.js";
import {readDockerOperationalView,verifyDockerOperationalView} from "../src/profiles/structural/docker-operational-read.js";

const HEAD=["CONTAINER ID","IMAGE","COMMAND","CREATED","STATUS","PORTS","NAMES"];
function table(rows:string[][],eol="\n"):string{
  const all=[HEAD,...rows],w=HEAD.map((_,i)=>Math.max(10,...all.map(r=>r[i]!.length+3)));
  return all.map(r=>r.map((v,i)=>i===6?v:v.padEnd(w[i]!)).join("")).join(eol)+eol;
}
function homogeneous():string{
  return table(Array.from({length:8},(_,i)=>[(i+1).toString(16).padStart(12,"0"),"busybox:1.37.0",
    '"sleep 600"',"24 seconds ago","Up 5 seconds","","replica-"+String(7-i).padStart(3,"0")]));
}
function irregular(eol="\n"):string{
  return table([
    ["111111111111","alpine:3.22",'"sleep 600"',"1 second ago","Up Less than a second (Paused)","127.0.0.1:12345->80/tcp","api-a"],
    ["222222222222","busybox:1.37.0",'"sh -c \'exit 7\'"',"2 seconds ago","Exited (7) 1 second ago","","worker-a"],
    ["333333333333","alpine:3.22",'"sleep 600"',"3 seconds ago","Up 2 seconds (unhealthy)","","api-b"],
    ["444444444444","busybox:1.37.0",'"sleep 600"',"4 seconds ago","Created","","worker-b"]
  ],eol);
}
const obs=(output=homogeneous()):Observation=>({source:"shell",command:"docker ps -a",output,
  termination:{kind:"exited",code:0},completeness:"complete",presentation:"unknown"});
async function home(t:TestContext):Promise<string>{
  const dir=await mkdtemp(join(tmpdir(),"lean-hybrid-"));
  const saved={HOME:process.env.HOME,USERPROFILE:process.env.USERPROFILE};
  process.env.HOME=dir;process.env.USERPROFILE=dir;
  t.after(async()=>{
    for(const key of ["HOME","USERPROFILE"] as const){
      const v=saved[key];if(v===undefined)delete process.env[key];else process.env[key]=v;
    }
    await rm(dir,{recursive:true,force:true});
  });
  assert.equal(defaultRawDirectory(),join(dir,".cache","hugr-lean","raw"));return dir;
}
const tokens=(raw:string,strict:number,operations:number,roster:number)=>(s:string):number=>{
  if(s===raw)return 100;
  if(s.endsWith("hugr-lean recover structural<v\n"))return strict;
  if(s.includes(" partial operations ("))return operations;
  if(s.includes(" partial roster ("))return roster;
  return 5;
};
test("hybrid retains full-field typed admission before considering partial output",async t=>{
  await home(t);const o=obs(),r=await prepareHybridDocker(o,tokens(o.output,30,5,4));
  assert.equal(r.admitted,true);assert.equal(r.kind,"strict");
  assert.equal(await recoverBoundDocker(r.selected,defaultBoundDockerDirectory()),o.output);
  assert.deepEqual(await new RawStore().list(),[]);
});
test("hybrid exact 70 percent gate includes the actual locator; no best-of-N",async t=>{
  await home(t);const o=obs();
  const op=await prepareHybridDocker(o,tokens(o.output,90,30,25));
  assert.equal(op.kind,"operations");assert.equal(op.admitted,true);
  const p=readDockerOperationalView(op.selected);assert.ok(p);
  assert.ok(verifyDockerOperationalView(op.selected,o,p.id));assert.equal(await new RawStore().get(p.id),o.output);
  const roster=await prepareHybridDocker(o,tokens(o.output,90,31,30));
  assert.equal(roster.kind,"roster");assert.equal(roster.admitted,true);
  const before=(await new RawStore().list()).length;
  const no=await prepareHybridDocker(o,tokens(o.output,90,31,31));
  assert.equal(no.admitted,false);assert.equal(no.selected,o.output);assert.equal(no.reason,"token-floor");
  // One store publication per attempted partial observation, even if both
  // tiers miss. Never search for a cheaper random recovery ID.
  assert.equal((await new RawStore().list()).length,before+1);
});
test("operational independent reader verifies exact names, health, exit codes and ports",()=>{
  const o=obs(irregular("\r\n")),bodies=buildDockerOperationalBodies(o,s=>s.length);
  assert.ok(bodies);const id="a".repeat(32);
  for(const body of bodies){
    const v=attachDockerRecall(body.body,id),p=readDockerOperationalView(v);assert.ok(p);
    assert.deepEqual(p.fields.get("Names"),["api-a","worker-a","api-b","worker-b"]);
    assert.deepEqual(p.fields.get("State(no times)"),["Up (Paused)","Exited (7)","Up (unhealthy)","Created"]);
    assert.equal(verifyDockerOperationalView(v,o,id),true);
    assert.equal(verifyDockerOperationalView(v,o,"b".repeat(32)),false);
    const changed=v.replace("Exited (7)","Exited (6)");assert.notEqual(v,changed);
    assert.equal(verifyDockerOperationalView(changed,o,id),false);
    assert.equal(readDockerOperationalView(v.slice(0,-1)),undefined);
    if(body.tier==="operations")assert.deepEqual(p.fields.get("Ports"),["127.0.0.1:12345->80/tcp","","",""]);
    else assert.equal(p.fields.has("Ports"),false);
  }
});
test("hybrid preserves unknown, incomplete, failed and ambiguous observations",async t=>{
  await home(t);const o=obs(),count=tokens(o.output,90,30,30);
  for(const input of [
    {...o,completeness:"truncated" as const},{...o,source:"other" as const},
    {...o,termination:{kind:"exited" as const,code:7}},{...o,command:"docker ps | cat"},
    {...o,output:o.output+"unknown trailer\n"},{...o,output:o.output.slice(0,-1)},
    {...o,output:irregular().replace("worker-b","worker-a")}
  ]){
    const r=await prepareHybridDocker(input,count);assert.equal(r.admitted,false);assert.equal(r.selected,input.output);
  }
  assert.deepEqual(await new RawStore().list(),[]);
});
test("hybrid does not substitute after counter, strict persistence or partial readback failure",async t=>{
  await home(t);const o=obs();
  for(const c of [()=>0,()=>NaN,()=>Infinity,()=>{throw Error("counter failed");}]){
    const r=await prepareHybridDocker(o,c);assert.equal(r.admitted,false);assert.equal(r.selected,o.output);
  }
  const fail=t.mock.method(RawStore.prototype,"putViewBound",async()=>{throw Error("unavailable");});
  const strict=await prepareHybridDocker(o,tokens(o.output,30,25,25));assert.equal(strict.admitted,false);assert.equal(strict.selected,o.output);
  assert.equal(strict.reason,"strict-bound-storage");fail.mock.restore();
  assert.deepEqual(await new RawStore().list(),[]);
  const changed=t.mock.method(RawStore.prototype,"get",async()=> "changed");
  const partial=await prepareHybridDocker(o,tokens(o.output,90,30,25));assert.equal(partial.admitted,false);
  assert.equal(partial.reason,"raw-readback");assert.equal(partial.selected,o.output);changed.mock.restore();
});
test("hybrid preserves exact native output when the shared raw directory cannot be opened",async t=>{
  await home(t);const o=obs(),dir=defaultRawDirectory();
  await mkdir(join(dir,".."),{recursive:true});await writeFile(dir,"not a directory");
  const r=await prepareHybridDocker(o,tokens(o.output,90,30,25));
  assert.equal(r.admitted,false);assert.equal(r.reason,"raw-storage");assert.equal(r.selected,o.output);
});

test("row roster keeps default and special states attached to original names",()=>{
  const o=obs(table([
    ["111111111111","alpine:3.22",'"sleep 600"',"1 second ago","Up 1 second","","api"],
    ["222222222222","alpine:3.22",'"sleep 600"',"1 second ago","Up 1 second (Paused)","","batch"],
    ["333333333333","alpine:3.22",'"sleep 600"',"1 second ago","Up 1 second","","cache"],
    ["444444444444","alpine:3.22",'"sleep 600"',"1 second ago","Up 1 second (unhealthy)","","db"],
  ]));
  const id="a".repeat(32),b=buildDockerOperationalBodies(o,s=>s.length)?.find(b=>b.body.includes("Name|State (default Up)"));assert.ok(b);
  const view=attachDockerRecall(b.body,id),v=readDockerOperationalView(view);assert.ok(v);
  assert.deepEqual(v.fields.get("Names"),["api","batch","cache","db"]);
  assert.deepEqual(v.fields.get("State(no times)"),["Up","Up (Paused)","Up","Up (unhealthy)"]);
  assert.ok(verifyDockerOperationalView(view,o,id));
  for(const bad of [view.replace("batch|Up (Paused)","batch"),view.replace("cache\n","api\n"),
    view.replace("api\nbatch|Up (Paused)","batch|Up (Paused)\napi"),
    view.replace("db|Up (unhealthy)","db|Up (healthy)"),
    view.replace("State (default Up)","State"),view.replace("batch|Up (Paused)","batch|Up|Paused")])
    assert.equal(verifyDockerOperationalView(bad,o,id),false);
});
test("hybrid chooses the cheapest verified same-tier view with one actual locator",async t=>{
  await home(t);const o=obs(),base=tokens(o.output,90,31,31);
  const r=await prepareHybridDocker(o,s=>s.includes("Name|State (default Up)")?25:base(s));
  assert.equal(r.kind,"roster");assert.ok(r.selected.includes("Name|State (default Up)"));
  const parsed=readDockerOperationalView(r.selected);assert.ok(parsed);
  assert.equal(await new RawStore().get(parsed.id),o.output);
  assert.equal((await new RawStore().list()).length,1);
});
