// One-shot Docker reducer, not a producer. A distinct PID is intentional:
// RawStore locks are process-owned. Do not kill a thread holding a live
// parent's lock. No producer descriptor or executable invocation is owned.
import { prepareHybridDocker } from "./structural-hybrid-docker.js";
import { openTokenizer } from "./structural-tokenizer.js";
import { dockerHybridCommand } from "./structural-docker-family.js";
import { MAX_BYTES, byteSize, wellFormed } from "../profiles/structural/work.js";

if(process.send){
  process.once("disconnect",()=>process.exit(0));
  process.once("message",async(data:unknown)=>{
    let decision:unknown;
    try{
      if(data&&typeof data==="object"&&"command" in data&&"output" in data&&
        typeof data.command==="string"&&typeof data.output==="string"&&
        dockerHybridCommand(data.command)===data.command&&wellFormed(data.output)&&
        byteSize(data.output)<=MAX_BYTES){
        let tokenizer:ReturnType<typeof openTokenizer>|undefined;
        decision=await prepareHybridDocker({
          source:"shell",command:data.command,output:data.output,completeness:"complete",
          presentation:"unknown",termination:{kind:"exited",code:0}
        },text=>{
          tokenizer??=openTokenizer();
          return tokenizer.encode(text,[],[]).length;
        });
      }
    }catch{/* Preserve native on every error. */}
    // Sent only after the candidate's existing exact persistence/readback.
    if(process.connected)process.send?.({type:"docker-hybrid-result",decision},()=>process.disconnect?.());
  });
}
