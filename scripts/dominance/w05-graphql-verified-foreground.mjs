// Verified-publication foreground requalification with unchanged frozen controls.
// Source: w05-graphql-composition-study.mjs at 723eb0e73fb862d0890f335f26d8837402b095aa.
// Installation and final package audit are explicit; every original control executes again.
// Actual source/package/recovery overlays are bound in the returned installation proof.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {execFile,execFileSync} from "node:child_process";
import {promisify} from "node:util";
import {createRequire} from "node:module";
import {createServer} from "node:https";
import {readFileSync,writeFileSync,mkdirSync,readdirSync,readlinkSync,realpathSync,statSync,chmodSync,existsSync} from "node:fs";
import {mkdtemp,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join,resolve} from "node:path";
import {once} from "node:events";
import {performance} from "node:perf_hooks";
import {pathToFileURL} from "node:url";
import {interactiveDockerTerminal} from "../../tests/docker-terminal-helper.ts";
import {isFrozenQuery,verifiedProjection} from "./w05-graphql-inverse.mjs";
import {verifiedPinnedCompactProjection as getPinnedCompactProjection} from "./w05-graphql-pinned-contract.mjs";
import {createVerifiedNativeInstallations as createCompositionInstallations,assertVerifiedNativeInstallations} from "./w05-graphql-verified-native-install.mjs";
const args=process.argv.slice(2);assert.equal(args.length,6);
const [dev,hold,v3,priorDir,out,deps]=args.map(x=>resolve(x));
const require=createRequire(join(deps,"package.json")),enc=require("@dqbd/tiktoken").get_encoding("o200k_base");
const sha=b=>createHash("sha256").update(b).digest("hex"),tokens=s=>enc.encode(s,[],[]).length;
const exact=p=>{const bytes=readFileSync(p),text=new TextDecoder("utf-8",{fatal:true,ignoreBOM:true}).decode(bytes);assert.ok(Buffer.from(text).equals(bytes));return text;};
const read=p=>JSON.parse(exact(p)),dump=(p,x)=>writeFileSync(p,JSON.stringify(x,null,2)+"\n");
const priorText=exact(join(priorDir,"report.json")),priorSha=sha(priorText);
assert.equal(priorSha,"d63e9840759a71bd8d2cda5fd8ec0fe425629c0b50ac2b47d870ed5fa4347c03");
const prior=JSON.parse(priorText);assert.equal(prior.candidate,"b91009d188e2d02bba2411106f932b6233e0a5bd");
assert.equal(prior.referenceManifestPinned,true);assert.equal(prior.errors.length,0);
assert.equal(prior.controls.length,42);assert.ok(prior.controls.every(x=>x.passed));
assert.equal(prior.archive.length,38);assert.equal(prior.archive.filter(x=>x.eligible).length,24);assert.equal(prior.archive.filter(x=>x.accepted).length,22);
const keyOf=x=>x.corpus+"/"+x.id,priorRows=new Map(prior.archive.map(x=>[keyOf(x),x]));assert.equal(priorRows.size,38);
const query=exact(join(v3,"query.graphql"));assert.ok(isFrozenQuery(query));assert.equal(query,exact(join(dev,"query.graphql")));assert.equal(query,exact(join(hold,"query.graphql")));
const cases=[];
function corpusCase(corpus,id,layout,eligible,native,stderr,sourceSha,nativeTokens,archivalQuerySha,archivalTransport){
 const p=priorRows.get(corpus+"/"+id);assert.ok(p);assert.equal(p.layout,layout);assert.equal(p.eligible,eligible);
 assert.equal(stderr,"","this route witness only covers archived empty stderr");assert.equal(sha(stderr),p.stderrSha);
 const bytes=Buffer.from(native);assert.equal(sha(bytes),sourceSha);assert.equal(sourceSha,p.sourceSha);
 assert.equal(tokens(native),nativeTokens);assert.equal(nativeTokens,p.nativeTokens);
 let refusal=null;const body=getPinnedCompactProjection(native,query,r=>{refusal=r;});
 assert.equal(body!==undefined,p.accepted);assert.equal(refusal,p.refusal);
 if(body!==undefined)assert.equal(sha(body),p.bodySha);
 cases.push({corpus,id,layout,eligible,native,bytes,body,accepted:p.accepted,refusal,sourceSha,nativeTokens,previousTokens:p.effectiveTokens,archivalQuerySha,archivalTransport});
}
for(const [corpus,dir,pin,count] of [["development",dev,"4d36bb0ca85b0cc1b3478938c15a780f3b160de5",14],["holdout",hold,"75aedb1eff6606aff9e9b6396d92ed5c40c29947",16]]){
 const r=read(join(dir,"report.json"));assert.equal(r.candidate,pin);assert.equal(r.results.length,count);assert.equal(r.errors.length,0);
 assert.equal(new Set(r.results.map(x=>x.id)).size,count);
 for(const e of r.results){
  assert.equal(e.exit,0);assert.equal(e.signal,null);assert.equal(e.invocations,1);
  const native=exact(join(dir,"captures",e.id+".stdout")),stderr=exact(join(dir,"captures",e.id+".stderr"));
  assert.equal(sha(stderr),e.stderrSha);
  corpusCase(corpus,e.id,e.layout,e.eligible,native,stderr,e.stdoutSha,e.nativeTokens,e.querySha,"archived HTTP POST with stdin");
 }
}
const vr=read(join(v3,"report.json"));assert.equal(vr.candidate,"2a8211e164370660ceffe39e41b073684e22f094");
assert.equal(vr.controls.length,82);assert.ok(vr.controls.every(x=>x.passed));assert.equal(vr.observations.length,8);
assert.equal(new Set(vr.observations.map(x=>x.task)).size,8);
for(const e of vr.observations)corpusCase("v3",e.task,e.layout,true,exact(join(v3,e.task+".json")),"",e.sourceSha,e.nativeTokens,sha(query),"offline synthetic introspection");
assert.equal(cases.length,38);assert.equal(new Set(cases.map(keyOf)).size,38);
assert.equal(cases.filter(x=>x.accepted).length,22);assert.equal(cases.filter(x=>!x.accepted).length,16);
mkdirSync(out,{recursive:true});
const tmp=await mkdtemp(join(tmpdir(),"lean-graphql-composition-")),work=join(tmp,"work");
mkdirSync(work);
const exec=promisify(execFile);
const nativeCurl=realpathSync("/usr/bin/curl");
const key=join(tmp,"fixture.key"),cert=join(tmp,"fixture.crt");
const archive=[],controls=[],errors=[],requestReceipts=[];
let server,activeRequest=null,origin;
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
 const {baseline,candidate,basePackageSha,overlayProof}=createCompositionInstallations(tmp,work,cert);
 const probe=await import(pathToFileURL(join(candidate.pkg,"dist","cli","w05-graphql-composition-overlay.mjs")).href);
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
  const identity=keyOf(c),addr=urlFor(identity),before=records(candidate.env);
  const row={corpus:c.corpus,id:c.id,layout:c.layout,eligible:c.eligible,expectedAccepted:c.accepted,accepted:false,
   nativeTokens:c.nativeTokens,effectiveTokens:c.nativeTokens,previousTokens:c.previousTokens,sourceSha:c.sourceSha,bodySha:null,
   refusal:c.refusal,archivalQuerySha:c.archivalQuerySha,archivalTransport:c.archivalTransport,replayTransport:"literal HTTPS GET foreground PTY"};
  archive.push(row);
  await add(identity+" actual foreground and recovery or refusal",async()=>{
   const native=await invoke(baseline,identity+"/baseline",addr,c.bytes);assert.equal(native.status,0);assert.equal(native.output,c.native);
   const visible=await invoke(candidate,identity+"/candidate",addr,c.bytes);row.status=visible.status;row.viewSha=sha(visible.output);row.effectiveTokens=tokens(visible.output);
   assert.equal(visible.status,native.status);assert.equal(tokens(native.output),c.nativeTokens);
   assert.equal(native.requests[0].argvSha,visible.requests[0].argvSha);
   for(const r of [native,visible]){assert.equal(r.requests[0].querySha,sha(query));assert.equal(r.requests[0].queryCount,1);}
   assert.ok(visible.requests[0].descriptors.every(d=>d.tty));
   if(c.accepted){
    const prefix=c.body+"# original "+c.bytes.length+" bytes SHA-256 "+c.sourceSha+"\n[full output: hugr-lean recall ";
    assert.ok(visible.output.startsWith(prefix),"candidate did not publish the pinned body");
    const m=/^([a-f0-9]{32})\]\n$/u.exec(visible.output.slice(prefix.length));assert.ok(m);
    const recalled=await cli(candidate,["recall",m[1]]);assert.equal(recalled,c.native);assert.equal(sha(recalled),c.sourceSha);
    const after=records(candidate.env);assert.equal(after.length,before.length+1);assert.ok(after.includes(m[1]+".json"));
    row.accepted=true;row.bodySha=sha(c.body);row.recoveredSha=sha(recalled);row.recallId=m[1];
    row.actualFooterSha=sha(visible.output.slice(c.body.length));row.installedRecall=true;
    assert.ok(row.effectiveTokens<row.nativeTokens);
   }else{
    assert.equal(visible.output,c.native);assert.deepEqual(records(candidate.env),before);assert.equal(row.effectiveTokens,c.nativeTokens);
    assert.ok(!visible.output.includes("[full output: hugr-lean recall "));
   }
   row.state=c.accepted?"REDUCED":"NATIVE_REFUSAL";row.baselineMs=native.elapsedMs;row.candidateMs=visible.elapsedMs;
   mkdirSync(join(out,c.corpus),{recursive:true});writeFileSync(join(out,c.corpus,c.id+".visible.txt"),visible.output);
  });
 }
 assert.equal(archive.length,38);
 const representatives=[cases.find(x=>x.accepted),cases.find(x=>x.corpus==="holdout"&&x.id==="laboratory-compact")];
 assert.ok(representatives.every(Boolean));
 for(const c of representatives)for(const mode of ["redirect","pipe"])await add(keyOf(c)+" "+mode+" stays native",async()=>{
  const file=c.corpus+"-"+c.id+"-"+mode+".json",before=records(candidate.env);
  const r=await invoke(candidate,keyOf(c)+"/"+mode,urlFor(keyOf(c)+"/"+mode),c.bytes,{suffix:mode==="redirect"?" > "+file:" | cat > "+file});
  assert.equal(r.status,0);assert.equal(r.output,"");assert.ok(readFileSync(join(work,file)).equals(c.bytes));
  assert.deepEqual(records(candidate.env),before);assert.equal(r.requests[0].querySha,sha(query));
  assert.equal(r.requests[0].descriptors[1].kind,mode==="redirect"?"file":"fifo");
 });
 const boundary=representatives[0];
 for(const [label,suffix,fd,kind] of [["stdin redirected"," < /dev/null",0,"character"],["stderr redirected"," 2> boundary-stderr.txt",2,"file"]]){
  await add(label+" preserves the admitted fixture as native",async()=>{
   const before=records(candidate.env),r=await invoke(candidate,label,urlFor(label.replaceAll(" ","-")),boundary.bytes,{suffix});
   assert.equal(r.status,0);assert.equal(r.output,boundary.native);assert.deepEqual(records(candidate.env),before);
   assert.equal(r.requests[0].descriptors[fd].kind,kind);assert.equal(r.requests[0].descriptors[fd].tty,false);
   if(fd===2)assert.equal(readFileSync(join(work,"boundary-stderr.txt")).length,0);
  });
 }
 const c=cases.find(x=>x.accepted&&x.bytes.length>16384);assert.ok(c);const full=c.bytes;
 const negatives=[["malformed",Buffer.from(c.native.slice(0,-10))]];
 for(const [label,bytes] of negatives)await add("recognized query native refusal "+label,async()=>{
  const before=records(candidate.env),r=await invoke(candidate,label,urlFor(label),bytes);
  assert.equal(r.status,0);assert.ok(Buffer.from(r.output).equals(bytes));assert.deepEqual(records(candidate.env),before);
 });
 const library=cases.find(x=>x.corpus==="holdout"&&x.id==="library-compact");assert.ok(library);
 const changedStandard=JSON.parse(c.native);
 changedStandard.data.__schema.types.find(t=>t.name==="__Schema").description+=" Changed installed standard.";
 const changedDefault=JSON.parse(library.native);
 changedDefault.data.__schema.types.find(t=>t.name==="LoanInput").inputFields.find(f=>f.name==="days").defaultValue="14.0";
 for(const [label,obj,expected] of [["changed standard description",changedStandard,"STANDARD_TYPE_MISMATCH"],["noncanonical typed default",changedDefault,"DEFAULT_UNSUPPORTED"]]){
  await add("installed semantic refusal "+label,async()=>{
   const source=JSON.stringify(obj)+"\n",bytes=Buffer.from(source);assert.equal(typeof verifiedProjection(source,query),"string");
   let reason=null;assert.equal(getPinnedCompactProjection(source,query,r=>{reason=r;}),undefined);assert.equal(reason,expected);
   const before=records(candidate.env),address=urlFor(label.replaceAll(" ","-"));
   const n=await invoke(baseline,label+"/baseline",address,bytes),a=await invoke(candidate,label+"/candidate",address,bytes);
   assert.equal(n.status,0);assert.equal(a.status,n.status);assert.equal(n.output,source);assert.equal(a.output,n.output);
   assert.equal(n.requests[0].argvSha,a.requests[0].argvSha);assert.deepEqual(records(candidate.env),before);
  });
 }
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
  chmodSync(dir,0o775);
  try{const r=await invoke(candidate,"storage-refusal",urlFor("storage-refusal"),full);
   assert.equal(r.status,0);assert.equal(r.output,c.native);assert.deepEqual(records(candidate.env),before);
  }finally{chmodSync(dir,0o700);}
 });
 // Nonmatching requests retain the existing generic behavior, not a new
 // GraphQL rule. Compare against the activated batch-four control with its verified-publication recovery overlay.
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
 for(const row of archive)console.log("CASE "+JSON.stringify(row));
 for(const e of errors)console.log("ERROR_DETAIL "+JSON.stringify(e));
 const cohorts=[];
 for(const corpus of ["development","holdout","v3","all"])for(const layout of ["all","compact","pretty"])for(const scope of ["eligible","global"]){
  const rows=archive.filter(r=>(corpus==="all"||r.corpus===corpus)&&(layout==="all"||r.layout===layout)&&(scope==="global"||r.eligible));
  if(!rows.length)continue;
  const sum=k=>rows.reduce((n,r)=>n+r[k],0),before=sum("nativeTokens"),after=sum("effectiveTokens"),previous=sum("previousTokens");
  const old=prior.cohorts.find(x=>x.corpus===corpus&&x.layout===layout&&x.scope===scope);assert.ok(old);
  assert.equal(before,old.before);assert.equal(previous,old.after);assert.equal(rows.length,old.count);
  const row={corpus,layout,scope,count:rows.length,reduced:rows.filter(r=>r.accepted).length,before,after,previous,
   reductionPct:100*(1-after/before),previousReductionPct:100*(1-previous/before)};
  cohorts.push(row);console.log("COHORT "+JSON.stringify(row));
 }
 const gated=cohorts.filter(x=>x.corpus!=="all"&&x.layout!=="all"&&x.scope==="eligible");assert.equal(gated.length,6);
 const missed=gated.filter(x=>x.reductionPct<70);
 const routePassed=errors.length===0&&controls.length===67&&controls.every(x=>x.passed)&&archive.length===38&&
  archive.filter(x=>x.accepted).length===22&&archive.filter(x=>x.state==="NATIVE_REFUSAL").length===16&&
  archive.every(x=>x.accepted===x.expectedAccepted)&&requestReceipts.length===102&&requestReceipts.every(x=>x.ok);
 const compositionDisposition=routePassed?"DISPOSABLE_PINNED_FOREGROUND_SUITE_PASS":"HOLD_COMPOSITION_ROUTE";
 const disposition=!routePassed?"HOLD_COMPOSITION_ROUTE":missed.length?"HOLD_CURRENT_70_PERCENT_FLOOR":"PINNED_INSTALLED_OUTPUT_FLOOR_PASS_OFFLINE_ONLY";
 const report={candidate:process.env.GITHUB_SHA,compositionDisposition,disposition,requiredReductionPct:70,sourceCandidate:prior.candidate,
  priorPinnedReportSha256:priorSha,scope:"Disposable actual package; original archived POST/offline bodies replayed through literal loopback HTTPS GET in foreground PTY.",
  originalPostRouteQualified:false,basePackageSha,overlayProof,archive,cohorts,missed,controls,errors,requestReceipts,
  historicalPinnedControls:{count:42,allPassed:true,rerun:false,candidate:prior.candidate},
  modelCalls:0,productionInstalled:false,installedRecallWitness:routePassed,fullNativeQualified:false,nativeSignalsQualified:false,
  utilityQualified:false,footerPolicy:"Measure fresh actual plain-ID installed receipts; do not reuse archived IDs or offline footer costs."};
 report.finalInstallationAudit=assertVerifiedNativeInstallations(baseline,candidate,overlayProof);
 dump(join(out,"report.json"),report);
 console.log("DISPOSITION "+JSON.stringify({compositionDisposition,disposition,observations:archive.length,reduced:archive.filter(x=>x.accepted).length,
  nativeRefusals:archive.filter(x=>x.state==="NATIVE_REFUSAL").length,controls:controls.length,passed:controls.filter(x=>x.passed).length,errors:errors.length,
  requests:requestReceipts.length,missed,modelCalls:0}));
 // The workflow runs lifecycle next and enforces the numerical floor last.
 if(!routePassed)process.exitCode=1;
}finally{
 if(server){server.closeAllConnections();await new Promise(r=>server.close(r));}
 enc.free();await rm(tmp,{recursive:true,force:true});
}

