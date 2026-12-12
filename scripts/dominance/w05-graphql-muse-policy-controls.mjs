// Offline controller/accounting witnesses. No network, credential or producer.
import assert from "node:assert/strict";
import {MODEL,PROVIDER,RESPONSE_MODELS,RECOVERY_TOOL,makePayload,inspectUsage,validateProviderResponse,runConversation,sumUsage} from "./w05-graphql-muse-provider.mjs";
const controls=[];
async function check(label,fn){await fn();controls.push({label,passed:true});}
const usage={prompt_tokens:100,completion_tokens:30,total_tokens:130,cost:0,
  completion_tokens_details:{reasoning_tokens:20},prompt_tokens_details:{cached_tokens:12}};
const answer=(text="correct")=>({model:MODEL,provider:PROVIDER,usage:structuredClone(usage),
  choices:[{finish_reason:"stop",message:{role:"assistant",content:text}}]});
const tool=(id="recall-1",name="read_original_schema",args="{}")=>({model:MODEL,provider:PROVIDER,usage:structuredClone(usage),
  choices:[{finish_reason:"tool_calls",message:{role:"assistant",content:null,tool_calls:[{id,type:"function",function:{name,arguments:args}}]}}]});
const initial=[{role:"user",content:"Build the requested screen query. SCHEMA_VIEW_ONLY"}];
async function simulate(replies){
  const sent=[];let read=0,at=0;
  const result=await runConversation({messages:initial,
    request:async payload=>{sent.push(payload);assert.ok(at<replies.length);return validateProviderResponse(replies[at++]);},
    grade:async text=>({state:text==="correct"?"PASS":"DOCUMENT_SYNTAX",correct:text==="correct",diagnostic:text==="correct"?null:"Syntax Error: expected a selection set."}),
    recall:async()=>{read++;return "FULL_ORIGINAL_SCHEMA";}});
  assert.equal(at,result.responses);assert.equal(read,result.recallCalls);
  assert.deepEqual(initial,[{role:"user",content:"Build the requested screen query. SCHEMA_VIEW_ONLY"}]);
  return {result,sent,read};
}
await check("correct first answer stops without recall or repair",async()=>{
  const {result,sent}=await simulate([answer()]);assert.equal(result.state,"PASS");assert.equal(sent.length,1);
  assert.equal(result.firstScreenCorrect,true);assert.equal(result.recallCalls,0);assert.equal(result.repairCalls,0);
});
await check("syntax correction preserves view without injecting original",async()=>{
  const {result,sent}=await simulate([answer("bad"),answer()]);assert.equal(result.state,"PASS");
  assert.equal(result.firstScreenCorrect,false);assert.equal(result.recallCalls,0);assert.equal(result.repairCalls,1);
  assert.equal(JSON.stringify(sent).includes("FULL_ORIGINAL_SCHEMA"),false);
  assert.deepEqual(sent[1].messages[0],initial[0]);assert.equal(sent[1].messages.at(-1).content.includes("Syntax Error"),true);
});
await check("model-requested recall executes once then answers",async()=>{
  const {result,sent}=await simulate([tool(),answer()]);assert.equal(result.state,"PASS");assert.equal(result.recallCalls,1);
  assert.equal(result.repairCalls,0);assert.equal(result.firstScreenCorrect,false);assert.equal(result.firstAnswerCorrect,true);
  assert.equal(JSON.stringify(sent[0]).includes("FULL_ORIGINAL_SCHEMA"),false);
  assert.equal(sent[1].messages.at(-1).content,"FULL_ORIGINAL_SCHEMA");
});
await check("recall then repair stays within three responses",async()=>{
  const {result}=await simulate([tool(),answer("bad"),answer()]);assert.equal(result.state,"PASS");
  assert.equal(result.responses,3);assert.equal(result.repairCalls,1);assert.equal(result.recallCalls,1);
  assert.equal(result.usage.totalTokens,390);assert.equal(result.usage.reasoningTokens,60);
});
await check("repair can request one recall and then answer",async()=>{
  const {result,sent}=await simulate([answer("bad"),tool(),answer()]);assert.equal(result.state,"PASS");
  assert.equal(result.responses,3);assert.equal(result.repairCalls,1);assert.equal(result.recallCalls,1);
  assert.equal(JSON.stringify(sent[1]).includes("FULL_ORIGINAL_SCHEMA"),false);
});
await check("second incorrect answer stops without favorable-result retries",async()=>{
  const {result}=await simulate([answer("bad"),answer("bad")]);assert.equal(result.state,"TASK_FAILED");assert.equal(result.responses,2);
});
await check("third incorrect response is retained as failure",async()=>{
  const {result}=await simulate([tool(),answer("bad"),answer("bad")]);assert.equal(result.state,"TASK_FAILED");assert.equal(result.finalCorrect,false);
});
await check("repeated recall is rejected without executing it",async()=>{
  const {result}=await simulate([tool(),tool("recall-2")]);assert.equal(result.state,"INVALID_TOOL_CALL");assert.equal(result.recallCalls,1);
});
for(const [label,response] of [["unknown tool",tool("x","shell")],["tool arguments",tool("x","read_original_schema",'{"path":"elsewhere"}')],
  ["malformed arguments",tool("x","read_original_schema","{")]]){
  await check(label+" cannot execute a recall",async()=>{const {result,read}=await simulate([response]);assert.equal(result.state,"INVALID_TOOL_CALL");assert.equal(read,0);});
}
await check("reasoning is a subset of completion and is not added twice",()=>{
  const r=inspectUsage(usage);assert.equal(r.reasoningTokens,20);assert.equal(r.totalTokens,130);
  assert.equal(sumUsage([r,r]).totalTokens,260);assert.equal(sumUsage([r,r]).reasoningTokens,40);
});
await check("missing optional breakdown remains unavailable rather than zero",()=>{
  const r=inspectUsage({prompt_tokens:100,completion_tokens:30,total_tokens:130,cost:0});
  assert.equal(r.reasoningTokens,null);assert.equal(r.cachedPromptTokens,null);
  assert.equal(sumUsage([r,inspectUsage(usage)]).reasoningTokens,null);
});
await check("unexpected charge can be accounted before mandatory stop",()=>{
  const raw={...usage,cost:0.01};assert.throws(()=>inspectUsage(raw));
  const accounted=inspectUsage(raw,{requireZeroCost:false});assert.equal(accounted.costUsd,0.01);assert.equal(accounted.totalTokens,130);
});
for(const [label,change] of [["incorrect total",{total_tokens:131}],["paid response",{cost:0.01}],
  ["missing cost",{cost:undefined}],["reasoning exceeds completion",{completion_tokens_details:{reasoning_tokens:31}}],
  ["cached exceeds prompt",{prompt_tokens_details:{cached_tokens:101}}]]){
  await check(label+" is rejected",()=>assert.throws(()=>inspectUsage({...usage,...change})));
}
for(const [label,change] of [["wrong model",{model:"different"}],["wrong provider",{provider:"different"}],
  ["observed output exceeds requested cap",{usage:{prompt_tokens:100,completion_tokens:16385,total_tokens:16485,cost:0}}],
  ["incomplete generation",{choices:[{finish_reason:"length",message:{role:"assistant",content:""}}]}]]){
  await check(label+" is not a valid completed receipt",()=>assert.throws(()=>validateProviderResponse({...answer(),...change})));
}
await check("payload remains immutable and same config is used in both lanes",()=>{
  const messages=structuredClone(initial),a=makePayload(messages),b=makePayload(messages);
  messages[0].content="changed";assert.deepEqual(a,b);assert.deepEqual(a.messages,initial);
  assert.deepEqual(a.tools,[RECOVERY_TOOL]);assert.equal(a.provider.allow_fallbacks,false);assert.equal(a.provider.max_price.prompt,0);
});
await check("provider continuation reasoning is preserved",()=>{
  const r=tool();r.choices[0].message.reasoning_details=[{type:"reasoning.encrypted",data:"synthetic-block"}];
  const result=validateProviderResponse(r);assert.deepEqual(result.message.reasoning_details,r.choices[0].message.reasoning_details);
});
await check("official canonical Muse identity is accepted",()=>{
  const r={...answer(),model:RESPONSE_MODELS[1]};assert.equal(validateProviderResponse(r).message.content,"correct");
});
await check("unlisted same-family Muse identity is rejected",()=>{
  assert.throws(()=>validateProviderResponse({...answer(),model:"meta/muse-ember-1.1-20990101"}));
});
console.log(JSON.stringify({disposition:"MUSE_OFFLINE_CYCLE_POLICY_PASS",controls,producerRequests:0,providerRequests:0}));
