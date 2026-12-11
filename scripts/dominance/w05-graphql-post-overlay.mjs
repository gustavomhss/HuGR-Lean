// Disposable POST composer. Actual argv binds the query; inherited stdin is
// untouched. The verified numeric recovery block is retained byte-for-byte.
import {createHash} from "node:crypto";
import {RawStore} from "../raw/index.js";
import {exactQueryFromPostArgs} from "../profiles/w05-graphql-post-projection.mjs";
import {verifiedNumericCompactProjection as verifiedProjection} from "../profiles/w05-graphql-numeric-projection.mjs";

export function withGraphqlPostTerminalReport(args,legacy){
 const query=exactQueryFromPostArgs(args);
 if(query===undefined)return legacy;
 return {async reduce(source){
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
