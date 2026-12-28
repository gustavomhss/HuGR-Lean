import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { appendFileSync } from "node:fs";
const digest=s=>createHash("sha256").update(s).digest("hex");
const command="tsx --test tests/competency-visible.test.ts tests/recall.test.ts tests/profile-json-layout.test.ts";
export default async function plugin() {
 return {"tool.execute.after":async(input,out)=>{
  if(input.tool!=="bash"||input.args?.command!==command||typeof out.output!=="string")return;
  const native=out.output,before=Buffer.byteLength(native);
  const log={tool:"bash",command:"public_tests",code:out.metadata?.exit,truncated:out.metadata?.truncated,before,raw_sha256:digest(native),mode:process.env.PILOT_ARM,after:before,shown_sha256:digest(native),recovered:false};
  try {
   if(process.env.PILOT_ARM==="lean"&&out.metadata?.exit===0&&out.metadata?.truncated===false){
    const f=spawnSync("hugr-lean",["filter","--receipt","--command",command,"--complete","--exit-code","0"],{input:Buffer.from(native),encoding:"buffer",maxBuffer:4*1024*1024,timeout:30000});
    if(f.status===0&&f.stderr.length&&f.stdout.length){
     const receipt=JSON.parse(f.stderr.toString()), id=receipt.id;
     if(typeof id==="string"&&/^[0-9a-f]{32}$/.test(id)){
      const recovery=spawnSync("hugr-lean",["recall",id],{encoding:"buffer",maxBuffer:4*1024*1024,timeout:30000});
      const output=f.stdout.toString("utf8")+"\n[full output: hugr-lean recall "+id+"]";
      if(recovery.status===0&&recovery.stdout.equals(Buffer.from(native))&&Buffer.byteLength(output)<before){
       out.output=output;log.after=Buffer.byteLength(output);log.shown_sha256=digest(output);log.recovered=true;log.recall_sha256=digest(recovery.stdout);
      }
     }
    }
   }
  } catch { log.hook_fault=true; }
  appendFileSync("/session/hook.jsonl",JSON.stringify(log)+"\n");
 }};
}
