// Measurement only: the actual installed pinned reducer and real default store.
// No producer request, native activation, production mutation or model call.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {createRequire} from "node:module";
import {spawn} from "node:child_process";
import {readFileSync,writeFileSync,mkdirSync} from "node:fs";
import {mkdtemp,rm} from "node:fs/promises";
import {tmpdir,cpus,totalmem,release} from "node:os";
import {join,resolve} from "node:path";
import {fileURLToPath} from "node:url";
import {createCompositionInstallations} from "./w05-graphql-composition-install.mjs";
import {loadCostArchive,verifyCostEvidence} from "./w05-graphql-cost-evidence.mjs";

const args=process.argv.slice(2);assert.equal(args.length,6);
const [dev,hold,v3,priorDir,out,deps]=args.map(x=>resolve(x));
const require=createRequire(join(deps,"package.json"));
const enc=require("@dqbd/tiktoken").get_encoding("o200k_base");
const tokens=text=>enc.encode(text,[],[]).length;
const sha=value=>createHash("sha256").update(value).digest("hex");
const dump=(path,value)=>writeFileSync(path,JSON.stringify(value,null,2)+"\n");
const candidateSha=process.env.GITHUB_SHA;
assert.match(candidateSha??"",/^[a-f0-9]{40}$/u);
mkdirSync(out,{recursive:true});

// Environment belongs to this worker invocation only; the caller's home is not changed.
async function runWorker(lane,manifestPath,outputPath,scenario,work) {
 const worker=fileURLToPath(new URL("./w05-graphql-cost-worker.mjs",import.meta.url));
 return await new Promise((resolveResult,reject)=>{
  const child=spawn(process.execPath,[worker,lane.pkg,manifestPath,outputPath,scenario],{
   cwd:work,env:lane.env,stdio:["ignore","pipe","pipe"]
  });
  let errorText="",stdoutBytes=0,stderrBytes=0,timedOut=false;
  const timer=setTimeout(()=>{timedOut=true;child.kill("SIGTERM");},10*60*1000);
  child.stdout.on("data",bytes=>{
   stdoutBytes+=bytes.length;
   if(stdoutBytes<=128*1024)process.stdout.write(bytes);
   else child.kill("SIGTERM");
  });
  child.stderr.on("data",bytes=>{
   stderrBytes+=bytes.length;
   if(stderrBytes<=32*1024)errorText+=bytes.toString("utf8");
   else child.kill("SIGTERM");
  });
  child.once("error",error=>{clearTimeout(timer);reject(error);});
  child.once("close",(code,signal)=>{
   clearTimeout(timer);
   resolveResult({scenario,code,signal,timedOut,stdoutBytes,stderrBytes,errorText});
  });
 });
}

const workerReports=[],workerExits=[];
let fixtureRoot,overlayProof,basePackageSha,manifest,prior,provenance,installedModuleHashes;
try {
 ({manifest,prior,provenance}=loadCostArchive({dev,hold,v3,priorDir,tokens,candidate:candidateSha}));
 const manifestPath=join(out,"measurement-inputs.json");dump(manifestPath,manifest);
 fixtureRoot=await mkdtemp(join(tmpdir(),"lean-graphql-cost-"));
 const work=join(fixtureRoot,"work");mkdirSync(work);
 // The helper exports a CA environment entry for its PTY tests. No HTTPS path
 // is used here, so neither certificate generation nor native activation is needed.
 const installation=createCompositionInstallations(fixtureRoot,work,join(fixtureRoot,"unused-ca.pem"));
 ({basePackageSha,overlayProof}=installation);
 assert.equal(basePackageSha,prior.basePackageSha,"packaged production files changed");
 assert.deepEqual(overlayProof,prior.overlayProof,"installed composition changed");
 const modulePaths={installedSelectorSha256:"dist/cli/curl-json.js",installedProjectionSha256:"dist/profiles/w05-graphql-pinned-contract.mjs",installedRawSha256:"dist/raw/index.js"};
 installedModuleHashes=Object.fromEntries(Object.entries(modulePaths).map(([field,path])=>[field,sha(readFileSync(join(installation.candidate.pkg,path)))]));
 dump(join(out,"installation-proof.json"),{candidate:candidateSha,basePackageSha,overlayProof,installedModuleHashes});
 for(const scenario of ["fresh-store","growing-store"]) {
  mkdirSync(join(out,scenario));
  const outputPath=join(out,scenario,"worker-report.json");
  const exit=await runWorker(installation.candidate,manifestPath,outputPath,scenario,work);
  workerExits.push(exit);
  assert.equal(exit.timedOut,false,scenario+" timed out");
  assert.equal(exit.signal,null,scenario+" ended by signal");
  assert.ok(exit.stdoutBytes<=128*1024&&exit.stderrBytes<=32*1024,"worker output bound");
  assert.equal(exit.errorText,"",scenario+" stderr");
  const raw=readFileSync(outputPath,"utf8"),report=JSON.parse(raw);
  workerReports.push(report);
  dump(join(out,scenario,"worker-receipt.json"),{...exit,reportSha256:sha(raw)});
  assert.equal(exit.code,0,scenario+" worker failed");
  for(const [field,path] of Object.entries(modulePaths)){
   assert.equal(report[field],installedModuleHashes[field],scenario+" imported module hash");
   assert.equal(sha(readFileSync(join(installation.candidate.pkg,path))),installedModuleHashes[field],scenario+" changed installed module");
  }
 }
 const evidence=verifyCostEvidence({manifest,prior,provenance,workerReports,out,tokens});
 const sourcePaths=["w05-graphql-cost-study.mjs","w05-graphql-cost-worker.mjs","w05-graphql-cost-evidence.mjs"];
 const studySources=sourcePaths.map(name=>({name,sha256:sha(readFileSync(new URL("./"+name,import.meta.url)))}));
 const report={...evidence,candidate:candidateSha,environment:{node:process.version,platform:process.platform,arch:process.arch,
  kernel:release(),cpuModel:cpus()[0]?.model??"unknown",logicalCpus:cpus().length,totalMemoryBytes:totalmem(),runnerOS:process.env.RUNNER_OS??null},
  studySources,basePackageSha,overlayProof,installedModuleHashes,workerExits,
  modelCalls:0,producerRequests:0,productionModified:false,nativeProcessTimingQualified:false,
  fullPostCaptureTimingQualified:false,modelUtilityQualified:false,productionQualified:false};
 dump(join(out,"report.json"),report);
 assert.equal(report.errors.length,0,"independent measurement verification failed");
 console.log("COST_DISPOSITION "+JSON.stringify({candidate:candidateSha,correctnessDisposition:report.correctnessDisposition,
  latencyDisposition:report.latencyDisposition,tokenFloorDisposition:report.tokenFloorDisposition,
  disposition:report.disposition,samples:608,uniqueObservations:38,admittedCalls:352,modelCalls:0}));
} catch(error) {
 dump(join(out,"study-error.json"),{candidate:candidateSha,error:String(error?.stack??error),workerExits,
  completedWorkers:workerReports.length,productionQualified:false});
 console.error(String(error?.stack??error));process.exitCode=1;
} finally {
 enc.free();
 if(fixtureRoot)await rm(fixtureRoot,{recursive:true,force:true});
}
