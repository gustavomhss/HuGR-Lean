// Deterministic work controls; does not use timing as an acceptance oracle.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {writeFileSync} from "node:fs";
import {createWorkBudget, MAX_WORK, EncoderWorkLimit, commonPrefix} from "./structural-work-budget.mjs";
import {propose,pilotDocker} from "./structural-pilot-docker.mjs";
import {turbo,pilotTurbo} from "./structural-pilot-turbo.mjs";
const out=process.argv[2];
assert.ok(out);
const controls=[];
function check(name,fn){fn();controls.push(name);}
check("budget-exact-boundary-and-isolation",()=>{
  const a=createWorkBudget(),b=createWorkBudget();
  a.charge(MAX_WORK-1);a.charge(1);assert.equal(a.used,MAX_WORK);
  assert.throws(()=>a.charge(1),EncoderWorkLimit);
  for(const n of [-1,NaN,Infinity,0.5,Number.MAX_SAFE_INTEGER+1])assert.throws(()=>b.charge(n),EncoderWorkLimit);
  assert.equal(b.used,0);b.charge(1);assert.equal(b.used,1);
});
check("linear-prefix-equivalent-utf16",()=>{
  const old=vs=>{let p=vs[0];for(const v of vs)while(!v.startsWith(p))p=p.slice(0,-1);return p;};
  for(const vs of [["abc","a","ab"],["","abc"],["🙂a","🙃b"],["a\u0301","a"],["x".repeat(2048),"x".repeat(2047)+"y"],["a".repeat(2048),"b"]])
    assert.equal(commonPrefix(vs),old(vs));
});
const headers=["CONTAINER ID","IMAGE","COMMAND","CREATED","STATUS","PORTS","NAMES"];
function table(rows){
  const all=[headers,...rows],width=headers.map((_,i)=>Math.max(10,...all.map(r=>r[i].length+3)));
  return {tsv:all.map(r=>r.join("\t")).join("\n")+"\n",raw:all.map(r=>r.map((v,i)=>i===6?v:v.padEnd(width[i])).join("")).join("\n")+"\n"};
}
check("docker-dense-fragments-refused-before-search",()=>{
  const t=table([["abcdef123456","a1".repeat(33),"x","2 minutes ago","Up 2 minutes","","one"],["abcdef123457","b2".repeat(33),"x","2 minutes ago","Up 2 minutes","","two"]]);
  assert.throws(()=>propose(t.raw,t.tsv),EncoderWorkLimit);
  assert.equal(pilotDocker(t.raw,t.tsv),undefined);
});
check("docker-aggregate-search-budget-refused",()=>{
  const t=table(Array.from({length:150},(_,i)=>{
    const s=("x"+(100+i)+"z").repeat(30);
    return [s,s,s,s,s,"","sample"];
  }));
  assert.ok(Buffer.byteLength(t.raw)<=131072&&Buffer.byteLength(t.tsv)<=131072);
  assert.throws(()=>propose(t.raw,t.tsv),EncoderWorkLimit);
  assert.equal(pilotDocker(t.raw,t.tsv),undefined);
});
check("turbo-dense-fragments-refused",()=>{
  const s=[0,1].map(i=>"::group::@example/task"+i+":build\n"+("a"+i).repeat(33)+"\n::endgroup::\n").join("");
  assert.throws(()=>turbo(s),EncoderWorkLimit);
  assert.equal(pilotTurbo(s),undefined);
});
check("turbo-repeated-alias-search-budget-refused",()=>{
  const word=(pair,i)=>createHash("sha256").update(pair+":"+i).digest("hex").replace(/[0-9]/g,c=>String.fromCharCode(103+Number(c))).slice(0,48);
  const s=Array.from({length:16},(_,i)=>"::group::@example/task"+i+":build\n"+
    Array.from({length:60},(_,pair)=>"A "+word(pair,i)+"\nB "+word(pair,i)+"\n").join("")+"::endgroup::\n").join("");
  assert.ok(Buffer.byteLength(s)<=131072);
  assert.throws(()=>turbo(s),EncoderWorkLimit);
  assert.equal(pilotTurbo(s),undefined);
});
check("exported-entry-preflight",()=>{
  assert.equal(propose("x".repeat(131073),"x"),undefined);
  assert.equal(turbo("x".repeat(131073)),undefined);
  assert.equal(pilotDocker(null,null),undefined);
  assert.equal(pilotTurbo(null),undefined);
});
writeFileSync(out,JSON.stringify({schema:"hugr-lean/structural-work-controls/1",controls,maxWork:MAX_WORK,maximumNumericRuns:32,productionActivation:false,modelRequests:0},null,2)+"\n");
console.log(JSON.stringify({controls,maxWork:MAX_WORK}));
