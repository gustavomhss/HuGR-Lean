// Score only the exact captured cluster bytes with the frozen candidate.
import assert from "node:assert/strict";
import { existsSync,mkdirSync,readFileSync,writeFileSync } from "node:fs";
import { join,resolve } from "node:path";
import { TextDecoder } from "node:util";

const expected=[
  ...["similar","varied"].flatMap(s=>["Deployment","ReplicaSet","Service"].map(kind=>({
    kind,scenario:s,count:s==="similar"?16:12,scope:"eligible",namespace:"lean-dom-"+s}))),
  {kind:"Node",scenario:"all",count:3,scope:"eligible",namespace:null},
  {kind:"Node",scenario:"single",count:1,scope:"control",namespace:null},
  {kind:"Deployment",scenario:"empty",count:0,scope:"control",namespace:"lean-dom-empty"}
];
const utf8=new TextDecoder("utf-8",{fatal:true,ignoreBOM:true});
function exact(path){
  const b=readFileSync(path),s=utf8.decode(b);
  assert.ok(Buffer.from(s).equals(b),"non-exact UTF-8");
  return s;
}
export function scoreCluster({output,captureDir,candidate,oracle,tokens,bytes,sha,decodeKubectlJsonV2}){
  const input=resolve(captureDir),out=resolve(output);
  mkdirSync(out,{recursive:true});
  const capture=JSON.parse(exact(join(input,"captures.json")));
  assert.equal(capture.schema,"hugr-lean/dominance/w04-cluster-captures/1");
  assert.equal(capture.client,"v1.32.2");
  assert.equal(capture.clientSha256,"4f6a959dcc5b702135f8354cc7109b542a2933c46b808b248a214c1f69f817ea");
  assert.equal(capture.kindSha256,"517ab7fc89ddeed5fa65abf71530d90648d9638ef0c4cde22c2c11f8097b8889");
  assert.equal(capture.candidate,process.env.GITHUB_SHA);
  const complete=capture.complete===true&&!existsSync(join(input,"failure.json"))&&capture.cases.length===9;
  const results=[];let failures=0;
  for(const base of expected){
    const id=base.kind+"-"+base.scenario;
    try{
      const matches=capture.cases.filter(c=>c.id===id);
      assert.equal(matches.length,1,"missing or duplicate capture");
      const r=matches[0];
      assert.equal(r.state,"CAPTURED");
      for(const k of ["kind","scenario","count","scope","namespace"])assert.equal(r[k],base[k]);
      assert.equal(r.invocations,1);assert.equal(r.receipt.exitCode,0);assert.equal(r.receipt.stderrBytes,0);
      assert.equal(r.stdout,id+".json");
      const source=exact(join(input,id+".json")),stderr=exact(join(input,id+".json.stderr"));
      assert.equal(stderr,"");assert.equal(sha(stderr),r.receipt.stderrSha256);
      assert.equal(sha(source),r.receipt.stdoutSha256);assert.equal(bytes(source),r.receipt.stdoutBytes);
      const value=JSON.parse(source);
      assert.equal(value.kind,"List");assert.equal(value.apiVersion,"v1");
      assert.equal(value.items.length,base.count);
      assert.deepEqual(value.items.map(i=>i.metadata.name).sort(),r.identities);
      assert.ok(value.items.every(i=>i.kind===base.kind&&(i.metadata.namespace??null)===base.namespace));
      const n=tokens(source),start=process.hrtime.bigint(),view=candidate(source,base.kind);
      const elapsedMs=Number(process.hrtime.bigint()-start)/1e6;
      const facts={...base,id,nativeTokens:n,nativeBytes:bytes(source),originalSha256:sha(source),elapsedMs};
      if(view===undefined){
        results.push({...facts,state:"PASSTHROUGH",effectiveTokens:n,effectiveBytes:bytes(source)});continue;
      }
      oracle(source,base.kind,view);
      const restored=decodeKubectlJsonV2(view);assert.equal(restored,source);
      const k=tokens(view),b=bytes(view),reduced=k<n&&b<bytes(source);
      results.push({...facts,state:reduced?"REDUCED":"NOT_SMALLER",candidateTokens:k,candidateBytes:b,
        effectiveTokens:reduced?k:n,effectiveBytes:reduced?b:bytes(source),
        viewSha256:sha(view),reconstructedSha256:sha(restored),indexOracle:"PASS"});
    }catch(e){failures++;results.push({...base,id,state:"ERROR",error:String(e)});}
  }
  const summary=[];
  for(const family of ["all","Deployment","ReplicaSet","Service","Node"])for(const scope of ["eligible","control","global"]){
    const planned=results.filter(r=>(family==="all"||r.kind===family)&&(scope==="global"||r.scope===scope));
    const measured=planned.filter(r=>Number.isInteger(r.effectiveTokens));
    const before=measured.reduce((a,r)=>a+r.nativeTokens,0),after=measured.reduce((a,r)=>a+r.effectiveTokens,0);
    summary.push({family,scope,planned:planned.length,cases:measured.length,before,after,
      reductionPercent:before?100*(1-after/before):null});
  }
  const report={schema:"hugr-lean/dominance/w04-cluster-scores/1",
    scope:"real disposable kind cluster, constructed holdout, not customer or native Lean route",
    head:process.env.GITHUB_SHA,representationOrigin:"ca0fef789de0817f0be0df0a5686f6313db291db",
    tokenizer:"@dqbd/tiktoken@1.0.22/o200k_base",captureComplete:complete,failures,results,summary};
  writeFileSync(join(out,"w04-cluster-scores.json"),JSON.stringify(report,null,2)+"\n");
  const md=["# W04 independent kind cluster resource holdout","","Capture complete: "+complete+"; errors: "+failures,
    "","| Family | Scope | Measured | Original | Effective | Reduction |","| --- | --- | ---: | ---: | ---: | ---: |",
    ...summary.filter(s=>s.planned>0).map(s=>"| "+s.family+" | "+s.scope+" | "+s.cases+"/"+s.planned+" | "+s.before+" | "+s.after+" | "+(s.reductionPercent===null?"n/a":s.reductionPercent.toFixed(2)+"%")+" |"),
    "","All nine planned observations remain in the report. Incomplete runs are not qualification evidence."].join("\n")+"\n";
  writeFileSync(join(out,"w04-cluster-scores.md"),md);console.log(md);
  if(process.env.GITHUB_STEP_SUMMARY)writeFileSync(process.env.GITHUB_STEP_SUMMARY,md,{flag:"a"});
  if(!complete||failures||results.length!==9)process.exitCode=1;
}
