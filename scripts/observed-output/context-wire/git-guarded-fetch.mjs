// Research-only composition at the final SDK fetch boundary. No global fetch patch.
import { captureInit, ownedOrigin, toolResultSlots } from "../request-context/boundary.ts";
import { admitGitBody } from "./git-guarded-admission.mjs";
import { compactWire,sha } from "./codec.mjs";
import { restoreWire } from "./restore.mjs";
import { label,unlabel } from "./git-visible-plan.mjs";
import { compose } from "./git-anchor-bench.mjs";
import { restoreGitRows,MARK } from "./git-anchor-rows.mjs";
const size=s=>Buffer.byteLength(s,"utf8");
function outside(raw,slots){
 let cursor=0,out="";
 for(const s of slots){out+=raw.slice(cursor,s.start)+'""';cursor=s.end;}
 return out+raw.slice(cursor);
}
export function restoreGuarded(raw){
 const b=unlabel(JSON.parse(raw));
 for(const m of b.messages)if(m.role==="tool"&&m.content.startsWith(MARK+"\n"))m.content=restoreGitRows(m.content);
 return restoreWire(JSON.stringify(b));
}
export function guardedDecision(raw,lease){
 const fallback=reason=>({forwarded:raw,changed:false,reason,anchors:0,references:0});
 try{
   const admitted=admitGitBody(raw,lease);
   if(!admitted)return fallback("unsupported-or-unbound");
   if(!admitted.slots.length)return fallback("no-tool-results");
   const prior=compactWire(raw,admitted.receipts);
   const native=JSON.stringify(label(admitted.body)),packed=JSON.stringify(label(JSON.parse(prior.body)));
   const r=compose(packed,native),wire=r.body;
   if(size(wire)>=size(raw))return fallback("no-net-gain");
   const slots=toolResultSlots(wire);
   if(!slots||slots.length!==admitted.slots.length||outside(raw,admitted.slots)!==outside(wire,slots)||restoreGuarded(wire)!==raw)
     return fallback("verification-failed");
   return {forwarded:wire,changed:true,reason:"exact-composition",anchors:r.changed,references:prior.references};
 }catch{return fallback("guard-failed");}
}
/** Only the owned loopback endpoint is admitted. Recorder failure before dispatch sends
 * the original once; transport errors propagate without retries. The caller's init is never mutated.
 */
export function createGuardedGitFetch({fetch:transport,origin,ledger,record}){
 origin=ownedOrigin(origin);
 if(typeof transport!=="function"||typeof record!=="function"||typeof ledger?.take!=="function")throw Error("invalid fixture");
 let ordinal=0;
 return async (input,init)=>{
   const captured=captureInit(input,init,origin);
   if(!captured)return transport(input,init);
   const {target,init:snapshot}=captured;
   snapshot.signal?.throwIfAborted();
   const raw=snapshot.body,lease=ledger.take(),d=guardedDecision(raw,lease);
   let forwarded=d.forwarded;
   const receipt=Object.freeze({ordinal:++ordinal,original:raw,...d,originalSHA256:sha(raw),forwardedSHA256:sha(d.forwarded),sessionID:lease?.sessionID??null});
   try{await record(receipt);}catch{forwarded=raw;}
   snapshot.signal?.throwIfAborted();
   return transport(target,{...snapshot,body:forwarded});
 };
}
