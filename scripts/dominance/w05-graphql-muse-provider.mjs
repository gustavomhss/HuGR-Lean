// Prospective model-cycle policy. Importing this module makes no external call.
// Actual network and installed recall are injected by the execution job only
// after the new frozen packet receives owner approval. Historical trials stay closed.
import assert from "node:assert/strict";

export const MODEL = "meta/muse-ember-1.1:free";
export const PROVIDER = "meta";
// The two exact IDs are linked by the official model catalog, not a family match.
export const RESPONSE_MODELS = Object.freeze([MODEL,"meta/muse-ember-1.1-20261208"]);
export const MAX_RESPONSES = 3;
export const MAX_CAMPAIGN_CALLS = 48;
export const RECOVERY_TOOL = Object.freeze({type:"function",function:{
  name:"read_original_schema",
  description:"Read the complete original schema output for this task if needed. Available once; use the supplied schema view when sufficient.",
  parameters:{type:"object",properties:{},additionalProperties:false}
}});
export const PROVIDER_CONFIG = Object.freeze({model:MODEL,temperature:0,max_tokens:16384,stream:false,
  reasoning:{effort:"low",exclude:true},
  provider:{only:[PROVIDER],order:[PROVIDER],allow_fallbacks:false,require_parameters:true,
    data_collection:"allow",max_price:{prompt:0,completion:0}},usage:{include:true}});

export function publicTaskInstruction(task){
  assert.equal(typeof task.context,"string");assert.equal(typeof task.intent,"string");
  return [task.context,task.intent,
    'Return one complete read-only GraphQL query for this client. Plain GraphQL, a single GraphQL code block, or a JSON object with a document string is accepted. Use the caller variable names. Query application data only; runtime __typename is allowed, schema introspection is not.',
    'The schema output below is available for the task. You may use read_original_schema once if the complete original output is needed; use the supplied view when sufficient.'].join("\n\n");
}

export function makePayload(messages,tool=RECOVERY_TOOL){
  assert.ok(Array.isArray(messages)&&messages.length>0);
  assert.equal(tool.function.name,RECOVERY_TOOL.function.name);
  // Fresh deep copies keep a later turn from changing an earlier request receipt.
  return structuredClone({...PROVIDER_CONFIG,messages,tools:[tool],tool_choice:"auto"});
}

const count=x=>Number.isSafeInteger(x)&&x>=0;
const finite=x=>typeof x==="number"&&Number.isFinite(x)&&x>=0;
export function inspectUsage(usage,{requireZeroCost=true}={}){
  assert.ok(usage&&count(usage.prompt_tokens)&&count(usage.completion_tokens)&&count(usage.total_tokens),"MISSING_USAGE");
  assert.equal(usage.total_tokens,usage.prompt_tokens+usage.completion_tokens,"TOKEN_TOTAL_MISMATCH");
  assert.ok(finite(usage.cost),"MISSING_COST");
  if(requireZeroCost)assert.equal(usage.cost,0,"NONZERO_COST");
  const reasoning=usage.completion_tokens_details?.reasoning_tokens??null;
  const cached=usage.prompt_tokens_details?.cached_tokens??null;
  assert.ok(reasoning===null||(count(reasoning)&&reasoning<=usage.completion_tokens),"INVALID_REASONING_DETAIL");
  assert.ok(cached===null||(count(cached)&&cached<=usage.prompt_tokens),"INVALID_CACHE_DETAIL");
  return {promptTokens:usage.prompt_tokens,completionTokens:usage.completion_tokens,totalTokens:usage.total_tokens,
    reasoningTokens:reasoning,cachedPromptTokens:cached,reasoningBreakdownAvailable:reasoning!==null,
    cacheBreakdownAvailable:cached!==null,costUsd:usage.cost,raw:structuredClone(usage)};
}

export function validateProviderResponse(value){
  assert.ok(RESPONSE_MODELS.includes(value?.model),"MODEL_IDENTITY_MISMATCH");
  assert.equal(value?.provider?.toLowerCase(),PROVIDER,"PROVIDER_IDENTITY_MISMATCH");
  assert.equal(value?.error,undefined,"PROVIDER_ERROR");
  const usage=inspectUsage(value.usage);
  assert.ok(usage.completionTokens<=PROVIDER_CONFIG.max_tokens,"OUTPUT_LIMIT_MISMATCH");
  assert.ok(Array.isArray(value.choices)&&value.choices.length===1,"INVALID_CHOICE_COUNT");
  const choice=value.choices[0];
  assert.ok(choice.finish_reason==="stop"||choice.finish_reason==="tool_calls","INCOMPLETE_FINISH");
  const m=choice.message;
  assert.equal(m?.role,"assistant","INVALID_ROLE");
  assert.ok(m.content===null||typeof m.content==="string","INVALID_CONTENT");
  assert.ok(typeof m.content!=="string"||m.content.length<=65536,"ANSWER_BOUND");
  const calls=m.tool_calls??[];
  assert.ok(Array.isArray(calls),"INVALID_TOOL_CALLS");
  assert.equal(choice.finish_reason==="tool_calls",calls.length>0,"FINISH_CALL_MISMATCH");
  const message={role:"assistant",content:m.content};
  if(calls.length)message.tool_calls=structuredClone(calls);
  // Preserve the provider's continuation fields if returned. Excluding their
  // displayed text does not subtract their tokens from completion usage.
  for(const k of ["reasoning","reasoning_details"])if(m[k]!==undefined)message[k]=structuredClone(m[k]);
  return {message,finishReason:choice.finish_reason,usage};
}

