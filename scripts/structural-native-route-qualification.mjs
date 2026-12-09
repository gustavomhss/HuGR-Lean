// Installed candidate, real existing generic shell collector and literal
// command/argv boundaries, controlled producer fixture (not a real Docker/Turbo
// workload). One execution per observation; no new route or activation flag.
import assert from "node:assert/strict";
import { readFileSync, writeFileSync, mkdtempSync, mkdirSync, rmSync, renameSync } from "node:fs";
import { createHash } from "node:crypto";
import { join, resolve, dirname } from "node:path";
import { tmpdir } from "node:os";
import { spawnSync, spawn } from "node:child_process";
import { pathToFileURL } from "node:url";
import { corpus } from "./showcase-structural-corpus.mjs";
const [evidence,dist,out] = process.argv.slice(2);
assert.ok(evidence&&dist&&out);
const root=resolve(dist),cli=join(root,"cli/index.js"),shell=join(root,"cli/shell.js");
const { nativeStructuralView } = await import(pathToFileURL(join(root,"cli/structural-native.js")).href);
const { boundedStructuralView } = await import(pathToFileURL(join(root,"cli/structural-async.js")).href);
const { dockerPsTerminalReport } = await import(pathToFileURL(join(root,"cli/docker-ps.js")).href);
const { decodeStructuralDocument } = await import(pathToFileURL(join(root,"profiles/structural/document.js")).href);
const { filter }=await import(pathToFileURL(join(root,"core/index.js")).href);
const rows=JSON.parse(readFileSync(join(evidence,"document-receipt.json"),"utf8")).rows;
const frozen=new Map(corpus(process.cwd()).map(c=>[c.name,c]));
const read=n=>readFileSync(join(evidence,n),"utf8");
const sha=s=>createHash("sha256").update(s).digest("hex");
const work=mkdtempSync(join(tmpdir(),"lean-structural-native-"));
const bin=join(work,"bin"),home=join(work,"home"),calls=join(work,"calls.jsonl");
mkdirSync(bin);mkdirSync(home);
const env={PATH:[bin,dirname(process.execPath),"/usr/bin","/bin"].join(":"),HOME:home,LC_ALL:"C",SHELL:"/bin/bash",
  HUGR_LEAN_REAL_SHELL:"/bin/bash",LEAN_FIXTURE_CALLS:calls};
const producer='#!'+process.execPath+'\n'+
  'const {appendFileSync,readFileSync,writeSync}=require("node:fs");\n'+
  'const raw=readFileSync(process.env.LEAN_FIXTURE_INPUT);appendFileSync(process.env.LEAN_FIXTURE_CALLS,JSON.stringify({argv:process.argv.slice(2),cwd:process.cwd()})+"\\n");\n'+
  'writeSync(1,raw);if(process.env.LEAN_FIXTURE_MODE==="failure"){writeSync(2,"native diagnostic\\n");process.exitCode=17;}\n';
