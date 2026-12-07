import {test} from "node:test";
import assert from "node:assert/strict";
import {packGitRows,restoreGitRows,HEADER} from "./git-anchor-rows.mjs";
const id=i=>i.toString(16).padStart(40,"0");
const rows=Array.from({length:48},(_,i)=>id(i)+"\tfix(service-"+(i%3)+"): preserve all source evidence for item-"+i+"; retain original exact diagnostic text\n").join("");
test("full SHA, every subject, original order and duplicate rows reconstruct exactly",()=>{
 const raw=rows+rows.split("\n")[0]+"\n"+id(49)+"\tunique subject\n";
 const p=packGitRows(raw);assert.ok(p.changed);assert.ok(p.templatedRows>=48);
 assert.equal(restoreGitRows(p.text),raw);assert.ok(Buffer.byteLength(p.text)<Buffer.byteLength(raw));
});
test("unsupported and no-gain inputs are exact passthrough",()=>{
 for(const raw of ["",rows.replace("\n","\r\n"),rows.slice(0,-1),rows+"bad\n",rows.replace("\t","\t\t"),rows+"HUGR_GIT_ROWS_V1",rows.replace("preserve","HUGR_CONTEXT_WIRE_V1"),id(0)+"\ta\n",rows.repeat(300)]){
   const p=packGitRows(raw);assert.equal(p.changed,false);assert.equal(p.text,raw);
 }
});
test("malformed, missing, out-of-range and unused templates rejected",()=>{
 const p=packGitRows(rows);assert.ok(p.changed);
 const raw=p.text.slice(HEADER.length),at=raw.indexOf("\n"),h=JSON.parse(raw.slice(0,at)),body=raw.slice(at+1);
 for(const corrupt of [HEADER+"{}\n"+body,HEADER+JSON.stringify({templates:[...h.templates,["unused",""] ]})+"\n"+body,p.text.replace("\t@0\t","\t@999\t"),p.text.replace("\t@0\t","\t@00\t"),p.text.replace("\t@0\t","\t@0\t\t"),p.text.slice(0,-1)]){
   assert.throws(()=>restoreGitRows(corrupt));
 }
 const changed=p.text.replace("item-0","item-999");assert.notEqual(restoreGitRows(changed),rows);
});
test("non-ASCII and whitespace in subject are preserved",()=>{
 const raw=Array.from({length:12},(_,i)=>id(i)+"\tfix:  revisão consistente e íntegra do item-"+i+"; conservar todos os metadados originais\n").join("");
 const p=packGitRows(raw);assert.ok(p.changed);assert.equal(restoreGitRows(p.text),raw);
});
