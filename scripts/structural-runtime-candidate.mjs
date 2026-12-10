// Verify the compiled product candidate independently against the original
// frozen observations and byte-identical research selections. This is not
// a model utility or native interception qualification.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve, join } from "node:path";
import { pathToFileURL } from "node:url";
import { corpus } from "./showcase-structural-corpus.mjs";
const [input, tokenRoot, dist, out] = process.argv.slice(2);
assert.ok(input && tokenRoot && dist && out);
const load = p => import(pathToFileURL(resolve(dist, "profiles/structural", p)).href);
const { selectStructuralCandidate } = await load("admission.js");
const { decodeStructuralDocker } = await load("docker-decode.js");
const { decodeStructuralTurbo } = await load("turbo-decode.js");
const { encodeStructuralDocker } = await load("docker-encode.js");
const { encodeStructuralTurbo } = await load("turbo-encode.js");
const { createWorkBudget, MAX_WORK, EncoderWorkLimit, commonPrefix } = await load("work.js");
const read = n => new TextDecoder("utf-8", {fatal:true, ignoreBOM:true}).decode(readFileSync(join(input,n)));
const sha = s => createHash("sha256").update(s).digest("hex");
const lock = JSON.parse(readFileSync(join(tokenRoot,"package-lock.json"),"utf8"));
assert.equal(lock.packages["node_modules/@dqbd/tiktoken"].version,"1.0.22");
assert.equal(lock.packages["node_modules/@dqbd/tiktoken"].integrity,"sha512-RYhO8xeHkMNX5Ixqf4M1Ve3siCYJY/dI0yLnlX4M4oIEDOvjMIQ+E+3OUpAaZcWTaMtQJzGcDAghYfllpx3i/w==");
const require = createRequire(join(resolve(tokenRoot),"package.json"));
const enc = require("@dqbd/tiktoken").get_encoding("o200k_base");
const cost = s => enc.encode(s,[],[]).length;
const frozen = new Map(corpus(process.cwd()).map(c=>[c.name,c]));
const receipt = JSON.parse(read("receipt.json"));
assert.equal(receipt.schema,"hugr-lean/structural-admission-research/1");
assert.equal(receipt.results.length,16);
const observation = (command,output) => ({ source:"shell", command, output,
  termination:{kind:"exited",code:0}, completeness:"complete", presentation:"unknown" });
