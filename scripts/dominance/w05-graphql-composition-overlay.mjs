// Pinned compact composition of the frozen research foreground report.
// Source: w05-graphql-native-overlay.mjs at ac1694aae66f7c21c0061362deb953cfa92565f0.
// Only the projection import changes; capture and recovery logic stay identical.
// Installed only in a disposable copy of the actual package in the test.
// No new executable, shell interception, command rewrite, stdin or network I/O.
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
   const id=await store.put(source);
   if(!/^[a-f0-9]{32}$/u.test(id))return;
   const restored=await store.get(id);
   if(restored===undefined||!Buffer.from(restored,"utf8").equals(bytes))return;
   const view=prefix+id+"]\n";
   if(Buffer.byteLength(view,"utf8")<bytes.length)return view;
  }catch{
   // The existing independent terminal broker prints its retained original.
  }
 }};
}