function allowedRecall(calls){
  if(!Array.isArray(calls)||calls.length!==1)return null;
  const c=calls[0];
  if(c.type!=="function"||c.function?.name!==RECOVERY_TOOL.function.name||
    typeof c.id!=="string"||!c.id.length||c.id.length>256||typeof c.function.arguments!=="string")return null;
  let args;try{args=JSON.parse(c.function.arguments);}catch{return null;}
  if(!args||typeof args!=="object"||Array.isArray(args)||Object.keys(args).length)return null;
  return c;
}

/** A bounded task cycle, shared by both arms. request returns an inspected reply.
 * grade returns only {state,correct,diagnostic,...}; never private world values.
 * recall invokes the bound installed CLI and returns its exact verified stdout.
 * The caller archives every actual request/response/usage before returning it.
 */
export async function runConversation({messages,request,grade,recall,tool=RECOVERY_TOOL}){
  const history=structuredClone(messages),attempts=[];
  let recallCalls=0,repairCalls=0,firstAnswerCorrect=null,state="TURN_LIMIT",finalCorrect=false;
  for(let turn=0;turn<MAX_RESPONSES;turn++){
    const response=await request(makePayload(history,tool),turn);
    assert.ok(response&&response.message&&response.usage,"UNCHECKED_RESPONSE");
    const message=structuredClone(response.message);
    history.push(message);
    const row={turn:turn+1,finishReason:response.finishReason,usage:structuredClone(response.usage),
      action:null,grade:null};
    attempts.push(row);
    const calls=message.tool_calls??[];
    if(calls.length){
      const call=allowedRecall(calls);
      if(!call||recallCalls!==0){row.action="invalid-recall";state="INVALID_TOOL_CALL";break;}
      // Do not perform an unused recall after the last model response.
      if(turn+1>=MAX_RESPONSES){row.action="unserved-recall";state="TURN_LIMIT";break;}
      recallCalls++;
      const original=await recall();
      assert.equal(typeof original,"string","INVALID_RECALL_BYTES");
      row.action="recall";
      history.push({role:"tool",tool_call_id:call.id,content:original});
      continue;
    }
    const result=await grade(message.content??"");
    assert.equal(typeof result.correct,"boolean","INVALID_GRADE");
    row.action="answer";row.grade=structuredClone(result);
    if(firstAnswerCorrect===null)firstAnswerCorrect=result.correct;
    if(result.correct){state="PASS";finalCorrect=true;break;}
    if(repairCalls!==0){state="TASK_FAILED";break;}
    if(turn+1>=MAX_RESPONSES){state="TURN_LIMIT";break;}
    assert.equal(typeof result.diagnostic,"string","MISSING_DIAGNOSTIC");
    assert.ok(result.diagnostic.length>0&&result.diagnostic.length<=600,"DIAGNOSTIC_BOUND");
    repairCalls++;
    // The full existing conversation/view stays intact. Source is added only
    // in response to the explicit tool branch above, never for an error class.
    history.push({role:"user",content:"The query needs one correction. "+result.diagnostic+
      " Return a complete replacement query for the same task. The supplied schema remains available above."});
  }
  const first=attempts[0];
  return {state,finalCorrect,firstScreenCorrect:first?.action==="answer"&&first.grade.correct,
    firstAnswerCorrect,recallCalls,repairCalls,responses:attempts.length,attempts,history,
    usage:sumUsage(attempts.map(x=>x.usage))};
}

export function sumUsage(rows){
  const sum=k=>rows.reduce((n,r)=>n+r[k],0);
  return {promptTokens:sum("promptTokens"),completionTokens:sum("completionTokens"),totalTokens:sum("totalTokens"),
    costUsd:sum("costUsd"),reasoningTokens:rows.every(r=>r.reasoningTokens!==null)?sum("reasoningTokens"):null,
    cachedPromptTokens:rows.every(r=>r.cachedPromptTokens!==null)?sum("cachedPromptTokens"):null,
    reasoningBreakdownMissing:rows.filter(r=>r.reasoningTokens===null).length,
    cacheBreakdownMissing:rows.filter(r=>r.cachedPromptTokens===null).length};
}
