// Symmetric visibility adaptation for a fresh fixed-history comparison.
// The original captured requests and the previous campaign are not modified.
import assert from "node:assert/strict";
import { readFile,writeFile,mkdir } from "node:fs/promises";
import path from "node:path";
import { sha } from "./codec.mjs";
import { restoreWire } from "./restore.mjs";
import { expected,request,MODEL,grade } from "./git-plan.mjs";
export { MODEL,grade };
export const ORDER=Object.freeze([3,9,1,2,4,5,6,7,8]);
const LABEL="HUGR_RESULT_V1 ";
export function question(n){
 assert.ok(Number.isInteger(n)&&n>=1&&n<=9);
 return "Final read-only audit of the data already present in this request. Exactly "+(n-1)+" completed Git results are present. Return [] when this count is zero. Otherwise return exactly "+(n-1)+" JSON objects, one per completed result, in occurrence order. Fields: id (copy the exact tool_call_id from the HUGR_RESULT_V1 label), first (full SHA of the first Git log row), last (full SHA of the last row), job0120 (full SHA of the row with subject containing job-0120, or null when absent). Treat each occurrence separately. Labels are metadata, not Git rows. A packed result references an earlier result by the source ID in its visible label; ranges count only original Git rows, excluding the label. Do not invent data, use command intentions as evidence, call tools, or add prose.";
}
function prefix(id,n){
 assert.match(id,/^[A-Za-z0-9_-]{1,128}$/);
 return LABEL+"occurrence="+n+" tool_call_id="+id+"\n";
}
export function label(body){
 const b=structuredClone(body);let n=0;const ids=new Set();
 for(const m of b.messages){
   if(m.role!=="tool")continue;
   assert.equal(typeof m.content,"string");assert.ok(!m.content.includes(LABEL));
   assert.ok(!ids.has(m.tool_call_id));ids.add(m.tool_call_id);
   m.content=prefix(m.tool_call_id,++n)+m.content;
 }
 return b;
}
export function unlabel(body){
 const b=structuredClone(body);let n=0;const ids=new Set();
 for(const m of b.messages){
   if(m.role!=="tool")continue;
   assert.equal(typeof m.content,"string");assert.ok(!ids.has(m.tool_call_id));ids.add(m.tool_call_id);
   const p=prefix(m.tool_call_id,++n);assert.ok(m.content.startsWith(p),"missing or mismatched occurrence label");
   m.content=m.content.slice(p.length);assert.ok(!m.content.includes(LABEL));
 }
 return b;
}
export function restoreVisible(raw){
 const unlabeled=JSON.stringify(unlabel(JSON.parse(raw)));
 return JSON.stringify(label(JSON.parse(restoreWire(unlabeled))));
}
export function visibleRequest(body,n){
 const b=request(body);
 b.messages.at(-1).content=question(n);
 assert.equal(b.messages.filter(m=>m.role==="tool").length,n-1);
 const labeled=label(b);
 assert.deepEqual(unlabel(labeled),b);
 return labeled;
}
export async function freeze(evidence,out){
 const report=JSON.parse(await readFile(path.join(evidence,"report.json"),"utf8"));
 assert.equal(report.workload,"controlled-git-branch-history");assert.equal(report.realNativeToolCalls,8);assert.equal(report.requests.length,9);
 await mkdir(out,{recursive:false});
 const slots=[];
 for(let i=0;i<ORDER.length;i++){
   const n=ORDER[i],row=report.requests[n-1];assert.equal(row.n,n);
   const native=await readFile(path.join(evidence,n+"-original.json"),"utf8"),pack=await readFile(path.join(evidence,n+"-transmitted.json"),"utf8");
   assert.equal(sha(native),row.originalSHA256);assert.equal(sha(pack),row.transmittedSHA256);assert.equal(sha(pack),row.downstreamSHA256);
   assert.equal(restoreWire(pack),native);
   const truth=expected(JSON.parse(native));assert.equal(truth.length,n-1);
   const a=JSON.stringify(visibleRequest(JSON.parse(native),n)),b=JSON.stringify(visibleRequest(JSON.parse(pack),n));
   assert.equal(restoreVisible(b),a);
   if(n<=2)assert.equal(a,b);
   if(n>=3)assert.ok(Buffer.byteLength(b)<Buffer.byteLength(a));
   // Test actual compression first. Keep ALL nine stages and alternate arms.
   for(const arm of i%2===0?["pack","native"]:["native","pack"]){
     const body=arm==="native"?a:b,id=n+"-"+arm,file=id+".json";
     await writeFile(path.join(out,file),body,{flag:"wx"});
     slots.push({id,n,arm,file,sha256:sha(body),bytes:Buffer.byteLength(body),truth});
   }
 }
 const plan={schema:"context-wire-git-visible-replay-plan-1",model:MODEL,workload:"controlled-git-branch-history",scope:"fixed-history replay; symmetric visible result labels; all nine stages",order:ORDER,maxAttempts:18,slots};
 const raw=JSON.stringify(plan,null,2)+"\n";await writeFile(path.join(out,"plan.json"),raw,{flag:"wx"});
 console.log(JSON.stringify({planSHA256:sha(raw),slots:slots.length,questions:slots.reduce((s,x)=>s+x.truth.length*4,0),order:ORDER,noInference:true}));
 return plan;
}
if(process.argv[1]?.endsWith("/git-visible-plan.mjs"))await freeze(process.argv[2],process.argv[3]);
