// Unexported local proof plugin. Installs only on a new controlled OpenAI-compatible provider.
import { appendFile } from "node:fs/promises";
import { isAbsolute } from "node:path";
import { ownedOrigin } from "../request-context/boundary.ts";
import { createReceiptLedger } from "./git-guarded-admission.mjs";
import { createGuardedGitFetch } from "./git-guarded-fetch.mjs";
const object=x=>x!==null&&typeof x==="object"&&!Array.isArray(x);
export default async function plugin(_context,o){
 if(!object(o)||Object.keys(o).sort().join(",")!=="logFile,origin,providerID"||o.providerID!=="hugr-git-guarded"||
    typeof o.logFile!=="string"||!isAbsolute(o.logFile))return {};
 let origin;try{origin=ownedOrigin(o.origin);}catch{return {};}
 const ledger=createReceiptLedger(),transport=globalThis.fetch.bind(globalThis);
 let installed=false;
 return {
   config:async c=>{
     if(installed||!object(c?.provider))return;
     const p=c.provider[o.providerID];
     if(!object(p)||p.npm!=="@ai-sdk/openai-compatible"||!object(p.options)||p.options.baseURL!==origin+"/v1"||"fetch" in p.options)return;
     p.options.fetch=createGuardedGitFetch({fetch:transport,origin,ledger,record:r=>appendFile(o.logFile,JSON.stringify(r)+"\n")});
     installed=true;
   },
   "tool.execute.before":async(i,o)=>{if(installed)ledger.before(i,o);},
   "tool.execute.after":async(i,o)=>{if(installed)ledger.after(i,o);},
   "experimental.chat.messages.transform":async(_i,o)=>{if(installed)ledger.history(o);}
 };
}
