import type {Diagnostic, InputValue, IntrospectionEnvelope, IntrospectionSchema, StandardManifest, TypeReference} from "./types.js";
// Research-only admission guard. Depends on the frozen closed grammar and
// inverse for shape/identity/equality. It does not implement arbitrary SDL,
// custom scalar execution, operation validation, or native activation.
import {createHash} from "node:crypto";
import {verifiedProjection} from "./inverse.js";
import {validateCanonicalDefault} from "./admission-defaults.js";
export const BUILTIN_TYPES=["__Schema","__Type","__TypeKind","__Field","__InputValue","__EnumValue","__Directive","__DirectiveLocation"];
export const BUILTIN_SCALARS=["String","Boolean","Int","Float","ID"];
export const BUILTIN_DIRECTIVES=["include","skip","deprecated","specifiedBy","oneOf"];
const stdTypes=new Set([...BUILTIN_TYPES,...BUILTIN_SCALARS]),stdScalars=new Set(BUILTIN_SCALARS),stdDirectives=new Set(BUILTIN_DIRECTIVES);
const inputKinds=new Set(["SCALAR","ENUM","INPUT_OBJECT"]),outputKinds=new Set(["SCALAR","ENUM","OBJECT","INTERFACE","UNION"]);
const need: (ok: unknown,code: string)=>asserts ok = (ok,code)=>{if(!ok)throw Error(code);};
const required=(f: InputValue)=>f.type.kind==="NON_NULL"&&f.defaultValue===null;
const named=(s: string)=>need(typeof s==="string"&&!s.startsWith("__"),"RESERVED_NAME");
function canonical(v: unknown): unknown {
 if(Array.isArray(v))return v.map(canonical);
 if(v&&typeof v==="object")return Object.fromEntries(Object.keys(v).sort().map(k=>[k,canonical((v as Record<string,unknown>)[k])]));
 return v;
}
export const fingerprint=(v: unknown)=>createHash("sha256").update(JSON.stringify(canonical(v)),"utf8").digest("hex");
function sameRef(a: TypeReference,b: TypeReference): boolean {
 if(a.kind!==b.kind||a.name!==b.name)return false;
 return a.ofType==null||b.ofType==null?a.ofType==null&&b.ofType==null:sameRef(a.ofType,b.ofType);
}
function leaf(r: TypeReference){
 let n=0;while(r.kind==="NON_NULL"||r.kind==="LIST"){need(++n<=9,"TYPE_DEPTH");r=r.ofType!;}
 return r;
}
function acyclic(nodes: readonly string[],edges: (name: string)=>Iterable<string>,code: string){
 const visiting=new Set<string>(),done=new Set<string>();
 function visit(n: string){
  if(done.has(n))return;
  need(!visiting.has(n),code);visiting.add(n);
  for(const target of edges(n))visit(target);
  visiting.delete(n);done.add(n);
 }
 for(const n of nodes)visit(n);
}
function checkManifest(manifest: StandardManifest){
 need(manifest&&Object.keys(manifest).length===2,"STANDARD_MANIFEST");
 for(const [map,names] of [[manifest.types,[...BUILTIN_TYPES,...BUILTIN_SCALARS]],[manifest.directives,BUILTIN_DIRECTIVES]] as const){
  need(map&&Object.keys(map).length===names.length&&names.every(n=>Object.hasOwn(map,n)&&/^[a-f0-9]{64}$/u.test(map[n]!)),"STANDARD_MANIFEST");
 }
}
// Called only on the already verified closed grammar. The manifest is an
// explicit research parameter, generated independently in CI for measurement;
// it is NOT production admission until hashes are independently pinned.
function checkSchema(s: IntrospectionSchema,manifest: StandardManifest){
 checkManifest(manifest);
 const types=new Map(s.types.map(t=>[t.name,t])),dirs=new Map(s.directives.map(d=>[d.name,d]));
 for(const n of BUILTIN_TYPES)need(types.has(n),"STANDARD_TYPE_MISSING");
 for(const n of BUILTIN_DIRECTIVES)need(dirs.has(n),"STANDARD_DIRECTIVE_MISSING");
 for(const [n,t] of types)if(stdTypes.has(n))need(fingerprint(t)===manifest.types[n],"STANDARD_TYPE_MISMATCH");
 for(const [n,d] of dirs)if(stdDirectives.has(n))need(fingerprint(d)===manifest.directives[n],"STANDARD_DIRECTIVE_MISMATCH");
 const referencedScalars=new Set<string>();
 function checkRef(r: TypeReference,kinds: ReadonlySet<string>,application: boolean){
  const t=leaf(r);need(kinds.has(t.kind)&&types.get(t.name!)?.kind===t.kind,"TYPE_POSITION");
  if(application)need(!t.name!.startsWith("__"),"RESERVED_TYPE_REFERENCE");
  if(stdScalars.has(t.name!))referencedScalars.add(t.name!);
 }
 function checkInput(a: InputValue,application: boolean){
  if(application)named(a.name);
  checkRef(a.type,inputKinds,application);
  need(!a.isDeprecated||!required(a),"REQUIRED_DEPRECATED");
  if(application)validateCanonicalDefault(a.defaultValue,a.type,types);
 }
 const interfaces: string[]=[],inputs: string[]=[];
 for(const t of types.values()){
  const app=!stdTypes.has(t.name);
  // Abstract membership is also an application reference. The frozen
  // grammar already validates kind/existence; reserve introspection names.
  if(app)for(const r of t.possibleTypes??[])need(!r.name!.startsWith("__"),"RESERVED_TYPE_REFERENCE");
  for(const f of t.fields??[]){
   if(app)named(f.name);
   checkRef(f.type,outputKinds,app);
   for(const a of f.args)checkInput(a,app);
  }
  for(const a of t.inputFields??[]){
   checkInput(a,app);
   if(t.isOneOf)need(a.type.kind!=="NON_NULL"&&a.defaultValue===null,"ONEOF_FIELD");
  }
  for(const v of t.enumValues??[]){
   if(app)named(v.name);
   need(!["true","false","null"].includes(v.name),"RESERVED_ENUM");
  }
  if(app&&t.kind==="INTERFACE")interfaces.push(t.name);
  if(app&&t.kind==="INPUT_OBJECT")inputs.push(t.name);
  if(app&&(t.kind==="OBJECT"||t.kind==="INTERFACE")){
   const declared=new Set(t.interfaces!.map(r=>r.name!)),fields=new Map(t.fields!.map(f=>[f.name,f]));
   for(const r of t.interfaces!){
    const iface=types.get(r.name!);need(iface?.kind==="INTERFACE"&&r.name!==t.name,"INTERFACE_SELF");
    for(const parent of iface.interfaces!)need(declared.has(parent.name!),"INTERFACE_TRANSITIVE");
    for(const expected of iface.fields!){
     const actual=fields.get(expected.name);need(actual,"INTERFACE_FIELD");
     // Deliberately narrower than GraphQL: exact return type only.
     // Valid covariant implementations stay native, not silently normalized.
     need(sameRef(actual.type,expected.type),"INTERFACE_RETURN_SUBSET");
     const args=new Map(actual.args.map(a=>[a.name,a])),defined=new Set(expected.args.map(a=>a.name));
     for(const e of expected.args)need(args.has(e.name)&&sameRef(args.get(e.name)!.type,e.type),"INTERFACE_ARGUMENT");
     for(const a of actual.args)if(!defined.has(a.name))need(!required(a),"INTERFACE_EXTRA_REQUIRED");
    }
   }
  }
 }
 for(const d of dirs.values()){
  const app=!stdDirectives.has(d.name);if(app)named(d.name);
  for(const a of d.args)checkInput(a,app);
 }
 acyclic(interfaces,n=>types.get(n)!.interfaces!.map(r=>r.name!),"INTERFACE_CYCLE");
 // Non-null singular input edges must never form a cycle, even with a
 // default. Nullable/list recursion is allowed, without recursive coercion.
 acyclic(inputs,n=>types.get(n)!.inputFields!.filter(f=>f.type.kind==="NON_NULL"&&f.type.ofType!.kind==="INPUT_OBJECT").map(f=>f.type.ofType!.name!),"REQUIRED_INPUT_CYCLE");
 // Additional default-dependency cycles are outside this conservative subset.
 acyclic(inputs,n=>types.get(n)!.inputFields!.filter(f=>f.defaultValue!==null&&leaf(f.type).kind==="INPUT_OBJECT").map(f=>leaf(f.type).name!),"INPUT_DEFAULT_DEPENDENCY_CYCLE");
 // The frozen display omits built-in scalar declarations; an extra unused
 // standard scalar cannot be reconstructed by this supported SDL subset.
 for(const n of BUILTIN_SCALARS)if(types.has(n))need(referencedScalars.has(n),"UNREFERENCED_STANDARD_SCALAR");
}
export function guardedProjection(source: string,query: unknown,manifest: StandardManifest,diagnostic?: Diagnostic): string | undefined {
 try{
  const body=verifiedProjection(source,query);if(body===undefined){diagnostic?.("CLOSED_GRAMMAR");return undefined;}
  checkSchema((JSON.parse(source) as IntrospectionEnvelope).data.__schema,manifest);
  return body;
 }catch(e){diagnostic?.(String((e as {message?: unknown}).message??e).slice(0,180));return undefined;}
}