const results = [], controls = [];
const check = (name,fn) => { fn(); controls.push(name); };
const refuse = (o, reason, fn=cost) => {
  const r = selectStructuralCandidate(o,fn);
  assert.equal(r.admitted,false); assert.equal(r.selected,o.output);
  if(reason) assert.equal(r.reason,reason);
};
try {
  for(const row of receipt.results){
    assert.match(row.name,/^[a-z0-9-]+$/);
    const original=frozen.get(row.name.replace(/-valid-duration$/,""));
    assert.ok(original,row.name);
    const raw=read(row.name+".native.txt"), selected=read(row.name+".selected.txt");
    assert.equal(sha(raw),row.nativeSha256); assert.equal(sha(selected),row.selectedSha256);
    const o=observation(original.command,raw);
    const r=selectStructuralCandidate(o,cost);
    assert.deepEqual(r,selectStructuralCandidate(o,cost));
    assert.equal(r.selected,selected,row.name+" selected-byte drift");
    assert.equal(r.admitted,row.admitted,row.name+" admission drift");
    assert.equal(r.reason,row.reason,row.name+" disposition drift");
    assert.equal(cost(raw),row.nativeTokens); assert.equal(cost(r.selected),row.selectedTokens);
    assert.equal(r.viewTokens??null,row.proposalTokens);
    if(r.admitted){
      assert.equal((row.family==="docker"?decodeStructuralDocker(r.selected):decodeStructuralTurbo(r.selected)).raw,raw);
      assert.ok(BigInt(r.viewTokens)*5n<=BigInt(r.originalTokens)*3n);
      assert.throws(()=>row.family==="docker"?decodeStructuralDocker(r.selected.replace(/\nID(?=[=@])/,"\nUNKNOWN")):
        decodeStructuralTurbo(r.selected.replace("\nPrefix=","\nUnexpected=")));
    }
    for(const variant of [{termination:{kind:"exited",code:1}},{termination:{kind:"timed_out"}},
      {termination:{kind:"unknown"}},{completeness:"truncated"},{completeness:"unknown"},
      {presentation:"terminal-rendered"},{source:"other"},{command:"echo unsupported"}]) refuse({...o,...variant});
    results.push({name:row.name,nativeSha256:sha(raw),selectedSha256:sha(r.selected),admitted:r.admitted,reason:r.reason});
  }
  const positive=receipt.results.find(r=>r.admitted&&r.family==="docker");
  assert.ok(positive);
  const raw=read(positive.name+".native.txt"),o=observation("docker ps -a",raw);
  check("token-counter-refusals",()=>{
    refuse(o,"token-accounting",()=>NaN);refuse(o,"token-accounting",()=>0);refuse(o,"token-accounting",()=>1.5);
    refuse(o,"processing-error",()=>{throw Error("tokenizer failure");});refuse(o,"token-floor",()=>100);
    refuse({...o,output:raw.replace("CONTAINER ID","UNKNOWN ID")},"profile-grammar");
  });
  check("budget-exact-boundary-isolation",()=>{
    const a=createWorkBudget(),b=createWorkBudget();
    a.charge(MAX_WORK-1);a.charge(1);assert.equal(a.used,MAX_WORK);
    assert.throws(()=>a.charge(1),EncoderWorkLimit);
    for(const n of [-1,NaN,Infinity,0.5,Number.MAX_SAFE_INTEGER+1])assert.throws(()=>b.charge(n),EncoderWorkLimit);
    assert.equal(b.used,0);b.charge(1);assert.equal(b.used,1);
  });
  check("utf16-prefix",()=>{
    const old=vs=>{let p=vs[0];for(const v of vs)while(!v.startsWith(p))p=p.slice(0,-1);return p;};
    for(const vs of [["abc","a","ab"],["","abc"],["🙂a","🙃b"],["a\u0301","a"],["x".repeat(2048),"x".repeat(2047)+"y"],["a".repeat(2048),"b"]])
      assert.equal(commonPrefix(vs),old(vs));
  });
  const headers=["CONTAINER ID","IMAGE","COMMAND","CREATED","STATUS","PORTS","NAMES"];
  function table(rows){
    const all=[headers,...rows],width=headers.map((_,i)=>Math.max(10,...all.map(r=>r[i].length+3)));
    return {tsv:all.map(r=>r.join("\t")).join("\n")+"\n",raw:all.map(r=>r.map((v,i)=>i===6?v:v.padEnd(width[i])).join("")).join("\n")+"\n"};
  }
  check("docker-dense-and-aggregate-work-refusals",()=>{
    const dense=table([["abcdef123456","a1".repeat(33),"x","2 minutes ago","Up 2 minutes","","one"],["abcdef123457","b2".repeat(33),"x","2 minutes ago","Up 2 minutes","","two"]]);
    assert.equal(encodeStructuralDocker(dense.raw,dense.tsv),undefined);
    const aggregate=table(Array.from({length:150},(_,i)=>{const s=("x"+(100+i)+"z").repeat(30);return [s,s,s,s,s,"","sample"];}));
    assert.ok(Buffer.byteLength(aggregate.raw)<=131072&&Buffer.byteLength(aggregate.tsv)<=131072);
    assert.equal(encodeStructuralDocker(aggregate.raw,aggregate.tsv),undefined);
  });
  check("turbo-dense-and-aggregate-work-refusals",()=>{
    const dense=[0,1].map(i=>"::group::@example/task"+i+":build\n"+("a"+i).repeat(33)+"\n::endgroup::\n").join("");
    assert.equal(encodeStructuralTurbo(dense),undefined);
    const word=(pair,i)=>sha(pair+":"+i).replace(/[0-9]/g,c=>String.fromCharCode(103+Number(c))).slice(0,48);
    const s=Array.from({length:16},(_,i)=>"::group::@example/task"+i+":build\n"+
      Array.from({length:60},(_,pair)=>"A "+word(pair,i)+"\nB "+word(pair,i)+"\n").join("")+"::endgroup::\n").join("");
    assert.ok(Buffer.byteLength(s)<=131072); assert.equal(encodeStructuralTurbo(s),undefined);
  });
  check("inverse-expansion-limits",()=>{
    const dockerGuide=read(positive.name+".selected.txt").split("\n")[1];
    const large="a".repeat(2048);
    const docker=(n,field)=>["Docker "+n+" rows LF",dockerGuide,"ID=abcdef123456","IMAGE="+field,
      'COMMAND="x"',"CREATED=2 minutes ago","STATUS=Up 2 minutes","PORTS=","NAMES=sample","Data",""].join("\n");
    assert.ok(decodeStructuralDocker(docker(2,"abc")).raw.includes("abc"));
    assert.throws(()=>decodeStructuralDocker(docker(256,large)),/expanded byte budget/);
    const pad=["Docker 256 rows LF",dockerGuide,"ID=abcdef123456","IMAGE@0="+large,"IMAGE@1/1=x",
      'COMMAND="x"',"CREATED=2 minutes ago","STATUS=Up 2 minutes","PORTS=","NAMES=sample","Data",""].join("\n");
    assert.throws(()=>decodeStructuralDocker(pad),/padded byte budget/);
    const guide='Row i: join parts; strings literal; ["v",...] values (numbers decimal); ["r",start,step,width?] decimal range; ["c",...] cycle; {"g":[[count,indices,pattern],...]} groups (0-based indices); ["@",id] vector alias.';
    const turbo=(n,part,alias=[])=>["Turbo "+n+" blocks",guide,...alias,'Prefix=""',
      'Part="::group::@example/task:build\\n"',"Part="+JSON.stringify(part),'Part="::endgroup::\\n"','Suffix=""',""].join("\n");
    assert.ok(decodeStructuralTurbo(turbo(2,"ok\n")).raw.includes("ok\n"));
    assert.throws(()=>decodeStructuralTurbo(turbo(256,large)),/expanded byte budget/);
    assert.throws(()=>decodeStructuralTurbo(turbo(256,[["@",1]],["@1="+JSON.stringify(["c",large])])),/expanded byte budget/);
    assert.throws(()=>decodeStructuralTurbo(turbo(2,"\ud800")),/invalid Unicode/);
  });
  check("entry-preflight",()=>{
    assert.equal(encodeStructuralDocker("x".repeat(131073),"x"),undefined);
    assert.equal(encodeStructuralTurbo("x".repeat(131073)),undefined);
    assert.equal(encodeStructuralDocker(null,null),undefined);
    assert.equal(encodeStructuralTurbo(null),undefined);
  });
  const summary={schema:"hugr-lean/compiled-structural-candidate/1",source:"16 frozen observations",cases:results.length,
    admitted:results.filter(x=>x.admitted).length,results,controls,tokenizer:"o200k_base",nativeActivation:false,modelRequests:0};
  writeFileSync(out,JSON.stringify(summary,null,2)+"\n");
  console.log(JSON.stringify({cases:summary.cases,admitted:summary.admitted,controls}));
} finally { enc.free(); }
