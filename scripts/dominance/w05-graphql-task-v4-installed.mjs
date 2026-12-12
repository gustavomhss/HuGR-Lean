// V4 research preparation: sixteen actual literal POST captures, eight installed
// recalls. No model invocation or broad native rerun. Terminal/process helpers
// derive from this MIT repository's post-native.mjs at bca809927f8465e9e9bee9d438072df8ce1299d6.
import assert from "node:assert/strict";
import {execFile,execFileSync} from "node:child_process";
import {promisify} from "node:util";
import {createServer} from "node:https";
import {readFileSync,writeFileSync,mkdirSync,readdirSync,realpathSync,statSync,readlinkSync,existsSync,copyFileSync} from "node:fs";
import {mkdtemp,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join,resolve,relative} from "node:path";
import {once} from "node:events";
import {interactiveDockerTerminal} from "../../tests/docker-terminal-helper.ts";
import {loadPostInput} from "./w05-graphql-post-input.mjs";
import {preparePostInstallations,assertPostInstallations} from "./w05-graphql-post-install.mjs";
import {loadTaskV4Inputs,sha,exact} from "./w05-graphql-task-v4-input.mjs";

const args=process.argv.slice(2);assert.equal(args.length,5);
const [numericRoot,packageBaseRepo,baselineRepo,deps,out]=args.map(x=>resolve(x));
const candidate=process.env.GITHUB_SHA??"";assert.match(candidate,/^[a-f0-9]{40}$/u);
assert.equal(execFileSync("git",["rev-parse","HEAD"],{encoding:"utf8"}).trim(),candidate);
assert.ok(!existsSync(out)||readdirSync(out).length===0,"preserve previous preparation output");mkdirSync(out,{recursive:true});
const dump=(path,value)=>writeFileSync(path,JSON.stringify(value,null,2)+"\n");
const exec=promisify(execFile),errors=[],archive=[],requestReceipts=[],sourceHashes={};
const report={schema:"hugr-lean/w05-task-v4-installed/1",candidate,disposition:"HOLD_V4_INSTALLED_PREPARATION",errors,archive,requestReceipts,sourceHashes,
 modelCalls:0,providerAuthorized:false,utilityQualified:false,latencyQualified:false,productionQualified:false,historicalNativeMatrixRerun:false,historicalCohortsRerun:false};
