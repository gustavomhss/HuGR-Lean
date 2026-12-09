// Offline W02-A feasibility: exact source bytes, no runtime activation.
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { TextDecoder } from "node:util";
import assert from "node:assert/strict";

const [sources,output,deps,pinFile]=process.argv.slice(2);
const frozen=pinFile?JSON.parse(readFileSync(resolve(pinFile),"utf8")):null;
if(frozen&&(frozen.cohort!=="full-oid-v1"||!Array.isArray(frozen.observations)||frozen.observations.length!==20))throw Error("invalid full-OID freeze");
if (!sources||!output||!deps) throw Error("usage: <sources> <output> <tokenizer-prefix>");
const require=createRequire(join(resolve(deps),"package.json"));
const encoder=require("@dqbd/tiktoken").get_encoding("o200k_base");
const tokens=s=>encoder.encode(s,[],[]).length;
const sha=b=>createHash("sha256").update(b).digest("hex");
const decoder=new TextDecoder("utf-8",{fatal:true,ignoreBOM:true});
function utf8(b) {
  const s=decoder.decode(b);
  if (!Buffer.from(s).equals(b)) throw Error("non-exact UTF-8");
  return s;
}
const pins={
  "hugr-lean":"624da70d48e601b9e602790db987ecf7e57284d3",
  ripgrep:"3e85c6c148fdce38a99ceeb9d2780dc7b03b4a4f",
  flask:"49943b5a94413a530761350f04e896f76e8d620e",
  vite:"e6dcf986d63006cf31fdaa3dc31fdfa4237f11b6",
};
const empty="e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855";
// W00 source run 48196457603, artifact 16233859261, exact stdout.
const baseline=[
  ["hugr-lean","diff-empty",0,empty],
  ["hugr-lean","diff-1",5065,"3046ebf5b4f8ffbf4bcbfa4dfac2f27aea045e76657b7a1454eca45eda8d95dc"],
  ["hugr-lean","diff-10",1396264,"4064385f4a2ab12d260cb789ae8f99e374e46b3070b19ee704121d5b708b456f"],
  ["hugr-lean","diff-stat-10",8749,"944a2a6a0f5bf9d7419bc8867864466d992aac18472f7db3387e69adbb434df4"],
  ["hugr-lean","show-patch",164,"a66ef8166c9d2546c1a0bcaea38a384131ac737a16ae4ac7ca5277bd3bafab8e"],
  ["ripgrep","diff-empty",0,empty],
  ["ripgrep","diff-1",701,"bd85bdec2c8fe27759f1c540e5ef2a46223b2b73dc5f18e905e06f9b4aca0052"],
  ["ripgrep","diff-10",11480,"b88d06c2656be4a879523aa024dcd0cacb64bb98e309bf8f75d3e25b5e77a56a"],
  ["ripgrep","diff-stat-10",323,"d16e170b5c06384bb986bf9b111b2579db8580af2e85f6ca7ec42b437310c1b9"],
  ["ripgrep","show-patch",862,"b9141acb5d113b25eb02ee0d5961f09814fcf5b1d8e831bd3188e9baf6a14390"],
  ["flask","diff-empty",0,empty],
  ["flask","diff-1",1983,"39cbbe1f17bb3480dc8c4ccddc18a4530738a37359ad71ca51d355452cd629cd"],
  ["flask","diff-10",57321,"5c74f64c5f32841ca6fed3c353b5964ff018ba5e014db753339591238afdf90c"],
  ["flask","diff-stat-10",232,"c9ab5b0ca0c440429a4dd5689c1b9b6fa69bf8492c208e8fb4709ad8a75a7066"],
  ["flask","show-patch",84,"db6be5add015a99a93d01484c5f293618ba070b6f011ec3011edc760c7f4cace"],
  ["vite","diff-empty",0,empty],
  ["vite","diff-1",1160,"bf868ba6be626f9c25ed8c0ad8a53f47e74dde416e0f7d9113f5493f0d82224e"],
  ["vite","diff-10",121221,"0325ad668fb7951807fccc48d7dd2bc5b17a70eb608198dc6d3e865355934bb0"],
  ["vite","diff-stat-10",834,"3c6737e43858df9d28dfbd71c1148942dc1553ae052130211e069c72846ac75c"],
  ["vite","show-patch",1273,"090da2e2cced74b3d95a82b3e4ab97fa3534dc740632d1153eeb6776ed225159"],
];
const args={
  "diff-empty":["diff","--no-ext-diff","--no-textconv"],
  "diff-1":["diff","--no-ext-diff","--no-textconv","HEAD~1","HEAD"],
  "diff-10":["diff","--no-ext-diff","--no-textconv","HEAD~10","HEAD"],
  "diff-stat-10":["diff","--stat","--no-ext-diff","--no-textconv","HEAD~10","HEAD"],
  "show-patch":["show","--no-ext-diff","--no-textconv","HEAD"],
};
const prefix=["--no-pager","-c","color.ui=false","-c","core.quotepath=true","-c","core.abbrev=40",
  "-c","core.hooksPath=/dev/null","-c","core.fsmonitor=false"];
