// Frozen corpus / actual existing profile grammar / exact local floor.
import assert from "node:assert/strict";
import {readFileSync,writeFileSync,mkdirSync} from "node:fs";
import {join,resolve} from "node:path";
import {createHash} from "node:crypto";
import {createRequire} from "node:module";
import {corpus} from "./showcase-structural-corpus.mjs";
import {selectStructural} from "./structural-production-admission.mjs";
import {decodeCompactDocker} from "./showcase-compact-docker-decoder.mjs";
import {decodeVectorView} from "./showcase-vector-decoder.mjs";

const [input,depRoot,out]=process.argv.slice(2);
assert.ok(input&&depRoot&&out);
const sha=s=>createHash("sha256").update(s).digest("hex");
const decoder=new TextDecoder("utf-8",{fatal:true,ignoreBOM:true});
const read=n=>decoder.decode(readFileSync(join(input,n)));
const require=createRequire(join(resolve(depRoot),"package.json"));
const {get_encoding}=require("@dqbd/tiktoken");
const lock=JSON.parse(readFileSync(join(depRoot,"package-lock.json"),"utf8"));
assert.equal(lock.packages["node_modules/@dqbd/tiktoken"].version,"1.0.22");
assert.equal(lock.packages["node_modules/@dqbd/tiktoken"].integrity,"sha512-RYhO8xeHkMNX5Ixqf4M1Ve3siCYJY/dI0yLnlX4M4oIEDOvjMIQ+E+3OUpAaZcWTaMtQJzGcDAghYfllpx3i/w==");
const enc=get_encoding("o200k_base"),cost=s=>enc.encode(s,[],[]).length;
const receipt=JSON.parse(read("receipt.json"));
assert.equal(receipt.schema,"hugr-lean/vector-compression-research/2");
assert.equal(receipt.candidate,"54681f88d23f7b9041d68251c3075917d15bb2ce");
assert.equal(receipt.cases.length,16);
const frozen=new Map(corpus(process.cwd()).map(c=>[c.name,c]));
const observation=(command,output)=>({source:"shell",command,output,termination:{kind:"exited",code:0},
  completeness:"complete",presentation:"unknown"});
