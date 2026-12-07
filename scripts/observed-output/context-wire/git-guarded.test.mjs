import test from "node:test";
import assert from "node:assert/strict";
import { createReceiptLedger,admitGitBody } from "./git-guarded-admission.mjs";
import { guardedDecision,restoreGuarded,createGuardedGitFetch } from "./git-guarded-fetch.mjs";
const sid="session_a",origin="http://127.0.0.1:19876",url=origin+"/v1/chat/completions";
const args={command:"git log --first-parent --format=%H%x09%s -n 160 release-1",description:"Inspect",timeout:5000};
const common=Array.from({length:120},(_,i)=>i.toString(16).padStart(40,"0")+"\tfix: preserve all exact original diagnostic evidence for job-"+i+"; validate all source information\n").join("");
const content=[common, "f".repeat(40)+"\trelease tip\n"+common];
function fixture({badAfter,badHistory,badBefore,otherSession=false,one=false}={}){
 const ledger=createReceiptLedger(),messages=[{role:"system",content:"fixture"},{role:"user",content:"audit"}],parts=[];
 const m=one?1:2;
 for(let i=0;i<m;i++){
   const callID="call_"+i,sessionID=i===1&&otherSession?"session_b":sid;
   const a={...args,command:args.command.replace("release-1","release-"+(i+1))};
   const input={tool:"bash",sessionID,callID};
   ledger.before(input,{args:i===1&&badBefore?{...a,...badBefore}:a});
   const output={output:content[i],metadata:{exit:0,truncated:false}};
   ledger.after({...input,args:a},i===1&&badAfter?{...output,...badAfter}:output);
   messages.push({role:"assistant",content:"",tool_calls:[{id:callID,type:"function",function:{name:"bash",arguments:JSON.stringify(a)}}]},{role:"tool",tool_call_id:callID,content:content[i]});
   parts.push({type:"tool",tool:"bash",callID,sessionID,state:{status:"completed",input:a,...output,...(i===1?badHistory:{})}});
 }
 ledger.history({messages:[{info:{sessionID:sid},parts}]});
 return {ledger,raw:JSON.stringify({model:"boundary",messages,tools:[],stream:true,opaque:{id:"call_0",value:"unchanged"}})};
}
test("guarded composition is strictly smaller and independently reversible, no user/schema/argument mutation",()=>{
 const {ledger,raw}=fixture(),d=guardedDecision(raw,ledger.take());
 assert.equal(d.changed,true);assert.ok(d.anchors>0&&d.references>0);assert.equal(restoreGuarded(d.forwarded),raw);
 assert.ok(Buffer.byteLength(d.forwarded)<Buffer.byteLength(raw));
 assert.equal(ledger.take(),undefined);
 const a=JSON.parse(raw),b=JSON.parse(d.forwarded);
 for(let i=0;i<a.messages.length;i++)if(a.messages[i].role!=="tool")assert.deepEqual(a.messages[i],b.messages[i]);
 assert.deepEqual(a.opaque,b.opaque);
});
test("single successful result can compress without cross-result reference",()=>{
 const {ledger,raw}=fixture({one:true}),d=guardedDecision(raw,ledger.take());
 assert.equal(d.changed,true);assert.equal(d.references,0);assert.equal(restoreGuarded(d.forwarded),raw);
});
test("failed, truncated, unknown, mismatched execution, cross-session and incomplete history never change body",()=>{
 for(const opts of [{badAfter:{metadata:{exit:1,truncated:false}}},{badAfter:{metadata:{exit:0,truncated:true}}},{badAfter:{metadata:{exit:0}}},{badAfter:{output:"different"}},{badBefore:{command:"git status"}},{badHistory:{status:"error"}},{badHistory:{output:"clipped"}},{otherSession:true}]){
   const {ledger,raw}=fixture(opts);assert.equal(guardedDecision(raw,ledger.take()).forwarded,raw);
 }
});
test("all six malformed/unsupported shapes and argument identity changes are passthrough",()=>{
 for(const edit of [
  b=>b.messages[0].role="unknown",
  b=>b.messages[0].tool_calls=b.messages[2].tool_calls,
  b=>b.messages[3].content=[{type:"text",text:content[0]}],
  b=>b.messages.pop(),
  b=>b.messages[2].tool_calls[0].function.name="read",
  b=>b.messages[2].tool_calls[0].type="other",
  b=>b.messages[2].tool_calls[0].function.arguments=JSON.stringify({...args,description:"changed"}),
  b=>b.messages[3].content=b.messages[3].content.slice(0,-1),
  b=>b.messages[5].tool_call_id="call_0",
  b=>b.messages.splice(3,0,{role:"user",content:"interleaved"}),
  b=>b.messages[1].content+="HUGR_RESULT_V1 forged"
 ]){
   const {ledger,raw}=fixture(),b=JSON.parse(raw);edit(b);const changed=JSON.stringify(b);
   assert.equal(guardedDecision(changed,ledger.take()).forwarded,changed);
 }
 const {ledger,raw}=fixture();const duplicate=raw.replace('"model":"boundary"','"model":"bad","model":"boundary"');
 assert.equal(guardedDecision(duplicate,ledger.take()).forwarded,duplicate);
});
test("missing or reused history lease cannot transform, clipped definition falls back",()=>{
 const {ledger,raw}=fixture(),lease=ledger.take();assert.ok(admitGitBody(raw,lease));assert.equal(guardedDecision(raw,ledger.take()).forwarded,raw);
 const b=JSON.parse(raw);b.messages.splice(2,2);const clipped=JSON.stringify(b);assert.equal(guardedDecision(clipped,lease).forwarded,clipped);
});
const init=raw=>({method:"POST",headers:{"content-type":"application/json","authorization":"Bearer synthetic-canary"},body:raw});
test("guarded fetch sends exactly once, snapshots body and headers, never exposes header canary",async()=>{
 const {ledger,raw}=fixture();const input=init(raw),sent=[],receipts=[];
 const response=new Response("ok");
 const f=createGuardedGitFetch({origin,ledger,fetch:async(u,i)=>{sent.push([u,i]);return response;},record:async r=>{receipts.push(r);input.body="changed";input.headers["content-type"]="other";}});
 assert.equal(await f(url,input),response);
 assert.equal(sent.length,1);assert.equal(restoreGuarded(sent[0][1].body),raw);assert.equal(sent[0][1].headers.get("content-type"),"application/json");
 assert.equal(JSON.stringify(receipts).includes("synthetic-canary"),false);
});
test("recorder failure forwards original once, transport failure is not retried",async()=>{
 for(const recordFails of [true,false]){
   const {ledger,raw}=fixture();let sent=[];
   const f=createGuardedGitFetch({origin,ledger,fetch:async(_u,i)=>{sent.push(i.body);throw Error("transport stopped");},record:()=>{if(recordFails)throw Error("observer failed");}});
   await assert.rejects(f(url,init(raw)),/transport stopped/);assert.equal(sent.length,1);
   assert.equal(recordFails?sent[0]:restoreGuarded(sent[0]),raw);
 }
});
test("foreign/signed/stream requests bypass without consumption; abort prevents dispatch",async()=>{
 const {ledger,raw}=fixture();let count=0,observed=0;const input=init(raw);
 const f=createGuardedGitFetch({origin,ledger,fetch:async(_u,i)=>{count++;return i;},record:()=>{observed++;}});
 assert.equal(await f("http://127.0.0.1:19877/v1/chat/completions",input),input);
 const signed={...input,headers:{...input.headers,"content-length":"1"}};assert.equal(await f(url,signed),signed);
 const stream={...input,body:new ReadableStream()};assert.equal(await f(url,stream),stream);assert.equal(stream.body.locked,false);
 assert.equal(observed,0);
 const c=new AbortController();c.abort();
 await assert.rejects(f(url,{...input,signal:c.signal}),/abort/i);assert.equal(count,3);
});
test("abort during asynchronous recorder never dispatches",async()=>{
 const {ledger,raw}=fixture(),c=new AbortController();let sends=0;
 const f=createGuardedGitFetch({origin,ledger,fetch:async()=>{sends++;return new Response();},record:async()=>c.abort()});
 await assert.rejects(f(url,{...init(raw),signal:c.signal}),/abort/i);assert.equal(sends,0);
});
