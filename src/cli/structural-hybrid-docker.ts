// Internal hybrid admission candidate. Not a registered native route.
// Owns local I/O; profiles remain pure. One real locator, never best-of-N.
import type { Observation } from "../core/types.js";
import { RawStore } from "../raw/index.js";
import { byteSize, MAX_BYTES, requireShape as check, wellFormed } from "../profiles/structural/work.js";
import { buildDockerOperationalBodies, attachDockerRecall, type OperationalTier } from "../profiles/structural/docker-operational-encode.js";
import { verifyDockerOperationalView } from "../profiles/structural/docker-operational-read.js";
import { prepareBoundDocker, defaultBoundDockerDirectory } from "./structural-bound-docker.js";

type Native={admitted:false;kind:"native";selected:string;reason:string};
type Compact={admitted:true;kind:"strict"|OperationalTier;selected:string;reason:"qualified-hybrid-candidate";originalTokens:number;selectedTokens:number};
export type HybridDockerDecision=Native|Compact;
export async function prepareHybridDocker(o:Observation,count:(s:string)=>number):Promise<HybridDockerDecision>{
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
    const strict=await prepareBoundDocker(o,measured,defaultBoundDockerDirectory());
    if(strict.admitted){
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
    const store=new RawStore();
    let id:string;
    try{id=await store.put(raw);if(await store.get(id)!==raw)return native("raw-readback");}
    catch{return native("raw-storage");}
    // Prefer the richer tier; within a tier choose the least expensive
    // verified complete view using the same already-persisted locator.
    for(const tier of ["operations","roster"] as const){
      let best:{view:string;tokens:number}|undefined;
      for(const b of potential.filter(b=>b.tier===tier)){
        const view=attachDockerRecall(b.body,id);
        if(!verifyDockerOperationalView(view,o,id))return native("visible-field-verification");
        const n=measured(view);
        if(eligible(n)&&(!best||n<best.tokens||(n===best.tokens&&byteSize(view)<byteSize(best.view))))best={view,tokens:n};
      }
      if(best)return {admitted:true,kind:tier,selected:best.view,reason:"qualified-hybrid-candidate",originalTokens,selectedTokens:best.tokens};
    }
    // Do not retry publication with a different locator to pass the floor.
    // An unreferenced record, if created, expires through existing TTL.
    return native("token-floor");
  }catch{return native("processing-error");}
}
