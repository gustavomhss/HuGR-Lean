// Research-only, pure admission for an actual literal-body HTTPS POST argv.
// No stdin access, command rewriting, transport, storage or runtime dependency.
import {isFrozenQuery} from "./w05-graphql-inverse.mjs";
import {verifiedNumericCompactProjection} from "./w05-graphql-numeric-projection.mjs";

const PREFIX=["-q","-fsS","--request","POST","--header","Content-Type: application/json","--data-raw"];
export function exactQueryFromPostArgs(args){
 if(!Array.isArray(args)||args.length!==9||PREFIX.some((value,index)=>args[index]!==value))return;
 const body=args[7],address=args[8];
 if(typeof body!=="string"||body.length>32768||typeof address!=="string"||address.length>16384||
    !address.startsWith("https://")||/[{}\[\]\\?#]/u.test(address)||!(/^[\x21-\x7e]+$/u.test(address)))return;
 try{
  const url=new URL(address);
  if(url.href!==address||url.protocol!=="https:"||url.username||url.password||url.search||url.hash)return;
  const value=JSON.parse(body);
  if(value===null||Array.isArray(value)||typeof value!=="object"||Object.keys(value).length!==1||
     !Object.hasOwn(value,"query")||typeof value.query!=="string"||!isFrozenQuery(value.query))return;
  // This rejects duplicate members, alternative escapes, whitespace and other
  // JSON spellings without trusting JSON.parse's last-member-wins behavior.
  if(JSON.stringify({query:value.query})!==body)return;
  return value.query;
 }catch{return;}
}

export function verifiedPostProjection(source,args,diagnostic){
 const query=exactQueryFromPostArgs(args);
 if(query===undefined)return;
 return verifiedNumericCompactProjection(source,query,diagnostic);
}
