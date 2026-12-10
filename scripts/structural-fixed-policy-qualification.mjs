// Research qualification only. Same frozen 16 cases + independently generated controls.
// The pilot never consults tokenizer costs; this harness measures and gates afterwards.
import assert from "node:assert/strict";
import {readFileSync,writeFileSync,mkdirSync} from "node:fs";
import {join,resolve} from "node:path";
import {createHash} from "node:crypto";
import {createRequire} from "node:module";
import {pilotDocker} from "./structural-pilot-docker.mjs";
import {pilotTurbo} from "./structural-pilot-turbo.mjs";
import {decodeCompactDocker} from "./showcase-compact-docker-decoder.mjs";
import {decodeVectorView} from "./showcase-vector-decoder.mjs";
const [input,depRoot,out]=process.argv.slice(2);
assert.ok(input&&depRoot&&out);
const read=(n)=>readFileSync(join(input,n),"utf8");
const sha=s=>createHash("sha256").update(s).digest("hex");
const require=createRequire(join(resolve(depRoot),"package.json"));
const {get_encoding}=require("@dqbd/tiktoken");
const lock=JSON.parse(readFileSync(join(depRoot,"package-lock.json"),"utf8"));
assert.equal(lock.packages["node_modules/@dqbd/tiktoken"].version,"1.0.22");
assert.equal(lock.packages["node_modules/@dqbd/tiktoken"].integrity,"sha512-RYhO8xeHkMNX5Ixqf4M1Ve3siCYJY/dI0yLnlX4M4oIEDOvjMIQ+E+3OUpAaZcWTaMtQJzGcDAghYfllpx3i/w==");
const enc=get_encoding("o200k_base"),size=s=>enc.encode(s,[],[]).length;
const receipt=JSON.parse(read("receipt.json"));
assert.equal(receipt.schema,"hugr-lean/vector-compression-research/2");
assert.equal(receipt.candidate,"54681f88d23f7b9041d68251c3075917d15bb2ce");
assert.equal(receipt.cases.length,16);
const results=[];
function qualify(name,family,raw,tsv,kind,allowed=true){
  const first=allowed?(family==="docker"?pilotDocker(raw,tsv):pilotTurbo(raw)):undefined;
  const repeat=allowed?(family==="docker"?pilotDocker(raw,tsv):pilotTurbo(raw)):undefined;
  assert.equal(first,repeat,"determinism");
  if(first!==undefined){
    assert.equal((family==="docker"?decodeCompactDocker(first):decodeVectorView(first)).raw,raw);
    if(family==="docker")assert.equal(decodeCompactDocker(first).tsv,tsv);
  }
  const nativeTokens=size(raw),proposalTokens=first===undefined?null:size(first);
  const reduction=proposalTokens===null?null:100*(1-proposalTokens/nativeTokens);
  const admitted=first!==undefined&&reduction>=40;
  const selected=admitted?first:raw;
  assert.ok(!admitted||size(selected)<=nativeTokens*0.6+1e-8);
  if(!admitted)assert.equal(selected,raw);
  results.push({name,family,kind,allowed,nativeTokens,proposalTokens,proposalReductionPct:reduction,
    admitted,selectedTokens:size(selected),nativeSha256:sha(raw),selectedSha256:sha(selected),
    proof:first===undefined?"unchanged native": "exact inverse, deterministic output",
    reason:admitted?"floor met in qualification harness":!allowed?"previously invalid control":first===undefined?"no safe byte-beneficial proposal":"below token floor"});
  writeFileSync(join(out,name+".native.txt"),raw);
  writeFileSync(join(out,name+".selected.txt"),selected);
}
function table(rows,eol="\n"){
  const header=["CONTAINER ID","IMAGE","COMMAND","CREATED","STATUS","PORTS","NAMES"];
  const a=[header,...rows],width=header.map((_,i)=>Math.max(10,...a.map(r=>r[i].length+3)));
  return {raw:a.map(r=>r.map((s,i)=>i===6?s:s.padEnd(width[i])).join("")).join(eol)+eol,
    tsv:a.map(r=>r.join("\t")).join(eol)+eol};
}
function controls(){
  const rows=Array.from({length:24},(_,i)=>[
    sha("independent-id-"+i).slice(0,12),"registry.invalid/holdout/team"+(i%4)+"/v"+(100+i*3),
    '"run --job '+(i*7+13)+'"',(i+8)+" minutes ago",i%3?"Up "+(i+2)+" minutes":"Exited ("+(i%8)+") 9 minutes ago",
    i%4?"":(19000+i)+"->8080/tcp","holdout-"+(i+1)
  ]);
  const t=table(rows,"\r\n");qualify("control-docker-crlf-mixed", "docker",t.raw,t.tsv,"generated-holdout");
  const odd=table(rows.map((r,i)=>r.map((v,j)=>j===1&&i===1?"literal{slot}":v)));
  assert.equal(pilotDocker(odd.raw,odd.tsv),undefined,"literal brace ambiguity refused");
  assert.equal(pilotDocker(t.raw+"unexpected",t.tsv),undefined,"native mismatch refused");
  assert.equal(pilotDocker(t.raw,t.tsv.replace("CONTAINER ID","MISSING")),undefined,"header mismatch refused");
  const empty=table(rows.map(r=>[...r.slice(0,6),""]));
  qualify("control-docker-empty-final","docker",empty.raw,empty.tsv,"generated-holdout");
  const blocks=Array.from({length:12},(_,i)=>[
    "::group::@holdout/task-"+(i+5)+":build",
    "cache miss, executing "+sha("holdout-cache-"+i).slice(0,16),
    "common build output", "warning "+(i*19+5)+" from file"+(i+1)+".ts",
    "::endgroup::"
  ].join("\n")+"\n");
  const raw="Packages:\n"+blocks.join("")+"Tasks: 12 successful\n";
  qualify("control-turbo-variable","turbo",raw,undefined,"generated-holdout");
  assert.equal(pilotTurbo(raw.replace("::endgroup::\n","")),undefined,"unclosed block refused");
  assert.equal(pilotTurbo(raw.replace("common build output","::group::nested")),undefined,"nested block refused");
  assert.equal(pilotTurbo("x".repeat(131073)),undefined,"size bound");
  assert.equal(pilotDocker("x".repeat(131073),t.tsv),undefined,"size bound");
}
try{
  mkdirSync(out,{recursive:false});
  for(const row of receipt.cases){
    assert.match(row.name,/^[a-z0-9-]+$/);
    const raw=read(row.name+".native.txt");
    assert.equal(size(raw),row.nativeTokens);
    if(row.admissionControl){qualify(row.name,row.family,raw,undefined,"frozen-refusal",false);continue;}
    assert.equal(sha(raw),row.nativeSha256);
    let tsv;
    if(row.family==="docker"){
      const v=read(row.name+".vector.txt");assert.equal(sha(v),row.proposalSha256);
      const decoded=decodeVectorView(v);assert.equal(decoded.raw,raw);tsv=decoded.tsv;
    }
    qualify(row.name,row.family,raw,tsv,"frozen");
  }
  controls();
  const frozen=results.filter(r=>r.kind==="frozen"),admitted=frozen.filter(r=>r.admitted);
  const summary={schema:"hugr-lean/structural-fixed-policy-pilot/1",sourceArtifact:16127479257,
    candidate:receipt.candidate,tokenizer:"o200k_base",selection:"bounded deterministic UTF-8 size objective; token measurement and floor only in qualification harness",
    frozenEligible:frozen.length,frozenAdmitted:admitted.length,admittedTarget70:admitted.filter(r=>r.proposalReductionPct>=70).length,
    allFrozenEligibleMeetFloor:frozen.every(r=>r.admitted),adversarialControls:"passed",
    productionActivation:false,modelRequests:0,modelUtilityQualified:false,results};
  writeFileSync(join(out,"receipt.json"),JSON.stringify(summary,null,2)+"\n");console.log(JSON.stringify(summary));
}finally{enc.free();}
