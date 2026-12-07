import assert from "node:assert/strict";
import {test} from "node:test";
import {expected,grade,request,MODEL} from "./git-plan.mjs";
const a="a".repeat(40),b="b".repeat(40),c="c".repeat(40);
const body={messages:[{role:"system",content:"fixture"},{role:"tool",tool_call_id:"x",content:a+"\tfix: job-0120\n"+b+"\tlast\n"},{role:"tool",tool_call_id:"y",content:c+"\tother\n"}],tools:[]};
test("ground truth preserves ordered occurrences and absent subject",()=>{assert.deepEqual(expected(body),[{id:"x",first:a,last:b,job0120:a},{id:"y",first:c,last:c,job0120:null}]);});
test("strict facts, swapped occurrences, invented hash, absent/null and extras",()=>{
 const truth=expected(body);assert.equal(grade(JSON.stringify(truth),truth).semanticPass,true);
 for(const v of [[truth[1],truth[0]],[{...truth[0],job0120:b},truth[1]],[truth[0],{id:"y",first:c,last:c}],[{...truth[0],extra:1},truth[1]],[truth[0]]]){
  assert.equal(grade(JSON.stringify(v),truth).semanticPass,false);
 }
 assert.equal(grade("[]",[]).semanticPass,true);assert.equal(grade("not JSON",[]).semanticPass,false);
});
test("provider framing equal and tools disabled without rewriting history",()=>{const b=request(body);assert.equal(b.model,MODEL);assert.equal(b.tool_choice,"none");assert.deepEqual(b.messages.slice(0,-1),body.messages);assert.deepEqual(b.provider,{only:["nvidia"],allow_fallbacks:false});});
