import type {Deprecation, DirectMetadata, EnumValue, IntrospectionEnvelope, ParsedDirective, ParsedField, ParsedInput, ParsedRoot, ParsedSection, ParsedType, StandardScalar, TypeExpression, TypeReference} from "./types.js";
interface Token {value: string;kind: "string" | "name" | "number" | "punct";start: number;end: number}
// Independent, bounded inverse for the closed direct SDL presentation.
// No GraphQL.js, filesystem, network, or producer execution. This proves
// source fact equality, NOT full GraphQL schema validity or native admission.
import {isDeepStrictEqual} from "node:util";
import {FROZEN_QUERY_SHA,FROZEN_REFERENCE_DEPTH,isFrozenQuery} from "./query.js";
export {FROZEN_QUERY_SHA,FROZEN_REFERENCE_DEPTH,isFrozenQuery} from "./query.js";
import {parseJson} from "../../core/structured-json.js";
import {directRender,LABEL,START,MID,END} from "./direct-render.js";

const NAME=/^[_A-Za-z][_0-9A-Za-z]*$/u;
const SCALARS=new Set(["String","Boolean","Int","Float","ID"]);
const INTROSPECTION=new Set(["__Schema","__Type","__TypeKind","__Field","__InputValue","__EnumValue","__Directive","__DirectiveLocation"]);
const STANDARD_DIRECTIVES=new Set(["include","skip","deprecated","specifiedBy","oneOf"]);
const ROOTS=new Set(["query","mutation","subscription"]);
const own=(x: object,k: PropertyKey)=>Object.hasOwn(x,k);
function need(ok: unknown): asserts ok {if(!ok)throw Error("unsupported direct SDL inverse grammar");}
function record<T>(x: T,ks: readonly string[]): T {need(x!==null&&typeof x==="object"&&!Array.isArray(x)&&Object.keys(x).length===ks.length&&ks.every(k=>own(x,k)));return x;}
function named(x: unknown): string {need(typeof x==="string"&&x.length<=256&&NAME.test(x));return x;}
function names(xs: unknown): string[] {need(Array.isArray(xs)&&xs.length<=1024);const r=xs.map(named);need(new Set(r).size===r.length);return r;}
function tokenize(text: string): Token[] {
 need(text.length<=1048576&&text.isWellFormed());
 let pos=0;const tokens: Token[]=[];
 while(pos<text.length){
  if(/[ \t\r\n,]/u.test(text[pos]!)){pos++;continue;}
  const start=pos,c=text[pos]!;let value: string,kind: Token["kind"];
  if(c==='"'){
   need(!text.startsWith('"""',pos));
   const m=/^"(?:[^"\\\u0000-\u001f]|\\(?:["\\/bfnrt]|u[0-9A-Fa-f]{4}))*"/u.exec(text.slice(pos));
   need(m&&m[0].length<=524288);pos+=m[0].length;value=JSON.parse(m[0]) as string;need(value.isWellFormed());kind="string";
  }else if(/[_A-Za-z]/u.test(c)){
   const m=/^[_A-Za-z][_0-9A-Za-z]*/u.exec(text.slice(pos));value=named(m![0]);pos+=value.length;kind="name";
  }else if(/[-0-9]/u.test(c)){
   const m=/^-?(?:0|[1-9][0-9]*)(?:\.[0-9]+)?(?:[eE][+-]?[0-9]+)?/u.exec(text.slice(pos));need(m);
   value=m[0];pos+=value.length;kind="number";
   need(pos===text.length||/[ \t\r\n,\]}@)]/u.test(text[pos]!));
  }else{
   need("!():=@[]{|&}".includes(c)||c==="}");value=c;pos++;kind="punct";
  }
  tokens.push({value,kind,start,end:pos});need(tokens.length<=100000);
 }
 return tokens;
}
function parseSection(text: string): ParsedSection {
 const ts=tokenize(text);let at=0,root: ParsedRoot | null=null;
 const types: ParsedType[]=[],directives: ParsedDirective[]=[];
 const peek=()=>ts[at];
 const is=(v: string)=>peek()?.kind!=="string"&&peek()?.value===v;
 const take=()=>{need(at<ts.length);return ts[at++]!;};
 const eat=(v: string)=>is(v)?(at++,true):false;
 const expect=(v: string)=>need(eat(v));
 const readName=()=>{const t=take();need(t.kind==="name");return t.value;};
 const readString=()=>{const t=take();need(t.kind==="string");return t.value;};
 const desc=()=>peek()?.kind==="string"?readString():null;
 function sequence<T>(end: string,read: ()=>T,allowEmpty=false): T[] {
  const out=[];while(!eat(end)){need(at<ts.length&&out.length<1024);out.push(read());}
  need(allowEmpty||out.length>0);return out;
 }
 function separated<T>(sep: string,read: ()=>T): T[] {
  const out=[read()];while(eat(sep)){need(out.length<1024);out.push(read());}return out;
 }
 function distinct<T extends {name: string}>(xs: T[]): T[] {names(xs.map(x=>x.name));return xs;}
 function typeExpr(depth=0): TypeExpression {
  need(depth<=12);let r: TypeExpression;
  if(eat("[")){r={kind:"LIST",inner:typeExpr(depth+1)};expect("]");}
  else r={kind:"NAMED",name:readName()};
  if(eat("!"))r={kind:"NON_NULL",inner:r};
  return r;
 }
 function literal(depth=0): void {
  need(depth<=16);
  if(eat("[")){sequence("]",()=>literal(depth+1),true);return;}
  if(eat("{")){
   const fields=sequence("}",()=>{const n=readName();expect(":");literal(depth+1);return n;},true);
   names(fields);return;
  }
  const t=take();need(["string","number","name"].includes(t.kind));
 }
 function defaultValue(){
  if(!eat("="))return null;
  const start=peek()?.start;need(Number.isInteger(start));literal();
  const result=text.slice(start,ts[at-1]!.end);need(result.length<=8192);return result;
 }
 function deprecated(): Deprecation {
  if(!eat("@"))return {isDeprecated:false,deprecationReason:null};
  expect("deprecated");expect("(");expect("reason");expect(":");const reason=readString();expect(")");
  return {isDeprecated:true,deprecationReason:reason};
 }
 function input(): ParsedInput {
  const description=desc(),name=readName();expect(":");
  const type=typeExpr(),dv=defaultValue();
  return {name,description,type,defaultValue:dv,...deprecated()};
 }
 function args(){return eat("(")?distinct(sequence(")",input)):[];}
 function field(): ParsedField {
  const description=desc(),name=readName(),a=args();expect(":");
  return {name,description,args:a,type:typeExpr(),...deprecated()};
 }
 function enumeration(): EnumValue {const description=desc(),name=readName();return {name,description,...deprecated()};}
 const base=(kind: string,name: string,description: string | null): ParsedType=>({kind,name,description,specifiedByURL:null,isOneOf:null,
  fields:null,inputFields:null,interfaces:null,enumValues:null,possibleTypes:null});
 while(at<ts.length){
  const description=desc(),kind=readName();
  if(kind==="schema"){
   need(root===null);expect("{");const entries=sequence("}",()=>{
    const name=readName();need(ROOTS.has(name));expect(":");return {name,type:readName()};
   });
   distinct(entries);need(entries.some(x=>x.name==="query"));root={description,entries};continue;
  }
  if(kind==="directive"){
   expect("@");const name=readName(),a=args(),isRepeatable=eat("repeatable");expect("on");
   const locations=names(separated("|",readName));directives.push({name,description,isRepeatable,locations,args:a});continue;
  }
  const name=readName();
  if(kind==="scalar"){
   const t=base("SCALAR",name,description);
   if(eat("@")){expect("specifiedBy");expect("(");expect("url");expect(":");t.specifiedByURL=readString();expect(")");}
   types.push(t);continue;
  }
  if(kind==="union"){
   expect("=");const t=base("UNION",name,description);
   t.possibleTypes=names(separated("|",readName));types.push(t);continue;
  }
  if(kind==="type"||kind==="interface"){
   const t=base(kind==="type"?"OBJECT":"INTERFACE",name,description);
   t.interfaces=eat("implements")?names(separated("&",readName)):[];
   expect("{");t.fields=distinct(sequence("}",field));types.push(t);continue;
  }
  if(kind==="enum"){
   const t=base("ENUM",name,description);expect("{");t.enumValues=distinct(sequence("}",enumeration));types.push(t);continue;
  }
  need(kind==="input");const t=base("INPUT_OBJECT",name,description);
  t.isOneOf=eat("@");if(t.isOneOf)expect("oneOf");
  expect("{");t.inputFields=distinct(sequence("}",input));types.push(t);
 }
 return {root,types:distinct(types),directives:distinct(directives)};
}
const TYPE_KEYS=["kind","name","description","specifiedByURL","isOneOf","fields","inputFields","interfaces","enumValues","possibleTypes"];
function split(body: string){
 need(typeof body==="string"&&body.length<=1048576&&body.startsWith(LABEL)&&body.endsWith(END));
 const start=body.indexOf("\n"+START,LABEL.length),mid=body.indexOf(MID,start+START.length+1);
 need(start>=0&&mid>start&&body.lastIndexOf(MID)===mid);
 const rawMeta=body.slice(LABEL.length,start);need(parseJson(rawMeta));
 const meta=record(JSON.parse(rawMeta) as DirectMetadata,["typeOrder","directiveOrder","standardScalars"]);
 names(meta.typeOrder);names(meta.directiveOrder);
 need(Array.isArray(meta.standardScalars)&&meta.standardScalars.length<=5);
 const app=parseSection(body.slice(start+1+START.length,mid)),builtin=parseSection(body.slice(mid+MID.length,-END.length));
 need(app.root!==null&&builtin.root===null);
 need(app.types.every(t=>!SCALARS.has(t.name)&&!t.name.startsWith("__")));
 need(builtin.types.every(t=>INTROSPECTION.has(t.name))&&builtin.types.length===INTROSPECTION.size);
 need(app.directives.every(d=>!STANDARD_DIRECTIVES.has(d.name)&&!d.name.startsWith("__")));
 need(builtin.directives.every(d=>STANDARD_DIRECTIVES.has(d.name)));
 for(const x of meta.standardScalars){
  record(x,TYPE_KEYS);need(SCALARS.has(x.name)&&x.kind==="SCALAR");
  need(x.description===null||typeof x.description==="string");
  for(const k of ["specifiedByURL","isOneOf","fields","inputFields","interfaces","enumValues","possibleTypes"] as const)need(x[k]===null);
 }
 return {meta,app,builtin};
}
function ordered<T extends {name: string}>(xs: T[],order: readonly string[]): T[] {
 const m=new Map(xs.map(x=>[x.name,x]));
 need(m.size===xs.length&&order.length===xs.length&&order.every(n=>m.has(n)));
 return order.map(n=>m.get(n)!);
}
// QUERY_BINDING_PORT: pure identity lives separately from the node:util inverse.
/** Low-level inverse: referenceDepth describes the expected selection depth.
 * This function is not a producer-query identity check. */
