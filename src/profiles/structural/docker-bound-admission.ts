// Candidate-only strict 70% admission. This does not modify the v1
// portable document or activate any native capture route.
import type { Observation } from "../../core/types.js";
import { dockerPsProfile } from "../docker-ps.js";
import { renderReduction } from "../../core/structured-render.js";
import { proposeBoundGrouped, proposeBoundScoped, type BoundDockerProposal } from "./docker-bound-encode.js";
import { decodeBoundDocker } from "./docker-bound-decode.js";
import { dockerStateSummary, withDockerStateHeader } from "./docker-state-summary.js";
import { byteSize, createWorkBudget, MAX_BYTES, requireShape, wellFormed } from "./work.js";

type Refusal = { admitted:false; selected:string; reason:string; originalTokens?:number; viewTokens?:number };
type Admission = { admitted:true; selected:string; reason:"qualified-bound-candidate"; kind:string; originalTokens:number; viewTokens:number };
export type BoundDockerSelection = Refusal | Admission;
export function selectBoundDocker(observation:Observation,count:(s:string)=>number):BoundDockerSelection{
  const raw=observation.output;
  const native=(reason:string):Refusal=>({admitted:false,selected:raw,reason});
  if(typeof raw!=="string"||!wellFormed(raw)||byteSize(raw)>MAX_BYTES||
    observation.source!=="shell"||observation.completeness!=="complete"||observation.presentation!=="unknown"||
    observation.termination?.kind!=="exited"||observation.termination.code!==0||
    !["docker ps","docker ps -a","docker ps --all"].includes(observation.command))return native("observation");
  try{
    const reduction=dockerPsProfile.reduce(raw,observation);if(!reduction)return native("profile-grammar");
    const tsv=renderReduction(raw,reduction),work=createWorkBudget();
    // Bound both the number of exact tokenizer calls and their cumulative
    // input bytes. A counter failure or exhausted work retains native.
    let calls=0,charged=0;
    const measured=(s:string):number=>{
      charged+=byteSize(s);requireShape(++calls<=256&&charged<=2*1024*1024,"token work budget");
      const n=count(s);requireShape(Number.isSafeInteger(n)&&n>0,"invalid token count");return n;
    };
    const originalTokens=measured(raw);
    let best: { proposal:BoundDockerProposal; tokens:number }|undefined;
    const offer=(proposal:BoundDockerProposal)=>{
      if(byteSize(proposal.view)>=byteSize(raw))return;
      const decoded=decodeBoundDocker(proposal.view);
      if(!decoded||decoded.raw!==raw||decoded.tsv!==tsv)return;
      const tokens=measured(proposal.view);
      if(!best||tokens<best.tokens||(tokens===best.tokens&&byteSize(proposal.view)<byteSize(best.proposal.view)))best={proposal,tokens};
    };
    const eligible=(n:number)=>BigInt(n)*10n<=BigInt(originalTokens)*3n;
    for(const p of proposeBoundGrouped(tsv,work))offer(p);
    // Prefer the bounded, simple deterministic formats. Only use the scoped
    // grammar if none already meets the actual complete-document floor.
    if(!best||!eligible(best.tokens)){
      const p=proposeBoundScoped(tsv,measured,work);if(p)offer(p);
    }
    if(!best)return {...native("no-exact-proposal"),originalTokens};
    if(!eligible(best.tokens))return {...native("token-floor"),originalTokens,viewTokens:best.tokens};
    let selected=best.proposal.view,viewTokens=best.tokens;
    // Prefer directly usable counts only within the existing complete-view
    // budget. An optional field must not remove an already qualified view.
    const summary=dockerStateSummary(tsv),counted=withDockerStateHeader(selected,tsv);
    for(const augmented of [counted,summary===undefined?undefined:summary+best.proposal.view]){
      if(augmented===undefined)continue;
      if(byteSize(augmented)<byteSize(raw)&&byteSize(augmented)<=MAX_BYTES){
        const inverse=decodeBoundDocker(augmented);
        requireShape(inverse?.raw===raw&&inverse.tsv===tsv,"state summary verification");
        const tokens=measured(augmented);
        if(eligible(tokens)){selected=augmented;viewTokens=tokens;break;}
      }
    }
    return {admitted:true,selected,reason:"qualified-bound-candidate",kind:best.proposal.kind,originalTokens,viewTokens};
  }catch{return native("processing-error");}
}