const control=(o,reason,fn=cost)=>{
  const r=selectStructural(o,fn);
  assert.equal(r.admitted,false);assert.equal(r.selected,o.output);
  if(reason)assert.equal(r.reason,reason);
};
const results=[];
try{
  mkdirSync(out);
  for(const row of receipt.cases){
    assert.match(row.name,/^[a-z0-9-]+$/);
    const original=frozen.get(row.name.replace(/-valid-duration$/,""));
    assert.ok(original,row.name);
    const raw=read(row.name+".native.txt");
    assert.equal(cost(raw),row.nativeTokens);
    if(row.nativeSha256)assert.equal(sha(raw),row.nativeSha256);
    if(row.name.endsWith("-valid-duration")){
      assert.ok(raw.includes("About an hour ago")&&!raw.includes("1 hour ago"));
    }else assert.equal(raw,original.native);
    const o=observation(original.command,raw);
    const r=selectStructural(o,cost),repeat=selectStructural(o,cost);
    assert.deepEqual(r,repeat);
    if(row.admissionControl)assert.equal(r.reason,"profile-grammar");
    if(r.admitted){
      const inverse=row.family==="docker"?decodeCompactDocker(r.selected):decodeVectorView(r.selected);
      assert.equal(inverse.raw,raw);
      assert.equal(r.originalTokens,cost(raw));assert.equal(r.viewTokens,cost(r.selected));
      assert.ok(BigInt(r.viewTokens)*5n<=BigInt(r.originalTokens)*3n);
    }else assert.equal(r.selected,raw);
    for(const variant of [{termination:{kind:"exited",code:1}},{termination:{kind:"timed_out"}},
      {termination:{kind:"unknown"}},{completeness:"truncated"},{completeness:"unknown"},
      {presentation:"terminal-rendered"},{source:"other"},{command:"echo unsupported"}]){
      control({...o,...variant});
    }
    results.push({name:row.name,kind:row.kind,family:row.family,nativeTokens:cost(raw),
      selectedTokens:cost(r.selected),nativeSha256:sha(raw),selectedSha256:sha(r.selected),
      admitted:r.admitted,reason:r.reason,proposalTokens:r.viewTokens??null});
    writeFileSync(join(out,row.name+".native.txt"),raw);
    writeFileSync(join(out,row.name+".selected.txt"),r.selected);
  }
  const positive=results.find(r=>r.admitted&&r.family==="docker");
  assert.ok(positive,"a genuine positive must reach the gate");
  const raw=read(positive.name+".native.txt"),o=observation("docker ps -a",raw);
  control(o,"token-accounting",()=>NaN);
  control(o,"token-accounting",()=>0);
  control(o,"token-accounting",()=>1.5);
  control(o,"processing-error",()=>{throw Error("tokenizer failure");});
  control(o,"token-floor",()=>100);
  control({...o,output:raw.replace("CONTAINER ID","UNKNOWN ID")},"profile-grammar");
  const smallTurbo="Packages:\n::group::@example/task:build\ncache miss, executing abc\n::endgroup::\nTasks: 1 successful\n";
  control(observation("turbo build",smallTurbo),"profile-grammar");
  const dockerGuide=readFileSync(join(out,positive.name+".selected.txt"),"utf8").split("\n")[1];
  const turboGuide='Row i: join parts; strings literal; ["v",...] values (numbers decimal); ["r",start,step,width?] decimal range; ["c",...] cycle; {"g":[[count,indices,pattern],...]} groups (0-based indices); ["@",id] vector alias.';
  const large="a".repeat(2048);
  const docker=(n,field)=>["Docker "+n+" rows LF",dockerGuide,"ID=abcdef123456","IMAGE="+field,
    'COMMAND="x"',"CREATED=2 minutes ago","STATUS=Up 2 minutes","PORTS=","NAMES=sample","Data",""].join("\n");
  assert.ok(decodeCompactDocker(docker(2,"abc")).raw.includes("abc"));
  assert.throws(()=>decodeCompactDocker(docker(256,large)),/expanded byte budget/);
  const padBomb=["Docker 256 rows LF",dockerGuide,"ID=abcdef123456","IMAGE@0="+large,
    "IMAGE@1/1=x",'COMMAND="x"',"CREATED=2 minutes ago","STATUS=Up 2 minutes","PORTS=","NAMES=sample","Data",""].join("\n");
  assert.throws(()=>decodeCompactDocker(padBomb),/padded byte budget/);
  const turbo=(n,part,alias=[])=>["Turbo "+n+" blocks",turboGuide,...alias,'Prefix=""',
    'Part="::group::@example/task:build\\n"',"Part="+JSON.stringify(part),
    'Part="::endgroup::\\n"','Suffix=""',""].join("\n");
  assert.ok(decodeVectorView(turbo(2,"ok\n")).raw.includes("ok\n"));
  assert.throws(()=>decodeVectorView(turbo(256,large)),/expanded byte budget/);
  assert.throws(()=>decodeVectorView(turbo(256,[["@",1]],["@1="+JSON.stringify(["c",large])])),/expanded byte budget/);
  assert.throws(()=>decodeVectorView(turbo(2,"\ud800")),/invalid Unicode/);
  const summary={schema:"hugr-lean/structural-admission-research/1",sourceArtifact:16127479257,
    originalCandidate:receipt.candidate,tokenizer:"o200k_base",floor:40,target:[70,90],
    exactNativeGrammar:true,productionActivation:false,modelRequests:0,modelUtilityQualified:false,
    results,controls:"passed"};
  writeFileSync(join(out,"receipt.json"),JSON.stringify(summary,null,2)+"\n");
  console.log(JSON.stringify(summary));
}finally{enc.free();}
