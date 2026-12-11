// Prospective additive literal-body HTTPS POST qualification. Observation and
// lifecycle helpers derive from numeric study 18420f6eef7b05e0e2dcedb413d806ea015ff90e.
// Original HTTP @- stdin remains native; no producer argv or stdin is rewritten.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {execFile,execFileSync,spawn} from "node:child_process";
import {promisify} from "node:util";
import {createRequire} from "node:module";
import {createServer} from "node:https";
import {createServer as createHttpServer} from "node:http";
import {readFileSync,writeFileSync,mkdirSync,readdirSync,readlinkSync,realpathSync,statSync,existsSync} from "node:fs";
import {mkdtemp,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join,resolve,dirname} from "node:path";
import {once} from "node:events";
import {performance} from "node:perf_hooks";
import {interactiveDockerTerminal} from "../../tests/docker-terminal-helper.ts";
import {exactQueryFromPostArgs} from "./w05-graphql-post-projection.mjs";
import {loadPostInput} from "./w05-graphql-post-input.mjs";
import {preparePostInstallations,assertPostInstallations} from "./w05-graphql-post-install.mjs";

const args=process.argv.slice(2);assert.equal(args.length,5);
const [artifactRoot,packageBaseRepo,baselineRepo,deps,out]=args.map(x=>resolve(x));
const sha=x=>createHash("sha256").update(x).digest("hex");
const exact=path=>{const b=readFileSync(path),s=new TextDecoder("utf-8",{fatal:true,ignoreBOM:true}).decode(b);assert.ok(Buffer.from(s).equals(b));return s;};
const read=path=>JSON.parse(exact(path)),dump=(path,x)=>writeFileSync(path,JSON.stringify(x,null,2)+"\n");
assert.match(process.env.GITHUB_SHA??"",/^[a-f0-9]{40}$/u);assert.equal(execFileSync("git",["rev-parse","HEAD"],{encoding:"utf8"}).trim(),process.env.GITHUB_SHA);
const studySourceHashes={};for(const stem of ["projection","overlay","input","install","controls","native"]){
 const path="scripts/dominance/w05-graphql-post-"+stem+".mjs",bytes=readFileSync(path);
 assert.deepEqual(bytes,execFileSync("git",["show","HEAD:"+path]),"uncommitted POST study source");studySourceHashes[path]=sha(bytes);
}
const input=loadPostInput(artifactRoot),{cases,manifest,inputEvidence}=input,query=manifest.query,canonicalBody=JSON.stringify({query});
const require=createRequire(join(deps,"package.json"));assert.equal(read(join(deps,"node_modules/@dqbd/tiktoken/package.json")).version,"1.0.22");
const enc=require("@dqbd/tiktoken").get_encoding("o200k_base"),tokens=s=>enc.encode(s,[],[]).length;
for(const c of cases){assert.equal(tokens(c.native),c.nativeTokens);if(c.accepted)assert.equal(tokens(c.body),c.bodyTokens);}
mkdirSync(out,{recursive:true});
for(const kind of ["views","recalls","get-views","get-recalls"])for(const lane of ["baseline","candidate"])mkdirSync(join(out,kind,lane),{recursive:true});
mkdirSync(join(out,"requests"));
const tmp=await mkdtemp(join(tmpdir(),"lean-graphql-post-")),work=join(tmp,"work");mkdirSync(work);
const exec=promisify(execFile),nativeCurl=realpathSync("/usr/bin/curl"),key=join(tmp,"fixture.key"),cert=join(tmp,"fixture.crt");
const controls=[],errors=[],requestReceipts=[],archive=[],getRecalls=[],getWitnesses=[],originalStdinWitnesses=[],activationAudit=[];
let server,httpServer,activeRequest=null,origin,httpOrigin,installationProof=null;
function rawDir(env){return join(env.HOME,".cache","hugr-lean","raw");}
function records(env){const dir=rawDir(env);return existsSync(dir)?readdirSync(dir).filter(x=>/^[a-f0-9]{32}\.json$/u.test(x)).sort():[];}
// Observe actual terminal delivery without touching the broker or curl argv.
// The server holds the remaining bytes until the external PTY reader has
// seen an exact source prefix. A server-side sleep alone is not evidence
// of an idle interval at the broker (curl can buffer short writes).
const observingTerminal=interactiveDockerTerminal
 .replace("import errno,", "import hashlib, errno,")
 .replace("shell, work, encoded = sys.argv[1:]", "shell, work, encoded, witness_file, prefix_file = sys.argv[1:]\nexpected_prefix = open(prefix_file, 'rb').read()")
 .replace("def read_prompt():", "def read_prompt(observe=False):")
 .replace("            pending += data", "            pending += data\n            if observe and len(pending) >= 4096 and expected_prefix.startswith(pending) and not os.path.exists(witness_file):\n                with open(witness_file + '.tmp', 'w') as receipt:\n                    json.dump({'bytes': len(pending), 'sha256': hashlib.sha256(pending).hexdigest()}, receipt)\n                os.replace(witness_file + '.tmp', witness_file)")
 .replace("results.append(read_prompt())", "results.append(read_prompt(True))");
