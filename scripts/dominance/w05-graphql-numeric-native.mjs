// Prospective disposable numeric-default qualification. Native observation and
// lifecycle helpers derive from the unchanged verified foreground/lifecycle
// studies at restored 86d2dfe; cases now use a pinned numeric-study manifest.
// Original 38 cases and six denominators remain intact. No latency/model claim.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {execFile,execFileSync} from "node:child_process";
import {promisify} from "node:util";
import {createRequire} from "node:module";
import {createServer} from "node:https";
import {readFileSync,writeFileSync,mkdirSync,readdirSync,readlinkSync,realpathSync,statSync,existsSync} from "node:fs";
import {mkdtemp,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join,resolve} from "node:path";
import {once} from "node:events";
import {performance} from "node:perf_hooks";
import {interactiveDockerTerminal} from "../../tests/docker-terminal-helper.ts";
import {isFrozenQuery} from "./w05-graphql-inverse.mjs";
import {verifiedProjection} from "./w05-graphql-inverse.mjs";
import {verifiedPinnedCompactProjection} from "./w05-graphql-pinned-contract.mjs";
import {verifiedNumericCompactProjection} from "./w05-graphql-numeric-projection.mjs";
import {prepareNumericInstallations,assertNumericInstallations} from "./w05-graphql-numeric-install.mjs";

