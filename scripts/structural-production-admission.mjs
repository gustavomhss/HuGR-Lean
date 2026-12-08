// Research admission pilot. Never installed or registered as a production profile.
import { getProfiles, tokenizeCommand } from "../dist/core/index.js";
import { renderReduction } from "../dist/core/structured-render.js";
import { pilotDocker } from "./structural-pilot-docker.mjs";
import { pilotTurbo } from "./structural-pilot-turbo.mjs";
import { decodeCompactDocker } from "./showcase-compact-docker-decoder.mjs";
import { decodeVectorView } from "./showcase-vector-decoder.mjs";

const MAX_BYTES=131072;
export function selectStructural(observation,cost){
  const raw=observation?.output;
  const native=(reason,extra={})=>({selected:raw,admitted:false,reason,...extra});
  if(typeof raw!=="string"||!raw.isWellFormed()||Buffer.byteLength(raw)>MAX_BYTES||
     observation.source!=="shell"||observation.completeness!=="complete"||
     observation.presentation!=="unknown"||observation.termination?.kind!=="exited"||
     observation.termination.code!==0||typeof observation.command!=="string"||
     observation.command.length>2048)return native("observation");
  try{
    const argv=tokenizeCommand(observation.command);
    if(!argv)return native("command");
    const profile=getProfiles().find(p=>["docker-ps","turbo"].includes(p.id)&&p.match(argv));
    if(!profile)return native("command");
    const reduction=profile.reduce(raw,observation);
    if(!reduction)return native("profile-grammar");
    const checked=renderReduction(raw,reduction);
    const proposal=profile.id==="docker-ps"?pilotDocker(raw,checked):pilotTurbo(raw);
    if(proposal===undefined)return native("no-proposal",{profile:profile.id});
    const inverse=profile.id==="docker-ps"?decodeCompactDocker(proposal):decodeVectorView(proposal);
    if(inverse.raw!==raw||(profile.id==="docker-ps"&&inverse.tsv!==checked))
      return native("inverse");
    // The exact emitted view, not its payload alone, is charged. A fixed local
    // tokenizer is supplied by the qualification harness, never a model oracle.
    // A production dependency, runtime limits and tokenizer support need review.
    const originalTokens=cost(raw),viewTokens=cost(proposal);
    if(!Number.isSafeInteger(originalTokens)||originalTokens<=0||
       !Number.isSafeInteger(viewTokens)||viewTokens<=0)return native("token-accounting");
    if(BigInt(viewTokens)*5n>BigInt(originalTokens)*3n)
      return native("token-floor",{profile:profile.id,originalTokens,viewTokens});
    return {selected:proposal,admitted:true,reason:"qualified-local-pilot",profile:profile.id,
      originalTokens,viewTokens};
  }catch{return native("processing-error");}
}
