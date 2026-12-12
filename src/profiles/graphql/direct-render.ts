import type {Deprecation, Diagnostic, Directive, EnumValue, Field, InputValue, IntrospectionEnvelope, IntrospectionType, TypeReference} from "./types.js";
// Research-only closed introspection-to-SDL projector. No GraphQL runtime
// dependency, network, storage, producer execution or registration.
// This is not a schema validator or native admission policy. A separate CI
// oracle must verify complete semantic reconstruction before promotion.
import {parseJson} from "../../core/structured-json.js";
export const START="# BEGIN APPLICATION SDL\n",MID="\n# END APPLICATION SDL\n# BEGIN STANDARD INTROSPECTION SDL\n",END="\n# END STANDARD INTROSPECTION SDL\n";
export const LABEL="# GraphQL introspection SDL (direct projection prototype). Complete schema facts; type/directive ordering and standard scalars below.\n# metadata: ";
const TYPES=new Set(["SCALAR","OBJECT","INTERFACE","UNION","ENUM","INPUT_OBJECT"]);
const SCALARS=new Set(["String","Boolean","Int","Float","ID"]);
const INTROSPECTION=new Set(["__Schema","__Type","__TypeKind","__Field","__InputValue","__EnumValue","__Directive","__DirectiveLocation"]);
const STANDARD_DIRECTIVES=new Set(["include","skip","deprecated","specifiedBy","oneOf"]);
const LOCATIONS=new Set(["QUERY","MUTATION","SUBSCRIPTION","FIELD","FRAGMENT_DEFINITION","FRAGMENT_SPREAD","INLINE_FRAGMENT","VARIABLE_DEFINITION","SCHEMA","SCALAR","OBJECT","FIELD_DEFINITION","ARGUMENT_DEFINITION","INTERFACE","UNION","ENUM","ENUM_VALUE","INPUT_OBJECT","INPUT_FIELD_DEFINITION"]);
const NAME=/^[_A-Za-z][_0-9A-Za-z]*$/u;
const own=(o: object,k: PropertyKey)=>Object.prototype.hasOwnProperty.call(o,k);
function requireThat(ok: unknown): asserts ok {if(!ok)throw Error("unsupported introspection grammar");}
function record<T>(o: T,keys: readonly string[]): T {requireThat(o!==null&&typeof o==="object"&&!Array.isArray(o)&&Object.keys(o).length===keys.length&&keys.every(k=>own(o,k)));return o;}
function list<T>(a: T,limit=1024): NonNullable<T> {requireThat(Array.isArray(a)&&a.length<=limit);return a as NonNullable<T>;}
function name(s: unknown): string {requireThat(typeof s==="string"&&s.length<=256&&NAME.test(s));return s;}
function str(s: unknown): string {requireThat(typeof s==="string"&&s.length<=65536&&s.isWellFormed());return s;}
function nullable(s: unknown): string | null {return s===null?null:str(s);}
function quote(s: string){return JSON.stringify(str(s));}
function bool(s: unknown): boolean {requireThat(typeof s==="boolean");return s;}
function unique<T>(a: T[]): T[] {requireThat(new Set(a).size===a.length);return a;}
function named<T extends {name: string}>(a: T[] | null): T[] {list(a);unique(a!.map(x=>name(x?.name)));return a!;}
function description(s: string | null,indent=""){return s===null?"":indent+quote(s)+"\n";}

