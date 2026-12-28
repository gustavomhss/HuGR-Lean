import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
const cmd="bun test test/benchmark-visible-budget.test.ts test/context-budget.test.ts test/prompt-estimate.test.ts --timeout 30000";
const h=(s:string)=>createHash("sha256").update(s).digest("hex");
export default function(pi:any) {
 pi.on("tool_execution_end",(e:any)=> {
   if(/^[a-zA-Z0-9_-]{1,50}$/.test(e.toolName))process.stderr.write("PILOT_TOOL "+JSON.stringify({name:e.toolName,error:e.isError===true,executed:typeof e.durationMs==="number"})+"\n");
 });
 pi.on("tool_result",(e:any)=>{
   if(e.toolName!=="bash" || ![cmd,"cat ../../package.json"].includes(e.input.command) || !Array.isArray(e.content) || e.content.length!==1 || e.content[0]?.type!=="text")return;
   const raw=e.content[0].text;if(typeof raw!=="string")return;
   const code=e.structuredContent?.exit_code;
   const complete=e.structuredContent?.truncated===false || (e.details?.truncation===undefined && !e.details?.fullOutputPath);
   const manifest=e.input.command==="cat ../../package.json";
   const rec:any={tool:"bash",command:manifest?"workspace_manifest":"public_tests",code:typeof code==="number"?code:(e.isError?1:0),complete:complete===true,mode:process.env.PILOT_ARM,before:Buffer.byteLength(raw),after:Buffer.byteLength(raw),raw_sha256:h(raw),shown_sha256:h(raw),recovered:false};
   let result;
   try {
    if(process.env.PILOT_ARM==="lean" && !e.isError && rec.code===0 && complete===true) {
     const f=spawnSync("hugr-lean",["filter","--receipt",...(manifest?["--format","json"]:["--command",cmd]),"--complete","--exit-code","0"],{input:Buffer.from(raw),encoding:"buffer",maxBuffer:4*1024*1024,timeout:30000});
     rec.filter_exit=f.status;rec.filter_bytes=f.stdout?.length??0;
     if(f.status===0&&f.stderr.length&&f.stdout.length){
      const receipt=JSON.parse(f.stderr.toString()),id=receipt.id;rec.receipt_has_id=typeof id==="string";
      if(typeof id==="string"&&/^[a-f0-9]{32}$/.test(id)) {
       const recovery=spawnSync("hugr-lean",["recall",id],{encoding:"buffer",maxBuffer:4*1024*1024,timeout:30000});
       const out=f.stdout.toString("utf8")+"\n[full output: hugr-lean recall "+id+"]";
       if(recovery.status===0&&recovery.stdout.equals(Buffer.from(raw))&&Buffer.byteLength(out)<rec.before) {
        rec.after=Buffer.byteLength(out);rec.shown_sha256=h(out);rec.recovered=true;rec.recall_sha256=h(recovery.stdout.toString("utf8"));result={content:[{type:"text",text:out}]};
       }
      }
     }
    }
   } catch {rec.hook_fault=true;}
   process.stderr.write("PILOT_HOOK "+JSON.stringify(rec)+"\n");return result;
 });
}