for(const name of ["docker","turbo"])writeFileSync(join(bin,name),producer,{mode:0o700});
const obs=(command,output)=>({source:"shell",command,output,termination:{kind:"exited",code:0},completeness:"complete",presentation:"unknown"});
const invoke=(args,input,extra={})=>spawnSync(process.execPath,args,{cwd:work,env:{...env,...extra},input,timeout:15000,maxBuffer:1024*1024});
const countCalls=()=>{try{return readFileSync(calls,"utf8").trim().split("\n").filter(Boolean).length;}catch(e){if(e.code==="ENOENT")return 0;throw e;}};
const records=[];
try{
  for(const row of rows.filter(r=>r.admitted)){
    const original=frozen.get(row.name.replace(/-valid-duration$/,""));assert.ok(original);
    const raw=read(row.name+".native.txt"),view=read(row.name+".document.txt");
    assert.equal(nativeStructuralView(original.command,raw),view,row.name);
    assert.equal(await boundedStructuralView(original.command,raw),view,row.name);
    if(row.family==="docker"){
      const report=dockerPsTerminalReport(original.command.split(" "));
      assert.equal(await report.reduceAsync(raw,new AbortController().signal),view);
      const old=filter(obs(original.command,raw));
      assert.equal(report.reduce(raw),"replacement" in old?old.replacement:undefined);
    }
    const explicit=invoke([cli,"filter","--command",original.command,"--complete","--exit-code","0"],Buffer.from(raw));
    assert.ifError(explicit.error);assert.equal(explicit.status,0,explicit.stderr.toString());assert.deepEqual(explicit.stdout,Buffer.from(view));
    const inputFile=join(work,row.name+".txt");writeFileSync(inputFile,raw);
    const vars={LEAN_FIXTURE_INPUT:inputFile};
    const before=countCalls();
    const captured=invoke([shell,"-c",original.command],undefined,vars);
    assert.ifError(captured.error);assert.equal(captured.status,0,captured.stderr.toString());
    assert.equal(captured.stderr.length,0);assert.equal(countCalls(),before+1);
    assert.deepEqual(captured.stdout,Buffer.from(view),row.name+" native capture");
    assert.equal(decodeStructuralDocument(captured.stdout.toString("utf8")),raw);
    const call=JSON.parse(readFileSync(calls,"utf8").trim().split("\n").at(-1));
    assert.deepEqual(call.argv,original.command.split(" ").slice(1));assert.equal(call.cwd,work);
    const failed=invoke([shell,"-c",original.command],undefined,{...vars,LEAN_FIXTURE_MODE:"failure"});
    assert.ifError(failed.error);assert.equal(failed.status,17);assert.deepEqual(failed.stdout,Buffer.from(raw));
    assert.equal(failed.stderr.toString(),"native diagnostic\n");assert.equal(countCalls(),before+2);
    for(const command of [original.command+" | cat",original.command+" >redirected"]){
      const declined=invoke([shell,"-c",command],undefined,vars);
      assert.ifError(declined.error);assert.equal(declined.status,0,declined.stderr.toString());
      if(command.endsWith("| cat"))assert.deepEqual(declined.stdout,Buffer.from(raw));
      else{assert.equal(declined.stdout.length,0);assert.deepEqual(readFileSync(join(work,"redirected")),Buffer.from(raw));}
    }
    assert.equal(countCalls(),before+4);
    // A following shell command must not overtake the detached relay output.
    const marker="__LEAN_COMMAND_RETURNED__\n";
    const ordered=spawnSync("/bin/bash",["-c",'"$1" "$2" -c "$3"; s=$?; printf "%s\\n" "__LEAN_COMMAND_RETURNED__"; exit "$s"',"proof",process.execPath,shell,original.command],
      {cwd:work,env:{...env,...vars},timeout:15000,maxBuffer:1024*1024});
    assert.ifError(ordered.error);assert.equal(ordered.status,0,ordered.stderr.toString());
    assert.deepEqual(ordered.stdout,Buffer.from(view+marker));assert.equal(countCalls(),before+5);
    records.push({name:row.name,originalSha256:sha(raw),viewSha256:sha(view),oneExecution:true,exactRecovery:true,failedNative:true,pipeNative:true,redirectNative:true,outputBeforeReturn:true});
  }
  // Asset absence or wrong bytes must use the previous conservative renderer.
  const row=rows.find(r=>r.admitted&&r.family==="docker"),original=frozen.get(row.name),raw=read(row.name+".native.txt");
  const controller=new AbortController();
  const pending=boundedStructuralView(original.command,raw,controller.signal);
  controller.abort();assert.equal(await pending,undefined);
  assert.equal(await boundedStructuralView(original.command,raw,undefined,1),undefined);
  // Drive the actual relay protocol directly, independently of a producer, to
  // cancel between complete EOF/status acknowledgement and publication.
  async function cancelledRelay(command,raw,disconnect=false){
    const turbo=command.startsWith("turbo ");
    const child=spawn(process.execPath,[join(root,"cli/shell-relay.js"),command],{cwd:work,env,
      stdio:["pipe","pipe","pipe",turbo?"ignore":"pipe","ipc"]});
    const chunks=[],errors=[];
    child.stdout.on("data",c=>chunks.push(c));child.stderr.on("data",c=>errors.push(c));
    let drained=false, ready=false, producerExit=null, relayExit=null, stdoutEnded=false, stderrEnded=false, producer;
    const messages=[];
    await new Promise((resolve,reject)=>{
      const timer=setTimeout(()=>{producer?.kill("SIGKILL");child.kill("SIGKILL");reject(Error("relay cancellation deadline: "+JSON.stringify({command,disconnect,ready,drained,producerExit,relayExit,stdoutEnded,stderrEnded,messages,stdout:Buffer.concat(chunks).length,stderr:Buffer.concat(errors).toString()})));},10000);
      const done=()=>{
        // Actual OS process exit and both output EOFs are the invariants.
        // Node's aggregate ChildProcess 'close' also counts the manually
        // disconnected IPC handle and the destroyed fd3 duplicate.
        if(relayExit&&stdoutEnded&&stderrEnded&&producerExit!==null){
          clearTimeout(timer);
          try{assert.deepEqual(relayExit,{code:0,signal:null});assert.equal(producerExit,0);resolve();}catch(e){reject(e);}
        }
      };
      child.once("exit",(code,signal)=>{relayExit={code,signal};done();});
      child.stdout.once("end",()=>{stdoutEnded=true;done();});
      child.stderr.once("end",()=>{stderrEnded=true;done();});
      child.once("error",e=>{clearTimeout(timer);reject(e);});
      child.on("message",m=>{
        messages.push(m);
        if(m==="ready"){
          ready=true;
          const input=join(work,"relay-cancellation-input");
          writeFileSync(input,raw);
          producer=spawn(process.execPath,["-e",'process.stdout.write(require("node:fs").readFileSync(process.argv[1]))',input],
            {cwd:work,env,stdio:["ignore",child.stdin,turbo?"ignore":child.stdio[3]]});
          producer.once("exit",code=>{producerExit=code;done();});
          producer.once("error",e=>{clearTimeout(timer);child.kill("SIGKILL");reject(e);});
          child.stdin.destroy();if(!turbo)child.stdio[3].destroy();
        }
        if(m==="drained"){drained=true;child.send({code:0},()=>{
          if(disconnect)child.disconnect();else child.send({cancel:true},()=>{});
        });}
      });
    });
    assert.equal(ready,true);assert.equal(drained,true);assert.equal(producerExit,0);
    assert.deepEqual(Buffer.concat(chunks),Buffer.from(raw));
    assert.equal(Buffer.concat(errors).length,0);
  }
  await cancelledRelay(original.command,raw);
  await cancelledRelay(original.command,raw,true);
  const turboRow=rows.find(r=>r.admitted&&r.family==="turbo");
  await cancelledRelay(frozen.get(turboRow.name).command,read(turboRow.name+".native.txt"));
  const old=filter(obs(original.command,raw));const expected="replacement" in old?old.replacement:raw;
  const asset=join(root,"cli/structural-tokenizer-assets/lite/tiktoken.cjs"),saved=asset+".saved";
  renameSync(asset,saved);
  try{
    for(const state of ["missing","corrupt"]){
      if(state==="corrupt")writeFileSync(asset,"throw Error('candidate must not load corrupt asset');\n");
      assert.equal(nativeStructuralView(original.command,raw),undefined);
      assert.equal(await boundedStructuralView(original.command,raw),undefined);
      const cliResult=invoke([cli,"filter","--command",original.command,"--complete","--exit-code","0"],Buffer.from(raw));
      assert.ifError(cliResult.error);assert.equal(cliResult.status,0,cliResult.stderr.toString());assert.deepEqual(cliResult.stdout,Buffer.from(expected));
      if(state==="corrupt")rmSync(asset);
    }
  }finally{rmSync(asset,{force:true});renameSync(saved,asset);}
  const report={schema:"hugr-lean/structural-native-route-candidate/1",records,assetMissingAndCorruptFallback:true,workerTimeoutAndAbort:true,relayCancellationAndDisconnect:true,
    scope:"installed archive; controlled native shell producer; actual Docker daemon and Turbo workspace still required",
    publication:false,modelRequests:0};
  writeFileSync(out,JSON.stringify(report,null,2)+"\n");console.log(JSON.stringify({cases:records.length,assetMissingAndCorruptFallback:true}));
}finally{rmSync(work,{recursive:true,force:true});}