// Only bounded constant GraphQL literals are admitted. No variables, comments,
// operation syntax, block strings, or unparsed default-value text.
function constant(s: string){
 str(s);requireThat(s.length<=8192);let at=0,count=0;
 const skip=()=>{while(at<s.length&&/[ \t\r\n,]/u.test(s[at]!))at++;};
 const rx=(re: RegExp)=>{const m=re.exec(s.slice(at));if(m){at+=m[0].length;return m[0];}return null;};
 function value(depth: number): void {
  requireThat(depth<=16&&++count<=2048);skip();
  const c=s[at];
  if(c==="["){
   at++;skip();while(s[at]!=="]"){requireThat(at<s.length);value(depth+1);skip();}at++;return;
  }
  if(c==="{"){
   at++;skip();const keys=new Set();
   while(s[at]!=="}"){
    const k=rx(/^[_A-Za-z][_0-9A-Za-z]*/u);requireThat(k!==null&&!keys.has(k));keys.add(k);
    skip();requireThat(s[at++]===":");value(depth+1);skip();
   }at++;return;
  }
  if(c==='"'){
   requireThat(!s.startsWith('"""',at));
   const t=rx(/^"(?:[^"\\\u0000-\u001f]|\\(?:["\\/bfnrt]|u[0-9a-fA-F]{4}))*"/u);
   requireThat(t!==null);str(JSON.parse(t));return;
  }
  const t=rx(/^-?(?:0|[1-9][0-9]*)(?:\.[0-9]+)?(?:[eE][+-]?[0-9]+)?/u)??rx(/^[_A-Za-z][_0-9A-Za-z]*/u);
  requireThat(t!==null);
  requireThat(at===s.length||/[ \t\r\n,\]}]/u.test(s[at]!));
 }
 value(0);skip();requireThat(at===s.length);return s;
}
function deprecation(x: Deprecation){
 bool(x.isDeprecated);const reason=nullable(x.deprecationReason);
 requireThat(x.isDeprecated?reason!==null:reason===null);
 return x.isDeprecated?" @deprecated(reason: "+quote(reason!)+")":"";
}
function typeRef(r: TypeReference,types: ReadonlyMap<string, IntrospectionType>,depth=0): string {
 requireThat(depth<=12&&r&&typeof r==="object"&&!Array.isArray(r));
 const keys=own(r,"ofType")?["kind","name","ofType"]:["kind","name"];
 record(r,keys);
 if(r.kind==="LIST"||r.kind==="NON_NULL"){
  requireThat(r.name===null&&r.ofType!==null&&r.ofType!==undefined);
  requireThat(r.kind!=="NON_NULL"||r.ofType.kind!=="NON_NULL");
  const n=typeRef(r.ofType,types,depth+1);
  return r.kind==="LIST"?"["+n+"]":n+"!";
 }
 requireThat(TYPES.has(r.kind));const n=name(r.name);
 requireThat(types.get(n)?.kind===r.kind&&(!own(r,"ofType")||r.ofType===null));return n;
}
function namedRef(r: TypeReference,types: ReadonlyMap<string, IntrospectionType>,kind: string){
 const s=typeRef(r,types);requireThat(r.kind===kind&&s===r.name);return s;
}
function input(x: InputValue,types: ReadonlyMap<string, IntrospectionType>){
 record(x,["name","description","type","defaultValue","isDeprecated","deprecationReason"]);
 const n=name(x.name);nullable(x.description);
 const ty=typeRef(x.type,types),d=x.defaultValue===null?"":" = "+constant(x.defaultValue);
 return n+": "+ty+d+deprecation(x);
}
function args(values: InputValue[],types: ReadonlyMap<string, IntrospectionType>){
 named(values);
 if(!values.length)return "";
 if(values.every(x=>x.description===null))return "("+values.map(x=>input(x,types)).join(", ")+")";
 return "(\n"+values.map(x=>description(x.description,"    ")+"    "+input(x,types)).join("\n")+"\n  )";
}
function field(x: Field,types: ReadonlyMap<string, IntrospectionType>){
 record(x,["name","description","args","type","isDeprecated","deprecationReason"]);
 return description(x.description,"  ")+"  "+name(x.name)+args(x.args,types)+": "+typeRef(x.type,types)+deprecation(x);
}
function enumValue(x: EnumValue){
 record(x,["name","description","isDeprecated","deprecationReason"]);
 return description(x.description,"  ")+"  "+name(x.name)+deprecation(x);
}
function typeDefinition(t: IntrospectionType,types: ReadonlyMap<string, IntrospectionType>){
 record(t,["kind","name","description","specifiedByURL","fields","inputFields","interfaces","enumValues","possibleTypes","isOneOf"]);
 const n=name(t.name),d=description(t.description);
 requireThat(TYPES.has(t.kind));nullable(t.specifiedByURL);
 const object=t.kind==="OBJECT"||t.kind==="INTERFACE";
 const inputObject=t.kind==="INPUT_OBJECT",enumType=t.kind==="ENUM",abstract=t.kind==="INTERFACE"||t.kind==="UNION";
 for(const [k,yes] of [["fields",object],["interfaces",object],["inputFields",inputObject],["enumValues",enumType],["possibleTypes",abstract]] as const){
  if(yes)list(t[k]);else requireThat(t[k]===null);
 }
 if(inputObject)bool(t.isOneOf);else requireThat(t.isOneOf===null);
 if(t.kind!=="SCALAR")requireThat(t.specifiedByURL===null);
 if(t.kind==="SCALAR")return d+"scalar "+n+(t.specifiedByURL===null?"":" @specifiedBy(url: "+quote(t.specifiedByURL)+")");
 if(object){
  const interfaces=unique(t.interfaces!.map(r=>namedRef(r,types,"INTERFACE")));
  if(abstract){
   const actual=unique(t.possibleTypes!.map(r=>namedRef(r,types,"OBJECT")));
   const expected=[...types.values()].filter(v=>v.kind==="OBJECT"&&Array.isArray(v.interfaces)&&v.interfaces.some(i=>i.name===n)).map(v=>v.name);
   requireThat(actual.length===expected.length&&actual.every((x,i)=>x===expected[i]));
  }
  const fs=named(t.fields).map(x=>field(x,types));requireThat(fs.length>0);
  return d+(t.kind==="OBJECT"?"type ":"interface ")+n+(interfaces.length?" implements "+interfaces.join(" & "):"")+" {\n"+fs.join("\n")+"\n}";
 }
 if(t.kind==="UNION"){
  const ps=unique(t.possibleTypes!.map(r=>namedRef(r,types,"OBJECT")));requireThat(ps.length>0);
  return d+"union "+n+" = "+ps.join(" | ");
 }
 if(enumType){
  const fs=named(t.enumValues).map(enumValue);requireThat(fs.length>0);
  return d+"enum "+n+" {\n"+fs.join("\n")+"\n}";
 }
 const fs=named(t.inputFields).map(x=>description(x.description,"  ")+"  "+input(x,types));requireThat(fs.length>0);
 return d+"input "+n+(t.isOneOf?" @oneOf":"")+" {\n"+fs.join("\n")+"\n}";
}
function directive(d: Directive,types: ReadonlyMap<string, IntrospectionType>){
 record(d,["name","description","isRepeatable","locations","args"]);bool(d.isRepeatable);
 const ls=unique(list(d.locations).map(x=>{requireThat(LOCATIONS.has(x));return x;}));requireThat(ls.length>0);
 return description(d.description)+"directive @"+name(d.name)+args(d.args,types)+(d.isRepeatable?" repeatable":"")+" on "+ls.join(" | ");
}
export function directRender(text: string,diagnostic?: Diagnostic): string | undefined {
 try{
  requireThat(typeof text==="string"&&text.length<=1048576&&text.isWellFormed()&&parseJson(text));
  const root=record(JSON.parse(text) as IntrospectionEnvelope,["data"]),data=record(root.data,["__schema"]);
  const s=record(data.__schema,["description","queryType","mutationType","subscriptionType","types","directives"]);
  const ts=named(s.types),ds=named(s.directives);
  requireThat(ts.length>0);const types=new Map(ts.map(t=>[t.name,t]));
  for(const n of types.keys())requireThat(!n.startsWith("__")||INTROSPECTION.has(n));
  for(const n of INTROSPECTION)requireThat(types.has(n));
  const roots: [string,string][]=[];
  for(const [k,op] of [["queryType","query"],["mutationType","mutation"],["subscriptionType","subscription"]] as const){
   if(s[k]===null){requireThat(op!=="query");continue;}
   const root=record(s[k]!,["name","kind"]);const n=name(root.name);requireThat(root.kind==="OBJECT"&&types.get(n)?.kind==="OBJECT"&&!n.startsWith("__"));
   roots.push([op,n]);
  }
  unique(roots.map(x=>x[1]));
  const app=[description(s.description)+"schema {\n"+roots.map(([op,n])=>"  "+op+": "+n).join("\n")+"\n}"],standard: string[]=[];
  for(const d of ds){
   requireThat(!d.name.startsWith("__"));(STANDARD_DIRECTIVES.has(d.name)?standard:app).push(directive(d,types));
  }
  for(const t of ts){
   const def=typeDefinition(t,types);
   if(SCALARS.has(t.name)){requireThat(t.kind==="SCALAR");continue;}
   (INTROSPECTION.has(t.name)?standard:app).push(def);
  }
  const meta={typeOrder:ts.map(t=>t.name),directiveOrder:ds.map(d=>d.name),standardScalars:ts.filter(t=>SCALARS.has(t.name))};
  const a=app.join("\n\n"),b=standard.join("\n\n");
  requireThat(![a,b].some(x=>x.includes(START)||x.includes(MID)||x.includes(END)));
  return LABEL+JSON.stringify(meta)+"\n"+START+a+MID+b+END;
 }catch(e){if(diagnostic)diagnostic(String(e),String((e as {stack?: unknown} | null | undefined)?.stack??"").split("\n").slice(1,6).map(s=>s.trim()));return undefined;}
}
