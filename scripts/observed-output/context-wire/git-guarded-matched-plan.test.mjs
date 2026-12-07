import assert from "node:assert/strict";
import { test } from "node:test";
import { preparePair } from "./git-guarded-matched-plan.mjs";
import { label, unlabel } from "./git-visible-plan.mjs";
import { packGitRows } from "./git-anchor-rows.mjs";
import { restoreGuarded } from "./git-guarded-fetch.mjs";

const original = JSON.stringify({model:"boundary",messages:[{role:"user",content:"Synthetic audit"}],tools:[]});
function fixture() {
  const body=JSON.parse(original);
  const rows=Array.from({length:50},(_,i)=>String(i+1).padStart(40,"0")+"\tfix: preserve evidence and verify deployment for job-"+String(i+120).padStart(4,"0")+"; maintain source evidence and consistency\n").join("");
  body.messages.push({role:"assistant",content:null,tool_calls:[{id:"fixture_1",type:"function",function:{name:"bash",arguments:"{}"}}]},{role:"tool",tool_call_id:"fixture_1",content:rows});
  const packed=label(body), t=packGitRows(rows);
  assert.equal(t.changed,true);
  const slot=packed.messages.at(-1);
  slot.content=slot.content.slice(0,slot.content.indexOf("\n")+1)+t.text;
  return [JSON.stringify(body),JSON.stringify(packed)];
}
test("empty control is identical",()=>{const p=preparePair(original,original,1);assert.equal(p.native,p.pack);assert.deepEqual(p.truth,[]);});
test("exact captured anchor with symmetric question and labels",()=>{const [a,b]=fixture();const p=preparePair(a,b,2);assert.equal(restoreGuarded(p.pack),JSON.stringify(unlabel(JSON.parse(p.native))));assert.equal(p.truth.length,1);assert.equal(p.truth[0].job0120,"1".padStart(40,"0"));assert.ok(p.pack.length<p.native.length);});
test("modified non-tool value is rejected",()=>{const [a,b]=fixture(),p=JSON.parse(b);p.messages[0].content="changed";assert.throws(()=>preparePair(a,JSON.stringify(p),2));});
test("uncompressed or missing-label receiver is rejected",()=>{const [a]=fixture();assert.throws(()=>preparePair(a,a,2));});
test("invalid stage and noncanonical bytes rejected",()=>{assert.throws(()=>preparePair(original,original,0));assert.throws(()=>preparePair(original+" ",original,1));});