let inputs,server,tmp,active=null,origin,work,lanes;
const records=lane=>{const path=join(lane.env.HOME,".cache","hugr-lean","raw");return existsSync(path)?readdirSync(path).filter(n=>/^[a-f0-9]{32}\.json$/u.test(n)).sort():[];};
async function cli(lane,args){
 const result=await exec(process.execPath,[lane.cli,...args],{cwd:work,env:lane.env,encoding:"buffer",timeout:20000,maxBuffer:8*1024*1024});
 assert.equal(result.stderr.length,0);return result.stdout;
}
async function terminal(lane,commands){
 const result=await exec("python3",["-c",interactiveDockerTerminal,"/bin/bash",work,JSON.stringify(commands)],
  {cwd:work,env:lane.env,encoding:"utf8",timeout:90000,maxBuffer:8*1024*1024});
 assert.equal(result.stderr,"");const parsed=JSON.parse(result.stdout);assert.equal(parsed.results.length,commands.length);return parsed.results;
}
function identity(pid){
 const text=readFileSync("/proc/"+pid+"/stat","utf8"),fields=text.slice(text.lastIndexOf(")")+2).trim().split(/\s+/u);
 return {pid,ppid:Number(fields[1]),pgid:Number(fields[2]),session:Number(fields[3]),start:fields[19]};
}
function observeProcess(a){
 const executable=realpathSync("/usr/bin/curl"),matches=[];
 for(const pid of readdirSync("/proc").filter(x=>/^[0-9]+$/u.test(x))){
  try{
   if(realpathSync("/proc/"+pid+"/exe")!==executable)continue;
   const argv=readFileSync("/proc/"+pid+"/cmdline","utf8").split("\0");argv.pop();
   if(argv.at(-1)!==a.url||realpathSync("/proc/"+pid+"/cwd")!==work)continue;
   assert.deepEqual(argv,a.argv);
   const selected=Object.create(null),wanted=["HOME","CURL_CA_BUNDLE","LANG","LC_ALL","TZ","NO_PROXY","no_proxy","HUGR_LEAN_PROBE_SENTINEL"];
   for(const value of readFileSync("/proc/"+pid+"/environ","utf8").split("\0")){
    const split=value.indexOf("="),key=value.slice(0,split);if(wanted.includes(key))selected[key]=value.slice(split+1);
   }
   assert.deepEqual(Object.keys(selected).sort(),wanted.sort());for(const key of wanted)assert.equal(selected[key],a.lane.env[key]);
   const descriptors=[0,1,2].map(n=>{const path="/proc/"+pid+"/fd/"+n,s=statSync(path);
    return {device:String(s.dev),inode:String(s.ino),kind:s.isCharacterDevice()?"character":"other",tty:/^\/dev\/pts\/[0-9]+$/u.test(readlinkSync(path))};});
   assert.ok(descriptors.every(d=>d.tty));
   const native=identity(Number(pid)),parent=identity(native.ppid);let wrapper=null;
   if(realpathSync("/proc/"+parent.pid+"/exe")===realpathSync("/usr/bin/ruby")){
    wrapper=identity(parent.ppid);assert.equal(realpathSync("/proc/"+wrapper.pid+"/exe"),realpathSync(process.execPath));
    const command=readFileSync("/proc/"+wrapper.pid+"/cmdline","utf8").split("\0");command.pop();
    assert.equal(command[1],join(a.lane.pkg,"dist/cli/global-run.js"));assert.deepEqual(command.slice(-(argv.length-1)),argv.slice(1));
    assert.equal(wrapper.pgid,native.pgid);assert.equal(parent.pgid,native.pgid);assert.equal(wrapper.pid,wrapper.pgid);
    assert.equal(wrapper.session,native.session);assert.equal(realpathSync("/proc/"+wrapper.pid+"/cwd"),work);
   }
   assert.equal(wrapper!==null,a.lane.label==="candidate");
   matches.push({exe:executable,argv,argvSha256:sha(JSON.stringify(argv)),cwdMatched:true,selectedEnvironmentMatched:true,descriptors,nativeIdentity:native,wrapperIdentity:wrapper});
  }catch(error){if(["ENOENT","ESRCH","EACCES","EPERM"].includes(error.code))continue;throw error;}
 }
 assert.equal(matches.length,1,"one observed native curl per request");return matches[0];
}
async function gone(record){
 if(!record)return;const until=Date.now()+2500;
 for(;;){try{if(identity(record.pid).start!==record.start)return;}catch(error){if(["ENOENT","ESRCH"].includes(error.code))return;throw error;}
  assert.ok(Date.now()<until,"observed process did not exit");await new Promise(r=>setTimeout(r,15));}
}
try{
 for(const name of readdirSync("scripts/dominance").filter(name=>/^w05-graphql-task-v4-[a-z-]+\.mjs$/u.test(name)).sort()){
  const path="scripts/dominance/"+name,bytes=readFileSync(path);
  assert.deepEqual(bytes,execFileSync("git",["show","HEAD:"+path]),"source must be frozen before native preparation");sourceHashes[path]=sha(bytes);
 }
 for(const stem of ["projection","overlay","input","install"]){
  const path="scripts/dominance/w05-graphql-post-"+stem+".mjs",bytes=readFileSync(path);
  assert.deepEqual(bytes,execFileSync("git",["show","bca809927f8465e9e9bee9d438072df8ce1299d6:"+path]),"qualified POST source changed");sourceHashes[path]=sha(bytes);
 }
 const prior=loadPostInput(numericRoot);inputs=loadTaskV4Inputs(deps);assert.equal(inputs.query,prior.manifest.query);
 report.oracle=inputs.oracle;report.numericInputEvidence=prior.inputEvidence;
 for(const dir of ["sources","bodies","views/baseline","views/candidate","recalls","raw-records","requests","input"])mkdirSync(join(out,dir),{recursive:true});
 copyFileSync(join(numericRoot,"native/report.json"),join(out,"input/numeric-native.json"));
 copyFileSync(join(numericRoot,"qualification.json"),join(out,"input/numeric-qualification.json"));
 const requestBody=JSON.stringify({query:inputs.query});report.requestBodySha256=sha(requestBody);report.querySha256=sha(inputs.query);
 tmp=await mkdtemp(join(tmpdir(),"lean-task-v4-"));work=join(tmp,"work");mkdirSync(work);
 const key=join(tmp,"fixture.key"),cert=join(tmp,"fixture.crt"),fixtureRoot=join(tmp,"installations");
 execFileSync("openssl",["req","-x509","-newkey","rsa:2048","-nodes","-keyout",key,"-out",cert,"-days","1","-subj","/CN=127.0.0.1","-addext","subjectAltName=IP:127.0.0.1"],{stdio:"ignore",timeout:15000});
 const prepared=preparePostInstallations({packageBaseRepo,baselineRepo,fixtureRoot,numericNative:prior.native,certificatePath:cert});
 lanes={baseline:prepared.baselineLane,candidate:prepared.candidateLane};report.installationProof=prepared.proof;
 assert.equal(prepared.proof.installedInventories.baselineDigest,"d84833748bc7411b825daa1d2f9d3d055e2df0a04d1cdc1082a5ad8dcf9c71e3");
 assert.equal(prepared.proof.installedInventories.candidateDigest,"96d7abf6367fd1824de95be42462bbe0931999807d69be638e4d1d09b2c64a45");
 report.recoveryInstallation={installer:"scripts/dominance/w05-graphql-post-install.mjs",evaluatedPostCandidate:"bca809927f8465e9e9bee9d438072df8ce1299d6",
  packageBaseCommit:"ff7cb68c7c93f34333799517f0421d96b6913ece",baselineCommit:"2a0d1b6648cd1f349827177f2febccacbfe6e104",
  numericNativeReportPath:"input/numeric-native.json",numericNativeReportSha256:sha(readFileSync(join(out,"input/numeric-native.json"))),
  lanes:Object.fromEntries(Object.entries(lanes).map(([name,lane])=>[name,{packageRelative:relative(fixtureRoot,lane.pkg),cliRelative:relative(fixtureRoot,lane.cli)}])),
  installedRawSha256:prepared.proof.installedRawSha256,installedCliSha256:sha(readFileSync(lanes.candidate.cli)),
  restore:{directory:"HOME/.cache/hugr-lean/raw",directoryMode:"0700",fileMode:"0600",unchangedRecordBytes:true,rejectExpired:true},
  command:["<node>","<candidate.cli>","recall","<slot.recallId>"],
  childEnvironment:{recipe:"Use only the newly prepared candidate lane environment plus its required PATH; never inherit provider credentials.",
   allowedKeys:["PATH","HOME","XDG_CONFIG_HOME","CURL_CA_BUNDLE","LANG","LC_ALL","TZ","NO_PROXY","no_proxy","HUGR_LEAN_PROBE_SENTINEL"]}};
 for(const lane of Object.values(lanes)){
  assert.equal(exact(await cli(lane,["on"])),"on\n");const [route]=await terminal(lane,["command -v curl"]);
  assert.equal(route.status,0);assert.equal(route.output.trim(),join(lane.env.XDG_CONFIG_HOME,"hugr-lean/global/bin/curl"));assert.equal(records(lane).length,0);
 }
 server=createServer({key:readFileSync(key),cert:readFileSync(cert)},async(req,res)=>{
  const a=active;
  try{
   assert.ok(a);assert.equal(req.method,"POST");assert.equal(req.url,"/v4/"+a.c.id);assert.equal(req.headers["content-type"],"application/json");
   assert.equal(req.headers.authorization,undefined);assert.equal(req.headers["transfer-encoding"],undefined);
   const chunks=[];let size=0;for await(const bytes of req){size+=bytes.length;assert.ok(size<=32768);chunks.push(bytes);}
   const bytes=Buffer.concat(chunks);assert.ok(bytes.equals(Buffer.from(requestBody)));assert.equal(req.headers["content-length"],String(bytes.length));
   const actual=inputs.g.graphqlSync({schema:a.c.schema,source:JSON.parse(exact(bytes)).query});assert.equal(actual.errors,undefined);
   const response=Buffer.from(JSON.stringify(actual,null,a.c.layout==="pretty"?2:0)+"\n");assert.ok(response.equals(a.c.bytes));
   const index=requestReceipts.length,bodyPath="requests/"+index+".request.bin";writeFileSync(join(out,bodyPath),bytes);
   requestReceipts.push({index,caseId:a.c.id,lane:a.lane.label,ok:true,method:req.method,target:req.url,contentType:req.headers["content-type"],
    bodyPath,bodySha256:sha(bytes),bodyBytes:bytes.length,sourceSha256:sha(response),querySha256:sha(inputs.query),...observeProcess(a)});
   res.writeHead(200,{"Content-Type":"application/json; charset=utf-8","Content-Length":response.length,"Connection":"close"});res.end(response);
  }catch(error){errors.push({stage:"server",caseId:a?.c.id,error:String(error)});if(!res.headersSent)res.writeHead(500);res.end();}
 });
 server.listen(0,"127.0.0.1");await once(server,"listening");origin="https://127.0.0.1:"+server.address().port;
 for(const c of inputs.cases){
  const row={index:c.index,caseId:c.id,domain:c.domain,layout:c.layout,sourcePath:"sources/"+c.index+".bin",bodyPath:"bodies/"+c.index+".txt",
   sourceSha256:c.sourceSha256,sourceBytes:c.sourceBytes,nativeTokens:c.nativeTokens,bodySha256:c.bodySha256,bodyTokens:c.bodyTokens,
   sourceOracle:c.sourceOracle,displayOracle:c.displayOracle,baseline:null,candidate:null};archive.push(row);
  writeFileSync(join(out,row.sourcePath),c.bytes);writeFileSync(join(out,row.bodyPath),c.body);
  const order=c.index%2===0?["baseline","candidate"]:["candidate","baseline"];
  for(const name of order){
   const lane=lanes[name],before=records(lane),url=origin+"/v4/"+c.id,start=requestReceipts.length;
   writeFileSync(join(work,"url.txt"),url+"\n");writeFileSync(join(work,"body.bin"),requestBody);
   const argv=["curl","-q","-fsS","--request","POST","--header","Content-Type: application/json","--data-raw",requestBody,url];
   active={lane,c,url,argv};let result;
   try{[result]=await terminal(lane,[`IFS= read -r fixture_url < url.txt; IFS= read -r -d '' fixture_body < body.bin; curl -q -fsS --request POST --header 'Content-Type: application/json' --data-raw "$fixture_body" "$fixture_url"`]);}
   finally{active=null;}
   assert.equal(requestReceipts.length,start+1);const receipt=requestReceipts[start];assert.equal(receipt.caseId,c.id);assert.equal(receipt.lane,name);
   await gone(receipt.nativeIdentity);await gone(receipt.wrapperIdentity);assert.equal(result.status,0);
   const view=Buffer.from(result.output),viewPath="views/"+name+"/"+c.index+".txt",outputPath="requests/"+start+".stdout.bin",stderrPath="requests/"+start+".stderr.bin";
   writeFileSync(join(out,viewPath),view);writeFileSync(join(out,outputPath),view);writeFileSync(join(out,stderrPath),Buffer.alloc(0));
   Object.assign(receipt,{status:result.status,outputPath,outputSha256:sha(view),outputBytes:view.length,stderrPath,stderrSha256:sha(Buffer.alloc(0)),stderrBytes:0,childrenExited:true});
   const visible={requestIndex:start,viewPath,viewSha256:sha(view),viewBytes:view.length,effectiveTokens:inputs.tokens(result.output),accepted:name==="candidate"};row[name]=visible;
   if(name==="baseline"){assert.ok(view.equals(c.bytes));assert.deepEqual(records(lane),before);}
   else{
    const prefix=c.body+"# original "+c.sourceBytes+" bytes SHA-256 "+c.sourceSha256+"\n[full output: hugr-lean recall ";
    assert.ok(result.output.startsWith(prefix));const match=/^([a-f0-9]{32})\]\n$/u.exec(result.output.slice(prefix.length));assert.ok(match);const recallId=match[1];
    const recalled=await cli(lane,["recall",recallId]);assert.ok(recalled.equals(c.bytes));
    const record=readFileSync(join(lane.env.HOME,".cache/hugr-lean/raw",recallId+".json")),parsed=JSON.parse(exact(record));
    assert.equal(parsed.format,"hugr-lean/raw/2");assert.equal(parsed.id,recallId);assert.equal(parsed.text,c.source);
    assert.equal(parsed.expiresAt-parsed.createdAt,7*24*60*60*1000);assert.ok(parsed.expiresAt>Date.now());
    const after=records(lane);assert.deepEqual(after,[...before,recallId+".json"].sort());
    const recallPath="recalls/"+c.index+".bin",rawRecordPath="raw-records/"+recallId+".json";
    writeFileSync(join(out,recallPath),recalled);writeFileSync(join(out,rawRecordPath),record);
    Object.assign(visible,{recallId,recallPath,recalledSha256:sha(recalled),recalledBytes:recalled.length,rawRecordPath,rawRecordSha256:sha(record),
     rawRecordCreatedAt:parsed.createdAt,rawRecordExpiresAt:parsed.expiresAt,footerSha256:sha(result.output.slice(c.body.length)),installedRecallExact:true});
   }
  }
  assert.equal(requestReceipts[row.baseline.requestIndex].argvSha256,requestReceipts[row.candidate.requestIndex].argvSha256);
 }
 assert.equal(requestReceipts.length,16);assert.equal(records(lanes.baseline).length,0);assert.equal(records(lanes.candidate).length,8);
 assert.equal(new Set(archive.map(r=>r.candidate.recallId)).size,8);
 for(const row of archive){
  const path=join(lanes.candidate.env.HOME,".cache/hugr-lean/raw",row.candidate.recallId+".json"),stat=statSync(path);
  assert.equal(stat.mode&0o777,0o600);assert.equal(stat.nlink,1);assert.equal(stat.uid,process.getuid());
  assert.equal(sha(readFileSync(path)),row.candidate.rawRecordSha256,"later publication changed an earlier preserved record");
 }
 report.cohorts=["compact","pretty"].map(layout=>{
  const rows=archive.filter(r=>r.layout===layout),before=rows.reduce((n,r)=>n+r.nativeTokens,0),after=rows.reduce((n,r)=>n+r.candidate.effectiveTokens,0);
  assert.equal(rows.length,4);return {layout,count:4,before,after,integer70Budget:Math.floor(before*3/10),reductionPct:100*(1-after/before),floorPassed:after*10<=before*3};
 });
 for(const lane of Object.values(lanes))assert.equal(exact(await cli(lane,["off"])),"off\n");
 report.finalInstallationAudit=assertPostInstallations(lanes.baseline,lanes.candidate,prepared.proof);
 assert.deepEqual(errors,[]);assert.ok(report.cohorts.every(r=>r.floorPassed),"new V4 cohorts must independently meet70percent");
 report.captures=16;report.installedRecalls=8;report.disposition="V4_INSTALLED_VIEWS_AND_RECOVERY_PREPARED";
 dump(join(out,"manifest.json"),{schema:"hugr-lean/w05-task-v4-installed-manifest/1",candidate,query:inputs.query,querySha256:sha(inputs.query),cases:archive});
 report.manifestSha256=sha(readFileSync(join(out,"manifest.json")));
}catch(error){errors.push({stage:"fatal",error:String(error),stack:String(error?.stack??"").split("\n").slice(0,8)});process.exitCode=1;}
finally{
 if(server){server.closeAllConnections();await new Promise(r=>server.close(r));}
 inputs?.close();if(tmp)await rm(tmp,{recursive:true,force:true});
 dump(join(out,"report.json"),report);console.log("TASK_V4_INSTALLED "+JSON.stringify({disposition:report.disposition,cases:archive.length,requests:requestReceipts.length,errors,cohorts:report.cohorts,modelCalls:0}));
}
