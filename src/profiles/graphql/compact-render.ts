import type {Diagnostic, DirectMetadata, StandardManifest, StandardScalar} from "./types.js";
interface CompactToken {raw: string;kind: "word" | "string" | "punct" | "literal";end: number}
// Presentation-only research codec. Admission and schema semantics remain in
// the frozen guard. All standard definitions and descriptions stay inline.
import {isDeepStrictEqual} from "node:util";
import {parseJson} from "../../core/structured-json.js";
import {guardedProjection} from "./admission-guard.js";
import {inverseDirect,FROZEN_REFERENCE_DEPTH} from "./inverse.js";
import {LABEL,START,MID,END} from "./direct-render.js";

export const COMPACT_LABEL="# GraphQL introspection SDL (compact v1). Complete facts; metadata = [type order, directive order, standard scalars [name, description]].\n# metadata: ";
const MAX=1048576,SCALARS=new Set(["String","Boolean","Int","Float","ID"]);
const need: (ok: unknown)=>asserts ok = ok=>{if(!ok)throw Error("COMPACT_FORMAT");};
const exactKeys=(x: unknown,keys: readonly string[])=>x&&typeof x==="object"&&!Array.isArray(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
function names(text: unknown): string[] {
 need(typeof text==="string"&&text.length<=262144);
 const xs=text.split(" ");need(xs.length<=1024&&new Set(xs).size===xs.length);
 need(xs.every(x=>x.length<=256&&/^[_A-Za-z][_0-9A-Za-z]*$/u.test(x)));return xs;
}
function split<T>(body: string,label: string){
 need(typeof body==="string"&&body.length<=MAX&&body.isWellFormed()&&body.startsWith(label)&&body.endsWith(END));
 const a=body.indexOf("\n"+START,label.length),b=body.indexOf(MID,a+1+START.length);
 need(a>=0&&b>a&&body.lastIndexOf(MID)===b);
 const json=body.slice(label.length,a);need(parseJson(json));
 return {metadata:JSON.parse(json) as T,application:body.slice(a+1+START.length,b),standard:body.slice(b+MID.length,-END.length)};
}
function expandMetadata(packed: unknown): DirectMetadata {
 need(Array.isArray(packed)&&packed.length===3);
 const typeOrder=names(packed[0]),directiveOrder=names(packed[1]),tuples=packed[2];
 need(Array.isArray(tuples)&&tuples.length<=5);
 const seen=new Set<string>(),standardScalars=tuples.map((row: unknown): StandardScalar=>{
  need(Array.isArray(row)&&row.length===2);
  const [name,description]=row;
  need(SCALARS.has(name)&&!seen.has(name));seen.add(name);
  need(description===null||(typeof description==="string"&&description.length<=65536&&description.isWellFormed()));
  return {kind:"SCALAR",name,description,specifiedByURL:null,fields:null,inputFields:null,
   interfaces:null,enumValues:null,possibleTypes:null,isOneOf:null};
 });
 return {typeOrder,directiveOrder,standardScalars};
}
// This lexer removes only ignored syntax whitespace. Complete literal spans
// following '=' retain their original spelling, including commas and spaces.
// A union '=' followed by a member name is a harmless one-token literal span.
export function compactSDL(text: string): string {
 need(typeof text==="string"&&text.length<=MAX&&text.isWellFormed());
 let at=0,count=0,depth=0,previous: string | null=null,afterEquals=false,out="";
 const skip=(p: number)=>{while(p<text.length&&/[ \t\r\n,]/u.test(text[p]!))p++;return p;};
 function token(p: number): CompactToken {
  need(p<text.length&&++count<=100000);
  const c=text[p]!;let m: RegExpExecArray | string[] | null,kind: CompactToken["kind"];
  if(c==='"'){
   need(!text.startsWith('"""',p));
   m=/^"(?:[^"\\\u0000-\u001f]|\\(?:["\\/bfnrt]|u[0-9A-Fa-f]{4}))*"/u.exec(text.slice(p));
   need(m);need(JSON.parse(m[0]).isWellFormed());kind="string";
  }else if(/[_A-Za-z]/u.test(c)){m=/^[_A-Za-z][_0-9A-Za-z]*/u.exec(text.slice(p));kind="word";}
  else if(/[-0-9]/u.test(c)){m=/^-?(?:0|[1-9][0-9]*)(?:\.[0-9]+)?(?:[eE][+-]?[0-9]+)?/u.exec(text.slice(p));need(m);kind="word";}
  else{need("!():=@[]{|&}".includes(c));m=[c];kind="punct";}
  return {raw:m![0]!,kind,end:p+m![0]!.length};
 }
 function literal(p: number,level=0): number {
  need(level<=16);
  const first=token(p);
  if(first.raw==="["||first.raw==="{"){
   const object=first.raw==="{",end=object?"}":"]";let q=skip(first.end);
   while(text[q]!==end){
    need(q<text.length);
    if(object){
     const key=token(q);need(key.kind==="word"&&/^[_A-Za-z][_0-9A-Za-z]*$/u.test(key.raw));
     q=skip(key.end);need(text[q]===":");q=skip(q+1);
    }
    q=skip(literal(q,level+1));
   }
   return q+1;
  }
  need(first.kind==="word"||first.kind==="string");return first.end;
 }
 while(true){
  const begin=at;at=skip(at);if(at===text.length)break;
  let t=token(at),head=t.kind,tail=t.kind,protectedLiteral=false;
  if(afterEquals){
   const end=literal(at);t={raw:text.slice(at,end),kind:"literal",end};
   tail=t.raw.endsWith('"')?"string":/[_0-9A-Za-z]$/u.test(t.raw)?"word":"punct";
   protectedLiteral=true;afterEquals=false;
  }
  if(previous!==null){
   const separator=depth===0&&text.slice(begin,at).includes("\n")?"\n":
    (previous==="word"&&(head==="word"||head==="string"))||(previous==="string"&&head==="string")?" ":"";
   out+=separator;
  }
  out+=t.raw;previous=tail;at=t.end;
  if(!protectedLiteral&&t.kind==="punct"){
   if("([{".includes(t.raw))depth++;
   if(")]}".includes(t.raw))need(--depth>=0);
   if(t.raw==="=")afterEquals=true;
  }
 }
 need(depth===0&&!afterEquals&&out.length<=MAX);return out;
}
export function compactSections(body: string){
 const parts=split(body,COMPACT_LABEL);expandMetadata(parts.metadata);return parts;
}
export function expandCompact(body: string){
 const parts=compactSections(body),meta=expandMetadata(parts.metadata);
 const expanded=LABEL+JSON.stringify(meta)+"\n"+START+parts.application+MID+parts.standard+END;
 need(expanded.length<=MAX);return expanded;
}
export function inverseCompact(body: string){
 return inverseDirect(expandCompact(body),FROZEN_REFERENCE_DEPTH);
}
export function verifyCompactView(source: string,body: string): boolean {
 try{
  return typeof source==="string"&&source.length<=MAX&&source.isWellFormed()&&!!parseJson(source)
   &&isDeepStrictEqual(JSON.parse(source),inverseCompact(body));
 }catch{return false;}
}
export function compactFromDirect(body: string){
 const parts=split<DirectMetadata>(body,LABEL),m=parts.metadata;
 need(exactKeys(m,["typeOrder","directiveOrder","standardScalars"]));
 const packed=[m.typeOrder.join(" "),m.directiveOrder.join(" "),m.standardScalars.map(s=>[s.name,s.description])];
 need(isDeepStrictEqual(expandMetadata(packed),m));
 return COMPACT_LABEL+JSON.stringify(packed)+"\n"+START+compactSDL(parts.application)+MID+compactSDL(parts.standard)+END;
}
export function verifiedCompactProjection(source: string,query: unknown,manifest: StandardManifest,diagnostic?: Diagnostic): string | undefined {
 try{
  const direct=guardedProjection(source,query,manifest,diagnostic);
  if(direct===undefined)return undefined;
  const body=compactFromDirect(direct);
  if(!verifyCompactView(source,body)){diagnostic?.("COMPACT_PROOF");return undefined;}
  return body;
 }catch(e){diagnostic?.(String((e as {message?: unknown}).message??e).slice(0,180));return undefined;}
}
