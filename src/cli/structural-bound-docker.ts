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
const openStore=(directory:string)=>new RawStore({directory,viewBound:true,maxBytes:8*1024*1024});
export async function recoverBoundDocker(view:string,directory:string):Promise<string|undefined>{
  try{
    const inverse=decodeBoundDocker(view);if(!inverse)return;
    const original=await openStore(directory).getViewBound(view);
    if(original===inverse.raw)return original;
  }catch{return undefined;}
}
export async function prepareBoundDocker(observation:Observation,count:(s:string)=>number,directory:string):Promise<BoundDockerSelection>{
  const selected=selectBoundDocker(observation,count);
  if(!selected.admitted)return selected;
  try{
    await openStore(directory).putViewBound(selected.selected,observation.output);
    if(await recoverBoundDocker(selected.selected,directory)===observation.output)return selected;
  }catch{/* Keep native on every storage, capacity or readback failure. */}
  return {admitted:false,selected:observation.output,reason:"bound-storage"};
}
