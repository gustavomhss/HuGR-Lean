// Real pinned OpenCode CLI, genuine Git commands against a controlled generated repository. No inference.
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { mkdir,mkdtemp,readFile,writeFile,rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { isolatedEnvironment,runProcess,copySdkDependencies } from "../../opencode-boundary.mjs";
import { compactWire,sha } from "./codec.mjs";
import { restoreWire } from "./restore.mjs";
const out=path.resolve(process.argv[2]??"");
const binary=process.env.HUGR_OPENCODE_BINARY, deps=process.env.HUGR_SMOKE_DEPS;
assert.ok(process.argv[2]&&binary&&deps,"Evidence directory, binary and SDK required");
await mkdir(out,{recursive:false});
const root=await mkdtemp(path.join(tmpdir(),"hugr-context-wire-"));
const env=isolatedEnvironment(root),cwd=path.join(root,"project"),log=path.join(root,"hook.ndjson");
const calls=8, model="boundary";
const commands=[];
const issued=[], receipts=[], records=[], errors=[];
let active=false, originalPending, sinkCount=0, arrivals=0;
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
let gateway,sink,execution;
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
   assert.equal(req.method,"POST");assert.equal(req.url,"/v1/chat/completions");assert.ok(originalPending);
   const wire=await body(req),n=++sinkCount;
   assert.equal(wire,originalPending.packed);
   const restored=restoreWire(wire);assert.equal(restored,originalPending.raw);
   originalPending.downstreamSHA256=sha(wire);
   await writeFile(path.join(out,n+"-transmitted.json"),wire);
   const parsed=JSON.parse(restored);response(res,n,parsed.stream);
 });
 gateway=await listen(async(req,res)=>{
   const n=++arrivals;assert.ok(!active&&!errors.length&&n<=calls+1,"unexpected overlapping or extra request");active=true;
   try{
     assert.equal(req.method,"POST");assert.equal(req.url,"/v1/chat/completions");
     const raw=await body(req);const request=JSON.parse(raw);assert.equal(request.model,model);
     assert.ok(request.tools?.some(t=>t.function?.name==="bash"));
     const prior=request.messages.filter(m=>m.role==="tool");
     const priorCalls=request.messages.flatMap(m=>m.role==="assistant"?m.tool_calls??[]:[]);
     assert.equal(prior.length,n-1);assert.equal(priorCalls.length,n-1);
     const rows=(await readFile(log,"utf8")).trim().split("\n").map(JSON.parse);
     assert.ok(rows.some(r=>r.kind==="loaded"));
     const after=rows.filter(r=>r.kind==="after");assert.equal(after.length,n-1);
     const eligible=new Map();
     for(let i=0;i<prior.length;i++){
       const a=after[i],c=issued[i],m=prior[i];
       assert.equal(a.id,c.id);assert.equal(m.tool_call_id,c.id);assert.equal(priorCalls[i].id,c.id);
       assert.equal(priorCalls[i].function.name,"bash");assert.deepEqual(JSON.parse(priorCalls[i].function.arguments),JSON.parse(c.function.arguments));
       assert.equal(a.args.command,JSON.parse(c.function.arguments).command);
       assert.equal(a.exit,0);assert.equal(a.truncated,false);assert.equal(a.output,expected[i]);assert.equal(m.content,a.output);
       eligible.set(a.id,a);
     }
     const p=compactWire(raw,eligible);
     if(n<=2)assert.equal(p.status,"passthrough");
     if(n>2)assert.equal(p.status,"reduced","expected nonvacuous cross-call gain");
     if(n===calls+1)assert.equal(JSON.parse(p.body).messages.filter(m=>m.role==="tool").at(-1).content,expected.at(-1),"disjoint control must remain native");
     await writeFile(path.join(out,n+"-original.json"),raw);
     originalPending={raw,packed:p.body};
     const r=await fetch(sink.url+"/chat/completions",{method:"POST",headers:{"content-type":"application/json"},body:p.body,signal:AbortSignal.timeout(5000)});
     assert.equal(r.status,200);assert.equal(originalPending.downstreamSHA256,sha(p.body));
     const result=await r.text();
     records.push({n,toolResults:prior.length,historyHookSnapshots:rows.filter(x=>x.kind==="history"),originalBytes:textSize(raw),transmittedBytes:textSize(p.body),originalSHA256:sha(raw),transmittedSHA256:sha(p.body),downstreamSHA256:originalPending.downstreamSHA256,status:p.status,references:p.references});
     res.writeHead(200,{"content-type":r.headers.get("content-type"),connection:"close"});res.end(result);
   }finally{active=false;originalPending=undefined;}
 });
 const cfg={$schema:"https://opencode.ai/config.json",model:"hugr-mock/boundary",small_model:"hugr-mock/boundary",shell:"/bin/sh",enabled_providers:["hugr-mock"],autoupdate:false,snapshot:false,share:"disabled",permission:{bash:"allow",external_directory:"deny",edit:"deny",question:"deny"},compaction:{auto:false},lsp:false,formatter:false,agent:{title:{disable:true},summary:{disable:true}},provider:{"hugr-mock":{npm:"@ai-sdk/openai-compatible",name:"Owned loopback",options:{baseURL:gateway.url,apiKey:"local-mock-only"},models:{boundary:{name:"Boundary",tool_call:true,limit:{context:128000,output:4096}}}}},plugin:[pathToFileURL(plugin).href]};
 await writeFile(env.OPENCODE_CONFIG,JSON.stringify(cfg));
 const version=await runProcess(binary,["--version"],{cwd,env,timeout:30000});assert.equal(version.code,0);assert.equal(version.stdout.trim(),"1.18.17");
 execution=await runProcess(binary,["run","--format","json","--model","hugr-mock/boundary","--title","Context wire research","HUGR_CONTEXT_WIRE: inspect the eight local Git branch histories and compare their commits."],{cwd,env,timeout:180000});
 assert.equal(execution.code,0,execution.stderr);assert.deepEqual(errors,[]);assert.equal(arrivals,calls+1);assert.equal(sinkCount,calls+1);
 const events=execution.stdout.split("\n").filter(l=>l.startsWith("{")).map(JSON.parse);
 assert.equal(events.filter(e=>e.type==="error").length,0);
 const native=events.filter(e=>e.type==="tool_use"&&e.part?.tool==="bash");
 assert.equal(native.length,calls);
 for(let i=0;i<calls;i++){const p=native[i].part;assert.equal(p.callID,issued[i].id);assert.equal(p.state.status,"completed");assert.equal(p.state.input.command,JSON.parse(issued[i].function.arguments).command);assert.equal(p.state.metadata.exit,0);assert.equal(p.state.metadata.truncated,false);assert.equal(p.state.output,expected[i]);}
 assert.ok(execution.stdout.includes("HUGR_CONTEXT_WIRE_DONE"));
 const before=records.reduce((s,x)=>s+x.originalBytes,0),after=records.reduce((s,x)=>s+x.transmittedBytes,0);
 const report={schema:"context-wire-research-1",hostVersion:version.stdout.trim(),syntheticModel:true,workload:"controlled-git-branch-history",realNativeToolCalls:calls,requests:records,originalBytes:before,transmittedBytes:after,wireByteReductionPercent:100*(1-after/before),newExternalInferenceCalls:0,semanticAcceptance:null,completeTokenReduction:null,productionActivation:false};
 await writeFile(path.join(out,"report.json"),JSON.stringify(report,null,2));console.log(JSON.stringify(report));
} catch(e){await writeFile(path.join(out,"failure.json"),JSON.stringify({message:String(e),errors,arrivals,sinkCount,records},null,2));throw e;}
finally{
 if(execution){await writeFile(path.join(out,"host.stdout"),execution.stdout);await writeFile(path.join(out,"host.stderr"),execution.stderr);}
 try{await writeFile(path.join(out,"hooks.ndjson"),await readFile(log));}catch{}
 if(gateway)await gateway.close();if(sink)await sink.close();await rm(root,{recursive:true,force:true});
}