const env={PATH:process.env.PATH,HOME:process.env.HOME,LANG:"C",LC_ALL:"C",TZ:"UTC",
  GIT_CONFIG_NOSYSTEM:"1",GIT_CONFIG_GLOBAL:"/dev/null",GIT_OPTIONAL_LOCKS:"0",GIT_TERMINAL_PROMPT:"0"};
const run=(cwd,argv)=>spawnSync("git",[...prefix,...argv],{
  cwd,env,maxBuffer:64*1024*1024,timeout:60000,stdio:["ignore","pipe","pipe"]});
const rows=s=>s&&s.endsWith("\n")?s.slice(0,-1).split("\n"):null;
const safePath=s=>typeof s==="string"&&/^[A-Za-z0-9._/-]+$/u.test(s)
  &&s.split("/").every(p=>p&&p!=="."&&p!=="..");
const indexLine=s=>typeof s==="string"&&/^index [0-9a-f]{4,64}\.\.[0-9a-f]{4,64}(?: [0-7]{6})?$/u.test(s);
const prefixMarker="~@";
const header=v=>"[Research Git patch "+v+": ~@F path + next index line = same-path diff header; ~@L literal tag; "
  +(v==="D2"?"~@V id:exact row, ~@R id=repeat that signed row; ":"")+"all other lines unchanged and ordered.]";
