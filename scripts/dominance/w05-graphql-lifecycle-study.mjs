// Lifecycle-only witness; fixture setup adapted from native-study at 0a3043f.
// The original capture broker, activation and recall dispatcher are untouched.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {execFile,execFileSync} from "node:child_process";
import {promisify} from "node:util";
import {createRequire} from "node:module";
import {createServer} from "node:https";
import {readFileSync,writeFileSync,mkdirSync,readdirSync,readlinkSync,realpathSync,statSync,copyFileSync,chmodSync,existsSync} from "node:fs";
import {mkdtemp,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join,resolve,dirname} from "node:path";
import {once} from "node:events";
import {performance} from "node:perf_hooks";
import {pathToFileURL} from "node:url";
import {interactiveDockerTerminal} from "../../tests/docker-terminal-helper.ts";
import {isFrozenQuery,verifiedProjection} from "./w05-graphql-inverse.mjs";
const [evidenceArg,priorArg,outArg,depsArg]=process.argv.slice(2);assert.ok(depsArg);
const evidence=resolve(evidenceArg),priorDir=resolve(priorArg),out=resolve(outArg),deps=resolve(depsArg);
const require=createRequire(join(deps,"package.json")),enc=require("@dqbd/tiktoken").get_encoding("o200k_base");
const sha=b=>createHash("sha256").update(b).digest("hex"),tokens=s=>enc.encode(s,[],[]).length;
const read=p=>JSON.parse(readFileSync(p,"utf8")),dump=(p,x)=>writeFileSync(p,JSON.stringify(x,null,2)+"\n");
const prior=read(join(priorDir,"report.json"));
assert.equal(prior.candidate,"0a3043fd7115f160ec349ce6bb5b2f08454226c0");
assert.equal(prior.disposition,"DISPOSABLE_INSTALLED_FOREGROUND_WITNESS_PASS_ONLY");
assert.equal(prior.controls.length,48);assert.ok(prior.controls.every(x=>x.passed));
assert.equal(prior.errors.length,0);assert.equal(prior.results.length,8);assert.ok(prior.results.every(r=>r.state==="REDUCED"));
const originalReport=read(join(evidence,"report.json"));
assert.equal(originalReport.candidate,"2a8211e164370660ceffe39e41b073684e22f094");
assert.equal(originalReport.disposition,"PREPARED_NOT_RUN");assert.equal(originalReport.controls.length,82);assert.ok(originalReport.controls.every(x=>x.passed));
assert.equal(originalReport.observations.length,8);
const query=readFileSync(join(evidence,"query.graphql"),"utf8");assert.ok(isFrozenQuery(query));
const cases=originalReport.observations.map(o=>{
 const bytes=readFileSync(join(evidence,o.task+".json")),native=bytes.toString("utf8"),body=verifiedProjection(native,query);
 assert.ok(Buffer.from(native).equals(bytes));assert.equal(sha(bytes),o.sourceSha);assert.equal(sha(body),o.bodySha);
 assert.equal(tokens(native),o.nativeTokens);return {...o,bytes,native,body};
});
assert.equal(cases.filter(x=>x.layout==="compact").length,4);assert.equal(cases.filter(x=>x.layout==="pretty").length,4);
mkdirSync(out,{recursive:true});
const tmp=await mkdtemp(join(tmpdir(),"lean-graphql-terminal-")),work=join(tmp,"work"),packed=join(tmp,"pack");
mkdirSync(work);mkdirSync(packed);
const exec=promisify(execFile);
const nodeDir=dirname(process.execPath),nativeCurl=realpathSync("/usr/bin/curl");
const baseEnv={PATH:nodeDir+":/usr/bin:/bin",SHELL:"/bin/bash",TERM:"dumb",LANG:"C.UTF-8",LC_ALL:"C.UTF-8",TZ:"UTC",
 NO_PROXY:"*",no_proxy:"*",HUGR_LEAN_PROBE_SENTINEL:"graphql-synthetic-native"};
