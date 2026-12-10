// Installed proof with frozen controlled producer snapshots, not replay
// through the isolated profile. One native invocation per observation.
import assert from "node:assert/strict";
import {readFileSync,writeFileSync,mkdirSync,mkdtempSync,rmSync,renameSync} from "node:fs";
import {join,resolve,dirname} from "node:path";
import {tmpdir} from "node:os";
import {spawnSync,spawn} from "node:child_process";
import {createRequire} from "node:module";
import {pathToFileURL} from "node:url";
import {createHash} from "node:crypto";
const [distArg,source,out,pack]=process.argv.slice(2);
const dist=resolve(distArg),cli=join(dist,"cli/index.js"),shell=join(dist,"cli/shell.js");
const asset=join(dist,"cli/structural-tokenizer-assets/tokenizer.cjs");
const enc=createRequire(import.meta.url)(asset).open(),count=s=>enc.encode(s,[],[]).length;
const load=p=>import(pathToFileURL(join(dist,p)).href);
const {boundedStructuralView,structuralRouteEnabled}=await load("cli/structural-async.js");
const {validateHybridDecision}=await load("cli/structural-docker-async.js");
const {readDockerOperationalView,verifyDockerOperationalView}=await load("profiles/structural/docker-operational-read.js");
const {dockerPsTerminalReport}=await load("cli/docker-ps.js");
const {decodeBoundDocker}=await load("profiles/structural/docker-bound-decode.js");
const sha=s=>createHash("sha256").update(s).digest("hex");
const work=mkdtempSync(join(tmpdir(),"lean-native-hybrid-")),bin=join(work,"bin"),home=join(work,"home");
mkdirSync(bin);mkdirSync(home);mkdirSync(out);
const env={PATH:[bin,dirname(process.execPath),"/usr/bin","/bin"].join(":"),HOME:home,SHELL:"/bin/bash",LC_ALL:"C",
  HUGR_LEAN_REAL_SHELL:"/bin/bash",LEAN_PROOF_INPUT:join(work,"input"),LEAN_PROOF_CALLS:join(work,"calls")};
const savedHome=process.env.HOME;process.env.HOME=home;
const producer='#!'+process.execPath+'\n'+
  'const fs=require("node:fs");fs.appendFileSync(process.env.LEAN_PROOF_CALLS,JSON.stringify({argv:process.argv.slice(2),cwd:process.cwd()})+"\\n");'+
  'fs.writeSync(1,fs.readFileSync(process.env.LEAN_PROOF_INPUT));if(process.env.LEAN_PROOF_MODE==="failure"){fs.writeSync(2,"native diagnostic\\n");process.exitCode=17;}'+
  'if(process.env.LEAN_PROOF_MODE==="signal")process.kill(process.pid,"SIGTERM");\n';
