// Compare retained prior Pack vs composed anchor templates on the exact same plan.
import assert from "node:assert/strict";
import {mkdir,readFile,writeFile} from "node:fs/promises";
import path from "node:path";
import {sha} from "./codec.mjs";
import {restoreVisible,unlabel,label} from "./git-visible-plan.mjs";
import {packGitRows,restoreGitRows,MARK} from "./git-anchor-rows.mjs";
const bytes=s=>Buffer.byteLength(s,"utf8");
export function compose(raw,nativeRaw){
 assert.equal(restoreVisible(raw),nativeRaw);
 const old=JSON.parse(raw);
 assert.equal(JSON.stringify(old),raw);
 const b=unlabel(old);
 let changed=0,templates=0,templatedRows=0;
 for(const m of b.messages){
   if(m.role!=="tool"||m.content.startsWith("HUGR_CONTEXT_WIRE_V1\n"))continue;
   const r=packGitRows(m.content);
   if(!r.changed)continue;
   assert.equal(restoreGitRows(r.text),m.content);
   changed++;templates+=r.templates;templatedRows+=r.templatedRows;m.content=r.text;
 }
 const candidate=JSON.stringify(label(b));
 const decoded=unlabel(JSON.parse(candidate));
 for(const m of decoded.messages)if(m.role==="tool"&&m.content.startsWith(MARK+"\n"))m.content=restoreGitRows(m.content);
 assert.equal(JSON.stringify(label(decoded)),raw);
 assert.equal(restoreVisible(JSON.stringify(label(decoded))),nativeRaw);
 if(bytes(candidate)>=bytes(raw))return {body:raw,changed:0,templates:0,templatedRows:0};
 return {body:candidate,changed,templates,templatedRows};
}
async function main(){
 const [dir,out]=process.argv.slice(2);
 const plan=JSON.parse(await readFile(path.join(dir,"plan.json"),"utf8"));
 assert.equal(plan.schema,"context-wire-git-visible-replay-plan-1");assert.equal(plan.slots.length,18);
 await mkdir(out,{recursive:false});const rows=[];
 for(let n=1;n<=9;n++){
   const read=async arm=>{const slot=plan.slots.find(x=>x.n===n&&x.arm===arm);assert.ok(slot);const raw=await readFile(path.join(dir,slot.file),"utf8");assert.equal(sha(raw),slot.sha256);return raw;};
   const native=await read("native"),prior=await read("pack"),r=compose(prior,native);
   const file=n+"-anchor.json";await writeFile(path.join(out,file),r.body,{flag:"wx"});
   rows.push({n,file,nativeSHA256:sha(native),priorSHA256:sha(prior),candidateSHA256:sha(r.body),nativeBytes:bytes(native),priorBytes:bytes(prior),candidateBytes:bytes(r.body),changed:r.changed,templates:r.templates,templatedRows:r.templatedRows});
 }
 const report={schema:"git-anchor-composition-1",rows,externalInferenceCalls:0,productionActivation:false};
 await writeFile(path.join(out,"report.json"),JSON.stringify(report,null,2)+"\n");console.log(JSON.stringify(report));
}
if(process.argv[1]?.endsWith("/git-anchor-bench.mjs"))await main();
