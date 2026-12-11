// Installed-package overlay experiment, loopback TLS only. No provider calls.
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
const [evidenceArg,outArg,depsArg]=process.argv.slice(2);assert.ok(depsArg);
const evidence=resolve(evidenceArg),out=resolve(outArg),deps=resolve(depsArg);
const require=createRequire(join(deps,"package.json")),enc=require("@dqbd/tiktoken").get_encoding("o200k_base");
const sha=b=>createHash("sha256").update(b).digest("hex"),tokens=s=>enc.encode(s,[],[]).length;
const read=p=>JSON.parse(readFileSync(p,"utf8")),dump=(p,x)=>writeFileSync(p,JSON.stringify(x,null,2)+"\n");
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
   matches.push({exe:nativeCurl,argv:args,cwd,selected,descriptors});
  }catch(e){if(e.code==="ENOENT"||e.code==="ESRCH"||e.code==="EACCES"||e.code==="EPERM")continue;throw e;}
 }
 assert.equal(matches.length,1,"expected exactly one observed native curl for local request");
 const m=matches[0];assert.deepEqual(m.argv,argv);
 for(const k of Object.keys(m.selected))assert.equal(m.selected[k],env[k],k);
 assert.equal(Object.keys(m.selected).length,8);
 return {exe:m.exe,argvSha:sha(JSON.stringify(m.argv)),argsCount:m.argv.length,cwdMatched:true,selectedEnvironmentMatched:true,descriptors:m.descriptors};
}
function urlFor(id,q=query,extra=""){
 return origin+"/"+id+"?"+new URLSearchParams([["query",q]]).toString()+extra;
}
async function invoke(lane,label,address,bytes,{suffix="",flags=["-q","-fsS"],httpStatus=200,slow=false,expectedRequests=1}={}){
 assert.equal(activeRequest,null);
 assert.ok(address.startsWith(origin+"/"));
 const reqURL=new URL(address),start=performance.now(),before=requestReceipts.length;
 writeFileSync(join(work,"url.txt"),address+"\n");
 const cmd='IFS= read -r fixture_url < url.txt; curl '+flags.join(" ")+' "$fixture_url"'+suffix;
 const argv=["curl",...flags,address];
 const idleWitness=slow?{path:join(work,"idle-delivery.json"),prefixPath:join(work,"idle-prefix.bin"),prefixBytes:Math.min(16384,bytes.length-1)}:null;
 if(idleWitness){
  assert.ok(idleWitness.prefixBytes>=8192);
  assert.ok(!existsSync(idleWitness.path));
  writeFileSync(idleWitness.prefixPath,bytes.subarray(0,idleWitness.prefixBytes));
 }
 activeRequest={label,lane:lane.label,url:address,target:reqURL.pathname+reqURL.search,argv,env:lane.env,bytes,httpStatus,idleWitness};
 let r;
 try{[r]=await terminal(lane,[cmd],idleWitness);}
 finally{activeRequest=null;}
 const requests=requestReceipts.slice(before);
 assert.equal(requests.length,expectedRequests,label+" request count");
 assert.ok(requests.every(x=>x.ok),JSON.stringify(requests));
 return {...r,elapsedMs:performance.now()-start,requests};
}
function add(label,fn){
 return Promise.resolve().then(fn).then(()=>controls.push({label,passed:true})).catch(e=>{errors.push({label,error:String(e).slice(0,1400)});controls.push({label,passed:false});});
}
try{
 execFileSync("openssl",["req","-x509","-newkey","rsa:2048","-nodes","-keyout",key,"-out",cert,"-days","1","-subj","/CN=127.0.0.1","-addext","subjectAltName=IP:127.0.0.1"],{stdio:"ignore",timeout:15000});
 const pack=JSON.parse(execFileSync("npm",["pack","--ignore-scripts","--json","--pack-destination",packed],{encoding:"utf8",timeout:90000}));
 assert.equal(pack.length,1);const tarball=join(packed,pack[0].filename),basePackageSha=sha(readFileSync(tarball));
 const baseline=install("baseline",tarball),candidate=install("candidate",tarball);
 const overlayProof=overlay(baseline,candidate);
 const probe=await import(pathToFileURL(join(candidate.pkg,"dist","cli","w05-graphql-native-overlay.mjs")).href);
 const curlReport=(await import(pathToFileURL(join(candidate.pkg,"dist","cli","curl-json.js")).href)).curlJsonTerminalReport;
 server=createServer({key:readFileSync(key),cert:readFileSync(cert)},(req,res)=>{
  const a=activeRequest;let witness;
  try{
   assert.ok(a,"unexpected local request");assert.equal(req.method,"GET");assert.equal(req.url,a.target);
   assert.equal(req.headers.authorization,undefined);assert.equal(req.headers["content-length"],undefined);
   witness=actualProcess(a.url,a.argv,a.env);
   const values=new URL(req.url,origin).searchParams.getAll("query");
   const receipt={label:a.label,lane:a.lane,ok:true,requestTargetSha:sha(req.url),queryCount:values.length,
    querySha:values.length===1?sha(values[0]):null,sourceSha:sha(a.bytes),status:a.httpStatus,...witness};
   requestReceipts.push(receipt);
   res.writeHead(a.httpStatus,{"Content-Type":"application/json; charset=utf-8","Content-Length":a.bytes.length,"Connection":"close"});
   if(a.idleWitness){
    const w=a.idleWitness,started=performance.now();
    receipt.idle={prefixSentBytes:w.prefixBytes,terminalObserved:false,terminalPrefixBytes:0,terminalPrefixSha:null,observedAfterMs:null,suffixReleasedAfterMs:null};
    res.write(a.bytes.subarray(0,w.prefixBytes));
    const release=()=>{
     receipt.idle.suffixReleasedAfterMs=performance.now()-started;
     if(!res.destroyed&&!res.writableEnded)res.end(a.bytes.subarray(w.prefixBytes));
    };
    const poll=()=>{
     if(res.destroyed||res.writableEnded)return;
     try{
      if(existsSync(w.path)){
       const observed=read(w.path);
       assert.ok(Number.isSafeInteger(observed.bytes)&&observed.bytes>=4096&&observed.bytes<=w.prefixBytes);
       assert.equal(observed.sha256,sha(a.bytes.subarray(0,observed.bytes)));
       Object.assign(receipt.idle,{terminalObserved:true,terminalPrefixBytes:observed.bytes,terminalPrefixSha:observed.sha256,observedAfterMs:performance.now()-started});
       setTimeout(release,100);
      }else if(performance.now()-started>=5000){
       // Finish the real request to preserve its native outcome; absence of
       // the early terminal witness is a failed test, never an idle PASS.
       receipt.idle.reason="NO_EARLY_TERMINAL_WITNESS";release();
      }else setTimeout(poll,15);
     }catch(e){receipt.idle.reason=String(e);release();}
    };
    setTimeout(poll,15);
   }else res.end(a.bytes);
  }catch(e){requestReceipts.push({label:a?.label??"unexpected",ok:false,error:String(e)});res.writeHead(500);res.end();}
 });
 server.listen(0,"127.0.0.1");await once(server,"listening");origin="https://127.0.0.1:"+server.address().port;
 const good=urlFor("admission");
 const rejects=[
  ["wrong query",["-q","-fsS",urlFor("admission",query+"\n")]],
  ["extra parameter",["-q","-fsS",good+"&extra=1"]],
  ["duplicate query",["-q","-fsS",good+"&query=x"]],
  ["fragment",["-q","-fsS",good+"#x"]],
  ["extra flag",["-q","-fsS","-L",good]],
  ["stdin payload",["-q","-fsS","--data-binary","@-",good]],
  ["http",["-q","-fsS",good.replace("https:","http:")]],
  ["credentials",["-q","-fsS",good.replace("https://","https://user@")]],
  ["different escaping",["-q","-fsS",good.replace("+","%20")]],
  ["noncanonical path",["-q","-fsS",good.replace("/admission","/x/../admission")]]
 ];
 await add("exact original argv query binding",()=>{assert.equal(probe.exactQueryFromCurlArgs(["-q","-fsS",good]),query);assert.ok(curlReport(["-q","-fsS",good]));});
 for(const [label,args] of rejects)await add("reject "+label,()=>assert.equal(probe.exactQueryFromCurlArgs(args),undefined));
 assert.equal(await cli(candidate,["on"]),"on\n");
 const [route]=await terminal(candidate,["command -v curl"]);assert.equal(route.status,0);
 assert.equal(route.output.trim(),join(candidate.env.XDG_CONFIG_HOME,"hugr-lean","global","bin","curl"));
 for(const c of cases){
  const addr=urlFor(c.task),before=records(candidate.env),row={id:c.task,layout:c.layout,nativeTokens:c.nativeTokens,sourceSha:c.sourceSha};
  results.push(row);
  await add(c.task+"/actual terminal and installed recall",async()=>{
   const native=await invoke(baseline,c.task+"/baseline",addr,c.bytes);assert.equal(native.status,0);assert.equal(native.output,c.native);
   const visible=await invoke(candidate,c.task+"/candidate",addr,c.bytes);assert.equal(visible.status,0);
   const prefix=c.body+"# original "+c.bytes.length+" bytes SHA-256 "+c.sourceSha+"\n[full output: hugr-lean recall ";
   assert.ok(visible.output.startsWith(prefix),"candidate did not publish verified SDL");
   const tail=visible.output.slice(prefix.length),m=/^([a-f0-9]{32})\]\n$/u.exec(tail);assert.ok(m);
   const recalled=await cli(candidate,["recall",m[1]]);
   assert.equal(recalled,c.native);assert.equal(sha(recalled),c.sourceSha);
   const after=records(candidate.env);assert.equal(after.length,before.length+1);assert.ok(after.includes(m[1]+".json"));
   assert.equal(native.requests[0].argvSha,visible.requests[0].argvSha);
   for(const r of [native,visible]){assert.equal(r.requests[0].querySha,sha(query));assert.equal(r.requests[0].queryCount,1);}
   assert.ok(visible.requests[0].descriptors.every(d=>d.tty));
   row.state="REDUCED";row.recoveredSha=sha(recalled);row.viewSha=sha(visible.output);row.visibleTokens=tokens(visible.output);
   row.baselineMs=native.elapsedMs;row.candidateMs=visible.elapsedMs;assert.ok(row.visibleTokens<row.nativeTokens);
   writeFileSync(join(out,c.task+".visible.sdl"),visible.output);
  });
  for(const mode of ["redirect","pipe"])await add(c.task+"/"+mode,async()=>{
   const file=c.task+"-"+mode+".json",before=records(candidate.env);
   const r=await invoke(candidate,c.task+"/"+mode,addr,c.bytes,{suffix:mode==="redirect"?" > "+file:" | cat > "+file});
   assert.equal(r.status,0);assert.equal(r.output,"");assert.ok(readFileSync(join(work,file)).equals(c.bytes));
   assert.deepEqual(records(candidate.env),before);assert.equal(r.requests[0].querySha,sha(query));
   assert.equal(r.requests[0].descriptors[1].kind,mode==="redirect"?"file":"fifo");
  });
 }
 const c=cases[0],full=c.bytes,original=JSON.parse(c.native);
 const negatives=[
  ["partial",Buffer.from(JSON.stringify({data:{__schema:{queryType:original.data.__schema.queryType}}})+"\n")],
  ["errors",Buffer.from('{"errors":[{"message":"Synthetic error"}]}\n')],
  ["extensions",Buffer.from(JSON.stringify({...original,extensions:{trace:"synthetic"}})+"\n")],
  ["malformed",Buffer.from(c.native.slice(0,-10))]
 ];
 for(const [label,bytes] of negatives)await add("recognized query native refusal "+label,async()=>{
  const before=records(candidate.env),r=await invoke(candidate,label,urlFor(label),bytes);
  assert.equal(r.status,0);assert.ok(Buffer.from(r.output).equals(bytes));assert.deepEqual(records(candidate.env),before);
 });
 await add("HTTP failure exact status and output",async()=>{
  const addr=urlFor("http-error"),bytes=Buffer.from("synthetic failure\n"),before=records(candidate.env);
  const n=await invoke(baseline,"http-error/baseline",addr,bytes,{httpStatus:503}),a=await invoke(candidate,"http-error/candidate",addr,bytes,{httpStatus:503});
  assert.equal(n.status,22);assert.equal(a.status,n.status);assert.equal(a.output,n.output);assert.deepEqual(records(candidate.env),before);
 });
 await add("idle flush preserves original bytes",async()=>{
  const before=records(candidate.env),r=await invoke(candidate,"idle",urlFor("idle"),full,{slow:true});
  const idle=r.requests[0].idle;
  console.log("IDLE_WITNESS "+JSON.stringify(idle));
  assert.ok(idle?.terminalObserved,JSON.stringify(idle));
  assert.ok(idle.observedAfterMs>=500,JSON.stringify(idle));
  assert.ok(idle.suffixReleasedAfterMs>=idle.observedAfterMs+90,JSON.stringify(idle));
  assert.equal(r.status,0);assert.equal(r.output,c.native);assert.deepEqual(records(candidate.env),before);
 });
 await add("real storage mode refusal preserves original",async()=>{
  const dir=rawDir(candidate.env);assert.ok(existsSync(dir));const before=records(candidate.env);
  chmodSync(dir,0o755);
  try{const r=await invoke(candidate,"storage-refusal",urlFor("storage-refusal"),full);
   assert.equal(r.status,0);assert.equal(r.output,c.native);assert.deepEqual(records(candidate.env),before);
  }finally{chmodSync(dir,0o700);}
 });
 // Nonmatching requests retain the existing generic behavior, not a new
 // GraphQL rule. Compare against the separately activated unmodified package.
 assert.equal(await cli(baseline,["on"]),"on\n");
 const other=[
  ["wrong-query",urlFor("wrong-query",query+"\n"),["-q","-fsS"]],
  ["extra-param",urlFor("extra-param",query,"&extra=1"),["-q","-fsS"]],
  ["duplicate-query",urlFor("duplicate-query",query,"&query=x"),["-q","-fsS"]],
  ["ordinary-json",origin+"/ordinary-json?sort=name",["-q","-fsS"]],
  ["extra-flag",urlFor("extra-flag"),["-q","-fsS","--http1.1"]]
 ];
 for(const [label,addr,flags] of other)await add("unchanged existing route "+label,async()=>{
  const before=records(candidate.env);
  const n=await invoke(baseline,label+"/unmodified",addr,full,{flags}),a=await invoke(candidate,label+"/overlay",addr,full,{flags});
  assert.equal(a.status,n.status);assert.equal(a.output,n.output);assert.ok(!a.output.includes("[full output: hugr-lean recall "));
  assert.deepEqual(records(candidate.env),before);
 });
 await add("off restores native",async()=>{
  assert.equal(await cli(candidate,["off"]),"off\n");const before=records(candidate.env);
  const r=await invoke(candidate,"off",urlFor("off"),full);assert.equal(r.status,0);assert.equal(r.output,c.native);assert.deepEqual(records(candidate.env),before);
 });
 for(const r of results)console.log("CASE "+JSON.stringify(r));
 for(const e of errors)console.log("ERROR_DETAIL "+JSON.stringify(e));
 const summary=[];
 for(const layout of ["all","compact","pretty"]){
  const a=results.filter(r=>layout==="all"||r.layout===layout),before=a.reduce((n,r)=>n+r.nativeTokens,0),after=a.reduce((n,r)=>n+(r.visibleTokens??r.nativeTokens),0);
  summary.push({layout,observations:a.length,reduced:a.filter(r=>r.state==="REDUCED").length,before,after,reductionPct:100*(1-after/before)});
 }
 const passed=errors.length===0&&controls.length===48&&results.length===8&&results.every(r=>r.state==="REDUCED")&&summary.every(r=>r.reductionPct>=40)&&requestReceipts.every(x=>x.ok);
 const disposition=passed?"DISPOSABLE_INSTALLED_FOREGROUND_WITNESS_PASS_ONLY":"HOLD_OR_INCOMPLETE";
 const report={candidate:process.env.GITHUB_SHA,sourceCandidate:"1af3ec14ff33f857e3e29ac044edac5b4362a9bc",scope:"scratch installed package overlay; loopback HTTPS GET foreground only; archived synthetic responses",
  disposition,basePackageSha,overlayProof,results,summary,controls,errors,requestReceipts,modelCalls:0,productionInstalled:false,installedRecallWitness:true,
  fullNativeQualified:false,priorUtility:"SYNTHETIC_CYCLE_PASS_FIRST_SCREEN_HOLD_RETAINED",nativeSignalsQualified:false};
 dump(join(out,"report.json"),report);
 console.log("DISPOSITION "+JSON.stringify({disposition,observations:8,reduced:results.filter(r=>r.state==="REDUCED").length,controls:controls.length,errors:errors.length,
  requests:requestReceipts.length,summary,modelCalls:0}));
 if(!passed)process.exitCode=1;
}finally{
 if(server){server.closeAllConnections();await new Promise(r=>server.close(r));}
 enc.free();await rm(tmp,{recursive:true,force:true});
}
