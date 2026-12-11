// Verified-publication research composition; pinned projection and admission unchanged.
// Source: w05-graphql-composition-overlay.mjs at 723eb0e73fb862d0890f335f26d8837402b095aa.
// Only recovery changes: exact disk verification completes under the publication lock.
// Installed in a disposable package; native capture and invocation remain unchanged.
import {createHash} from "node:crypto";
import {RawStore} from "../raw/index.js";
import {isFrozenQuery} from "../profiles/w05-graphql-inverse.mjs";
import {verifiedPinnedCompactProjection as verifiedProjection} from "../profiles/w05-graphql-pinned-contract.mjs";

export function exactQueryFromCurlArgs(args){
 if(!Array.isArray(args)||args.length!==3||args[0]!=="-q"||args[1]!=="-fsS")return;
 const address=args[2];
 if(typeof address!=="string"||address.length>16384||!address.startsWith("https://")||
    /[{}\[\]\\#]/u.test(address)||!(/^[\x21-\x7e]+$/u.test(address)))return;
 try{
  const u=new URL(address);
  if(u.href!==address||u.protocol!=="https:"||u.username||u.password||u.hash)return;
  const entries=[...u.searchParams];
  if(entries.length!==1||entries[0][0]!=="query")return;
  const query=entries[0][1];
  if(u.search!=="?"+new URLSearchParams([["query",query]]).toString()||!isFrozenQuery(query))return;
  return query;
 }catch{return;}
}

export function withGraphqlTerminalReport(args,legacy){
 // The original admission gate remains authoritative. Nonmatching argv retains
 // exactly the existing generic report (which is not a new GraphQL claim).
 if(!legacy)return;
 const query=exactQueryFromCurlArgs(args);
 if(query===undefined)return legacy;
 return {...legacy,async reduce(source){
  try{
   const body=verifiedProjection(source,query);
   if(body===undefined)return;
   const bytes=Buffer.from(source,"utf8");
   const digest=createHash("sha256").update(bytes).digest("hex");
   const prefix=body+"# original "+bytes.length+" bytes SHA-256 "+digest+"\n[full output: hugr-lean recall ";
   if(Buffer.byteLength(prefix+"0".repeat(32)+"]\n","utf8")>=bytes.length)return;
   const store=new RawStore();
   const id=await store.putVerified(source);
   if(!/^[a-f0-9]{32}$/u.test(id))return;
   const view=prefix+id+"]\n";
   if(Buffer.byteLength(view,"utf8")<bytes.length)return view;
  }catch{
   // The existing independent terminal broker prints its retained original.
  }
 }};
}
