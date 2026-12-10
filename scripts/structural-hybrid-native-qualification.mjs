// Installed route proof using frozen observations and independently controlled
// producers. The separate real Docker observer proves actual native invocations.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { spawnSync, fork } from "node:child_process";
import { readFileSync, writeFileSync, mkdtempSync, mkdirSync, rmSync, renameSync, existsSync } from "node:fs";
import { join, resolve, dirname } from "node:path";
import { tmpdir } from "node:os";
import { pathToFileURL } from "node:url";
import { createRequire } from "node:module";
const [planDir,dist,evidence]=process.argv.slice(2);
assert.ok(planDir&&dist&&evidence);
const root=resolve(dist),cli=join(root,"cli/index.js"),shell=join(root,"cli/shell.js");
const moduleURL=name=>pathToFileURL(join(root,name)).href;
const { boundedStructuralView, structuralRouteEnabled }=await import(moduleURL("cli/structural-async.js"));
const { dockerPsTerminalReport }=await import(moduleURL("cli/docker-ps.js"));
const { RawStore, defaultRawDirectory }=await import(moduleURL("raw/index.js"));
const { defaultBoundDockerDirectory, persistBoundDocker, recoverBoundDocker }=await import(moduleURL("cli/structural-bound-docker.js"));
const { readDockerOperationalView }=await import(moduleURL("profiles/structural/docker-operational-read.js"));
const asset=join(root,"cli/structural-tokenizer-assets/tokenizer.cjs");
const sha=v=>createHash("sha256").update(v).digest("hex");
assert.equal(sha(readFileSync(asset)),"e9e4dbd9f7c2a9c82cb1dc9369d319db3f96c28489337a0ea2c0c28979f2ccff");
const tokenizer=createRequire(import.meta.url)(asset).open(),count=v=>tokenizer.encode(v.toString("utf8"),[],[]).length;
const planBytes=readFileSync(join(planDir,"plan.json"));
assert.equal(sha(planBytes),"24be6bc305dce23ae2c6831c185bcf70514a1b8a96b42e837c1e8d443bb96317");
const plan=JSON.parse(planBytes);assert.equal(plan.records.length,6);
const cases=plan.records.map(r=>{
  const raw=readFileSync(join(planDir,"cases",r.key,"native.stdout")),view=readFileSync(join(planDir,"cases",r.key,"compact.stdout"));
  assert.equal(sha(raw),r.rawHash);assert.equal(sha(view),r.viewHash);
  return {...r,raw,view};
});
mkdirSync(evidence,{recursive:true});
const work=mkdtempSync(join(tmpdir(),"lean-hybrid-native-")),home=join(work,"home"),bin=join(work,"bin"),calls=join(work,"calls.jsonl");
mkdirSync(home,{mode:0o700});mkdirSync(bin);
const previousHome=process.env.HOME;process.env.HOME=home;
const env={PATH:[bin,dirname(process.execPath),"/usr/bin","/bin"].join(":"),HOME:home,LC_ALL:"C",SHELL:"/bin/bash",HUGR_LEAN_REAL_SHELL:"/bin/bash",LEAN_FIXTURE_CALLS:calls};
const producer="#!"+process.execPath+"\n"+'const {appendFileSync,readFileSync,writeSync}=require("node:fs");appendFileSync(process.env.LEAN_FIXTURE_CALLS,JSON.stringify(process.argv.slice(2))+"\\n");writeSync(1,readFileSync(process.env.LEAN_FIXTURE_INPUT));if(process.env.LEAN_FIXTURE_MODE==="failure"){writeSync(2,"native diagnostic\\n");process.exitCode=17;}\n';
writeFileSync(join(bin,"docker"),producer,{mode:0o700});
const invoke=(args,input,extra={})=>spawnSync(process.execPath,args,{cwd:work,env:{...env,...extra},input,timeout:15000,maxBuffer:1024*1024});
const ok=r=>{assert.ifError(r.error);assert.equal(r.status,0,r.stderr?.toString());assert.equal(r.stderr.length,0);return r.stdout;};
const callCount=()=>existsSync(calls)?readFileSync(calls,"utf8").trim().split("\n").filter(Boolean).length:0;
const command="docker ps -a";
const filterArgs=(c=command,code="0")=>[cli,"filter","--command",c,"--complete","--exit-code",code];
const recover=(raw,visible)=>{
  const text=visible.toString("utf8"),partial=readDockerOperationalView(text);
  assert.ok(!visible.equals(raw),"expected actual hybrid substitution");
  if(partial)assert.deepEqual(ok(invoke([cli,"recall",partial.id])),raw);
  else {
    assert.ok(text.endsWith("hugr-lean recover structural<v\n"),"unexpected legacy display");
    assert.deepEqual(ok(invoke([cli,"recover","structural"],visible)),raw);
  }
  const before=count(raw),after=count(visible);
  assert.ok(after*10<=before*3,JSON.stringify({before,after}));
  return {kind:partial?.tier??"strict",before,after,reductionPct:100*(1-after/before),sha256:sha(visible)};
};
const records=[],controls={};
try {
  for(const r of cases){
    const raw=r.raw,input=join(work,r.key+".txt");writeFileSync(input,raw);
    const explicit=ok(invoke(filterArgs(),raw));
    const a=recover(raw,explicit);
    const before=callCount(),captured=ok(invoke([shell,"-c",command],undefined,{LEAN_FIXTURE_INPUT:input}));
    const b=recover(raw,captured);
    assert.equal(callCount(),before+1);
    assert.deepEqual(JSON.parse(readFileSync(calls,"utf8").trim().split("\n").at(-1)),["ps","-a"]);
    writeFileSync(join(evidence,r.key+".native"),raw);
    writeFileSync(join(evidence,r.key+".filter"),explicit);
    writeFileSync(join(evidence,r.key+".captured"),captured);
    records.push({key:r.key,rawSHA256:sha(raw),filter:a,captured:b,oneExecution:true});
    writeFileSync(join(evidence,"controlled-receipt.json"),JSON.stringify({records,controls},null,2)+"\n");
  }
  const first=cases[0],raw=first.raw,input=join(work,first.key+".txt"),vars={LEAN_FIXTURE_INPUT:input};
  const previous=callCount();
  const failure=invoke([shell,"-c",command],undefined,{...vars,LEAN_FIXTURE_MODE:"failure"});
  assert.ifError(failure.error);assert.equal(failure.status,17);assert.deepEqual(failure.stdout,raw);assert.equal(failure.stderr.toString(),"native diagnostic\n");
  for(const variant of ["docker  ps -a","docker ps '-a'",command+" | cat",command+" && true"])
    assert.deepEqual(ok(invoke([shell,"-c",variant],undefined,vars)),raw,variant);
  assert.equal(ok(invoke([shell,"-c",command+" >redirected"],undefined,vars)).length,0);
  assert.deepEqual(readFileSync(join(work,"redirected")),raw);
  assert.equal(callCount(),previous+6);
  controls.literalArgvAndProcessStatus=true;
  assert.deepEqual(ok(invoke(filterArgs("docker  ps -a"),raw)),raw);
  assert.deepEqual(ok(invoke(filterArgs(command,"7"),raw)),raw);
  assert.deepEqual(ok(invoke([cli,"filter","--command",command],raw)),raw);
  controls.ineligibleNative=true;
  const marker="__LEAN_COMMAND_RETURNED__\n";
  const ordered=spawnSync("/bin/bash",["-c",'"$1" "$2" -c "$3"; s=$?; printf "%s\\n" "__LEAN_COMMAND_RETURNED__"; exit "$s"',"proof",process.execPath,shell,command],
    {cwd:work,env:{...env,...vars},timeout:15000,maxBuffer:1024*1024});
  const orderedOutput=ok(ordered);assert.equal(orderedOutput.subarray(-Buffer.byteLength(marker)).toString(),marker);
  recover(raw,orderedOutput.subarray(0,-Buffer.byteLength(marker)));
  controls.outputBeforeReturn=true;
  const controller=new AbortController();const pending=boundedStructuralView(command,raw.toString(),controller.signal);
  controller.abort();assert.equal(await pending,undefined);
  assert.equal(await boundedStructuralView(command,raw.toString(),undefined,1),undefined);
  controls.workerAbortAndDeadline=true;
  const saved=asset+".qualification-saved";renameSync(asset,saved);
  try{
    for(const mode of ["missing","corrupt"]){
      if(mode==="corrupt")writeFileSync(asset,"throw Error('corrupt asset must never execute');\n");
      assert.equal(structuralRouteEnabled(command),true);
      assert.equal(await boundedStructuralView(command,raw.toString()),undefined);
      assert.deepEqual(ok(invoke(filterArgs(),raw)),raw);
      assert.deepEqual(ok(invoke([shell,"-c",command],undefined,vars)),raw);
      const report=dockerPsTerminalReport(command.split(" "));assert.ok(report);
      assert.equal(await report.reduceAsync(raw.toString(),new AbortController().signal),undefined);
      if(mode==="corrupt")rmSync(asset);
    }
  }finally{rmSync(asset,{force:true});renameSync(saved,asset);}
  assert.equal(sha(readFileSync(asset)),"e9e4dbd9f7c2a9c82cb1dc9369d319db3f96c28489337a0ea2c0c28979f2ccff");
  controls.assetRefusalNoFallback=true;

  // Test-only instrumentation pauses actual atomic publication in a distinct
  // storage-owner process. Disconnect the controller while the lock is held.
  // No test hook or artificial delay is added to production code.
  const helper=join(work,"storage-cancel.mjs");
  writeFileSync(helper,[
    'import fs from "node:fs/promises";',
    'import {writeFileSync} from "node:fs";',
    'import {publishDockerStorage} from '+JSON.stringify(moduleURL("cli/structural-docker-storage.js"))+';',
    'const controller=new AbortController();process.once("disconnect",()=>controller.abort());',
    'const link=fs.link.bind(fs);fs.link=async(...args)=>{await link(...args);process.send?.("owned",()=>{});await new Promise(r=>setTimeout(r,200));};',
    'process.once("message",async request=>{const result=await publishDockerStorage(request,controller.signal);writeFileSync(process.argv[2],JSON.stringify({aborted:controller.signal.aborted,result}));if(process.connected)process.disconnect();});',
  ].join("\n"));
  const strict=cases.filter(c=>c.kind==="strict");assert.equal(strict.length,2);
  for(const kind of ["raw","strict"]){
    const caseHome=join(work,"cancel-"+kind);mkdirSync(caseHome,{mode:0o700});process.env.HOME=caseHome;
    const prior=strict[0],next=strict[1],priorRaw=prior.raw.toString(),nextRaw=next.raw.toString(),priorView=prior.view.toString();
    let priorId;
    if(kind==="raw")priorId=await new RawStore().put(priorRaw);
    else assert.equal(await persistBoundDocker(priorView,priorRaw,defaultBoundDockerDirectory()),true);
    const namespace=kind==="raw"?defaultRawDirectory():join(defaultBoundDockerDirectory(),"view-bound-v1");
    const receipt=join(evidence,"cancel-"+kind+".json");
    const child=fork(helper,[receipt],{env:{...env,HOME:caseHome},execArgv:[],stdio:["ignore","ignore","ignore","ipc"],detached:true});
    await new Promise((done,reject)=>{
      let seen=false;
      const timer=setTimeout(()=>{if(child.connected)child.disconnect();reject(Error("storage cleanup deadline "+kind));},8000);
      child.on("error",error=>{clearTimeout(timer);reject(error);});
      child.once("message",m=>{try{assert.equal(m,"owned");seen=true;assert.ok(existsSync(join(namespace,".lock")));child.disconnect();}catch(e){clearTimeout(timer);reject(e);}});
      child.once("exit",(code,signal)=>{clearTimeout(timer);try{assert.equal(seen,true);assert.equal(code,0);assert.equal(signal,null);done();}catch(e){reject(e);}});
      child.send({command,output:nextRaw,request:kind==="raw"?{kind:"raw"}:{kind:"strict",view:next.view.toString()}});
    });
    const result=JSON.parse(readFileSync(receipt,"utf8"));assert.equal(result.aborted,true);
    assert.ok(!existsSync(join(namespace,".lock"))&&!existsSync(join(namespace,".recovery")));
    if(kind==="raw"){
      assert.equal(await new RawStore().get(priorId),priorRaw);
      const id=await new RawStore().put(nextRaw);assert.equal(await new RawStore().get(id),nextRaw);
    }else{
      assert.equal(await recoverBoundDocker(priorView,defaultBoundDockerDirectory()),priorRaw);
      assert.equal(await persistBoundDocker(next.view.toString(),nextRaw,defaultBoundDockerDirectory()),true);
      assert.equal(await recoverBoundDocker(next.view.toString(),defaultBoundDockerDirectory()),nextRaw);
    }
    controls["cancelOwnedStorage-"+kind]=true;
  }
  const receipt={schema:"hugr-lean/native-hybrid-controlled/1",source:process.env.GITHUB_SHA??null,records,controls,scope:"installed controlled producers and cancellation instrumentation; real Docker qualified separately",modelRequests:0};
  writeFileSync(join(evidence,"controlled-receipt.json"),JSON.stringify(receipt,null,2)+"\n");
  console.log(JSON.stringify(receipt));
}finally{
  if(previousHome===undefined)delete process.env.HOME;else process.env.HOME=previousHome;
  rmSync(work,{recursive:true,force:true});
}
