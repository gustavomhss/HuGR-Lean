import {test} from "node:test";
import assert from "node:assert/strict";
import {label,unlabel,restoreVisible,visibleRequest,question,ORDER,grade} from "./git-visible-plan.mjs";
import {compactWire} from "./codec.mjs";
import {expected} from "./git-plan.mjs";
const shared=Array.from({length:20},(_,i)=>String(i+1).padStart(40,"0")+"\tjob-"+String(i+101).padStart(4,"0")+" fixture subject exact\n").join("");
const tip="a".repeat(40)+"\trelease branch\n";
function fixture(){
 const messages=[{role:"system",content:"Fixture only."},{role:"user",content:"Inspect history."}];
 const receipts=new Map();
 for(let i=1;i<=2;i++){
  const id="call_"+i,content=(i===2?tip:"")+shared;
  messages.push({role:"assistant",content:"",tool_calls:[{id,type:"function",function:{name:"bash",arguments:"{}"}}]},{role:"tool",tool_call_id:id,content});
  receipts.set(id,{output:content,exit:0,truncated:false});
 }
 return {body:{model:"boundary",messages,tools:[]},receipts};
}
test("labels expose IDs and occurrence order; both sides strip byte-exactly",()=>{
 const {body,receipts}=fixture();const raw=JSON.stringify(body),p=compactWire(raw,receipts);
 assert.equal(p.status,"reduced");const a=visibleRequest(body,3),b=visibleRequest(JSON.parse(p.body),3);
 assert.equal(restoreVisible(JSON.stringify(b)),JSON.stringify(a));
 assert.ok(a.messages[3].content.startsWith("HUGR_RESULT_V1 occurrence=1 tool_call_id=call_1\n"));
 assert.equal(unlabel(a).messages[3].content,shared);
 assert.deepEqual(expected(unlabel(a)),expected(body));
 assert.ok(b.messages[5].content.includes('"source":"call_1"'));
});
test("missing, duplicate, swapped, embedded labels fail closed",()=>{
 const {body}=fixture(),a=label(body);
 for(const change of [b=>b.messages[3].content=shared,b=>b.messages[3].content=b.messages[3].content.replace("occurrence=1","occurrence=2"),b=>b.messages[3].content=b.messages[3].content.replace("call_1","call_2"),b=>b.messages[5].tool_call_id="call_1",b=>b.messages[3].content+="HUGR_RESULT_V1 fake"]){
  const b=structuredClone(a);change(b);assert.throws(()=>unlabel(b));
 }
 const b=structuredClone(body);b.messages[3].content+="HUGR_RESULT_V1 fake";assert.throws(()=>label(b));
});
test("zero and single controls are explicit, and all stages remain in fixed order",()=>{
 assert.match(question(1),/Exactly 0 completed Git results/);assert.match(question(2),/Exactly 1 completed Git results/);
 assert.deepEqual([...ORDER].sort((a,b)=>a-b),[1,2,3,4,5,6,7,8,9]);assert.equal(ORDER[0],3);
 assert.equal(grade("[]",[]).semanticPass,true);assert.equal(grade('[{"id":"fake"}]',[]).semanticPass,false);
});