const literal=s=>s.startsWith(prefixMarker)?"~@L "+s:s;
function repeatable(s) {
  return s.length>=32&&/^[ +\-]/u.test(s)&&!/^(?:--- |\+\+\+ )/u.test(s);
}
function encode(original,variant) {
  const lines=rows(original);
  if(!lines)return null;
  const view=[header(variant)],dict=new Map(),counts=new Map();
  if(variant==="D2") {
    for(const line of lines)if(repeatable(line))counts.set(line,(counts.get(line)||0)+1);
    for(const [line,n] of counts)if(n>=3&&tokens(line)>=10) {
      const id=String(dict.size+1);dict.set(line,id);view.push("~@V "+id+":"+line);
    }
  }
  let factored=0,references=0;
  for(let i=0;i<lines.length;i++) {
    const line=lines[i];
    const m=/^diff --git a\/([A-Za-z0-9._/-]+) b\/([A-Za-z0-9._/-]+)$/u.exec(line);
    if(m&&m[1]===m[2]&&safePath(m[1])&&indexLine(lines[i+1])
      &&lines[i+2]==="--- a/"+m[1]&&lines[i+3]==="+++ b/"+m[1]) {
      view.push("~@F "+m[1],lines[i+1]);i+=3;factored++;continue;
    }
    const id=dict.get(line);
    if(id) {view.push("~@R "+id);references++;}
    else view.push(literal(line));
  }
  return {view:view.join("\n")+"\n",factored,references,dictionaryEntries:dict.size};
}
// Decoder does not inspect the original or encoder's parsed records.
function decode(view,variant) {
  const lines=rows(view);
  if(!lines||lines[0]!==header(variant))throw Error("invalid frame");
  const out=[],dict=new Map();let data=false;
  for(let i=1;i<lines.length;i++){
    const l=lines[i];
    if(l.startsWith("~@V ")){
      const m=/^~@V ([1-9][0-9]*):(.*)$/us.exec(l);
      if(data||variant!=="D2"||!m||dict.has(m[1])||!repeatable(m[2]))throw Error("invalid dictionary");
      dict.set(m[1],m[2]);continue;
    }
    data=true;
    if(l.startsWith("~@F ")){
      const p=l.slice(4),idx=lines[++i];
      if(!safePath(p)||!indexLine(idx))throw Error("invalid factored header");
      out.push("diff --git a/"+p+" b/"+p,idx,"--- a/"+p,"+++ b/"+p);
    }else if(l.startsWith("~@L ")){
      const raw=l.slice(4);if(!raw.startsWith(prefixMarker))throw Error("invalid escape");
      out.push(raw);
    }else if(l.startsWith("~@R ")){
      const id=l.slice(4);
      if(variant!=="D2"||!dict.has(id))throw Error("invalid reference");
      out.push(dict.get(id));
    }else if(l.startsWith(prefixMarker))throw Error("unknown frame");
    else out.push(l);
  }
  if(!out.length)throw Error("empty reconstructed patch");
  return out.join("\n")+"\n";
}
function controls(){
  const repeated="+const repeated = 'a long and exact source row in all three occurrences';";
  const patch=["diff --git a/src/a b/src/a","index 1234567..89abcde 100644","--- a/src/a","+++ b/src/a",
    "@@ -1,2 +1,5 @@"," old","~@R 9",repeated,repeated,repeated,
    "diff --git a/old b/new","similarity index 100%","rename from old","rename to new",
    "diff --git \"a/a b\" \"b/a b\"","\\ No newline at end of file"].join("\n")+"\n";
  for(const variant of ["D1","D2"]){
    const r=encode(patch,variant);
    assert.equal(decode(r.view,variant),patch);
    assert.equal(r.factored,1);
    assert.equal(r.references,variant==="D2"?3:0);
    assert.throws(()=>decode(r.view.replace("~@F src/a","~@F ../a"),variant));
    assert.throws(()=>decode(r.view.replace("~@L ~@R 9","~@R 999"),variant));
    assert.throws(()=>decode(r.view.replace("index 1234567..89abcde 100644","corrupt"),variant));
  }
  assert.equal(encode("","D1"),null);
  assert.equal(encode("incomplete","D2"),null);
}
const results=[],observations=[];let failures=0;
try {
  controls();
  for(const [repo,id,expectedTokens,expectedSha] of baseline){
    const cwd=join(resolve(sources),repo);
    try {
      const h=run(cwd,["rev-parse","HEAD"]);
      assert.equal(h.status,0);assert.equal(utf8(h.stdout).trim(),pins[repo]);
      const r=run(cwd,args[id]);
      if(r.error||r.signal||r.status!==0||r.stderr.length!==0)throw Error("capture boundary mismatch");
      const original=utf8(r.stdout),n=tokens(original),originalSha=sha(r.stdout);
      const gitVersion=run(cwd,["--version"]);
      assert.equal(gitVersion.status,0);
      const receipt={repo,id,sourceSha:pins[repo],gitVersion:utf8(gitVersion.stdout).trim(),argv:[...prefix,...args[id]],exit:r.status,stderrSha:sha(r.stderr),nativeTokens:n,originalSha,previousW00:{nativeTokens:expectedTokens,originalSha:expectedSha}};
      observations.push(receipt);
      if(frozen){const match=frozen.observations.filter(x=>x.repo===repo&&x.id===id);assert.equal(match.length,1,"missing or duplicate frozen observation");for(const key of ["sourceSha","gitVersion","argv","exit","stderrSha","nativeTokens","originalSha"])assert.deepEqual(receipt[key],match[0][key],"full-OID freeze drift: "+key);}
      for(const variant of ["D1","D2"]){
        const v=encode(original,variant);
        if(!v){results.push({repo,id,variant,state:"PASSTHROUGH",nativeTokens:n,effectiveTokens:n,originalSha});continue;}
        const restored=Buffer.from(decode(v.view,variant));
        assert.ok(restored.equals(r.stdout),"inverse mismatch");
        const c=tokens(v.view);
        results.push({repo,id,variant,state:c<n?"REDUCED":"NOT_SMALLER",nativeTokens:n,
          candidateTokens:c,effectiveTokens:Math.min(n,c),originalSha,viewSha:sha(v.view),
          reconstructedSha:sha(restored),factored:v.factored,references:v.references,dictionaryEntries:v.dictionaryEntries});
      }
    }catch(e){failures++;results.push({repo,id,state:"ERROR",error:String(e),expectedSha,expectedTokens});}
  }
  const summary=[];
  for(const excludeSelf of [false,true])for(const variant of ["D1","D2"])for(const scope of ["all","patch","stat"]){
    const selected=results.filter(r=>r.variant===variant&&(!excludeSelf||r.repo!=="hugr-lean")
      &&(scope==="all"||(scope==="stat")===(r.id==="diff-stat-10")));
    const nativeTokens=selected.reduce((a,r)=>a+r.nativeTokens,0),effectiveTokens=selected.reduce((a,r)=>a+r.effectiveTokens,0);
    summary.push({variant,scope,excludeSelf,cases:selected.length,nativeTokens,effectiveTokens,
      reductionPercent:nativeTokens?100*(1-effectiveTokens/nativeTokens):null});
  }
  const report={schema:"hugr-lean/dominance/w02-patch-research/1",scope:"offline feasibility, not product",
    sourceRun:48196457603,sourceArtifact:16233859261,tokenizer:"@dqbd/tiktoken@1.0.22/o200k_base",
    candidate:process.env.GITHUB_SHA||null,cohort:"full-oid-v1",captureMode:frozen?"FROZEN_REPLAY":"FRESH_BASELINE",qualified:failures===0&&results.length===40,failures,observations,results,summary};
  mkdirSync(resolve(output),{recursive:true});
  writeFileSync(join(resolve(output),"w02-patch-research.json"),JSON.stringify(report,null,2)+"\n");
  if(!failures&&observations.length===20)writeFileSync(join(resolve(output),"w02-patch-full-oid-pins.json"),JSON.stringify({cohort:"full-oid-v1",observations},null,2)+"\n");
  const md=["# W02-A reversible patch feasibility","","Capture mode: "+report.captureMode+"; cohort: full-oid-v1; incomplete summaries are not acceptance evidence.","","| Variant | Scope | Exclude Lean | Cases | Native tokens | Effective tokens | Reduction |",
    "| --- | --- | --- | ---: | ---: | ---: | ---: |",
    ...summary.map(s=>"| "+s.variant+" | "+s.scope+" | "+s.excludeSelf+" | "+s.cases+" | "+s.nativeTokens+" | "+s.effectiveTokens+" | "+(s.reductionPercent===null?"n/a":s.reductionPercent.toFixed(2)+"%")+" |"),
    "","Patch capture/reconstruction errors: "+failures+"; intended variants: 40."].join("\n")+"\n";
  writeFileSync(join(resolve(output),"w02-patch-research.md"),md);
  if(process.env.GITHUB_STEP_SUMMARY)writeFileSync(process.env.GITHUB_STEP_SUMMARY,md,{flag:"a"});
  console.log(md);
  if(failures||results.length!==40)process.exitCode=1;
}finally{encoder.free();}