const args=process.argv.slice(2);assert.equal(args.length,6);
const [manifestRoot,packageBaseRepo,baselineRepo,priorCompositionRoot,deps,out]=args.map(x=>resolve(x));
const sha=b=>createHash("sha256").update(b).digest("hex");
const exact=p=>{const bytes=readFileSync(p),text=new TextDecoder("utf-8",{fatal:true,ignoreBOM:true}).decode(bytes);assert.ok(Buffer.from(text).equals(bytes));return text;};
const read=p=>JSON.parse(exact(p)),dump=(p,x)=>writeFileSync(p,JSON.stringify(x,null,2)+"\n");
const require=createRequire(join(deps,"package.json"));assert.equal(read(join(deps,"node_modules/@dqbd/tiktoken/package.json")).version,"1.0.22");
const enc=require("@dqbd/tiktoken").get_encoding("o200k_base"),tokens=s=>enc.encode(s,[],[]).length;
const manifestText=exact(join(manifestRoot,"manifest.json")),manifest=JSON.parse(manifestText),study=read(join(manifestRoot,"report.json"));
assert.match(process.env.GITHUB_SHA??"",/^[a-f0-9]{40}$/u);assert.equal(manifest.candidate,process.env.GITHUB_SHA);assert.equal(study.candidate,manifest.candidate);
assert.equal(study.manifestSha256,sha(manifestText));assert.equal(study.disposition,"NUMERIC_SEMANTIC_AND_FACT_RECONSTRUCTION_PASS");
assert.deepEqual(study.errors,[]);assert.equal(manifest.protocol,"W05_NUMERIC_DEFAULTS_V1");
const query=manifest.query;assert.ok(isFrozenQuery(query));assert.equal(sha(query),manifest.querySha256);
assert.equal(sha(query),"5734100704c67c9132dcb506b454d99a042aed6b6b77faffa0b8e44d06d1a663");
assert.equal(manifest.sourceEvidence.baselineReportSha256,"d6f084f9f31b39da0fd7f6b99bff86667a663275abe8a186d25618ae2fa34671");
const priorText=exact(join(priorCompositionRoot,"foreground/report.json")),prior=JSON.parse(priorText);
assert.equal(sha(priorText),"41d44f8cc71d8132769c3b6e549b7db08cda05e5b36dd33992cfe1fd2f12eabc");
assert.equal(prior.candidate,"52aa44593298b2d81701e5f017c4f3db7c8dd28f");
assert.equal(prior.basePackageSha,"073cd0605750f59b292acee740a439901e5090e9be5c1c746b7c61e8721d6717");
const cases=manifest.cases.map((c,index)=>{
 assert.equal(c.index,index);assert.equal(c.identity,c.corpus+"/"+c.id);assert.match(c.identity,/^[a-z0-9-]+\/[a-z0-9-]+$/u);
 assert.equal(c.sourcePath,"sources/"+index+".bin");const bytes=readFileSync(join(manifestRoot,c.sourcePath)),native=exact(join(manifestRoot,c.sourcePath));
 assert.equal(sha(bytes),c.sourceSha);assert.equal(bytes.length,c.sourceBytes);assert.equal(tokens(native),c.nativeTokens);
 const body=c.bodyPath===null?undefined:exact(join(manifestRoot,c.bodyPath));
 assert.equal(c.bodyPath,c.accepted?"bodies/"+index+".txt":null);assert.equal(body===undefined?null:sha(body),c.bodySha);
 let refusal=null;assert.equal(verifiedNumericCompactProjection(native,query,r=>{refusal=r;}),body);assert.equal(refusal,c.refusal);
 const oldBody=verifiedPinnedCompactProjection(native,query);assert.equal(oldBody!==undefined,c.oldAccepted);
 if(c.oldAccepted){assert.equal(oldBody,body);assert.equal(sha(oldBody),c.oldBodySha);}
 return {...c,bytes,native,body,oldBody};
});
assert.equal(cases.length,38);assert.equal(new Set(cases.map(x=>x.identity)).size,38);
assert.equal(cases.filter(x=>x.eligible).length,24);assert.equal(cases.filter(x=>x.accepted).length,24);assert.equal(cases.filter(x=>x.oldAccepted).length,22);
assert.deepEqual(cases.filter(x=>x.accepted!==x.oldAccepted).map(x=>x.identity),["holdout/laboratory-compact","holdout/laboratory-pretty"]);
mkdirSync(out,{recursive:true});
for(const kind of ["views","recalls"])for(const lane of ["baseline","candidate"])mkdirSync(join(out,kind,lane),{recursive:true});
mkdirSync(join(out,"requests"));
const tmp=await mkdtemp(join(tmpdir(),"lean-graphql-numeric-")),work=join(tmp,"work");mkdirSync(work);
const exec=promisify(execFile),nativeCurl=realpathSync("/usr/bin/curl");
const key=join(tmp,"fixture.key"),cert=join(tmp,"fixture.crt");
const controls=[],errors=[],requestReceipts=[],archive=[],activationAudit=[];
let server,activeRequest=null,origin,installationProof=null;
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
    return {kind:s.isCharacterDevice()?"character":s.isFIFO()?"fifo":s.isSocket()?"socket":s.isFile()?"file":"other",tty:/^\/dev\/pts\/[0-9]+$/u.test(readlinkSync(fd))};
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
function urlFor(id,q=query,extra=""){
 return origin+"/"+id+"?"+new URLSearchParams([["query",q]]).toString()+extra;
}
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
 if(!a.lane.active)return null;
 const ruby=processIdentity(native.ppid);
 // Unsupported descriptor/argv boundaries replace the shim with native curl.
 // Do not invent a wrapper merely because the global installation is enabled.
 if(realpathSync("/proc/"+ruby.pid+"/exe")!==realpathSync("/usr/bin/ruby"))return null;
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
async function invoke(lane,label,address,bytes,mode="full",sig=null,{suffix="",flags=["-q","-fsS"],httpStatus=200}={}){
 assert.equal(activeRequest,null);assert.ok(address.startsWith(origin+"/"));
 const u=new URL(address),before=requestReceipts.length,t0=performance.now();
 writeFileSync(join(work,"url.txt"),address+"\n");
 const cmd='IFS= read -r fixture_url < url.txt; curl '+flags.join(' ')+' "$fixture_url"'+suffix;
 const argv=["curl",...flags,address];
 let idleWitness=null;
 if(mode==="prefix-signal"){
  idleWitness={path:join(work,label.replaceAll("/","-")+"-prefix.json"),prefixPath:join(work,label.replaceAll("/","-")+"-prefix.bin"),prefixBytes:16384};
  assert.ok(bytes.length>idleWitness.prefixBytes);assert.ok(!existsSync(idleWitness.path));
  writeFileSync(idleWitness.prefixPath,bytes.subarray(0,idleWitness.prefixBytes));
 }
 activeRequest={label,lane,url:address,target:u.pathname+u.search,argv,env:lane.env,bytes,mode,sig,idleWitness,httpStatus};
 let r;
 try{[r]=await terminal(lane,[cmd],idleWitness);}
 finally{activeRequest=null;for(const t of armedTimers)clearTimeout(t);armedTimers.clear();}
 const requests=requestReceipts.slice(before);
 assert.equal(requests.length,1,label+" request count");
 const observed=requests[0];assert.equal(observed.ok,true,JSON.stringify(observed));
 await waitGone(observed.nativeIdentity);await waitGone(observed.wrapperIdentity);
 const outputPath="requests/"+before+".txt";writeFileSync(join(out,outputPath),r.output);
 Object.assign(observed,{status:r.status,outputSha:sha(r.output),outputBytes:Buffer.byteLength(r.output),outputPath});
 return {...r,elapsedMs:performance.now()-t0,request:observed,afterSendMs:performance.now()-observed.sentAt};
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
 const {baselineLane:baseline,candidateLane:candidate,proof:overlayProof}=prepareNumericInstallations({packageBaseRepo,baselineRepo,fixtureRoot:join(tmp,"installations"),prior,certificatePath:cert});
 installationProof=overlayProof;
 for(const lane of [baseline,candidate]){
  assert.equal(await cli(lane,["on"]),"on\n");lane.active=true;
  const [route]=await terminal(lane,["command -v curl"]);assert.equal(route.status,0);
  assert.equal(route.output.trim(),join(lane.env.XDG_CONFIG_HOME,"hugr-lean","global","bin","curl"));
  activationAudit.push({stage:"archive-and-route-controls",lane:lane.label,action:"on",active:true,installedShimObserved:true});
 }
 server=createServer({key:readFileSync(key),cert:readFileSync(cert)},(req,res)=>{
  const a=activeRequest;
  try{
   assert.ok(a);assert.equal(req.method,"GET");assert.equal(req.url,a.target);assert.equal(req.headers.authorization,undefined);assert.equal(req.headers["content-length"],undefined);
   const native=actualProcess(a.url,a.argv,a.env),wrapper=observedWrapper(a,native.nativeIdentity),target=wrapper??native.nativeIdentity;
   const values=new URL(req.url,origin).searchParams.getAll("query");
   const receipt={label:a.label,lane:a.lane.label,mode:a.mode,ok:true,querySha:values.length===1?sha(values[0]):null,queryCount:values.length,
    sourceSha:sha(a.bytes),httpStatus:a.httpStatus,...native,wrapperIdentity:wrapper,sentAt:null};
   requestReceipts.push(receipt);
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
   }else if(a.mode==="prefix-signal"){
    const w=a.idleWitness;res.write(a.bytes.subarray(0,w.prefixBytes));
    const poll=()=>{
     if(res.destroyed||res.writableEnded)return;
     try{
      if(existsSync(w.path)){
       const o=read(w.path);assert.ok(Number.isSafeInteger(o.bytes)&&o.bytes>=4096&&o.bytes<=w.prefixBytes);
       assert.equal(o.sha256,sha(a.bytes.subarray(0,o.bytes)));
       receipt.earlyPrefix={bytes:o.bytes,sha256:o.sha256,observedAfterMs:performance.now()-receipt.sentAt};
       later(()=>send(target,a.sig),100);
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
 });
 server.listen(0,"127.0.0.1");await once(server,"listening");origin="https://127.0.0.1:"+server.address().port;
 async function checkView(lane,result,c,accepted,before){
  assert.equal(result.status,0);assert.equal(result.request.querySha,sha(query));assert.equal(result.request.queryCount,1);
  assert.ok(result.request.descriptors.every(d=>d.tty));
  assert.ok(result.request.wrapperIdentity,"archived case did not traverse the installed foreground wrapper");
  const viewPath="views/"+lane.label+"/"+c.index+".txt";writeFileSync(join(out,viewPath),result.output);
  const row={accepted,viewPath,viewSha:sha(result.output),effectiveTokens:tokens(result.output),status:result.status};
  if(accepted){
   const body=lane.label==="baseline"?c.oldBody:c.body;
   const prefix=body+"# original "+c.bytes.length+" bytes SHA-256 "+c.sourceSha+"\n[full output: hugr-lean recall ";
   assert.ok(result.output.startsWith(prefix),"installed projection/footer mismatch");
   const m=/^([a-f0-9]{32})\]\n$/u.exec(result.output.slice(prefix.length));assert.ok(m);
   const recalled=await cli(lane,["recall",m[1]]),bytes=Buffer.from(recalled);
   assert.ok(bytes.equals(c.bytes));assert.equal(sha(bytes),c.sourceSha);
   const after=records(lane.env);assert.equal(after.length,before.length+1);assert.ok(after.includes(m[1]+".json"));
   const stored=read(join(rawDir(lane.env),m[1]+".json"));assert.equal(stored.text,c.native);
   const recallPath="recalls/"+lane.label+"/"+c.index+".bin";writeFileSync(join(out,recallPath),bytes);
   Object.assign(row,{bodySha:sha(body),recallId:m[1],recallPath,recalledSha:sha(bytes),recalledBytes:bytes.length,
    actualFooterSha:sha(result.output.slice(body.length)),installedRecallExact:true,storedRecordExact:true});
   assert.ok(row.effectiveTokens<c.nativeTokens);
  }else{
   assert.equal(result.output,c.native);assert.deepEqual(records(lane.env),before);assert.equal(row.effectiveTokens,c.nativeTokens);
   assert.ok(!result.output.includes("[full output: hugr-lean recall "));
  }
  return row;
 }
 for(const c of cases){
  const row={index:c.index,identity:c.identity,corpus:c.corpus,id:c.id,layout:c.layout,eligible:c.eligible,
   oldAccepted:c.oldAccepted,expectedAccepted:c.accepted,sourceSha:c.sourceSha,sourceBytes:c.sourceBytes,nativeTokens:c.nativeTokens,
   archivalSourcePath:c.sourcePath,baseline:null,candidate:null};archive.push(row);
  await check(c.identity+" actual installed output and recovery",async()=>{
   const address=urlFor(c.identity),beforeA=records(baseline.env),beforeB=records(candidate.env);
   const a=await invoke(baseline,c.identity+"/baseline",address,c.bytes),b=await invoke(candidate,c.identity+"/candidate",address,c.bytes);
   assert.equal(a.request.argvSha,b.request.argvSha);assert.equal(a.status,b.status);
   row.baseline=await checkView(baseline,a,c,c.oldAccepted,beforeA);row.candidate=await checkView(candidate,b,c,c.accepted,beforeB);
  });
 }
 const labs=cases.filter(c=>c.accepted&&!c.oldAccepted);assert.equal(labs.length,2);
 for(const c of labs)for(const mode of ["redirect","pipe"])await check(c.identity+" "+mode+" remains native",async()=>{
  const file=c.id+"-"+mode+".json",before=records(candidate.env);
  const r=await invoke(candidate,c.identity+"/"+mode,urlFor(c.identity+"/"+mode),c.bytes,"full",null,
   {suffix:mode==="redirect"?" > "+file:" | cat > "+file});
  assert.equal(r.status,0);assert.equal(r.output,"");assert.ok(readFileSync(join(work,file)).equals(c.bytes));confirmNoSave(before,candidate);
  assert.equal(r.request.descriptors[1].kind,mode==="redirect"?"file":"fifo");
 });
 const c=labs.find(x=>x.layout==="compact");assert.ok(c);const full=c.bytes;assert.ok(full.length>16384);
 for(const [label,suffix,fd,kind] of [["stdin redirected"," < /dev/null",0,"character"],["stderr redirected"," 2> boundary-stderr.txt",2,"file"]]){
  await check("new laboratory "+label+" remains native",async()=>{
   const before=records(candidate.env),r=await invoke(candidate,label,urlFor(label.replaceAll(" ","-")),full,"full",null,{suffix});
   assert.equal(r.status,0);assert.equal(r.output,c.native);confirmNoSave(before,candidate);
   assert.equal(r.request.descriptors[fd].kind,kind);assert.equal(r.request.descriptors[fd].tty,false);
   if(fd===2)assert.equal(readFileSync(join(work,"boundary-stderr.txt")).length,0);
  });
 }
 const semantic=[];
 for(const [label,literal,refusal] of [["negative-zero","-0","CUSTOM_SCALAR_NUMERIC_FIXED_POINT"],
  ["noncanonical-fraction","1.0","CUSTOM_SCALAR_NUMERIC_FIXED_POINT"],["opaque-boolean","true","DEFAULT_UNSUPPORTED"],
  ["opaque-string",'"0"',"DEFAULT_UNSUPPORTED"]]){
  const obj=JSON.parse(c.native),field=obj.data.__schema.types.find(t=>t.name==="SearchOptions").inputFields.find(f=>f.name==="ranges");
  assert.equal(field.defaultValue,"[{min: 0, max: 100}]");field.defaultValue="[{min: "+literal+", max: 100}]";
  semantic.push({label,source:JSON.stringify(obj)+"\n",refusal});
 }
 const changedStandard=JSON.parse(c.native);changedStandard.data.__schema.types.find(t=>t.name==="__Schema").description+=" Changed installed standard.";
 semantic.push({label:"changed-standard-description",source:JSON.stringify(changedStandard)+"\n",refusal:"STANDARD_TYPE_MISMATCH"});
 const library=cases.find(x=>x.identity==="holdout/library-compact");assert.ok(library);
 const changedDefault=JSON.parse(library.native);changedDefault.data.__schema.types.find(t=>t.name==="LoanInput").inputFields.find(f=>f.name==="days").defaultValue="14.0";
 semantic.push({label:"builtin-noncanonical-default",source:JSON.stringify(changedDefault)+"\n",refusal:"DEFAULT_UNSUPPORTED"});
 for(const s of semantic)await check("installed semantic refusal "+s.label,async()=>{
  assert.equal(typeof verifiedProjection(s.source,query),"string");let reason=null;
  assert.equal(verifiedNumericCompactProjection(s.source,query,r=>{reason=r;}),undefined);assert.equal(reason,s.refusal);
  const address=urlFor(s.label),bytes=Buffer.from(s.source),beforeA=records(baseline.env),beforeB=records(candidate.env);
  const a=await invoke(baseline,s.label+"/baseline",address,bytes),b=await invoke(candidate,s.label+"/candidate",address,bytes);
  assert.equal(a.status,0);assert.equal(b.status,a.status);assert.equal(a.output,s.source);assert.equal(b.output,a.output);
  assert.equal(a.request.argvSha,b.request.argvSha);confirmNoSave(beforeA,baseline);confirmNoSave(beforeB,candidate);
 });
 const other=[["wrong-query",urlFor("wrong-query",query+"\n"),["-q","-fsS"]],
  ["duplicate-query",urlFor("duplicate-query",query,"&query=x"),["-q","-fsS"]],
  ["extra-flag",urlFor("extra-flag"),["-q","-fsS","--http1.1"]]];
 for(const [label,address,flags] of other)await check("unchanged existing route "+label,async()=>{
  const beforeA=records(baseline.env),beforeB=records(candidate.env);
  const a=await invoke(baseline,label+"/baseline",address,full,"full",null,{flags}),b=await invoke(candidate,label+"/candidate",address,full,"full",null,{flags});
  assert.equal(b.status,a.status);assert.equal(b.output,a.output);assert.equal(a.request.argvSha,b.request.argvSha);
  assert.ok(!b.output.includes("[full output: hugr-lean recall "));confirmNoSave(beforeA,baseline);confirmNoSave(beforeB,candidate);
 });
 await check("new laboratory HTTP failure preserves status and output",async()=>{
  const address=urlFor("http-error"),beforeA=records(baseline.env),beforeB=records(candidate.env),options={httpStatus:503};
  const a=await invoke(baseline,"http-error/baseline",address,full,"full",null,options),b=await invoke(candidate,"http-error/candidate",address,full,"full",null,options);
  assert.equal(a.status,22);assert.equal(b.status,a.status);assert.equal(b.output,a.output);assert.equal(a.request.argvSha,b.request.argvSha);
  confirmNoSave(beforeA,baseline);confirmNoSave(beforeB,candidate);
 });
 // Signal diagnostics now use true native curl as the reference. Archive and
 // wrong-query comparisons above used the activated frozen verified overlay.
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
 assert.equal(controls.length,62);
 const frozen={"development/compact":31854,"development/pretty":51480,"holdout/compact":33154,"holdout/pretty":53548,"v3/compact":26646,"v3/pretty":42568};
 const cohorts=[];
 for(const corpus of ["development","holdout","v3"])for(const layout of ["compact","pretty"]){
  const rows=archive.filter(x=>x.corpus===corpus&&x.layout===layout&&x.eligible),before=rows.reduce((n,x)=>n+x.nativeTokens,0);
  assert.equal(before,frozen[corpus+"/"+layout]);assert.equal(rows.length,4);
  const baselineAfter=rows.reduce((n,x)=>n+(x.baseline?.effectiveTokens??x.nativeTokens),0),after=rows.reduce((n,x)=>n+(x.candidate?.effectiveTokens??x.nativeTokens),0);
  const budget=Math.floor(before*3/10),row={corpus,layout,scope:"eligible",count:rows.length,before,baselineAfter,after,integer70Budget:budget,
   baselineReductionPct:100*(1-baselineAfter/before),reductionPct:100*(1-after/before),floorPassed:after<=budget};
  cohorts.push(row);console.log("COHORT "+JSON.stringify(row));
 }
 const admitted=archive.filter(x=>x.candidate?.accepted),baselineAdmitted=archive.filter(x=>x.baseline?.accepted),missed=cohorts.filter(x=>!x.floorPassed);
 const routePassed=controls.every(x=>x.passed)&&errors.length===0&&admitted.length===24&&baselineAdmitted.length===22&&
  archive.filter(x=>x.candidate?.accepted===false).length===14&&requestReceipts.length===114&&requestReceipts.every(x=>x.ok);
 const report={candidate:process.env.GITHUB_SHA,protocol:manifest.protocol,disposition:!routePassed?"HOLD_NUMERIC_NATIVE_ROUTE":missed.length?"HOLD_CURRENT_70_PERCENT_FLOOR":"NUMERIC_INSTALLED_OUTPUT_FLOOR_AND_TARGETED_NATIVE_PASS",
  scope:"One Linux disposable installation; exact original archived sources replayed through literal loopback HTTPS GET in foreground PTY. Fresh full outputs and recalls in both activated lanes; targeted lifecycle uses unwrapped native curl as baseline.",
  manifestSha256:sha(manifestText),semanticReportSha256:sha(readFileSync(join(manifestRoot,"report.json"))),priorCompositionReportSha256:sha(priorText),
  sourceEvidence:manifest.sourceEvidence,basePackageSha:overlayProof.basePackageSha,overlayProof,activationAudit,archive,cohorts,missed,controls,errors,requestReceipts,lifecycleResults,
  installedRecallCount:admitted.length+baselineAdmitted.length,installedRecallExact:routePassed,tokenFloorQualified:routePassed&&missed.length===0,
  targetedNativeQualified:routePassed,historicalNativeControlsRerun:false,originalPostRouteQualified:false,fullNativeQualified:false,
  productionInstalled:false,productionQualified:false,modelCalls:0,utilityQualified:false,latencyQualified:false,storagePerformanceRerun:false,
  footerPolicy:"Fresh actual plain-ID installed receipts measured in full, independently per lane; no archived or substituted footer token costs."};
 report.finalInstallationAudit=assertNumericInstallations(baseline,candidate,overlayProof);dump(join(out,"report.json"),report);
 for(const row of archive)console.log("CASE "+JSON.stringify(row));for(const error of errors)console.log("ERROR_DETAIL "+JSON.stringify(error));
 console.log("NUMERIC_NATIVE "+JSON.stringify({disposition:report.disposition,archive:archive.length,reduced:admitted.length,recalls:report.installedRecallCount,
  controls:controls.length,passed:controls.filter(x=>x.passed).length,requests:requestReceipts.length,errors:errors.length,missed}));
 if(!routePassed||missed.length)process.exitCode=1;
}catch(e){
 errors.push({label:"fatal",error:String(e),stack:String(e?.stack??"").split("\n").slice(0,8)});
 dump(join(out,"report.json"),{candidate:process.env.GITHUB_SHA,disposition:"HOLD_NUMERIC_NATIVE_ROUTE",overlayProof:installationProof,activationAudit,archive,controls,errors,requestReceipts,lifecycleResults,
  productionInstalled:false,productionQualified:false,modelCalls:0,utilityQualified:false,latencyQualified:false});process.exitCode=1;
 console.log("NUMERIC_NATIVE_FATAL "+JSON.stringify(errors.at(-1)));
}finally{
 for(const t of armedTimers)clearTimeout(t);armedTimers.clear();
 if(server){server.closeAllConnections();await new Promise(r=>server.close(r));}
 enc.free();await rm(tmp,{recursive:true,force:true});
}
