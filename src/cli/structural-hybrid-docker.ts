// Internal hybrid admission candidate. Not a registered native route.
// Owns local I/O; profiles remain pure. One real locator, never best-of-N.
import type { Observation } from "../core/types.js";
import { persistRawDocker } from "./structural-docker-storage.js";
import { selectBoundDocker } from "../profiles/structural/docker-bound-admission.js";
import type { HybridDockerPersistence } from "./structural-docker-protocol.js";
import { byteSize, MAX_BYTES, requireShape as check, wellFormed } from "../profiles/structural/work.js";
import { buildDockerOperationalBodies, attachDockerRecall, type OperationalTier } from "../profiles/structural/docker-operational-encode.js";
import { verifyDockerOperationalView } from "../profiles/structural/docker-operational-read.js";
import { persistBoundDocker, defaultBoundDockerDirectory } from "./structural-bound-docker.js";

type Native={admitted:false;kind:"native";selected:string;reason:string};
type Compact={admitted:true;kind:"strict"|OperationalTier;selected:string;reason:"qualified-hybrid-candidate";originalTokens:number;selectedTokens:number};
export type HybridDockerDecision=Native|Compact;
export async function prepareHybridDocker(o:Observation,count:(s:string)=>number,persistence?:HybridDockerPersistence):Promise<HybridDockerDecision>{
  const raw=o.output;
  const native=(reason:string):Native=>({admitted:false,kind:"native",selected:raw,reason});
  if(typeof raw!=="string"||!wellFormed(raw)||byteSize(raw)>MAX_BYTES||o.source!=="shell"||
    o.completeness!=="complete"||o.presentation!=="unknown"||o.termination?.kind!=="exited"||o.termination.code!==0||
    !["docker ps","docker ps -a","docker ps --all"].includes(o.command))return native("observation");
  try{
    // Shared exact token accounting across the two stages, bounded and
    // memoized; count failures never become permission to try another tier.
    const memo=new Map<string,number>();let calls=0,charged=0;
    const measured=(s:string):number=>{
      const old=memo.get(s);if(old!==undefined)return old;
      charged+=byteSize(s);check(++calls<=384&&charged<=4*1024*1024,"hybrid token work limit");
      const n=count(s);check(Number.isSafeInteger(n)&&n>0,"invalid token count");memo.set(s,n);return n;
    };
    const originalTokens=measured(raw);
    const eligible=(n:number)=>BigInt(n)*10n<=BigInt(originalTokens)*3n;
    const strict=selectBoundDocker(o,measured);
    if(strict.admitted){
      // The native computation worker delegates all storage to a separate
      // process. Direct candidate callers retain the existing local adapter.
      if(!(await (persistence?persistence.bind(strict.selected):persistBoundDocker(strict.selected,raw,defaultBoundDockerDirectory()))))
        return native("strict-bound-storage");
      const n=measured(strict.selected);
      if(!eligible(n)||byteSize(strict.selected)>=byteSize(raw))return native("strict-admission");
      return {admitted:true,kind:"strict",selected:strict.selected,reason:"qualified-hybrid-candidate",originalTokens,selectedTokens:n};
    }
    // A real processing/storage error is not grounds to degrade the
    // information tier. Only a recognized no-proposal/floor refusal may.
    if(strict.reason!=="token-floor"&&strict.reason!=="no-exact-proposal")return native("strict-"+strict.reason);
    const bodies=buildDockerOperationalBodies(o,measured);
    if(!bodies)return native("operational-grammar");
    // This placeholder is solely a fixed-length byte check, never used
    // for token admission. Both tiers use the same one real raw locator.
    const potential=bodies.filter(b=>byteSize(attachDockerRecall(b.body,"0".repeat(32)))<byteSize(raw)&&
      byteSize(attachDockerRecall(b.body,"0".repeat(32)))<=MAX_BYTES);
    if(!potential.length)return native("byte-floor");
    const stored=await (persistence?persistence.raw():persistRawDocker(raw));
    if(stored.status!=="stored")return native(stored.status==="readback"?"raw-readback":"raw-storage");
    const id=stored.id;
    // Preserve information-tier preference. Within a tier, prefer counted
    // headers or literal state blocks when the actual complete view qualifies.
    for(const tier of ["operations","roster"] as const){
      let best:{view:string;tokens:number;summary?:string}|undefined;
      let readable:{view:string;tokens:number}|undefined;
      for(const b of potential.filter(b=>b.tier===tier)){
        const view=attachDockerRecall(b.body,id);
        if(!verifyDockerOperationalView(view,o,id))return native("visible-field-verification");
        const n=measured(view);
        if(eligible(n)){
          if(b.readable){
            if(!readable||n<readable.tokens||(n===readable.tokens&&byteSize(view)<byteSize(readable.view)))
              readable={view,tokens:n};
          }else if(!best||n<best.tokens||(n===best.tokens&&byteSize(view)<byteSize(best.view)))
            best={view,tokens:n,...(b.summary===undefined?{}:{summary:b.summary})};
        }
        if(b.counted!==undefined){
          const counted=attachDockerRecall(b.counted,id);
          if(byteSize(counted)<byteSize(raw)&&byteSize(counted)<=MAX_BYTES){
            check(verifyDockerOperationalView(counted,o,id),"state header verification");
            const tokens=measured(counted);
            if(eligible(tokens)&&(!readable||tokens<readable.tokens||
              (tokens===readable.tokens&&byteSize(counted)<byteSize(readable.view))))
              readable={view:counted,tokens};
          }
        }
      }
      if(readable)return {admitted:true,kind:tier,selected:readable.view,reason:"qualified-hybrid-candidate",
        originalTokens,selectedTokens:readable.tokens};
      if(best){
        let selected=best.view,selectedTokens=best.tokens;
        if(best.summary!==undefined){
          const augmented=best.summary+selected;
          if(byteSize(augmented)<byteSize(raw)&&byteSize(augmented)<=MAX_BYTES){
            check(verifyDockerOperationalView(augmented,o,id),"state summary verification");
            const n=measured(augmented);
            if(eligible(n)){selected=augmented;selectedTokens=n;}
          }
        }
        return {admitted:true,kind:tier,selected,reason:"qualified-hybrid-candidate",originalTokens,selectedTokens};
      }
    }
    // Do not retry publication with a different locator to pass the floor.
    // An unreferenced record, if created, expires through existing TTL.
    return native("token-floor");
  }catch{return native("processing-error");}
}
