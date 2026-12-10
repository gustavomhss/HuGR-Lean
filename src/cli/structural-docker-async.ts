// One-shot, deadline-bound reducer with its own RawStore lock owner PID.
// It never starts the producer or receives producer stdin/stdout/stderr.
import { fork } from "node:child_process";
import { fileURLToPath } from "node:url";
import { decodeBoundDocker } from "../profiles/structural/docker-bound-decode.js";
import { readDockerOperationalView,verifyDockerOperationalView } from "../profiles/structural/docker-operational-read.js";
import { byteSize, MAX_BYTES, wellFormed } from "../profiles/structural/work.js";
import type { Observation } from "../core/types.js";

export function validateHybridDecision(message:unknown,command:string,raw:string):string|undefined {
  try{
    if(!message||typeof message!=="object"||!("type" in message)||message.type!=="docker-hybrid-result"||
      !("decision" in message)||!message.decision||typeof message.decision!=="object")return;
    const d=message.decision;
    if(!("admitted" in d)||d.admitted!==true||!("kind" in d)||!("selected" in d)||
      !("reason" in d)||d.reason!=="qualified-hybrid-candidate"||
      !("originalTokens" in d)||!("selectedTokens" in d)||
      typeof d.originalTokens!=="number"||typeof d.selectedTokens!=="number"||
      !Number.isSafeInteger(d.originalTokens)||!Number.isSafeInteger(d.selectedTokens)||
      d.originalTokens<=0||d.selectedTokens<=0||BigInt(d.selectedTokens)*10n>BigInt(d.originalTokens)*3n||
      typeof d.selected!=="string"||!wellFormed(d.selected)||byteSize(d.selected)>MAX_BYTES||
      byteSize(d.selected)>=byteSize(raw))return;
    if(d.kind==="strict")return decodeBoundDocker(d.selected)?.raw===raw?d.selected:undefined;
    if(d.kind!=="operations"&&d.kind!=="roster")return;
    const view=readDockerOperationalView(d.selected);
    const obs:Observation={source:"shell",command,output:raw,completeness:"complete",presentation:"unknown",
      termination:{kind:"exited",code:0}};
    // Independently validate the visible associations. The trusted child
    // has already verified its real persisted original before publication.
    if(view&&view.tier===d.kind&&verifyDockerOperationalView(d.selected,obs,view.id))return d.selected;
  }catch{/* A malformed result is a native refusal. */}
}

export function boundedDockerHybrid(command:string,raw:string,signal:AbortSignal|undefined,budgetMs:number):Promise<string|undefined>{
  return new Promise(resolve=>{
    let child:ReturnType<typeof fork>;
    try{
      child=fork(fileURLToPath(new URL("./structural-docker-child.js",import.meta.url)),[],{
        stdio:["ignore","ignore","ignore","ipc"],execArgv:["--max-old-space-size=128"]
      });
    }catch{resolve(undefined);return;}
    let done=false;
    const stop=(view?:string)=>{
      if(done)return;
      done=true;clearTimeout(timer);signal?.removeEventListener("abort",abort);
      // Existing dead-owner recovery can clean an interrupted publication.
      // A late result can never publish after this completion.
      try{if(child.exitCode===null&&child.signalCode===null)child.kill("SIGKILL");}catch{/* Already exited. */}
      try{if(child.connected)child.disconnect();}catch{/* Channel already closed. */}
      child.unref();resolve(view);
    };
    const abort=()=>stop();
    const timer=setTimeout(abort,budgetMs);
    child.on("error",abort);child.once("exit",abort);
    child.once("message",(message:unknown)=>{
      if(done||signal?.aborted)return stop();
      stop(validateHybridDecision(message,command,raw));
    });
    signal?.addEventListener("abort",abort,{once:true});
    if(signal?.aborted)return abort();
    try{child.send({command,output:raw},error=>{if(error)abort();});}catch{abort();}
  });
}
