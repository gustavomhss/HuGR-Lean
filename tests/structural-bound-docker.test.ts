import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import type { Observation } from "../src/core/types.js";
import { selectBoundDocker } from "../src/profiles/structural/docker-bound-admission.js";
import { decodeBoundDocker } from "../src/profiles/structural/docker-bound-decode.js";
import { prepareBoundDocker, recoverBoundDocker } from "../src/cli/structural-bound-docker.js";

const header=["CONTAINER ID","IMAGE","COMMAND","CREATED","STATUS","PORTS","NAMES"];
function native(eol="\n"):string{
  const rows=[header,...Array.from({length:8},(_,i)=>[(i+1).toString(16).padStart(12,"0"),
    "busybox:1.37.0",'"sleep 600"',"24 seconds ago","Up "+(i<4?"5":"6")+" seconds","",
    "test-replica-"+String(7-i).padStart(3,"0")])];
  const w=header.map((_,i)=>Math.max(10,...rows.map(r=>r[i]!.length+3)));
  return rows.map(r=>r.map((v,i)=>i===6?v:v.padEnd(w[i]!)).join("")).join(eol)+eol;
}
const observation=(output=native()):Observation=>({source:"shell",command:"docker ps",output,
  termination:{kind:"exited",code:0},completeness:"complete",presentation:"unknown"});
const counter=(raw:string,n:number,view:number)=>(s:string)=>s===raw?n:view;

test("bound candidate exact 70 percent admission and exact native refusal above the floor",()=>{
  const o=observation();
  const yes=selectBoundDocker(o,counter(o.output,100,30));
  assert.equal(yes.admitted,true);
  assert.equal(decodeBoundDocker(yes.selected)?.raw,o.output);
  const no=selectBoundDocker(o,counter(o.output,100,31));
  assert.equal(no.admitted,false);assert.equal(no.selected,o.output);
  assert.equal(no.reason,"token-floor");
  for(const c of [()=>0,()=>NaN,()=>Infinity,()=>-1,()=>1.1,()=>{throw Error("counter");}]){
    const r=selectBoundDocker(o,c);assert.equal(r.admitted,false);assert.equal(r.selected,o.output);
  }
});
test("bound candidate preserves metadata refusals, CRLF and full row identities",()=>{
  const o=observation(native("\r\n"));
  const yes=selectBoundDocker(o,counter(o.output,100,30));assert.equal(yes.admitted,true);
  const inverse=decodeBoundDocker(yes.selected);assert.equal(inverse?.raw,o.output);
  assert.equal(decodeBoundDocker(yes.selected.slice(0,-1)),undefined);
  assert.equal(decodeBoundDocker(yes.selected.replace("hugr-lean recover","unknown recover")),undefined);
  const duplicate=yes.selected.replace(/000000000001/g,"000000000002");
  assert.notEqual(duplicate,yes.selected);assert.equal(decodeBoundDocker(duplicate),undefined);
  const refused:Observation[]=[
    {...o,source:"other"},{...o,completeness:"truncated"},{...o,presentation:"terminal-rendered"},
    {...o,termination:{kind:"exited",code:17}},{...o,command:"docker ps | cat"},
    {...o,output:o.output+"foreign trailer\r\n"},{...o,output:o.output.slice(0,-1)}
  ];
  for(const x of refused){const r=selectBoundDocker(x,()=>1);assert.equal(r.admitted,false);assert.equal(r.selected,x.output);}
});
test("bound candidate publishes only after verified local readback and never substitutes on storage failure",async t=>{
  const directory=await mkdtemp(join(tmpdir(),"lean-bound-docker-test-"));
  t.after(()=>rm(directory,{recursive:true,force:true}));
  const o=observation(),count=counter(o.output,100,30);
  const r=await prepareBoundDocker(o,count,directory);assert.equal(r.admitted,true);
  assert.equal(await recoverBoundDocker(r.selected,directory),o.output);
  const changed=r.selected.replace("000000000001","100000000001");assert.notEqual(changed,r.selected);
  assert.equal(await recoverBoundDocker(changed,directory),undefined);
  assert.equal(await recoverBoundDocker(r.selected,join(directory,"absent")),undefined);
  const file=join(directory,"not-a-directory");await writeFile(file,"unrelated");
  const failed=await prepareBoundDocker(o,count,file);
  assert.equal(failed.admitted,false);assert.equal(failed.selected,o.output);assert.equal(failed.reason,"bound-storage");
});
