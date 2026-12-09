// Validate the unregistered resource candidate against the exact archived cluster inputs.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { createKubectlResourceView, decodeKubectlResourcesJsonV2 } from "../../dist/profiles/kubectl-resources-json-v2.js";
import { kubectlResourcesShellReport } from "../../dist/cli/kubectl-resources-native.js";

const [capturesArg, outputArg, depsArg] = process.argv.slice(2);
if (!capturesArg || !outputArg || !depsArg) throw Error("usage: <captures> <output> <tokenizer-prefix>");
const captures=resolve(capturesArg),output=resolve(outputArg);
const require=createRequire(join(resolve(depsArg),"package.json"));
const encoding=require("@dqbd/tiktoken").get_encoding("o200k_base");
const tokens=s=>encoding.encode(s,[],[]).length;
const sha=b=>createHash("sha256").update(b).digest("hex");
const rows=[
  ["Deployment-similar","Deployment","lean-dom-similar",16,"bb1435fd9816c11884a3c436aa171fcb5f2b8655e370bfc79a40e7ffd296b732"],
  ["ReplicaSet-similar","ReplicaSet","lean-dom-similar",16,"c132da3e10040813199fd8f563739bd396145b75dba9b7a57290e700acfe706d"],
  ["Service-similar","Service","lean-dom-similar",16,"851d51a692182aa588d31f34b240c028fdc0a27b4179746dd808ea8ea471ba4d"],
  ["Deployment-varied","Deployment","lean-dom-varied",12,"f1a0db71bf087b60d6945f2a961e1bd66e548b8fdf652266897f0d0912c49e1f"],
  ["ReplicaSet-varied","ReplicaSet","lean-dom-varied",12,"8eaea289e814a6f58e963edd6ffd708ec4ff8512872c97d04c3258a24bbe3479"],
  ["Service-varied","Service","lean-dom-varied",12,"2c02037586fc8119aabbf659e7fbe08ab87daaec87337d1e20b56f12d63645d2"],
  ["Node-all","Node",null,3,"88f8e269197a1020e9ff3c9a1869bd561ea4eb3612e3857f82201976f5ce66a3"],
  ["Node-single","Node",null,1,"f9e897db0de828b64844a3ccca1a68bcd68ad8e9e6d1086cb5542a174cf72d75"],
  ["Deployment-empty","Deployment","lean-dom-empty",0,"7a779468a2dde976a9b896541df1e4ef805e813093bd5edb40ef1a6eea588edf"],
];
function verifyRecoveryProcess(view,original){
  // Test the built recovery implementation directly, not the still-unregistered CLI dispatch.
  const entry="import {recoverKubectlResourcesJsonV2 as recover} from './dist/cli/kubectl-resources-json-v2-recover.js'; await recover(['kubectl-resources-json-v2']);";
  const run=input=>spawnSync(process.execPath,["--input-type=module","-e",entry],{
    input,encoding:null,timeout:15000,maxBuffer:2*1024*1024});
  const good=run(Buffer.from(view));
  assert.equal(good.status,0);assert.equal(good.stderr.length,0);assert.ok(good.stdout.equals(original));
  const bad=run(Buffer.from(view.replace("null denotes absent","null denotes ready")));
  assert.notEqual(bad.status,0);assert.equal(bad.stdout.length,0);
}
const results=[];let failures=0;
try {
  const manifest=JSON.parse(readFileSync(join(captures,"captures.json"),"utf8"));
  assert.equal(manifest.complete,true);
  assert.equal(manifest.candidate,"bb36bf0f37fa837025014a09f21a01978e568b03");
  for(const [id,kind,ns,count,expectedSha] of rows){
    try{
      const original=readFileSync(join(captures,id+".json"));
      const receipt=manifest.cases.find(x=>x.id===id);
      assert.ok(receipt);assert.equal(receipt.receipt.stdoutSha256,expectedSha);
      assert.equal(sha(original),expectedSha);assert.equal(receipt.invocations,1);assert.equal(receipt.receipt.exitCode,0);
      assert.equal(readFileSync(join(captures,id+".json.stderr")).length,0);
      const source=new TextDecoder("utf-8",{fatal:true,ignoreBOM:true}).decode(original);
      assert.ok(Buffer.from(source).equals(original));
      assert.equal(JSON.parse(source).items.length,count);
      const resource=kind==="Node"?"nodes":kind==="Deployment"?"deployments":kind==="ReplicaSet"?"replicasets":"services";
      const command="kubectl get "+resource+(ns===null?"":" -n "+ns)+" --chunk-size=0 -o json";
      const report=kubectlResourcesShellReport(command);
      const start=performance.now(),view=report?await report.reduce(source):undefined,elapsedMs=performance.now()-start;
      const n=tokens(source),eligible=count>=2&&kind!=="Service";
      if(!eligible){assert.equal(view,undefined);results.push({id,kind,eligible,state:"PASSTHROUGH",nativeTokens:n,effectiveTokens:n,elapsedMs});continue;}
      assert.ok(view,"previously admitted cluster observation did not reduce");
      assert.equal(decodeKubectlResourcesJsonV2(view),source);
      assert.equal(createKubectlResourceView(source,kind)?.text,view);
      verifyRecoveryProcess(view,original);
      const c=tokens(view);
      assert.ok(c<n&&Buffer.byteLength(view)<original.length);
      const durations=[];
      for(let i=0;i<5;i++){const t=performance.now();assert.equal(await report.reduce(source),view);durations.push(performance.now()-t);}
      durations.sort((a,b)=>a-b);
      results.push({id,kind,eligible,state:"REDUCED",nativeTokens:n,effectiveTokens:c,originalSha:expectedSha,
        recoveredSha:sha(Buffer.from(decodeKubectlResourcesJsonV2(view))),viewSha:sha(view),elapsedMs,warmMedianMs:durations[2],warmMaxMs:durations[4]});
    }catch(e){failures++;results.push({id,kind,state:"ERROR",error:String(e)});}
  }
  const summary=[];
  for(const kind of ["all","Deployment","ReplicaSet","Node","Service"]){
    const group=results.filter(x=>kind==="all"||x.kind===kind);
    for(const scope of ["eligible","global"]){
      const planned=group.filter(x=>scope==="global"||x.eligible===true);
      const measured=planned.filter(x=>Number.isInteger(x.effectiveTokens));
      const before=measured.reduce((s,x)=>s+x.nativeTokens,0),after=measured.reduce((s,x)=>s+x.effectiveTokens,0);
      summary.push({kind,scope,planned:planned.length,measured:measured.length,before,after,reductionPercent:before?100*(1-after/before):null});
    }
  }
  const record={scope:"built unregistered candidate; no native interception",sourceArtifact:16236247234,
    sourceSha:"bb36bf0f37fa837025014a09f21a01978e568b03",candidate:process.env.GITHUB_SHA,failures,results,summary};
  mkdirSync(output,{recursive:true});writeFileSync(join(output,"resource-candidate.json"),JSON.stringify(record,null,2)+"\n");
  const md=["# W04 built resource candidate","","| Family | Scope | Cases | Native | Effective | Reduction |","|---|---|---:|---:|---:|---:|",
    ...summary.filter(x=>x.planned).map(x=>"| "+x.kind+" | "+x.scope+" | "+x.measured+"/"+x.planned+" | "+x.before+" | "+x.after+" | "+(x.reductionPercent===null?"n/a":x.reductionPercent.toFixed(2)+"%")+" |"),
    "","Errors: "+failures,""].join("\n");
  console.log(md);if(process.env.GITHUB_STEP_SUMMARY)writeFileSync(process.env.GITHUB_STEP_SUMMARY,md,{flag:"a"});
  if(failures||results.length!==9||summary.some(x=>x.kind!=="all"&&x.scope==="eligible"&&x.planned&&!(x.reductionPercent>=40)))process.exitCode=1;
}finally{encoding.free();}