assert.ok(observingTerminal.includes("expected_prefix.startswith(pending)")&&observingTerminal.includes("read_prompt(True)")&&observingTerminal.includes("import hashlib"));
async function terminal(lane,commands,idleWitness){
 const script=idleWitness?observingTerminal:interactiveDockerTerminal;
 const extra=idleWitness?[idleWitness.path,idleWitness.prefixPath]:[];
 const r=await exec("python3",["-c",script,"/bin/bash",work,JSON.stringify(commands),...extra],{cwd:work,env:lane.env,encoding:"utf8",timeout:90000,maxBuffer:8*1024*1024});
 assert.equal(r.stderr,"");
 const output=JSON.parse(r.stdout);
 assert.equal(output.results.length,commands.length);
 return output.results;
}
async function cli(lane,args){
 const r=await exec(process.execPath,[lane.cli,...args],{cwd:work,env:lane.env,encoding:"utf8",timeout:20000,maxBuffer:8*1024*1024});
 assert.equal(r.stderr,"");return r.stdout;
}
function actualProcess(url,argv,env){
 // Observe the real curl process while it is blocked waiting for this local
 // response. Do not retain unrelated process command lines or environments.
 const matches=[];
 for(const pid of readdirSync("/proc").filter(x=>/^[0-9]+$/u.test(x))){
  try{
   if(realpathSync("/proc/"+pid+"/exe")!==nativeCurl)continue;
   const args=readFileSync("/proc/"+pid+"/cmdline","utf8").split("\0");args.pop();
   if(args.at(-1)!==url)continue;
   const cwd=realpathSync("/proc/"+pid+"/cwd");if(cwd!==work)continue;
   const selected=Object.create(null);
   const wanted=new Set(["HOME","CURL_CA_BUNDLE","LANG","LC_ALL","TZ","NO_PROXY","no_proxy","HUGR_LEAN_PROBE_SENTINEL"]);
   for(const e of readFileSync("/proc/"+pid+"/environ","utf8").split("\0")){
    const k=e.slice(0,e.indexOf("="));if(wanted.has(k))selected[k]=e.slice(k.length+1);
   }
   const descriptors=[0,1,2].map(n=>{const fd="/proc/"+pid+"/fd/"+n,s=statSync(fd);
    return {device:String(s.dev),inode:String(s.ino),kind:s.isCharacterDevice()?"character":s.isFIFO()?"fifo":s.isSocket()?"socket":s.isFile()?"file":"other",tty:/^\/dev\/pts\/[0-9]+$/u.test(readlinkSync(fd))};
   });
   matches.push({exe:nativeCurl,argv:args,cwd,selected,descriptors,identity:processIdentity(Number(pid))});
  }catch(e){if(e.code==="ENOENT"||e.code==="ESRCH"||e.code==="EACCES"||e.code==="EPERM")continue;throw e;}
 }
 assert.equal(matches.length,1,"expected exactly one observed native curl for local request");
 const m=matches[0];assert.deepEqual(m.argv,argv);
 for(const k of Object.keys(m.selected))assert.equal(m.selected[k],env[k],k);
 assert.equal(Object.keys(m.selected).length,8);
 return {exe:m.exe,argvSha:sha(JSON.stringify(m.argv)),argsCount:m.argv.length,cwdMatched:true,selectedEnvironmentMatched:true,descriptors:m.descriptors,nativeIdentity:m.identity};
}
function urlFor(id){return origin+"/"+id;}
function getUrl(id,q=query){return origin+"/"+id+"?"+new URLSearchParams([["query",q]]).toString();}
// Signal only the exact test child or its verified installed wrapper.
function processIdentity(pid){
 const raw=readFileSync("/proc/"+pid+"/stat","utf8"),f=raw.slice(raw.lastIndexOf(")")+2).trim().split(/\s+/u);
 assert.ok(f.length>19);
 return {pid,state:f[0],ppid:Number(f[1]),pgid:Number(f[2]),session:Number(f[3]),start:f[19]};
}
function stillSame(identity){
 try{return processIdentity(identity.pid).start===identity.start;}
 catch(e){if(e.code==="ENOENT"||e.code==="ESRCH")return false;throw e;}
}
function observedWrapper(a,native){
 const ruby=processIdentity(native.ppid);
 const rubyParent=realpathSync("/proc/"+ruby.pid+"/exe")===realpathSync("/usr/bin/ruby");
 if(!a.lane.active){assert.equal(rubyParent,false,"disabled lane unexpectedly retained a terminal broker");return null;}
 // Unsupported descriptor/argv boundaries replace the shim with native curl.
 // Do not invent a wrapper merely because the global installation is enabled.
 if(!rubyParent)return null;
 const wrapper=processIdentity(ruby.ppid);
 assert.equal(realpathSync("/proc/"+wrapper.pid+"/exe"),realpathSync(process.execPath));
 assert.equal(realpathSync("/proc/"+wrapper.pid+"/cwd"),work);
 assert.equal(wrapper.pgid,native.pgid);assert.equal(ruby.pgid,native.pgid);
 assert.equal(wrapper.session,native.session);assert.equal(wrapper.pid,wrapper.pgid);
 const args=readFileSync("/proc/"+wrapper.pid+"/cmdline","utf8").split("\0");args.pop();
 assert.equal(args[1],join(a.lane.pkg,"dist","cli","global-run.js"));
 assert.deepEqual(args.slice(-(a.argv.length-1)),a.argv.slice(1));
 return wrapper;
}
function signalExact(identity,sig){
 assert.ok(identity&&stillSame(identity),"signal target no longer matches recorded child");
 assert.ok(["SIGINT","SIGTERM"].includes(sig));process.kill(identity.pid,sig);
}
async function waitGone(identity,maxMs=2500){
 if(!identity)return;
 const start=performance.now();
 while(stillSame(identity)){
  if(performance.now()-start>=maxMs)throw Error("observed child did not exit");
  await new Promise(r=>setTimeout(r,15));
 }
}
const lifecycleResults=[],armedTimers=new Set();
function later(fn,ms){
 const t=setTimeout(()=>{armedTimers.delete(t);fn();},ms);armedTimers.add(t);return t;
}
function persistOutput(receipt,stdout,stderr,status){
 const outputPath="requests/"+receipt.index+".stdout.bin",stderrPath="requests/"+receipt.index+".stderr.bin";
 writeFileSync(join(out,outputPath),stdout);writeFileSync(join(out,stderrPath),stderr);
 Object.assign(receipt,{status,outputPath,outputSha:sha(stdout),outputBytes:stdout.length,stderrPath,stderrSha:sha(stderr),stderrBytes:stderr.length});
}
async function invoke(lane,label,address,bytes,mode="full",sig=null,{suffix="",method="POST",requestBody=canonicalBody,httpStatus=200}={}){
 assert.equal(activeRequest,null);assert.ok(address.startsWith(origin+"/"));
 const u=new URL(address),before=requestReceipts.length,t0=performance.now();writeFileSync(join(work,"url.txt"),address+"\n");
 const request=method==="GET"?Buffer.alloc(0):Buffer.from(requestBody);writeFileSync(join(work,"body.bin"),request);
 const argv=method==="GET"?["curl","-q","-fsS",address]:["curl","-q","-fsS","--request","POST","--header","Content-Type: application/json","--data-raw",requestBody,address];
 const cmd=`IFS= read -r fixture_url < url.txt; `+(method==="GET"?`curl -q -fsS "$fixture_url"`:
  `IFS= read -r -d '' fixture_body < body.bin; curl -q -fsS --request POST --header 'Content-Type: application/json' --data-raw "$fixture_body" "$fixture_url"`)+suffix;
 let idleWitness=null;
 if(mode==="prefix-signal"||mode==="idle"){
  idleWitness={path:join(work,label.replaceAll("/","-")+"-prefix.json"),prefixPath:join(work,label.replaceAll("/","-")+"-prefix.bin"),prefixBytes:16384};
  assert.ok(bytes.length>idleWitness.prefixBytes);assert.ok(!existsSync(idleWitness.path));writeFileSync(idleWitness.prefixPath,bytes.subarray(0,idleWitness.prefixBytes));
 }
 activeRequest={label,lane,url:address,target:u.pathname+u.search,argv,env:lane.env,bytes,mode,sig,idleWitness,httpStatus,method,request};
 let result;try{[result]=await terminal(lane,[cmd],idleWitness);}finally{activeRequest=null;for(const t of armedTimers)clearTimeout(t);armedTimers.clear();}
 const receipts=requestReceipts.slice(before);assert.equal(receipts.length,1,label+" request count");const receipt=receipts[0];assert.equal(receipt.ok,true,JSON.stringify(receipt));
 await waitGone(receipt.nativeIdentity);await waitGone(receipt.wrapperIdentity);persistOutput(receipt,Buffer.from(result.output),Buffer.alloc(0),result.status);
 return {...result,requestIndex:receipt.index,request:receipt,elapsedMs:performance.now()-t0,afterSendMs:performance.now()-receipt.sentAt};
}
async function invokeOriginalStdin(lane,label,address,bytes,requestBody,httpStatus=200){
 assert.equal(activeRequest,null);assert.ok(address.startsWith(httpOrigin+"/"));const u=new URL(address),before=requestReceipts.length;
 const argv=["curl","-q","--silent","--show-error","--noproxy","*","--max-time","10","--fail-with-body","--request","POST","--header","Content-Type: application/json","--data-binary","@-",address];
 const request=Buffer.from(requestBody);activeRequest={label,lane,url:address,target:u.pathname+u.search,argv,env:lane.spawnEnv,bytes,mode:"original-stdin",sig:null,idleWitness:null,httpStatus,method:"POST",request};
 const child=spawn("curl",argv.slice(1),{env:lane.spawnEnv,cwd:work,stdio:["pipe","pipe","pipe"]}),stdout=[],stderr=[];
 child.stdout.on("data",b=>stdout.push(b));child.stderr.on("data",b=>stderr.push(b));const finished=once(child,"close");
 child.stdin.end(request);let status,signal;
 try{[status,signal]=await finished;}finally{activeRequest=null;}
 const receipts=requestReceipts.slice(before);assert.equal(receipts.length,1);const receipt=receipts[0];assert.equal(receipt.ok,true,JSON.stringify(receipt));
 assert.equal(signal,null);assert.equal(receipt.wrapperIdentity,null);assert.ok(receipt.descriptors.every(d=>!d.tty));
 assert.equal(new Set(receipt.descriptors.map(d=>d.device+":"+d.inode)).size,3,"original channels must remain distinct");
 await waitGone(receipt.nativeIdentity);const output=Buffer.concat(stdout),error=Buffer.concat(stderr);persistOutput(receipt,output,error,status);
 return {status,signal,stdout:output,stderr:error,requestIndex:receipt.index,request:receipt};
}
function recordResult(label,r,extra={}){
 const row={label,status:r.status,outputBytes:Buffer.byteLength(r.output),outputSha:sha(r.output),elapsedMs:r.elapsedMs,
  afterSendMs:r.afterSendMs,signal:r.request.signal??null,earlyPrefix:r.request.earlyPrefix??null,
  postExitWitness:r.request.postExitWitness??null,childrenExited:true,...extra};
 lifecycleResults.push(row);return row;
}
async function check(label,fn){
 try{await fn();controls.push({label,passed:true});}
 catch(e){errors.push({label,error:String(e).slice(0,1200)});controls.push({label,passed:false});}
}
function confirmNoSave(before,lane){assert.deepEqual(records(lane.env),before,"unexpected raw publication");}
function withLock(lane){
 const root=rawDir(lane.env);mkdirSync(root,{recursive:true,mode:0o700});
 const path=join(root,".lock");mkdirSync(path,{mode:0o700});
 const s=statSync(path,{bigint:true});
 return {path,assertUnchanged(){const now=statSync(path,{bigint:true});assert.equal(now.ino,s.ino);assert.equal(now.dev,s.dev);assert.deepEqual(readdirSync(path),[]);},
  async close(){await rm(path,{recursive:true,force:true});}};
}
try{
 execFileSync("openssl",["req","-x509","-newkey","rsa:2048","-nodes","-keyout",key,"-out",cert,"-days","1","-subj","/CN=127.0.0.1","-addext","subjectAltName=IP:127.0.0.1"],{stdio:"ignore",timeout:15000});
 const {baselineLane:baseline,candidateLane:candidate,proof:overlayProof}=preparePostInstallations({packageBaseRepo,baselineRepo,fixtureRoot:join(tmp,"installations"),numericNative:input.native,certificatePath:cert});installationProof=overlayProof;
 for(const lane of [baseline,candidate]){
  assert.equal(await cli(lane,["on"]),"on\n");lane.active=true;
  const [route,path]=await terminal(lane,["command -v curl",`printf '%s' "$PATH"`]);assert.equal(route.status,0);assert.equal(path.status,0);
  const shim=join(lane.env.XDG_CONFIG_HOME,"hugr-lean","global","bin","curl");assert.equal(route.output.trim(),shim);
  assert.ok(path.output.split(":").includes(dirname(shim)));lane.spawnEnv={...lane.env,PATH:path.output};
  activationAudit.push({stage:"archive-and-route-controls",lane:lane.label,action:"on",active:true,installedShimObserved:true});
 }
 const handler=async(req,res)=>{
  const a=activeRequest;
  try{
   assert.ok(a);assert.equal(req.method,a.method);assert.equal(req.url,a.target);assert.equal(req.headers.authorization,undefined);
   const chunks=[];let length=0;for await(const b of req){length+=b.length;assert.ok(length<=32768);chunks.push(b);}const body=Buffer.concat(chunks);
   assert.ok(body.equals(a.request),"actual HTTP request differs from actual argument/stdin stimulus");
   assert.equal(req.headers["content-type"],a.method==="POST"?"application/json":undefined);
   assert.equal(req.headers["content-length"],a.method==="POST"?String(body.length):undefined);assert.equal(req.headers["transfer-encoding"],undefined);
   const native=actualProcess(a.url,a.argv,a.env),wrapper=observedWrapper(a,native.nativeIdentity),target=wrapper??native.nativeIdentity;
   let requestQuery=null;if(a.method==="GET")requestQuery=new URL(req.url,origin).searchParams.get("query");else{try{const obj=JSON.parse(body.toString("utf8"));if(typeof obj.query==="string")requestQuery=obj.query;}catch{}}
   const index=requestReceipts.length,bodyPath="requests/"+index+".request.bin";writeFileSync(join(out,bodyPath),body);
   const receipt={index,label:a.label,lane:a.lane.label,mode:a.mode,ok:true,method:req.method,target:req.url,contentType:req.headers["content-type"]??null,
    bodyPath,bodySha:sha(body),bodyBytes:body.length,querySha:requestQuery===null?null:sha(requestQuery),sourceSha:sha(a.bytes),httpStatus:a.httpStatus,
    ...native,wrapperIdentity:wrapper,sentAt:null};requestReceipts.push(receipt);
   const finishError=e=>{receipt.ok=false;receipt.error=String(e);if(!res.destroyed&&!res.writableEnded)res.end(a.bytes);};
   const send=(identity,sig)=>{
    try{signalExact(identity,sig);receipt.signal={name:sig,target:wrapper?"wrapper":"native",sentAfterMs:performance.now()-receipt.sentAt};}
    catch(e){finishError(e);}
   };
   res.writeHead(a.httpStatus,{"Content-Type":"application/json; charset=utf-8","Content-Length":a.bytes.length,"Connection":"close"});
   receipt.sentAt=performance.now();
   if(a.mode==="before-signal"){
    res.flushHeaders();later(()=>send(target,a.sig),100);
    later(()=>{if(!res.destroyed&&!res.writableEnded)res.end(a.bytes);},4000);
   }else if(a.mode==="prefix-signal"||a.mode==="idle"){
    const w=a.idleWitness;res.write(a.bytes.subarray(0,w.prefixBytes));
    const poll=()=>{
     if(res.destroyed||res.writableEnded)return;
     try{
      if(existsSync(w.path)){
       const o=read(w.path);assert.ok(Number.isSafeInteger(o.bytes)&&o.bytes>=4096&&o.bytes<=w.prefixBytes);
       assert.equal(o.sha256,sha(a.bytes.subarray(0,o.bytes)));
       receipt.earlyPrefix={bytes:o.bytes,sha256:o.sha256,observedAfterMs:performance.now()-receipt.sentAt};
       if(a.mode==="idle")later(()=>{receipt.suffixReleasedAfterMs=performance.now()-receipt.sentAt;if(!res.destroyed&&!res.writableEnded)res.end(a.bytes.subarray(w.prefixBytes));},100);
       else later(()=>send(target,a.sig),100);
      }else if(performance.now()-receipt.sentAt>=5000)finishError(Error("no verified terminal prefix"));
      else later(poll,15);
     }catch(e){finishError(e);}
    };later(poll,15);
    later(()=>{if(!res.destroyed&&!res.writableEnded)res.end(a.bytes);},6500);
   }else if(a.mode==="truncated"){
    res.end(a.bytes.subarray(0,16384));
   }else{
    res.end(a.bytes);
    if(a.mode==="post-exit"){
     assert.ok(wrapper,"post-exit witness requires the known candidate wrapper");
     let reapedAt=null;
     const poll=()=>{
      try{
       if(!stillSame(native.nativeIdentity)){
        reapedAt??=performance.now();
        if(performance.now()-reapedAt>=150){
         assert.ok(stillSame(wrapper),"wrapper exited before post-native signal");
         receipt.postExitWitness={nativeReaped:true,wrapperAlive:true,afterSendMs:performance.now()-receipt.sentAt,afterReapMs:performance.now()-reapedAt};
         if(a.sig)send(wrapper,a.sig);return;
        }
       }
       if(performance.now()-receipt.sentAt>=2500){finishError(Error("no post-native-exit witness"));return;}
       later(poll,10);
      }catch(e){finishError(e);}
     };later(poll,10);
    }
   }
  }catch(e){requestReceipts.push({label:a?.label??"unexpected",ok:false,error:String(e)});if(!res.headersSent)res.writeHead(500);res.end();}
 };
 server=createServer({key:readFileSync(key),cert:readFileSync(cert)},handler);server.listen(0,"127.0.0.1");await once(server,"listening");origin="https://127.0.0.1:"+server.address().port;
 httpServer=createHttpServer(handler);httpServer.listen(0,"127.0.0.1");await once(httpServer,"listening");httpOrigin="http://127.0.0.1:"+httpServer.address().port;
 async function checkView(lane,result,c,accepted,before,kind="archive"){
  assert.equal(result.status,0);assert.equal(result.request.querySha,sha(query));assert.ok(result.request.descriptors.every(d=>d.tty));
  const viewPath=(kind==="archive"?"views":"get-views")+"/"+lane.label+"/"+c.index+".txt";writeFileSync(join(out,viewPath),result.output);
  const row={requestIndex:result.requestIndex,accepted,viewPath,viewSha:sha(result.output),effectiveTokens:tokens(result.output),status:result.status};
  if(accepted){
   assert.ok(result.request.wrapperIdentity,"admission did not traverse the installed foreground wrapper");
   const prefix=c.body+"# original "+c.bytes.length+" bytes SHA-256 "+c.sourceSha+"\n[full output: hugr-lean recall ";
   assert.ok(result.output.startsWith(prefix));const match=/^([a-f0-9]{32})\]\n$/u.exec(result.output.slice(prefix.length));assert.ok(match);
   const recalled=Buffer.from(await cli(lane,["recall",match[1]]));assert.ok(recalled.equals(c.bytes));assert.equal(sha(recalled),c.sourceSha);
   const after=records(lane.env);assert.equal(after.length,before.length+1);assert.ok(after.includes(match[1]+".json"));
   assert.equal(read(join(rawDir(lane.env),match[1]+".json")).text,c.native);
   const recallPath=(kind==="archive"?"recalls":"get-recalls")+"/"+lane.label+"/"+c.index+".bin";writeFileSync(join(out,recallPath),recalled);
   Object.assign(row,{bodySha:c.bodySha,recallId:match[1],recallPath,recalledSha:sha(recalled),recalledBytes:recalled.length,
    actualFooterSha:sha(result.output.slice(c.body.length)),installedRecallExact:true,storedRecordExact:true});
   assert.ok(row.effectiveTokens<c.nativeTokens);
  }else{assert.equal(result.output,c.native);confirmNoSave(before,lane);assert.equal(row.effectiveTokens,c.nativeTokens);}
  return row;
 }
 for(const c of cases){
  const row={index:c.index,identity:c.identity,corpus:c.corpus,id:c.id,layout:c.layout,eligible:c.eligible,
   numericAccepted:c.accepted,expectedAccepted:c.accepted,sourceSha:c.sourceSha,sourceBytes:c.sourceBytes,nativeTokens:c.nativeTokens,
   archivalSourcePath:c.sourcePath,baseline:null,candidate:null};archive.push(row);
  await check(c.identity+" actual literal POST and installed recovery",async()=>{
   const address=urlFor(c.identity),beforeA=records(baseline.env),beforeB=records(candidate.env);
   const a=await invoke(baseline,c.identity+"/baseline",address,c.bytes),b=await invoke(candidate,c.identity+"/candidate",address,c.bytes);
   assert.equal(a.request.argvSha,b.request.argvSha);assert.equal(a.request.wrapperIdentity,null);assert.ok(b.request.wrapperIdentity);
   for(const r of [a,b]){assert.equal(r.request.method,"POST");assert.equal(r.request.contentType,"application/json");assert.equal(r.request.bodySha,sha(canonicalBody));assert.equal(r.request.bodyBytes,Buffer.byteLength(canonicalBody));}
   row.baseline=await checkView(baseline,a,c,false,beforeA);row.candidate=await checkView(candidate,b,c,c.accepted,beforeB);
  });
 }
 const labs=cases.filter(c=>c.identity==="holdout/laboratory-compact"||c.identity==="holdout/laboratory-pretty");assert.equal(labs.length,2);
 const c=labs.find(x=>x.layout==="compact");assert.ok(c);const full=c.bytes;assert.ok(full.length>16384);
 await check("unchanged numeric GET retains body and both actual recalls",async()=>{
  const address=getUrl("get-numeric"),beforeA=records(baseline.env),beforeB=records(candidate.env);
  const a=await invoke(baseline,"get-numeric/baseline",address,full,"full",null,{method:"GET"});
  const b=await invoke(candidate,"get-numeric/candidate",address,full,"full",null,{method:"GET"});assert.equal(a.request.argvSha,b.request.argvSha);
  const views={baseline:await checkView(baseline,a,c,true,beforeA,"get"),candidate:await checkView(candidate,b,c,true,beforeB,"get")};
  for(const lane of ["baseline","candidate"])getRecalls.push({sourceIndex:c.index,lane,...views[lane]});
  getWitnesses.push({label:"numeric-admitted",sourceIndex:c.index,...views});
 });
 await check("wrong-query GET preserves existing generic behavior",async()=>{
  const address=getUrl("get-wrong-query",query+"\n"),beforeA=records(baseline.env),beforeB=records(candidate.env);
  const a=await invoke(baseline,"get-wrong-query/baseline",address,full,"full",null,{method:"GET"});
  const b=await invoke(candidate,"get-wrong-query/candidate",address,full,"full",null,{method:"GET"});
  assert.equal(a.status,0);assert.equal(b.status,a.status);assert.equal(b.output,a.output);assert.equal(a.request.argvSha,b.request.argvSha);
  assert.ok(!b.output.includes("[full output: hugr-lean recall "));confirmNoSave(beforeA,baseline);confirmNoSave(beforeB,candidate);
  getWitnesses.push({label:"wrong-query-generic",sourceIndex:c.index,
   baseline:{requestIndex:a.requestIndex,viewSha:sha(a.output),effectiveTokens:tokens(a.output)},
   candidate:{requestIndex:b.requestIndex,viewSha:sha(b.output),effectiveTokens:tokens(b.output)}});
 });
 const originalCases=[...labs,cases.find(x=>x.identity==="development/partial-compact"),cases.find(x=>x.identity==="development/error-compact")];
 assert.ok(originalCases.every(Boolean));
 for(const x of originalCases)await check("original HTTP @- remains exact native "+x.identity,async()=>{
  const q=x.id.startsWith("partial-")?"query { __schema { queryType { name } } }":x.id.startsWith("error-")?"query { missingFixtureField }":query;
  const address=httpOrigin+"/graphql/"+x.id,requestBody=JSON.stringify({query:q}),beforeA=records(baseline.env),beforeB=records(candidate.env);
  const a=await invokeOriginalStdin(baseline,x.identity+"/stdin-baseline",address,x.bytes,requestBody);
  const b=await invokeOriginalStdin(candidate,x.identity+"/stdin-candidate",address,x.bytes,requestBody);
  assert.equal(a.status,0);assert.equal(b.status,a.status);assert.ok(a.stdout.equals(x.bytes));assert.ok(b.stdout.equals(a.stdout));
  assert.equal(a.stderr.length,0);assert.ok(b.stderr.equals(a.stderr));assert.equal(a.request.argvSha,b.request.argvSha);
  confirmNoSave(beforeA,baseline);confirmNoSave(beforeB,candidate);
  originalStdinWitnesses.push({sourceIndex:x.index,label:x.identity,baselineRequestIndex:a.requestIndex,candidateRequestIndex:b.requestIndex,requestBodySha:sha(requestBody),status:0});
 });
 await check("original HTTP @- fail-with-body preserves separate streams and status",async()=>{
  const address=httpOrigin+"/graphql/http-error",beforeA=records(baseline.env),beforeB=records(candidate.env);
  const a=await invokeOriginalStdin(baseline,"stdin-http-error/baseline",address,full,canonicalBody,503);
  const b=await invokeOriginalStdin(candidate,"stdin-http-error/candidate",address,full,canonicalBody,503);
  assert.equal(a.status,22);assert.equal(b.status,a.status);assert.ok(a.stdout.equals(full));assert.ok(b.stdout.equals(a.stdout));
  assert.ok(a.stderr.length>0);assert.ok(b.stderr.equals(a.stderr));assert.equal(a.request.argvSha,b.request.argvSha);
  confirmNoSave(beforeA,baseline);confirmNoSave(beforeB,candidate);
  originalStdinWitnesses.push({sourceIndex:c.index,label:"HTTP503",baselineRequestIndex:a.requestIndex,candidateRequestIndex:b.requestIndex,requestBodySha:sha(canonicalBody),status:22});
 });
 const negatives=[["wrong-query",JSON.stringify({query:query+"\n"})],
  ["duplicate-query",'{"query":'+JSON.stringify(query)+',"query":'+JSON.stringify(query)+'}'],
  ["pretty-json",JSON.stringify({query},null,2)],["additional-member",JSON.stringify({query,variables:{}})]];
 for(const [label,requestBody] of negatives)await check("unsupported literal POST preserves native "+label,async()=>{
  const address=urlFor(label),beforeA=records(baseline.env),beforeB=records(candidate.env);
  assert.equal(exactQueryFromPostArgs(["-q","-fsS","--request","POST","--header","Content-Type: application/json","--data-raw",requestBody,address]),undefined);
  const a=await invoke(baseline,label+"/baseline",address,full,"full",null,{requestBody});
  const b=await invoke(candidate,label+"/candidate",address,full,"full",null,{requestBody});
  assert.equal(a.status,0);assert.equal(b.status,a.status);assert.equal(a.output,c.native);assert.equal(b.output,a.output);assert.equal(a.request.argvSha,b.request.argvSha);
  confirmNoSave(beforeA,baseline);confirmNoSave(beforeB,candidate);
 });
 for(const x of labs)for(const mode of ["redirect","pipe"])await check(x.identity+" POST "+mode+" remains native",async()=>{
  const file=x.id+"-"+mode+".json",before=records(candidate.env);
  const r=await invoke(candidate,x.identity+"/"+mode,urlFor(x.identity+"/"+mode),x.bytes,"full",null,{suffix:mode==="redirect"?" > "+file:" | cat > "+file});
  assert.equal(r.status,0);assert.equal(r.output,"");assert.ok(readFileSync(join(work,file)).equals(x.bytes));confirmNoSave(before,candidate);
  assert.equal(r.request.descriptors[1].kind,mode==="redirect"?"file":"fifo");
 });
 for(const [label,suffix,fd,kind] of [["stdin redirected"," < /dev/null",0,"character"],["stderr redirected"," 2> boundary-stderr.txt",2,"file"]])await check("literal POST "+label+" remains native",async()=>{
  const before=records(candidate.env),r=await invoke(candidate,label,urlFor(label.replaceAll(" ","-")),full,"full",null,{suffix});
  assert.equal(r.status,0);assert.equal(r.output,c.native);confirmNoSave(before,candidate);assert.equal(r.request.descriptors[fd].kind,kind);assert.equal(r.request.descriptors[fd].tty,false);
  if(fd===2)assert.equal(readFileSync(join(work,"boundary-stderr.txt")).length,0);
 });
 await check("literal POST HTTP failure preserves status and output",async()=>{
  const address=urlFor("http-error"),beforeA=records(baseline.env),beforeB=records(candidate.env),options={httpStatus:503};
  const a=await invoke(baseline,"http-error/baseline",address,full,"full",null,options),b=await invoke(candidate,"http-error/candidate",address,full,"full",null,options);
  assert.equal(a.status,22);assert.equal(b.status,a.status);assert.equal(b.output,a.output);assert.equal(a.request.argvSha,b.request.argvSha);confirmNoSave(beforeA,baseline);confirmNoSave(beforeB,candidate);
 });
 await check("literal POST independently witnessed idle flush preserves original",async()=>{
  const before=records(candidate.env),r=await invoke(candidate,"idle",urlFor("idle"),full,"idle");
  assert.ok(r.request.earlyPrefix?.observedAfterMs>=500);assert.ok(r.request.suffixReleasedAfterMs>=r.request.earlyPrefix.observedAfterMs+90);
  assert.equal(r.status,0);assert.equal(r.output,c.native);confirmNoSave(before,candidate);recordResult("idle",r);
 });
 // Signal diagnostics now use true native curl as the reference. Archive and
 // route comparisons above used the activated qualified numeric baseline.
 assert.equal(await cli(baseline,["off"]),"off\n");baseline.active=false;
 activationAudit.push({stage:"targeted-lifecycle",lane:"baseline",action:"off",active:false,reference:"unwrapped native curl"});
 const saved=records(candidate.env),address=name=>urlFor(name),beforeSignals=new Map();
 await check("new laboratory truncated HTTPS preserves native output and error",async()=>{
  const url=address("truncated"),a=await invoke(baseline,"truncated/baseline",url,full,"truncated"),b=await invoke(candidate,"truncated/candidate",url,full,"truncated");
  assert.equal(a.status,18);assert.equal(b.status,a.status);assert.equal(b.output,a.output);assert.ok(a.output.includes("curl: (18)"));
  assert.ok(a.output.startsWith(c.native.slice(0,8192)));assert.equal(a.request.argvSha,b.request.argvSha);confirmNoSave(saved,candidate);
  recordResult("truncated/baseline",a);recordResult("truncated/candidate",b);
 });
 for(const sig of ["SIGINT","SIGTERM"])await check("new laboratory "+sig+" before body",async()=>{
  const url=address("before-"+sig.toLowerCase()),a=await invoke(baseline,"before/"+sig+"/baseline",url,full,"before-signal",sig);
  const b=await invoke(candidate,"before/"+sig+"/candidate",url,full,"before-signal",sig);
  assert.equal(a.status,sig==="SIGINT"?130:143);assert.equal(b.status,a.status);assert.equal(b.output,a.output);assert.ok(a.output.length<1024);
  assert.ok(!b.output.includes("[full output:"));assert.equal(a.request.signal?.target,"native");assert.equal(b.request.signal?.target,"wrapper");
  assert.equal(a.request.signal?.name,sig);assert.equal(b.request.signal?.name,sig);assert.equal(a.request.argvSha,b.request.argvSha);confirmNoSave(saved,candidate);
  beforeSignals.set(sig,a.output);recordResult("before/"+sig+"/baseline",a);recordResult("before/"+sig+"/candidate",b);
 });
 await check("new laboratory SIGTERM after independently observed prefix",async()=>{
  const url=address("prefix-term"),a=await invoke(baseline,"prefix-term/baseline",url,full,"prefix-signal","SIGTERM");
  const b=await invoke(candidate,"prefix-term/candidate",url,full,"prefix-signal","SIGTERM");
  for(const r of [a,b]){
   assert.equal(r.status,143);assert.ok(r.request.earlyPrefix?.bytes>=4096);assert.ok(r.output.startsWith(c.native.slice(0,4096)));
   assert.ok(r.output.length<full.length);assert.ok(!r.output.includes("[full output:"));assert.equal(r.request.signal?.name,"SIGTERM");
  }
  assert.equal(b.output,a.output);assert.equal(a.request.argvSha,b.request.argvSha);confirmNoSave(saved,candidate);
  recordResult("prefix-term/baseline",a);recordResult("prefix-term/candidate",b);
 });
 await check("new laboratory ambiguous raw lock preserves bounded native output",async()=>{
  const lock=withLock(candidate);
  try{
   const r=await invoke(candidate,"locked",address("locked"),full,"post-exit");assert.equal(r.status,0);assert.equal(r.output,c.native);
   assert.ok(r.request.postExitWitness?.nativeReaped&&r.request.postExitWitness.wrapperAlive);
   assert.ok(r.afterSendMs>=700&&r.afterSendMs<4000,"expected broker deadline before five-second raw lock timeout");
   lock.assertUnchanged();confirmNoSave(saved,candidate);recordResult("locked",r);
  }finally{await lock.close();}
 });
 for(const sig of ["SIGINT","SIGTERM"])await check("new laboratory "+sig+" during post-native raw lock",async()=>{
  const lock=withLock(candidate);
  try{
   const r=await invoke(candidate,"after/"+sig,address("after-"+sig.toLowerCase()),full,"post-exit",sig);
   assert.ok(r.request.postExitWitness?.nativeReaped&&r.request.postExitWitness.wrapperAlive);assert.ok(r.request.postExitWitness.afterReapMs>=150);
   assert.equal(r.request.signal?.name,sig);assert.equal(r.request.signal?.target,"wrapper");assert.equal(r.status,sig==="SIGINT"?130:143);
   assert.ok(beforeSignals.has(sig));assert.equal(r.output,c.native+beforeSignals.get(sig));lock.assertUnchanged();confirmNoSave(saved,candidate);recordResult("after/"+sig,r);
  }finally{await lock.close();}
 });
 await check("off restores the newly admitted laboratory source",async()=>{
  assert.equal(await cli(candidate,["off"]),"off\n");candidate.active=false;
  activationAudit.push({stage:"final-off-control",lane:"candidate",action:"off",active:false});
  const r=await invoke(candidate,"off",address("off"),full);assert.equal(r.status,0);assert.equal(r.output,c.native);confirmNoSave(saved,candidate);
 });
 assert.equal(controls.length,65);
 const frozen={"development/compact":31854,"development/pretty":51480,"holdout/compact":33154,"holdout/pretty":53548,"v3/compact":26646,"v3/pretty":42568},cohorts=[];
 for(const corpus of ["development","holdout","v3"])for(const layout of ["compact","pretty"]){
  const rows=archive.filter(x=>x.corpus===corpus&&x.layout===layout&&x.eligible),before=rows.reduce((n,x)=>n+x.nativeTokens,0);
  assert.equal(before,frozen[corpus+"/"+layout]);assert.equal(rows.length,4);
  const baselineAfter=rows.reduce((n,x)=>n+(x.baseline?.effectiveTokens??x.nativeTokens),0),after=rows.reduce((n,x)=>n+(x.candidate?.effectiveTokens??x.nativeTokens),0);
  assert.equal(baselineAfter,before);const row={corpus,layout,scope:"eligible",count:4,before,baselineAfter,after,integer70Budget:Math.floor(before*3/10),
   baselineReductionPct:100*(1-baselineAfter/before),reductionPct:100*(1-after/before),floorPassed:after*10<=before*3};cohorts.push(row);console.log("COHORT "+JSON.stringify(row));
 }
 const admitted=archive.filter(x=>x.candidate?.accepted),missed=cohorts.filter(x=>!x.floorPassed);
 const routePassed=errors.length===0&&controls.every(x=>x.passed)&&archive.length===38&&admitted.length===24&&
  archive.every(x=>x.baseline?.accepted===false)&&archive.filter(x=>x.candidate?.accepted===false).length===14&&
  getRecalls.length===2&&getWitnesses.length===2&&originalStdinWitnesses.length===5&&requestReceipts.length===119&&requestReceipts.every(x=>x.ok);
 const report={candidate:process.env.GITHUB_SHA,protocol:"W05_POST_LITERAL_V1",
  disposition:!routePassed?"HOLD_POST_NATIVE_ROUTE":missed.length?"HOLD_CURRENT_70_PERCENT_FLOOR":"POST_LITERAL_INSTALLED_OUTPUT_AND_TARGETED_NATIVE_PASS",
  scope:"New exact literal-body HTTPS POST in the existing foreground terminal boundary. Original HTTP --data-binary @- with separate streams stays native. No command rewriting or input interception.",
  inputEvidence,studySourceHashes,basePackageSha:overlayProof.basePackageSha,overlayProof,activationAudit,archive,getRecalls,getWitnesses,originalStdinWitnesses,
  cohorts,missed,controls,errors,requestReceipts,lifecycleResults,installedRecallCount:admitted.length+getRecalls.length,postInstalledRecallCount:admitted.length,getInstalledRecallCount:getRecalls.length,
  installedRecallExact:routePassed,tokenFloorQualified:routePassed&&missed.length===0,literalPostQualified:routePassed,originalStdinPostPassthroughQualified:routePassed,
  originalPostRouteQualified:false,fullNativeQualified:false,productionInstalled:false,productionQualified:false,modelCalls:0,utilityQualified:false,latencyQualified:false,storagePerformanceRerun:false,
  footerPolicy:"Each complete installed view includes its actual fresh plain-ID recovery footer. Original numeric input candidate remains unchanged; no archived receipt is substituted."};
 report.finalInstallationAudit=assertPostInstallations(baseline,candidate,overlayProof);dump(join(out,"report.json"),report);
 for(const row of archive)console.log("CASE "+JSON.stringify(row));for(const error of errors)console.log("ERROR_DETAIL "+JSON.stringify(error));
 console.log("POST_NATIVE "+JSON.stringify({disposition:report.disposition,controls:controls.length,passed:controls.filter(x=>x.passed).length,
  archive:archive.length,postRecalls:admitted.length,getRecalls:getRecalls.length,requests:requestReceipts.length,errors:errors.length,missed}));
 if(!routePassed||missed.length)process.exitCode=1;
}catch(e){
 errors.push({label:"fatal",error:String(e),stack:String(e?.stack??"").split("\n").slice(0,8)});
 dump(join(out,"report.json"),{candidate:process.env.GITHUB_SHA,protocol:"W05_POST_LITERAL_V1",disposition:"HOLD_POST_NATIVE_ROUTE",inputEvidence,studySourceHashes,
  overlayProof:installationProof,activationAudit,archive,getRecalls,getWitnesses,originalStdinWitnesses,controls,errors,requestReceipts,lifecycleResults,
  originalPostRouteQualified:false,productionInstalled:false,productionQualified:false,modelCalls:0,utilityQualified:false,latencyQualified:false});
 process.exitCode=1;console.log("POST_NATIVE_FATAL "+JSON.stringify(errors.at(-1)));
}finally{
 for(const t of armedTimers)clearTimeout(t);armedTimers.clear();
 for(const listener of [server,httpServer])if(listener){listener.closeAllConnections();await new Promise(r=>listener.close(r));}
 enc.free();await rm(tmp,{recursive:true,force:true});
}
