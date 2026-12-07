// Single-session, receipt-bound research admission. No command execution or production registration.
// Reuse the strict lexical boundary from #212 and the qualified codec from #211.
import { toolResultSlots } from "../request-context/boundary.ts";

const MAX=2*1024*1024;
const bytes=s=>Buffer.byteLength(s,"utf8");
const record=v=>v!==null&&typeof v==="object"&&!Array.isArray(v);
const sameKeys=(v,keys)=>record(v)&&Object.keys(v).sort().join(",")===keys.slice().sort().join(",");
const id=v=>typeof v==="string"&&/^[A-Za-z0-9_-]{1,128}$/.test(v);
const reserved=/HUGR_(?:CONTEXT_WIRE|GIT_ROWS|RESULT)_V1/;
const command=/^git log --first-parent --format=%H%x09%s -n ([1-9][0-9]{0,3}) ([A-Za-z][A-Za-z0-9._/-]{0,127})$/;
function argsKey(v){
  if(!sameKeys(v,["command","description","timeout"])||typeof v.command!=="string"||typeof v.description!=="string"||
      bytes(v.description)>4096||!Number.isSafeInteger(v.timeout)||v.timeout<1||v.timeout>60000)return;
  const m=command.exec(v.command);
  if(!m||Number(m[1])>4096||m[2].includes("..")||m[2].includes("//")||m[2].endsWith("/"))return;
  return JSON.stringify([v.command,v.description,v.timeout]);
}
function rows(text){
  if(typeof text!=="string"||!text.endsWith("\n")||bytes(text)>256*1024||
     Buffer.from(text,"utf8").toString("utf8")!==text||reserved.test(text))return false;
  const list=text.slice(0,-1).split("\n");
  return list.length>0&&list.length<=4096&&list.every(l=>/^(?:[a-f0-9]{40}|[a-f0-9]{64})\t[^\u0000-\u001f\u007f]+$/u.test(l)&&bytes(l.split("\t")[1])<=2048);
}
function good(input){return record(input)&&input.tool==="bash"&&id(input.sessionID)&&id(input.callID);}
function complete(output){return record(output)&&record(output.metadata)&&output.metadata.exit===0&&output.metadata.truncated===false&&
  (output.attachments===undefined||Array.isArray(output.attachments)&&output.attachments.length===0)&&rows(output.output);}

/** One controlled provider process, one session; ambiguity permanently disables this instance.
 * A history observation is a single-use lease, never a cache of transmitted prompts.
 */
export function createReceiptLedger(){
  let session,poisoned=false,lease,usedBytes=0;
  const pending=new Map(),receipts=new Map();
  function invalidate(){poisoned=true;lease=undefined;pending.clear();receipts.clear();}
  function bind(value){if(!id(value)||(session!==undefined&&session!==value)){invalidate();return false;}session=value;return !poisoned;}
  function before(input,output){
    lease=undefined;
    try{
      if(poisoned||!good(input)||!bind(input.sessionID)||pending.has(input.callID)||receipts.has(input.callID)||
         pending.size+receipts.size>=32)return invalidate();
      const key=argsKey(output?.args);if(key===undefined)return invalidate();
      pending.set(input.callID,key);
    }catch{invalidate();}
  }
  function after(input,output){
    lease=undefined;
    try{
      if(poisoned||!good(input)||!bind(input.sessionID))return invalidate();
      const key=argsKey(input.args);
      if(key===undefined||pending.get(input.callID)!==key||!complete(output))return invalidate();
      const text=output.output;
      if((usedBytes+=bytes(text))>MAX)return invalidate();
      pending.delete(input.callID);
      receipts.set(input.callID,Object.freeze({sessionID:session,tool:"bash",key,output:text,exit:0,truncated:false}));
    }catch{invalidate();}
  }
  function history(output){
    lease=undefined;
    try{
      if(poisoned||pending.size||!Array.isArray(output?.messages)||!output.messages.length||output.messages.length>128)return;
      const ids=[],seen=new Set();
      for(const msg of output.messages){
        if(!bind(msg?.info?.sessionID)||!Array.isArray(msg.parts))return invalidate();
        for(const p of msg.parts){
          if(p?.type!=="tool")continue;
          if(p.sessionID!==session||!id(p.callID)||p.tool!=="bash"||seen.has(p.callID)||p.state?.status!=="completed")return invalidate();
          const r=receipts.get(p.callID);
          if(!r||r.sessionID!==session||argsKey(p.state.input)!==r.key||p.state.output!==r.output||
             p.state.metadata?.exit!==0||p.state.metadata?.truncated!==false)return invalidate();
          seen.add(p.callID);ids.push(p.callID);
        }
      }
      lease=Object.freeze({sessionID:session,ids:Object.freeze(ids),receipts:new Map(ids.map(i=>[i,receipts.get(i)]))});
    }catch{invalidate();}
  }
  function take(){const result=poisoned?undefined:lease;lease=undefined;return result;}
  return {before,after,history,take,get poisoned(){return poisoned;}};
}

/** Complete strict canonical request only. Match each actual wire result to its exact
 * before/after/history receipt. Unsupported shapes or partial success are whole-body fallback.
 */
export function admitGitBody(raw,lease){
  try{
    if(typeof raw!=="string"||bytes(raw)>MAX||reserved.test(raw)||!lease||!id(lease.sessionID)||!Array.isArray(lease.ids))return;
    const slots=toolResultSlots(raw);
    if(!slots||slots.length!==lease.ids.length||slots.length>32)return;
    const b=JSON.parse(raw);
    if(JSON.stringify(b)!==raw||b.model!=="boundary"||!Array.isArray(b.tools)||!Array.isArray(b.messages)||b.messages.length>128)return;
    let pendingCall,at=0;const seen=new Set();
    for(const m of b.messages){
      if(!record(m)||m.function_call!==undefined)return;
      if(m.role==="tool"){
        if(!sameKeys(m,["role","tool_call_id","content"])||!pendingCall||m.tool_call_id!==pendingCall.id||
           m.tool_call_id!==lease.ids[at]||slots[at]?.toolCallID!==m.tool_call_id||!rows(m.content))return;
        const r=lease.receipts.get(m.tool_call_id);
        if(!r||r.sessionID!==lease.sessionID||r.tool!=="bash"||r.key!==pendingCall.key||r.output!==m.content||r.exit!==0||r.truncated!==false)return;
        at++;pendingCall=undefined;continue;
      }
      if(pendingCall||m.tool_call_id!==undefined)return;
      if(m.role==="assistant"&&m.tool_calls!==undefined){
        if(!sameKeys(m,["role","content","tool_calls"])||(typeof m.content!=="string"&&m.content!==null)||!Array.isArray(m.tool_calls)||m.tool_calls.length!==1)return;
        const c=m.tool_calls[0];
        if(!sameKeys(c,["id","type","function"])||!id(c.id)||seen.has(c.id)||c.type!=="function"||
           !sameKeys(c.function,["name","arguments"])||c.function.name!=="bash"||typeof c.function.arguments!=="string"||
           bytes(c.function.arguments)>8192)return;
        const args=JSON.parse(c.function.arguments);
        if(JSON.stringify(args)!==c.function.arguments)return;
        const key=argsKey(args);if(key===undefined)return;
        seen.add(c.id);pendingCall={id:c.id,key};
      }else if(!["system","user","assistant"].includes(m.role)||!sameKeys(m,["role","content"])||typeof m.content!=="string")return;
    }
    if(pendingCall||at!==slots.length||seen.size!==at)return;
    return {slots,body:b,receipts:lease.receipts};
  }catch{return;}
}