export function inverseDirect(body: string,referenceDepth: number): IntrospectionEnvelope {
 need(Number.isInteger(referenceDepth)&&referenceDepth>=1&&referenceDepth<=12);
 const {meta,app,builtin}=split(body);
 const types=ordered([...app.types,...builtin.types,...meta.standardScalars],meta.typeOrder);
 const directives=ordered([...app.directives,...builtin.directives],meta.directiveOrder);
 const by=new Map(types.map(t=>[t.name,t]));
 function reference(x: TypeExpression,depth=referenceDepth): TypeReference {
  need(x&&depth>=0);
  if(x.kind==="NAMED"){
   const t=by.get(x.name);need(t);
   return depth===0?{kind:t.kind,name:t.name}:{kind:t.kind,name:t.name,ofType:null};
  }
  need((x.kind==="LIST"||x.kind==="NON_NULL")&&depth>0);
  return {kind:x.kind,name:null,ofType:reference(x.inner,depth-1)};
 }
 const nameRef=(n: string,kind: string)=>{need(by.get(n)?.kind===kind);return reference({kind:"NAMED",name:n});};
 const input=(x: ParsedInput)=>({...x,type:reference(x.type)});
 const field=(x: ParsedField)=>({...x,args:x.args.map(input),type:reference(x.type)});
 const complete=types.map(t=>{
  if(SCALARS.has(t.name))return t as StandardScalar;
  let possibleTypes=t.possibleTypes;
  if(t.kind==="INTERFACE")possibleTypes=types.filter(x=>x.kind==="OBJECT"&&x.interfaces!.includes(t.name)).map(x=>x.name);
  return {...t,fields:t.fields===null?null:t.fields.map(field),
   inputFields:t.inputFields===null?null:t.inputFields.map(input),
   interfaces:t.interfaces===null?null:t.interfaces.map(n=>nameRef(n,"INTERFACE")),
   possibleTypes:possibleTypes===null?null:possibleTypes.map(n=>nameRef(n,"OBJECT"))};
 });
 const root=(kind: string)=>{
  const n=app.root!.entries.find(x=>x.name===kind)?.type;
  if(n===undefined){need(kind!=="query");return null;}
  need(by.get(n)?.kind==="OBJECT");return {name:n,kind:"OBJECT"};
 };
 return {data:{__schema:{description:app.root!.description,queryType:root("query")!,mutationType:root("mutation"),
  subscriptionType:root("subscription"),types:complete,directives:directives.map(x=>({...x,args:x.args.map(input)}))}}};
}
export function verifyDirectView(source: string,body: string,referenceDepth: number): boolean {
 try{
  return typeof source==="string"&&source.length<=1048576&&source.isWellFormed()&&!!parseJson(source)
   &&isDeepStrictEqual(JSON.parse(source),inverseDirect(body,referenceDepth));
 }catch{return false;}
}
export function verifiedProjection(source: string,query: unknown): string | undefined {
 if(!isFrozenQuery(query))return undefined;
 const body=directRender(source);
 return body!==undefined&&verifyDirectView(source,body,FROZEN_REFERENCE_DEPTH)?body:undefined;
}