writeFileSync(join(bin,"docker"),producer,{mode:0o700});
const manifest=JSON.parse(readFileSync(join(source,"plan.json"),"utf8"));
const cases=[["a14","strict","docker ps -a"],["new-2","roster","docker ps"],["holdout-3","operations","docker ps --all"]];
const records=[],controls={};
const invoke=(args,input,extra={})=>spawnSync(process.execPath,args,{cwd:work,env:{...env,...extra},input,timeout:15000,maxBuffer:1024*1024});
const calls=()=>{try{return readFileSync(env.LEAN_PROOF_CALLS,"utf8").trim().split("\n").filter(Boolean).map(x=>JSON.parse(x));}catch(e){if(e.code==="ENOENT")return [];throw e;}};
function exact(r,expected,status=0,stderr=""){
  assert.ifError(r.error);assert.equal(r.status,status,r.stderr?.toString());assert.deepEqual(r.stdout,Buffer.from(expected));assert.equal(r.stderr.toString(),stderr);
}
function recovery(view,original,command){
  assert.ok(view!==original&&Buffer.byteLength(view)<Buffer.byteLength(original)&&count(view)*10<=count(original)*3);
  const parsed=readDockerOperationalView(view);
  if(parsed){
    assert.ok(verifyDockerOperationalView(view,{source:"shell",command,output:original,completeness:"complete",
      presentation:"unknown",termination:{kind:"exited",code:0}},parsed.id));
    exact(invoke([cli,"recall",parsed.id]),original);
    for(const n of [1,2,original.split("\n").length-1])exact(invoke([cli,"recall",parsed.id,"--lines",String(n)]),original.split("\n")[n-1]);
    return parsed.tier;
  }
  assert.equal(decodeBoundDocker(view)?.raw,original);
  exact(invoke([cli,"recover","structural"],Buffer.from(view)),original);
  return "strict";
}
let sample;
try{
  for(const [key,expected,command] of cases){
    const row=manifest.records.find(r=>r.key===key);assert.ok(row&&row.kind===expected);
    const raw=readFileSync(join(source,"cases",key,"native.stdout"),"utf8");
    assert.equal(sha(raw),row.rawHash);
    const started=performance.now();
    const view=await boundedStructuralView(command,raw);
    const boundedMs=performance.now()-started;
    assert.ok(view,key+" bounded");
    assert.ok(boundedMs<1550,key+" cold bounded reducer missed wall budget");
    assert.equal(recovery(view,raw,command),expected);
    const report=dockerPsTerminalReport(command.split(" "));assert.ok(report);
    assert.equal(report.reduce(raw),undefined);
    const term=await report.reduceAsync(raw,new AbortController().signal);assert.ok(term);
    assert.equal(recovery(term,raw,command),expected);
    const direct=invoke([cli,"filter","--command",command,"--complete","--exit-code","0"],Buffer.from(raw));
    assert.ifError(direct.error);assert.equal(direct.status,0);assert.equal(direct.stderr.length,0);
    assert.equal(recovery(direct.stdout.toString(),raw,command),expected);
    writeFileSync(env.LEAN_PROOF_INPUT,raw);
    const before=calls().length,captured=invoke([shell,"-c",command]);
    assert.ifError(captured.error);assert.equal(captured.status,0,captured.stderr.toString());assert.equal(captured.stderr.length,0);
    assert.equal(recovery(captured.stdout.toString(),raw,command),expected);
    assert.equal(calls().length,before+1);assert.deepEqual(calls().at(-1),{argv:command.split(" ").slice(1),cwd:work});
    for(const [name,text] of [["native",raw],["bounded",view],["terminal-reducer",term],["filter",direct.stdout],["captured",captured.stdout]])
      writeFileSync(join(out,key+"."+name+".stdout"),text);
    records.push({key,kind:expected,command,nativeTokens:count(raw),boundedTokens:count(view),
      filterTokens:count(direct.stdout.toString()),capturedTokens:count(captured.stdout.toString()),
      exactRecovery:true,executions:1,rawHash:sha(raw),boundedMs:Math.round(boundedMs*100)/100});
    sample??={raw,view,command};
  }
  assert.ok(sample);
  const {raw,view,command}=sample;
  writeFileSync(env.LEAN_PROOF_INPUT,raw);
  const before=calls().length;
  exact(invoke([shell,"-c",command],undefined,{LEAN_PROOF_MODE:"failure"}),raw,17,"native diagnostic\n");
  const signed=invoke([shell,"-c",command],undefined,{LEAN_PROOF_MODE:"signal"});
  assert.ifError(signed.error);assert.ok(signed.status===143||signed.signal==="SIGTERM");
  assert.deepEqual(signed.stdout,Buffer.from(raw));
  exact(invoke([shell,"-c",command+" | cat"]),raw);
  exact(invoke([shell,"-c",command+" && true"]),raw);
  exact(invoke([shell,"-c",command+" >redirected"]),"");
  assert.deepEqual(readFileSync(join(work,"redirected")),Buffer.from(raw));
  assert.equal(calls().length,before+5);
  controls.processPreservation=true;
  // Next command output must follow the complete selected display.
  const ordered=spawnSync("/bin/bash",["-c",' "$1" "$2" -c "$3"; s=$?; printf "%s\\n" "__RETURNED__"; exit "$s"',"proof",process.execPath,shell,command],
    {cwd:work,env,timeout:15000,maxBuffer:1024*1024});
  assert.ifError(ordered.error);assert.equal(ordered.status,0,ordered.stderr.toString());
  assert.equal(calls().length,before+6);
  assert.ok(ordered.stdout.toString().endsWith("__RETURNED__\n"));
  recovery(ordered.stdout.toString().slice(0,-"__RETURNED__\n".length),raw,command);
  controls.outputBeforeReturn=true;
  const cancel=new AbortController();const pending=boundedStructuralView(command,raw,cancel.signal);cancel.abort();
  assert.equal(await pending,undefined);assert.equal(await boundedStructuralView(command,raw,undefined,1),undefined);controls.abortTimeout=true;
  const tiny=raw.split("\n").slice(0,2).join("\n")+"\n";
  const empty=raw.split("\n")[0]+"\n";
  for(const input of [tiny,empty,raw+"unknown trailer\n",raw.slice(0,-1)]){
    exact(invoke([cli,"filter","--command",command,"--complete","--exit-code","0"],Buffer.from(input)),input);
    writeFileSync(env.LEAN_PROOF_INPUT,input);exact(invoke([shell,"-c",command]),input);
  }
  controls.refusalsNative=true;
  writeFileSync(env.LEAN_PROOF_INPUT,raw);
  renameSync(asset,asset+".saved");
  try{
    for(const state of ["missing","corrupt"]){
      if(state==="corrupt")writeFileSync(asset,"throw Error('invalid asset');\n");
      assert.ok(structuralRouteEnabled(command),"missing tokenizer must not enable old fallback");
      exact(invoke([cli,"filter","--command",command,"--complete","--exit-code","0"],Buffer.from(raw)),raw);
      exact(invoke([shell,"-c",command]),raw);
      if(state==="corrupt")rmSync(asset);
    }
  }finally{rmSync(asset,{force:true});renameSync(asset+".saved",asset);}
  controls.assetFailuresNative=true;
  const broken=join(work,"broken-home");mkdirSync(join(broken,".cache","hugr-lean"),{recursive:true});
  writeFileSync(join(broken,".cache","hugr-lean","raw"),"not a directory");
  writeFileSync(join(broken,".cache","hugr-lean","structural-docker"),"not a directory");
  exact(invoke([cli,"filter","--command",command,"--complete","--exit-code","0"],Buffer.from(raw),{HOME:broken}),raw);
  exact(invoke([shell,"-c",command],undefined,{HOME:broken}),raw);controls.storageFailureNative=true;
  const good={type:"docker-hybrid-result",decision:{admitted:true,reason:"qualified-hybrid-candidate",
    kind:readDockerOperationalView(view)?.tier??"strict",selected:view,originalTokens:count(raw),selectedTokens:count(view)}};
  assert.equal(validateHybridDecision(good,command,raw),view);
  assert.equal(validateHybridDecision({...good,decision:{...good.decision,selectedTokens:count(raw)}},command,raw),undefined);
  assert.equal(validateHybridDecision({...good,decision:{...good.decision,selected:view.slice(0,-1)}},command,raw),undefined);
  controls.parentVerification=true;
  // Actual relay protocol: cancel after EOF/status, before publication.
  async function cancelledRelay(disconnect){
    const child=spawn(process.execPath,[join(dist,"cli/shell-relay.js"),command],{cwd:work,env,
      stdio:["pipe","pipe","pipe","pipe","ipc"]});
    const chunks=[],errors=[],messages=[];
    let relayExit=null,stdoutEnded=false,stderrEnded=false,producer,producerExit=null;
    child.stdout.on("data",c=>chunks.push(c));child.stderr.on("data",c=>errors.push(c));
    await new Promise((resolve,reject)=>{
      const timer=setTimeout(()=>{producer?.kill("SIGKILL");child.kill("SIGKILL");reject(Error("cancel deadline "+JSON.stringify(messages)));},10000);
      const done=()=>{
        if(relayExit&&stdoutEnded&&stderrEnded&&producerExit!==null){
          clearTimeout(timer);try{assert.deepEqual(relayExit,{code:0,signal:null});assert.equal(producerExit,0);resolve();}catch(e){reject(e);}
        }
      };
      child.once("error",reject);child.once("exit",(code,signal)=>{relayExit={code,signal};done();});
      child.stdout.once("end",()=>{stdoutEnded=true;done();});child.stderr.once("end",()=>{stderrEnded=true;done();});
      child.on("message",m=>{
        messages.push(m);
        if(m==="ready"){
          producer=spawn(process.execPath,["-e",'process.stdout.write(require("node:fs").readFileSync(process.argv[1]))',env.LEAN_PROOF_INPUT],
            {cwd:work,env,stdio:["ignore",child.stdin,child.stdio[3]]});
          producer.once("exit",code=>{producerExit=code;done();});
          producer.once("error",reject);
          child.stdin.destroy();child.stdio[3].destroy();
        }
        if(m==="drained")child.send({code:0},()=>{
          if(disconnect)child.disconnect();else child.send({cancel:true},()=>{});
        });
      });
    });
    assert.deepEqual(Buffer.concat(chunks),Buffer.from(raw));assert.equal(Buffer.concat(errors).length,0);
    assert.ok(messages.includes("ready")&&messages.includes("drained"));
  }
  await cancelledRelay(false);await cancelledRelay(true);controls.relayCancellation=true;
  const receipt={schema:"hugr-lean/native-hybrid-controlled/1",source:process.env.GITHUB_SHA,packageSHA256:sha(readFileSync(pack)),records,controls,
    modelRequests:0,release:false};
  writeFileSync(join(out,"receipt.json"),JSON.stringify(receipt,null,2)+"\n");console.log(JSON.stringify(receipt));
}finally{if(savedHome===undefined)delete process.env.HOME;else process.env.HOME=savedHome;rmSync(work,{recursive:true,force:true});}
