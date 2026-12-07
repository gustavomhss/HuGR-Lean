// Freeze all matched replay bodies and deterministic ground truth before inference.
import assert from "node:assert/strict";
import { readFile,writeFile,mkdir } from "node:fs/promises";
import path from "node:path";
import { sha } from "./codec.mjs";
import { restoreWire } from "./restore.mjs";
export const MODEL="nvidia/nemotron-3-ultra-550b-a55b:free";
export const QUESTION="Use only the completed Git tool results above, not assumptions from commands. Return one JSON array, in tool-result occurrence order. For every result return an object with exactly: id (tool_call_id), first (full SHA of first log row), last (full SHA of last log row), job0120 (full SHA of the row whose subject contains job-0120, or null if absent). Each result is distinct even if its contents overlap. If no tool results exist, return []. The tool-result strings may contain exact same-request references; interpret their contents, not their notation. Do not call tools or add prose.";
const fields=["id","first","last","job0120"];
export function expected(body) {
 return body.messages.filter(m=>m.role==="tool").map(m=>{
   assert.equal(typeof m.content,"string");
   const rows=m.content.trimEnd().split("\n").map(l=>{const match=/^([0-9a-f]{40})\t(.+)$/.exec(l);assert.ok(match,"invalid Git row");return {hash:match[1],subject:match[2]};});
   const wanted=rows.filter(r=>/\bjob-0120\b/.test(r.subject));assert.ok(wanted.length<=1);
   return {id:m.tool_call_id,first:rows[0].hash,last:rows.at(-1).hash,job0120:wanted[0]?.hash??null};
 });
}
export function request(body){
 const messages=structuredClone(body.messages);
 messages.push({role:"user",content:QUESTION});
 return {model:MODEL,messages,tools:body.tools,tool_choice:"none",temperature:0,max_tokens:2048,reasoning:{enabled:false},provider:{only:["nvidia"],allow_fallbacks:false},usage:{include:true},stream:false};
}
export function grade(content,truth){
 let parsed,format=false;
 try{parsed=JSON.parse(content);format=true;}catch{try{const m=/^\s*```(?:json)?\s*([\s\S]*?)```\s*$/.exec(content);if(m)parsed=JSON.parse(m[1]);}catch{}}
 const array=Array.isArray(parsed), countCorrect=array&&parsed.length===truth.length;
 let checks=[];
 for(let i=0;i<truth.length;i++)for(const key of fields){
   const v=array?parsed[i]:undefined;
   checks.push({index:i,field:key,passed:!!v&&Object.hasOwn(v,key)&&v[key]===truth[i][key]});
 }
 const exactKeys=array&&parsed.every(v=>v&&typeof v==="object"&&!Array.isArray(v)&&Object.keys(v).sort().join(",")===fields.slice().sort().join(","));
 return {format,correctCount:countCorrect,exactKeys,checks,correct:checks.filter(c=>c.passed).length,total:checks.length,semanticPass:countCorrect&&exactKeys&&checks.every(c=>c.passed)};
}
export async function freeze(evidence,out){
 const report=JSON.parse(await readFile(path.join(evidence,"report.json"),"utf8"));
 assert.equal(report.workload,"controlled-git-branch-history");assert.equal(report.realNativeToolCalls,8);assert.equal(report.requests.length,9);
 await mkdir(out,{recursive:false});
 const slots=[];
 for(const row of report.requests){
   const n=row.n;
   const native=await readFile(path.join(evidence,n+"-original.json"),"utf8"),pack=await readFile(path.join(evidence,n+"-transmitted.json"),"utf8");
   assert.equal(sha(native),row.originalSHA256);assert.equal(sha(pack),row.transmittedSHA256);assert.equal(sha(pack),row.downstreamSHA256);
   assert.equal(restoreWire(pack),native);
   const truth=expected(JSON.parse(native));assert.equal(truth.length,n-1);
   const a=JSON.stringify(request(JSON.parse(native))),b=JSON.stringify(request(JSON.parse(pack)));
   const restored=JSON.parse(restoreWire(b));assert.deepEqual(restored,JSON.parse(a));
   if(n<=2)assert.equal(a,b);
   if(n>=3)assert.ok(Buffer.byteLength(b)<Buffer.byteLength(a));
   // Alternate order prospectively to avoid a systematic arm order advantage.
   for(const arm of n%2===1?["native","pack"]:["pack","native"]){
     const body=arm==="native"?a:b,id=n+"-"+arm,file=id+".json";
     await writeFile(path.join(out,file),body,{flag:"wx"});
     slots.push({id,n,arm,file,sha256:sha(body),bytes:Buffer.byteLength(body),truth});
   }
 }
 const plan={schema:"context-wire-git-replay-plan-1",model:MODEL,workload:"controlled-git-branch-history",scope:"fixed-history replay, not autonomous live tool loop",maxAttempts:18,slots};
 const raw=JSON.stringify(plan,null,2)+"\n";await writeFile(path.join(out,"plan.json"),raw,{flag:"wx"});
 console.log(JSON.stringify({planSHA256:sha(raw),slots:slots.length,questions:slots.reduce((s,x)=>s+x.truth.length*4,0),noInference:true}));
 return plan;
}
if(process.argv[1]?.endsWith("/git-plan.mjs"))await freeze(process.argv[2],process.argv[3]);
