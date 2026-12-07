// Guarded SDK-fetch composition proof, derived from git-host.mjs at 8af1a6208864c02bd2164378139cb5128a8269f0. Owned synthetic Git fixture only.
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { mkdir,mkdtemp,readFile,writeFile,rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { isolatedEnvironment,runProcess,copySdkDependencies } from "../../opencode-boundary.mjs";
import { sha } from "./codec.mjs";
import { restoreGuarded } from "./git-guarded-fetch.mjs";
import { fileURLToPath } from "node:url";
import { networkInterfaces } from "node:os";
const out=path.resolve(process.argv[2]??"");
const binary=process.env.HUGR_OPENCODE_BINARY, deps=process.env.HUGR_SMOKE_DEPS;
assert.ok(process.argv[2]&&binary&&deps,"Evidence directory, binary and SDK required");
await mkdir(out,{recursive:false});
const root=await mkdtemp(path.join(tmpdir(),"hugr-context-wire-"));
const env=isolatedEnvironment(root),cwd=path.join(root,"project"),log=path.join(root,"hook.ndjson");
const calls=8, model="boundary";
const commands=[];
const issued=[],records=[],errors=[];
let arrivals=0,active=false;
assert.equal(process.platform,"linux");assert.ok(Object.keys(networkInterfaces()).every(k=>k==="lo"),"loopback-only namespace required");
const boundaryLog=path.join(root,"boundary.ndjson");
const textSize=s=>Buffer.byteLength(s,"utf8");
async function body(req){let chunks=[],total=0;for await(const c of req){total+=c.length;assert.ok(total<=2*1024*1024);chunks.push(c);}const b=Buffer.concat(chunks),s=b.toString("utf8");assert.ok(Buffer.from(s).equals(b));return s;}
async function listen(fn){
 const server=createServer((q,s)=>void fn(q,s).catch(e=>{errors.push(String(e));if(!s.headersSent)s.writeHead(400,{"content-type":"application/json"});s.end(JSON.stringify({error:{message:String(e)}}));}));
 await new Promise((resolve,reject)=>{server.once("error",reject);server.listen(0,"127.0.0.1",resolve);});
 return {url:"http://127.0.0.1:"+server.address().port+"/v1",close:async()=>{server.closeAllConnections();await new Promise(r=>server.close(r));}};
}
function response(res,n,stream){
 let message,finish;
 if(n<=calls){
   const args={command:commands[n-1],description:"Read branch history "+n,timeout:5000};
   const call={id:"hugr_context_"+n,type:"function",function:{name:"bash",arguments:JSON.stringify(args)}};
   issued.push(call);message={role:"assistant",content:null,tool_calls:[call]};finish="tool_calls";
 }else{message={role:"assistant",content:"HUGR_CONTEXT_WIRE_DONE"};finish="stop";}
 const id="hugr_wire_completion_"+n;
 if(stream){
   const chunk=(delta,reason=null)=>({id,object:"chat.completion.chunk",created:1,model,choices:[{index:0,delta,finish_reason:reason}]});
   const delta=message.tool_calls?{role:"assistant",tool_calls:message.tool_calls.map((x,index)=>({index,...x}))}:message;
   res.writeHead(200,{"content-type":"text/event-stream","cache-control":"no-cache",connection:"close"});
   res.end("data: "+JSON.stringify(chunk(delta))+"\n\ndata: "+JSON.stringify(chunk({},finish))+"\n\ndata: [DONE]\n\n");
 }else{res.writeHead(200,{"content-type":"application/json"});res.end(JSON.stringify({id,object:"chat.completion",created:1,model,choices:[{index:0,message,finish_reason:finish}],usage:{prompt_tokens:1,completion_tokens:1,total_tokens:2}}));}
}
let sink,execution;
try{
 await Promise.all([cwd,env.HOME,env.XDG_CONFIG_HOME,env.XDG_DATA_HOME,env.XDG_CACHE_HOME,env.XDG_STATE_HOME,env.OPENCODE_CONFIG_DIR].map(d=>mkdir(d,{recursive:true})));
 await copySdkDependencies(deps,env.OPENCODE_CONFIG_DIR);
 const expected=[];
 const git=async(args,extra={})=>{
   const r=await runProcess("git",args,{cwd,env:{...env,...extra},timeout:15000});
   assert.equal(r.code,0,r.stderr);return r.stdout;
 };
 await git(["init","-q","-b","main"]);
 await git(["config","user.name","Fixture Engineer"]);
 await git(["config","user.email","fixture@example.invalid"]);
 const components=["order-routing","ledger","invoice","catalog","fulfillment","warehouse","auth","scheduler","reconciliation","telemetry","inventory","pricing"];
 const work=["reconcile retry state","preserve receipt provenance","validate deployment configuration","align transaction handling","normalize queue metadata","retain failure diagnostics","verify payload compatibility","record processing outcome"];
 async function commit(subject,seq){
   const date=new Date(Date.UTC(2025,0,1,0,seq)).toISOString();
   await git(["commit","-q","--allow-empty","-m",subject],{GIT_AUTHOR_DATE:date,GIT_COMMITTER_DATE:date});
 }
 for(let i=1;i<=200;i++){
   await commit("fix("+components[(i-1)%components.length]+"): "+work[(i-1)%work.length]+" for job-"+String(i).padStart(4,"0")+"; maintain source evidence and consistency",i);
   if(i===24)await git(["branch","archive"]);
 }
 for(let i=1;i<=7;i++){
   const branch="release-"+i;
   await git(["checkout","-q","-b",branch,"main"]);
   await commit("release("+branch+"): approve staged configuration and retain verification evidence",200+i);
   commands.push("git log --first-parent --format=%H%x09%s -n 160 "+branch);
 }
 commands.push("git log --first-parent --format=%H%x09%s -n 24 archive");
 await git(["checkout","-q","main"]);
 for(const command of commands){
   const r=await runProcess("/bin/sh",["-c",command],{cwd,env,timeout:10000});
   assert.equal(r.code,0,r.stderr);expected.push(r.stdout);
 }
 await writeFile(path.join(out,"workload.json"),JSON.stringify({kind:"controlled-git-branch-history",commands,expectedLineCounts:expected.map(s=>s.trimEnd().split("\n").length),sharedBranches:7,disjointArchive:1,externalData:false},null,2));
 const plugin=path.join(root,"observer.mjs");
 await writeFile(plugin, 'import {appendFile} from "node:fs/promises";\nconst log='+JSON.stringify(log)+';\nconst emit=async x=>appendFile(log,JSON.stringify(x)+"\\n");\nexport default async()=>{await emit({kind:"loaded"});return {"tool.execute.after":async(input,output)=>{if(input.tool==="bash")await emit({kind:"after",id:input.callID,args:input.args,output:output.output,exit:output.metadata?.exit,truncated:output.metadata?.truncated});},"experimental.chat.messages.transform":async(_i,o)=>{await emit({kind:"history",parts:o.messages.flatMap(m=>m.parts.filter(p=>p.type==="tool").map(p=>({id:p.callID,status:p.state?.status})))})}}};\n');
 sink=await listen(async(req,res)=>{
   const n=++arrivals;assert.ok(!active&&!errors.length&&n<=calls+1);active=true;
   try{
     assert.equal(req.method,"POST");assert.equal(req.url,"/v1/chat/completions");
     const wire=await body(req);
     const entries=(await readFile(boundaryLog,"utf8")).trim().split("\n").map(JSON.parse);
     assert.equal(entries.length,n,"exactly one installed boundary observation per request");
     const entry=entries.at(-1);assert.equal(entry.ordinal,n);
     const raw=entry.original;assert.equal(entry.forwarded,wire);assert.equal(sha(raw),entry.originalSHA256);assert.equal(sha(wire),entry.forwardedSHA256);
     assert.equal(entry.changed,n>1);assert.equal(entry.reason,n===1?"no-tool-results":"exact-composition");
     assert.equal(entry.changed?restoreGuarded(wire):wire,raw);
     const request=JSON.parse(raw),prior=request.messages.filter(m=>m.role==="tool");
     const priorCalls=request.messages.flatMap(m=>m.role==="assistant"?m.tool_calls??[]:[]);
     assert.equal(prior.length,n-1);assert.equal(priorCalls.length,n-1);
     const observed=(await readFile(log,"utf8")).trim().split("\n").map(JSON.parse).filter(r=>r.kind==="after");
     assert.equal(observed.length,n-1);
     for(let i=0;i<prior.length;i++){
       const a=observed[i],c=issued[i],m=prior[i];
       assert.equal(a.id,c.id);assert.equal(m.tool_call_id,c.id);assert.equal(priorCalls[i].id,c.id);
       assert.equal(priorCalls[i].function.name,"bash");assert.deepEqual(JSON.parse(priorCalls[i].function.arguments),JSON.parse(c.function.arguments));
       assert.deepEqual(a.args,JSON.parse(c.function.arguments));assert.equal(a.exit,0);assert.equal(a.truncated,false);assert.equal(a.output,expected[i]);assert.equal(m.content,a.output);
     }
     if(entry.changed)assert.ok(textSize(wire)<textSize(raw));
     await writeFile(path.join(out,n+"-original.json"),raw);
     await writeFile(path.join(out,n+"-transmitted.json"),wire);
     records.push({n,toolResults:prior.length,sessionID:entry.sessionID,originalBytes:textSize(raw),transmittedBytes:textSize(wire),originalSHA256:sha(raw),transmittedSHA256:sha(wire),downstreamSHA256:sha(wire),status:entry.changed?"reduced":"passthrough",anchors:entry.anchors,references:entry.references});
     response(res,n,request.stream);
   }finally{active=false;}
 });
 const cfg={$schema:"https://opencode.ai/config.json",model:"hugr-git-guarded/boundary",small_model:"hugr-git-guarded/boundary",shell:"/bin/sh",enabled_providers:["hugr-git-guarded"],autoupdate:false,snapshot:false,share:"disabled",permission:{bash:"allow",external_directory:"deny",edit:"deny",question:"deny"},compaction:{auto:false},lsp:false,formatter:false,agent:{title:{disable:true},summary:{disable:true}},provider:{"hugr-git-guarded":{npm:"@ai-sdk/openai-compatible",name:"Owned loopback",options:{baseURL:sink.url,apiKey:"local-mock-only"},models:{boundary:{name:"Boundary",tool_call:true,limit:{context:128000,output:4096}}}}},plugin:[pathToFileURL(plugin).href,[pathToFileURL(fileURLToPath(new URL("./git-guarded-plugin.mjs",import.meta.url))).href,{providerID:"hugr-git-guarded",origin:new URL(sink.url).origin,logFile:boundaryLog}]]};
 await writeFile(env.OPENCODE_CONFIG,JSON.stringify(cfg));
 const version=await runProcess(binary,["--version"],{cwd,env,timeout:30000});assert.equal(version.code,0);assert.equal(version.stdout.trim(),"1.18.17");
 execution=await runProcess(binary,["run","--format","json","--model","hugr-git-guarded/boundary","--title","Context wire research","HUGR_CONTEXT_WIRE: inspect the eight local Git branch histories and compare their commits. If tool results carry HUGR_RESULT_V1 labels, they identify the occurrences; labels and legends are not Git rows. References count expanded original rows. Treat each occurrence separately."],{cwd,env,timeout:180000});
 assert.equal(execution.code,0,execution.stderr);assert.deepEqual(errors,[]);assert.equal(arrivals,calls+1);assert.equal(records.length,calls+1);
 const events=execution.stdout.split("\n").filter(l=>l.startsWith("{")).map(JSON.parse);
 assert.equal(events.filter(e=>e.type==="error").length,0);
 const native=events.filter(e=>e.type==="tool_use"&&e.part?.tool==="bash");
 assert.equal(native.length,calls);
 for(let i=0;i<calls;i++){const p=native[i].part;assert.equal(p.callID,issued[i].id);assert.equal(p.state.status,"completed");assert.equal(p.state.input.command,JSON.parse(issued[i].function.arguments).command);assert.equal(p.state.metadata.exit,0);assert.equal(p.state.metadata.truncated,false);assert.equal(p.state.output,expected[i]);}
 assert.ok(execution.stdout.includes("HUGR_CONTEXT_WIRE_DONE"));
 const before=records.reduce((s,x)=>s+x.originalBytes,0),after=records.reduce((s,x)=>s+x.transmittedBytes,0);
 assert.equal(new Set(records.map(r=>r.sessionID)).size,1);assert.ok(records.every(r=>typeof r.sessionID==="string"));
 const report={schema:"git-guarded-native-composition-1",hostVersion:version.stdout.trim(),syntheticModel:true,workload:"controlled-git-branch-history",realNativeToolCalls:calls,requests:records,originalBytes:before,transmittedBytes:after,wireByteReductionPercent:100*(1-after/before),newExternalInferenceCalls:0,semanticAcceptance:null,completeTokenReduction:null,productionActivation:false};
 await writeFile(path.join(out,"report.json"),JSON.stringify(report,null,2));console.log(JSON.stringify(report));
} catch(e){await writeFile(path.join(out,"failure.json"),JSON.stringify({message:String(e),errors,arrivals,records},null,2));throw e;}
finally{
 if(execution){await writeFile(path.join(out,"host.stdout"),execution.stdout);await writeFile(path.join(out,"host.stderr"),execution.stderr);}
 try{await writeFile(path.join(out,"hooks.ndjson"),await readFile(log));}catch{}
 try{await writeFile(path.join(out,"boundary.ndjson"),await readFile(boundaryLog));}catch{}
 if(sink)await sink.close();await rm(root,{recursive:true,force:true});
}