const key=join(tmp,"fixture.key"),cert=join(tmp,"fixture.crt");
const results=[],controls=[],errors=[],observations=[],requestReceipts=[];
let server,activeRequest=null,origin;
function rawDir(env){return join(env.HOME,".cache","hugr-lean","raw");}
function records(env){const dir=rawDir(env);return existsSync(dir)?readdirSync(dir).filter(x=>/^[a-f0-9]{32}\.json$/u.test(x)).sort():[];}
function install(label,tarball){
 const installRoot=join(tmp,label+"-install");mkdirSync(installRoot);
 execFileSync("npm",["install","--offline","--ignore-scripts","--no-audit","--no-fund","--prefix",installRoot,tarball],{cwd:work,env:{...process.env,npm_config_ignore_scripts:"true"},stdio:"pipe",timeout:90000});
 const pkg=join(installRoot,"node_modules","hugr-lean"),home=join(tmp,label+"-home"),config=join(tmp,label+"-config");
 mkdirSync(home);mkdirSync(config);
 const env={...baseEnv,HOME:home,XDG_CONFIG_HOME:config,CURL_CA_BUNDLE:cert};
 writeFileSync(join(home,".bash_profile"),"unset PROMPT_COMMAND\nset +o emacs\nset +o vi\nstty -echo -onlcr\nset -o pipefail\nPS1=$'\\036LEAN_PROMPT ''$?'$'\\037'\n");
 return {label,pkg,env,cli:join(pkg,"dist","cli","index.js")};
}
function fileInventory(root){
 const out=new Map();
 function walk(dir,prefix=""){
  for(const entry of readdirSync(dir,{withFileTypes:true})){
   const name=prefix+entry.name,p=join(dir,entry.name);
   if(entry.isDirectory())walk(p,name+"/");
   else if(entry.isFile())out.set(name,sha(readFileSync(p)));
  }
 }
 walk(root);return out;
}
function overlay(base,candidate){
 const a=fileInventory(base.pkg),b=fileInventory(candidate.pkg);
 assert.deepEqual([...a.entries()].sort(),[...b.entries()].sort());
 const cliDir=join(candidate.pkg,"dist","cli"),profileDir=join(candidate.pkg,"dist","profiles");
 const original=join(cliDir,"curl-json.js");
 copyFileSync(original,join(cliDir,"curl-json-original.js"));
 for(const name of ["w05-graphql-direct-render.mjs","w05-graphql-inverse.mjs"]){
  const source=readFileSync(new URL("./"+name,import.meta.url),"utf8");
  assert.ok(source.includes("../../dist/core/structured-json.js"));
  writeFileSync(join(profileDir,name),source.replaceAll("../../dist/core/structured-json.js","../core/structured-json.js"));
 }
 copyFileSync(new URL("./w05-graphql-native-overlay.mjs",import.meta.url),join(cliDir,"w05-graphql-native-overlay.mjs"));
 writeFileSync(original,'import {curlJsonTerminalReport as originalReport} from "./curl-json-original.js";\nimport {withGraphqlTerminalReport} from "./w05-graphql-native-overlay.mjs";\nexport function curlJsonTerminalReport(args){return withGraphqlTerminalReport(args,originalReport(args));}\n');
 const after=fileInventory(candidate.pkg),allowed=["dist/cli/curl-json.js","dist/cli/curl-json-original.js","dist/cli/w05-graphql-native-overlay.mjs",
  "dist/profiles/w05-graphql-direct-render.mjs","dist/profiles/w05-graphql-inverse.mjs"].sort();
 const changes=[...new Set([...a.keys(),...after.keys()])].filter(k=>a.get(k)!==after.get(k)).sort();
 assert.deepEqual(changes,allowed);
 assert.equal(after.get("dist/cli/curl-json-original.js"),a.get("dist/cli/curl-json.js"));
 return {changed:changes,originalPackageFiles:a.size,candidateFiles:after.size,originalCurlReportSha:a.get("dist/cli/curl-json.js"),
  installedOverlayHashes:changes.map(path=>({path,sha256:after.get(path)}))};
}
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
 if(a.lane.label!=="candidate")return null;
 const ruby=processIdentity(native.ppid),wrapper=processIdentity(ruby.ppid);
 assert.equal(realpathSync("/proc/"+ruby.pid+"/exe"),realpathSync("/usr/bin/ruby"));
 assert.equal(realpathSync("/proc/"+wrapper.pid+"/exe"),realpathSync(process.execPath));
 assert.equal(realpathSync("/proc/"+wrapper.pid+"/cwd"),work);
 assert.equal(wrapper.pgid,native.pgid);assert.equal(ruby.pgid,native.pgid);
 assert.equal(wrapper.session,native.session);assert.equal(wrapper.pid,wrapper.pgid);
 const args=readFileSync("/proc/"+wrapper.pid+"/cmdline","utf8").split("\0");args.pop();
 assert.equal(args[1],join(a.lane.pkg,"dist","cli","global-run.js"));
 assert.deepEqual(args.slice(-3),["-q","-fsS",a.url]);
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
async function invoke(lane,label,address,bytes,mode="full",sig=null){
 assert.equal(activeRequest,null);assert.ok(address.startsWith(origin+"/"));
 const u=new URL(address),before=requestReceipts.length,t0=performance.now();
 writeFileSync(join(work,"url.txt"),address+"\n");
 const cmd='IFS= read -r fixture_url < url.txt; curl -q -fsS "$fixture_url"';
 const argv=["curl","-q","-fsS",address];
 let idleWitness=null;
 if(mode==="prefix-signal"){
  idleWitness={path:join(work,label.replaceAll("/","-")+"-prefix.json"),prefixPath:join(work,label.replaceAll("/","-")+"-prefix.bin"),prefixBytes:16384};
  assert.ok(bytes.length>idleWitness.prefixBytes);assert.ok(!existsSync(idleWitness.path));
  writeFileSync(idleWitness.prefixPath,bytes.subarray(0,idleWitness.prefixBytes));
 }
 activeRequest={label,lane,url:address,target:u.pathname+u.search,argv,env:lane.env,bytes,mode,sig,idleWitness};
 let r;
 try{[r]=await terminal(lane,[cmd],idleWitness);}
 finally{activeRequest=null;for(const t of armedTimers)clearTimeout(t);armedTimers.clear();}
 const requests=requestReceipts.slice(before);
 assert.equal(requests.length,1,label+" request count");
 const observed=requests[0];assert.equal(observed.ok,true,JSON.stringify(observed));
 assert.equal(observed.querySha,sha(query));assert.equal(observed.queryCount,1);
 await waitGone(observed.nativeIdentity);await waitGone(observed.wrapperIdentity);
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
 const pack=JSON.parse(execFileSync("npm",["pack","--ignore-scripts","--json","--pack-destination",packed],{encoding:"utf8",timeout:90000}));
 assert.equal(pack.length,1);const tarball=join(packed,pack[0].filename),basePackageSha=sha(readFileSync(tarball));
 const baseline=install("baseline",tarball),candidate=install("candidate",tarball),overlayProof=overlay(baseline,candidate);
 assert.deepEqual(overlayProof,prior.overlayProof,"installed overlay differs from approved witness");
 assert.equal(await cli(candidate,["on"]),"on\n");
 const [route]=await terminal(candidate,["command -v curl"]);assert.equal(route.status,0);
 assert.equal(route.output.trim(),join(candidate.env.XDG_CONFIG_HOME,"hugr-lean","global","bin","curl"));
 server=createServer({key:readFileSync(key),cert:readFileSync(cert)},(req,res)=>{
  const a=activeRequest;
  try{
   assert.ok(a);assert.equal(req.method,"GET");assert.equal(req.url,a.target);assert.equal(req.headers.authorization,undefined);assert.equal(req.headers["content-length"],undefined);
   const native=actualProcess(a.url,a.argv,a.env),wrapper=observedWrapper(a,native.nativeIdentity),target=wrapper??native.nativeIdentity;
   const values=new URL(req.url,origin).searchParams.getAll("query");
   const receipt={label:a.label,lane:a.lane.label,mode:a.mode,ok:true,querySha:values.length===1?sha(values[0]):null,queryCount:values.length,
    sourceSha:sha(a.bytes),...native,wrapperIdentity:wrapper,sentAt:null};
   requestReceipts.push(receipt);
   const finishError=e=>{receipt.ok=false;receipt.error=String(e);if(!res.destroyed&&!res.writableEnded)res.end(a.bytes);};
   const send=(identity,sig)=>{
    try{signalExact(identity,sig);receipt.signal={name:sig,target:wrapper?"wrapper":"native",sentAfterMs:performance.now()-receipt.sentAt};}
    catch(e){finishError(e);}
   };
   res.writeHead(200,{"Content-Type":"application/json; charset=utf-8","Content-Length":a.bytes.length,"Connection":"close"});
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
 const c=cases[0],full=c.bytes;assert.ok(full.length>16384);
 const address=name=>urlFor(name),before=records(candidate.env);
 await check("positive installed overlay and recall",async()=>{
  const r=await invoke(candidate,"positive",address("positive"),full);assert.equal(r.status,0);
  const prefix=c.body+"# original "+full.length+" bytes SHA-256 "+c.sourceSha+"\n[full output: hugr-lean recall ";
  assert.ok(r.output.startsWith(prefix));const m=/^([a-f0-9]{32})\]\n$/u.exec(r.output.slice(prefix.length));assert.ok(m);
  const recalled=await cli(candidate,["recall",m[1]]);assert.equal(recalled,c.native);assert.equal(sha(recalled),c.sourceSha);
  assert.equal(records(candidate.env).length,before.length+1);recordResult("positive",r,{recoveredSha:sha(recalled)});
 });
 const saved=records(candidate.env);
 await check("truncated HTTPS preserves native output and curl error",async()=>{
  const url=address("truncated");
  const n=await invoke(baseline,"truncated/baseline",url,full,"truncated"),a=await invoke(candidate,"truncated/candidate",url,full,"truncated");
  assert.equal(n.status,18);assert.equal(a.status,n.status);assert.equal(a.output,n.output);
  assert.ok(n.output.includes("curl: (18)"));assert.ok(n.output.startsWith(c.native.slice(0,8192)));
  assert.equal(a.request.argvSha,n.request.argvSha);confirmNoSave(saved,candidate);
  recordResult("truncated/baseline",n);recordResult("truncated/candidate",a);
 });
 const beforeSignals=new Map();
 for(const sig of ["SIGINT","SIGTERM"]){
  await check(sig+" before response body",async()=>{
   const url=address("before-"+sig.toLowerCase()),n=await invoke(baseline,"before/"+sig+"/baseline",url,full,"before-signal",sig);
   const a=await invoke(candidate,"before/"+sig+"/candidate",url,full,"before-signal",sig);
   const expected=sig==="SIGINT"?130:143;
   assert.equal(n.status,expected);assert.equal(a.status,n.status);assert.equal(a.output,n.output);
   assert.ok(n.output.length<1024);assert.ok(!a.output.includes("[full output:"));
   assert.equal(n.request.signal?.name,sig);assert.equal(n.request.signal?.target,"native");
   assert.equal(a.request.signal?.name,sig);assert.equal(a.request.signal?.target,"wrapper");
   assert.equal(a.request.argvSha,n.request.argvSha);confirmNoSave(saved,candidate);
   beforeSignals.set(sig,n.output);recordResult("before/"+sig+"/baseline",n);recordResult("before/"+sig+"/candidate",a);
  });
 }
 await check("SIGTERM after independently observed native prefix",async()=>{
  const url=address("prefix-term"),n=await invoke(baseline,"prefix-term/baseline",url,full,"prefix-signal","SIGTERM");
  const a=await invoke(candidate,"prefix-term/candidate",url,full,"prefix-signal","SIGTERM");
  for(const r of [n,a]){
   assert.equal(r.status,143);assert.ok(r.request.earlyPrefix?.bytes>=4096);
   assert.ok(r.output.startsWith(c.native.slice(0,4096)));assert.ok(r.output.length<full.length);
   assert.ok(!r.output.includes("[full output:"));assert.equal(r.request.signal?.name,"SIGTERM");
  }
  assert.equal(a.output,n.output);assert.equal(a.request.argvSha,n.request.argvSha);confirmNoSave(saved,candidate);
  recordResult("prefix-term/baseline",n);recordResult("prefix-term/candidate",a);
 });
 await check("real ambiguous raw lock forces bounded native fallback",async()=>{
  const lock=withLock(candidate);
  try{
   const r=await invoke(candidate,"locked",address("locked"),full,"post-exit");
   assert.equal(r.status,0);assert.equal(r.output,c.native);
   assert.ok(r.request.postExitWitness?.nativeReaped&&r.request.postExitWitness.wrapperAlive);
   assert.ok(r.afterSendMs>=700&&r.afterSendMs<4000,"expected broker deadline before five-second storage lock timeout");
   lock.assertUnchanged();confirmNoSave(saved,candidate);recordResult("locked",r);
  }finally{await lock.close();}
 });
 for(const sig of ["SIGINT","SIGTERM"]){
  await check(sig+" after native completion during raw lock",async()=>{
   const lock=withLock(candidate);
   try{
    const r=await invoke(candidate,"after/"+sig,address("after-"+sig.toLowerCase()),full,"post-exit",sig);
    assert.ok(r.request.postExitWitness?.nativeReaped&&r.request.postExitWitness.wrapperAlive);
    assert.ok(r.request.postExitWitness.afterReapMs>=150);
    assert.equal(r.request.signal?.name,sig);assert.equal(r.request.signal?.target,"wrapper");
    assert.equal(r.status,sig==="SIGINT"?130:143);
    assert.ok(beforeSignals.has(sig),"missing baseline signal diagnostic");
    assert.equal(r.output,c.native+beforeSignals.get(sig));
    lock.assertUnchanged();confirmNoSave(saved,candidate);recordResult("after/"+sig,r);
   }finally{await lock.close();}
  });
 }
 assert.equal(controls.length,8);
 for(const row of lifecycleResults)console.log("LIFECYCLE "+JSON.stringify(row));
 for(const e of errors)console.log("ERROR_DETAIL "+JSON.stringify(e));
 const passed=controls.every(x=>x.passed)&&errors.length===0&&lifecycleResults.length===12&&requestReceipts.length===12&&requestReceipts.every(x=>x.ok);
 const disposition=passed?"DISPOSABLE_INSTALLED_LIFECYCLE_WITNESS_PASS_ONLY":"HOLD_OR_INCOMPLETE";
 const report={candidate:process.env.GITHUB_SHA,priorCandidate:"0a3043fd7115f160ec349ce6bb5b2f08454226c0",
  disposition,basePackageSha,overlayProof,controls,errors,lifecycleResults,requestReceipts,modelCalls:0,productionInstalled:false,
  nativePromotion:false,hardKillQualified:false,arbitraryConsumerClosureQualified:false,priorUtility:"SYNTHETIC_CYCLE_PASS_FIRST_SCREEN_HOLD_RETAINED"};
 dump(join(out,"report.json"),report);
 console.log("DISPOSITION "+JSON.stringify({disposition,controls:controls.length,passed:controls.filter(x=>x.passed).length,requests:requestReceipts.length,errors:errors.length,modelCalls:0}));
 if(!passed)process.exitCode=1;
}finally{
 for(const t of armedTimers)clearTimeout(t);armedTimers.clear();
 if(server){server.closeAllConnections();await new Promise(r=>server.close(r));}
 enc.free();await rm(tmp,{recursive:true,force:true});
}
