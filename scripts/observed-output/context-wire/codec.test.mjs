import test from "node:test";
import assert from "node:assert/strict";
import { compactWire,MARK,sha } from "./codec.mjs";
import { restoreWire } from "./restore.mjs";
const line=(i)=>"partition "+i+" broker metadata namespace=research.status leader=primary replica=secondary checksum=unmodified field=full-value\n";
const common=Array.from({length:120},(_,i)=>line(i)).join("");
const outputs=[common+"revision=1\n",common+"revision=2\n",common+"revision=3\n"];
function fixture(texts=outputs){
  const messages=[{role:"system",content:"Preserve data and identities."},{role:"user",content:"Compare all snapshots."}], receipts=new Map();
  for(let i=0;i<texts.length;i++){
    const id="call_"+i;
    messages.push({role:"assistant",content:null,tool_calls:[{id,type:"function",function:{name:"bash",arguments:JSON.stringify({command:"cat snapshot-"+i})}}]},{role:"tool",tool_call_id:id,content:texts[i]});
    receipts.set(id,{output:texts[i],exit:0,truncated:false});
  }
  return {raw:JSON.stringify({model:"boundary",stream:true,messages,tools:[]}),receipts};
}
test("complete request reconstructs byte for byte; roles, tool ids, arguments, occurrence order stay exact",()=>{
 const {raw,receipts}=fixture(),p=compactWire(raw,receipts);
 assert.equal(p.status,"reduced");assert.equal(p.changed,2);assert.equal(restoreWire(p.body),raw);
 assert.equal(p.originalSHA256,sha(raw));assert.equal(p.transmittedSHA256,sha(p.body));
 assert.ok(Buffer.byteLength(p.body)<Buffer.byteLength(raw)*0.45);
 const native=JSON.parse(raw), packed=JSON.parse(p.body);
 for(let i=0;i<native.messages.length;i++) {
   if(native.messages[i].role!=="tool")assert.deepEqual(packed.messages[i],native.messages[i]);
   else assert.equal(packed.messages[i].tool_call_id,native.messages[i].tool_call_id);
 }
});
test("multiple calls containing identical content remain separate occurrences",()=>{
 const {raw,receipts}=fixture([common,common,common]);
 const p=compactWire(raw,receipts);assert.equal(p.changed,2);assert.equal(restoreWire(p.body),raw);
});
test("retain unknown, failed, truncated or mismatched receipt as raw; cannot be anchor",()=>{
 for(const bad of [{exit:7},{exit:null},{truncated:true},{truncated:undefined},{output:"different"}]){
  const {raw,receipts}=fixture();receipts.set("call_0",{...receipts.get("call_0"),...bad});
  const p=compactWire(raw,receipts);assert.equal(p.changed,1);assert.equal(restoreWire(p.body),raw);
  assert.equal(JSON.parse(p.body).messages[3].content,outputs[0]);
 }
 const {raw}=fixture();assert.equal(compactWire(raw).body,raw);
});
test("never depend on a definition omitted by clipping; recompute from each actual snapshot",()=>{
 const {raw,receipts}=fixture();const b=JSON.parse(raw);b.messages.splice(2,2);
 const clipped=JSON.stringify(b),p=compactWire(clipped,receipts);
 assert.equal(p.changed,1);assert.equal(restoreWire(p.body),clipped);assert.ok(!p.body.includes("call_0"));
});
test("missing definition, forward reference, invalid range and chained reference rejected",()=>{
 const {raw,receipts}=fixture();const p=compactWire(raw,receipts);
 const mutate=(edit)=>{const b=JSON.parse(p.body);edit(b);assert.throws(()=>restoreWire(JSON.stringify(b)));};
 mutate(b=>b.messages.splice(2,2));
 mutate(b=>b.messages[5].content=b.messages[5].content.replace('"source":"call_0"','"source":"call_2"'));
 mutate(b=>b.messages[5].content=b.messages[5].content.replace("[1,120]","[1,99999]"));
 mutate(b=>b.messages[7].content=b.messages[7].content.replace('"source":"call_0"','"source":"call_1"'));
});
test("canonical admission rejects duplicate keys, pretty JSON, unpaired calls and marker collision",()=>{
 const {raw,receipts}=fixture();
 for(const candidate of [raw.replace('"model":"boundary"','"model":"other","model":"boundary"'),JSON.stringify(JSON.parse(raw),null,2),raw.replace('"tool_call_id":"call_0"','"tool_call_id":"unknown"'),raw.replace("Compare all snapshots.",MARK)]){
  assert.equal(compactWire(candidate,receipts).body,candidate);
 }
});
test("preserve newlines, CRLF, Unicode, null/empty content, exact ordering",()=>{
 const shared=Array.from({length:20},(_,i)=>"posição "+i+" unicode 🚀 checksum exact\r\n").join("");
 for(const texts of [[shared+"fim",shared+"outro"],[shared+"\n",shared+"\n"],["",shared,"",shared]]){
  const {raw,receipts}=fixture(texts),p=compactWire(raw,receipts);assert.equal(restoreWire(p.body),raw);
 }
});
test("no-gain, single result, over-limit requests and independently scoped sessions unchanged",()=>{
 for(const texts of [["short","short"],[common],["unrelated","other"],[common.repeat(200),common]]){
  const {raw,receipts}=fixture(texts);assert.equal(compactWire(raw,receipts).body,raw);
 }
 const {raw,receipts}=fixture(); const other=fixture([common+"other",common+"other2"]);
 assert.equal(compactWire(other.raw,receipts).body,other.raw);assert.equal(restoreWire(compactWire(raw,receipts).body),raw);
});
test("deliberate changed literal is not equivalent even if syntactically valid",()=>{
 const {raw,receipts}=fixture();const packed=compactWire(raw,receipts).body;
 const b=JSON.parse(packed);b.messages[5].content=b.messages[5].content.replace("revision=2","revision=9");
 assert.notEqual(restoreWire(JSON.stringify(b)),raw);
});
