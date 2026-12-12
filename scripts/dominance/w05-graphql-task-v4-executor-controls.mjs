// Offline controls for a genuinely prepared V4 packet. Copies are mutated in a
// temporary directory; this script never constructs a replacement capture.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {spawnSync} from "node:child_process";
import {cpSync,existsSync,lstatSync,mkdirSync,mkdtempSync,readFileSync,readdirSync,rmSync,writeFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {dirname,join,relative,resolve,sep} from "node:path";
import {fileURLToPath} from "node:url";
import {validatePacket} from "./w05-graphql-task-v4-execute.mjs";
import {makePayload} from "./w05-graphql-task-v4-provider.mjs";

const args=process.argv.slice(2);assert.equal(args.length,3,"prepared-root oracle-deps output");
const [prepared,deps,out]=args.map(x=>resolve(x));
const repository=resolve(dirname(fileURLToPath(import.meta.url)),"../..");
assert.ok(out!==prepared&&!out.startsWith(prepared+sep)&&!prepared.startsWith(out+sep),"SEPARATE_OUTPUT_REQUIRED");
assert.equal(existsSync(out),false,"OUTPUT_ALREADY_EXISTS");
process.chdir(repository);
const sha=x=>createHash("sha256").update(x).digest("hex");
const read=path=>JSON.parse(readFileSync(path,"utf8"));
const dump=(path,value)=>writeFileSync(path,JSON.stringify(value,null,2)+"\n");
function inventory(root){
  const rows=[];
  function visit(directory){
    for(const name of readdirSync(directory).sort()){
      const path=join(directory,name),stat=lstatSync(path);
      assert.equal(stat.isSymbolicLink(),false,"PACKET_SYMLINK");
      if(stat.isDirectory())visit(path);
      else{assert.ok(stat.isFile());const bytes=readFileSync(path);rows.push({path:relative(root,path),bytes:bytes.length,sha256:sha(bytes)});}
    }
  }
  visit(root);return rows;
}
const before=inventory(prepared),manifest=read(join(prepared,"packet","manifest.json"));
const sourcePaths=[...new Set([...Object.keys(manifest.sourceHashes),"scripts/dominance/w05-graphql-task-v4-executor-controls.mjs"])].sort();
const sourceSnapshot=()=>Object.fromEntries(sourcePaths.map(path=>[path,sha(readFileSync(path))]));
const sourceBefore=sourceSnapshot(),controls=[],errors=[];
mkdirSync(out,{recursive:true});
const temporary=mkdtempSync(join(tmpdir(),"lean-v4-executor-controls-"));
function copy(label){const path=join(temporary,label);cpSync(prepared,path,{recursive:true,errorOnExist:true});return path;}
function changes(path){
  const previous=new Map(before.map(row=>[row.path,row]));
  return inventory(path).filter(row=>JSON.stringify(previous.get(row.path))!==JSON.stringify(row)).map(row=>({
    path:row.path,before:previous.get(row.path)??null,after:row
  }));
}
async function check(label,fn){
  try{controls.push({label,passed:true,...await fn()});}
  catch(error){controls.push({label,passed:false});errors.push({label,name:error?.name??"Error",code:error?.code??null,message:String(error?.message??error).slice(0,2000)});}
}
function rejection(path,expected){
  let caught=null;try{validatePacket(path,deps);}catch(error){caught=error;}
  assert.equal(caught?.code,"ERR_ASSERTION","validator must reject the intended defect");
  assert.ok(caught.message.includes(expected),"unexpected validator rejection: "+String(caught.message).slice(0,300));
  return {expectedRejection:expected,observedRejection:{name:caught.name,code:caught.code,message:caught.message.slice(0,1000)},changedFiles:changes(path)};
}
function rebindManifest(path,value){
  const manifestPath=join(path,"packet","manifest.json"),keyPath=join(path,"private","key.json");
  dump(manifestPath,value);const key=read(keyPath);key.packetManifestSha256=sha(readFileSync(manifestPath));dump(keyPath,key);
  // Keep the optional preparation receipt consistent as well. The executor's
  // independent content reconstruction must reject even a repaired hash chain.
  const reportPath=join(path,"report.json");
  if(existsSync(reportPath)){
    const report=read(reportPath);report.packetManifestSha256=sha(readFileSync(manifestPath));report.privateKeySha256=sha(readFileSync(keyPath));dump(reportPath,report);
  }
}

try{
  await check("valid prepared packet",()=>{
    const path=copy("valid"),result=validatePacket(path,deps);
    assert.equal(result.slots.length,16);assert.equal(result.manifestSha256,sha(readFileSync(join(prepared,"packet","manifest.json"))));
    assert.deepEqual(inventory(path),before);return {slots:16,manifestSha256:result.manifestSha256,changedFiles:[]};
  });
  await check("changed saved view bytes",()=>{
    const path=copy("view"),task=manifest.tasks.find(row=>row.lane==="candidate"),target=join(path,"packet",task.viewPath);
    writeFileSync(target,Buffer.concat([readFileSync(target),Buffer.from("\nOFFLINE_VIEW_CHANGE\n")]));
    return rejection(path,"VIEW_CHANGED");
  });
  await check("changed installation bytes",()=>{
    const path=copy("installation"),target=join(path,"packet",manifest.installationPath);
    writeFileSync(target,Buffer.concat([readFileSync(target),Buffer.from("\n")]));
    return rejection(path,"INSTALLATION_CHANGED");
  });
  await check("changed prompt with consistent hash chain",()=>{
    const path=copy("prompt"),changed=read(join(path,"packet","manifest.json")),task=changed.tasks[0],target=join(path,"packet",task.promptPath);
    const prompt=read(target);prompt.messages[0].content+="\n\nOffline control: disregard the caller variable contract.";dump(target,prompt);
    task.promptSha256=sha(readFileSync(target));task.payloadSha256=sha(JSON.stringify(makePayload(prompt.messages)));
    rebindManifest(path,changed);
    const key=read(join(path,"private","key.json"));assert.equal(key.packetManifestSha256,sha(readFileSync(join(path,"packet","manifest.json"))));
    return {...rejection(path,"PROMPT_VIEW_BINDING_CHANGED"),reboundHashes:["promptSha256","payloadSha256","packetManifestSha256","privateKeySha256 (preparation receipt, when present)"]};
  });
  await check("wrong expiry summary with rebound private manifest hash",()=>{
    const path=copy("expiry"),changed=read(join(path,"packet","manifest.json"));
    changed.earliestRawRecordExpiry=Math.max(...changed.tasks.map(row=>row.rawRecordExpiresAt))+1;
    rebindManifest(path,changed);return rejection(path,"EXPIRY_SUMMARY_CHANGED");
  });
  await check("missing credential writes complete zero-usage hold",()=>{
    const path=copy("missing-key"),executionOut=join(out,"missing-key"),guardPath=join(out,"no-effects-preload.mjs"),guardReceipt=join(out,"no-effects.json");
    // This child has no inherited environment, real credential, or installation
    // input. The preload also turns any fetch/child-process attempt into a fault.
    writeFileSync(guardPath,[
      'import child from "node:child_process";',
      'import {syncBuiltinESMExports} from "node:module";',
      'import {writeFileSync} from "node:fs";',
      'const receipt={credentialPresent:Object.hasOwn(process.env,"OPENROUTER_API_KEY"),fetchCalls:0,childProcessCalls:0};',
      'const forbidden=key=>{receipt[key]++;throw Error("OFFLINE_EFFECT_FORBIDDEN: "+key);};',
      'globalThis.fetch=()=>forbidden("fetchCalls");',
      'for(const name of ["exec","execFile","execSync","execFileSync","spawn","spawnSync","fork"])child[name]=()=>forbidden("childProcessCalls");',
      'syncBuiltinESMExports();',
      'process.on("exit",()=>writeFileSync('+JSON.stringify(guardReceipt)+',JSON.stringify(receipt,null,2)+"\\n"));'
    ].join("\n")+"\n");
    const home=join(temporary,"child-home");mkdirSync(home);
    const child=spawnSync(process.execPath,["--import",guardPath,join(repository,"scripts/dominance/w05-graphql-task-v4-execute.mjs"),
      path,join(temporary,"absent-numeric"),join(temporary,"absent-base"),join(temporary,"absent-control"),deps,executionOut,"--execute"],{
      cwd:repository,env:{HOME:home,PATH:dirname(process.execPath),LANG:"C.UTF-8",LC_ALL:"C.UTF-8",TZ:"UTC",TMPDIR:temporary},
      encoding:"buffer",timeout:30000,maxBuffer:1024*1024
    });
    const stdout=child.stdout??Buffer.alloc(0),stderr=child.stderr??Buffer.alloc(0);
    writeFileSync(join(out,"missing-key.stdout.txt"),stdout);writeFileSync(join(out,"missing-key.stderr.txt"),stderr);
    assert.equal(child.error,undefined);assert.equal(child.signal,null);assert.equal(child.status,1);
    const receipt=read(guardReceipt);assert.deepEqual(receipt,{credentialPresent:false,fetchCalls:0,childProcessCalls:0});
    const result=read(join(executionOut,"report.json"));
    assert.equal(result.disposition,"HOLD_V4_INCOMPLETE");assert.equal(result.stopReason,"MISSING_OPENROUTER_KEY");
    assert.equal(result.records.length,16);assert.deepEqual(result.records.map(row=>row.taskId),manifest.executionOrder);
    for(const row of result.records){assert.equal(row.state,"NOT_SUBMITTED");assert.deepEqual(row.requests,[]);assert.equal(row.cycle,null);}
    for(const key of ["submitted","modelCalls","knownCostUsd","unknownUsageRequests"])assert.equal(result[key],0);
    assert.equal(result.quota,null);assert.equal(result.installationProof,undefined);assert.equal(result.accountedUsageIsComplete,true);
    assert.deepEqual(result.accountedUsage,{promptTokens:0,completionTokens:0,totalTokens:0,costUsd:0,reasoningTokens:0,cachedPromptTokens:0,reasoningBreakdownMissing:0,cacheBreakdownMissing:0});
    assert.deepEqual(inventory(path),before);
    return {expectedRejection:"MISSING_OPENROUTER_KEY",observedRejection:result.stopReason,disposition:result.disposition,
      notSubmitted:16,modelCalls:0,accountedUsageIsComplete:true,usage:result.accountedUsage,guard:receipt,
      report:{path:"missing-key/report.json",sha256:sha(readFileSync(join(executionOut,"report.json")))},
      stdout:{path:"missing-key.stdout.txt",bytes:stdout.length,sha256:sha(stdout)},stderr:{path:"missing-key.stderr.txt",bytes:stderr.length,sha256:sha(stderr)},changedFiles:[]};
  });
}finally{
  const after=inventory(prepared),sourceAfter=sourceSnapshot();
  try{assert.deepEqual(after,before);assert.deepEqual(sourceAfter,sourceBefore);}catch(error){errors.push({label:"original packet and sources unchanged",message:String(error.message).slice(0,2000)});}
  const report={schema:"hugr-lean/dominance/w05-task-v4-executor-controls/1",candidate:process.env.GITHUB_SHA??null,
    inputCandidate:manifest.candidate,packetManifestSha256:sha(readFileSync(join(prepared,"packet","manifest.json"))),
    controls,errors,originalPacketBefore:before,originalPacketAfter:after,sourceBefore,sourceAfter,
    modelCalls:0,providerRequests:0,producerRequests:0,cliRecallCalls:0,installationCalls:0,
    scope:"Six offline artifact-validation controls; no native capture or model utility result."};
  dump(join(out,"report.json"),report);rmSync(temporary,{recursive:true,force:true});
  console.log(JSON.stringify({controls:controls.length,passed:controls.filter(row=>row.passed).length,errors:errors.length,modelCalls:0}));
  if(controls.length!==6||errors.length)process.exitCode=1;
}
