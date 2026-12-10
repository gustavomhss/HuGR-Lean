// Local candidate composition. Recovery uses the existing structural CLI;
// preparation is not registered with any native capture route.
import type { Observation } from "../core/types.js";
import { dirname, join } from "node:path";
import { RawStore, defaultRawDirectory } from "../raw/index.js";
import { decodeBoundDocker } from "../profiles/structural/docker-bound-decode.js";
import { selectBoundDocker, type BoundDockerSelection } from "../profiles/structural/docker-bound-admission.js";

// Keep bound candidate records outside the legacy random-ID raw directory.
export function defaultBoundDockerDirectory():string{
  return join(dirname(defaultRawDirectory()),"structural-docker");
}
const openStore=(directory:string,signal?:AbortSignal)=>new RawStore({directory,viewBound:true,maxBytes:8*1024*1024,signal});
export async function recoverBoundDocker(view:string,directory:string,signal?:AbortSignal):Promise<string|undefined>{
  try{
    const inverse=decodeBoundDocker(view);if(!inverse)return;
    const original=await openStore(directory,signal).getViewBound(view);
    if(original===inverse.raw)return original;
  }catch{return undefined;}
}
/** Exact readback is required before a bound display can be admitted. */
export async function persistBoundDocker(view:string,raw:string,directory:string,signal?:AbortSignal):Promise<boolean>{
  try{
    if(decodeBoundDocker(view)?.raw!==raw)return false;
    await openStore(directory,signal).putViewBound(view,raw);
    return await recoverBoundDocker(view,directory,signal)===raw && !signal?.aborted;
  }catch{return false;}
}
export async function prepareBoundDocker(observation:Observation,count:(s:string)=>number,directory:string):Promise<BoundDockerSelection>{
  const selected=selectBoundDocker(observation,count);
  if(!selected.admitted)return selected;
  if(await persistBoundDocker(selected.selected,observation.output,directory))return selected;
  return {admitted:false,selected:observation.output,reason:"bound-storage"};
}
