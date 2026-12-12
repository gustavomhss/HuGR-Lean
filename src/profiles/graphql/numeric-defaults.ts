import type {InputValue, IntrospectionType, TypeReference} from "./types.js";
// Conservative canonical constants for the supported introspection subset.
// Unknown custom scalar coercion is intentionally not inferred.
const SCALARS=new Set(["String","Boolean","Int","Float","ID"]);
const NAME=/^[_A-Za-z][_0-9A-Za-z]*/u;
const INTEGER=/^-?(?:0|[1-9][0-9]*)$/u;
function need(ok: unknown,code="DEFAULT_UNSUPPORTED"): asserts ok {if(!ok)throw Error(code);}
const required=(f: InputValue)=>f.type.kind==="NON_NULL"&&f.defaultValue===null;
export function validateCanonicalDefault(text: string | null,type: TypeReference,types: ReadonlyMap<string, IntrospectionType>): void {
 if(text===null)return;
 need(typeof text==="string"&&text.length<=8192&&text.isWellFormed());
 let at=0,count=0;
 function match(rx: RegExp){
  const m=rx.exec(text!.slice(at));need(m);at+=m[0].length;return m[0];
 }
 function eat(s: string){if(!text!.startsWith(s,at))return false;at+=s.length;return true;}
 function expect(s: string){need(eat(s));}
 function string(){
  const token=match(/^"(?:[^"\\\u0000-\u001f]|\\(?:["\\bfnrt]|u[0-9a-fA-F]{4}))*"/u);
  const value=JSON.parse(token) as string;
  need(value.isWellFormed());
  // GraphQL's canonical printer differs from JSON for these controls.
  // Keep them outside this subset rather than silently normalize facts.
  need(!/[\u000b\u000e-\u001f\u007f-\u009f]/u.test(value),"DEFAULT_STRING_SUBSET");
  need(JSON.stringify(value)===token);
  return {token,value};
 }
 function number(){
  return match(/^-?(?:0|[1-9][0-9]*)(?:\.[0-9]+)?(?:[eE][+-]?[0-9]+)?/u);
 }
 function value(r: TypeReference,depth: number): true | null {
  need(depth<=24&&++count<=2048);
  if(r.kind==="NON_NULL"){need(!text!.startsWith("null",at));return value(r.ofType!,depth+1);}
  if(eat("null"))return null;
  if(r.kind==="LIST"){
   expect("[");if(eat("]"))return true;
   do{value(r.ofType!,depth+1);}while(eat(", "));
   expect("]");return true;
  }
  const t=types.get(r.name!);need(t&&r.kind===t.kind);
  if(t.kind==="ENUM"){
   const n=match(NAME);need(t.enumValues!.some(v=>v.name===n));return true;
  }
  if(t.kind==="INPUT_OBJECT"){
   const fields=new Map(t.inputFields!.map((f,i)=>[f.name,{f,i}]));
   expect("{");const seen=new Set<string>();let last=-1;
   if(!eat("}")){
    do{
     const n=match(NAME),entry=fields.get(n);need(entry&&entry.i>last&&!seen.has(n));
     last=entry.i;seen.add(n);expect(": ");
     const v=value(entry.f.type,depth+1);
     if(t.isOneOf)need(v!==null,"ONEOF_DEFAULT");
    }while(eat(", "));
    expect("}");
   }
   if(t.isOneOf)need(seen.size===1,"ONEOF_DEFAULT");
   for(const f of t.inputFields!)if(required(f)||f.defaultValue!==null)need(seen.has(f.name),"DEFAULT_OMITTED_FIELD");
   return true;
  }
  // BEGIN numeric custom-scalar extension
  // This is a fixed point of the pinned client-schema printer, not server coercion.
  if(t.kind==="SCALAR"&&!SCALARS.has(t.name)){
   const n=number(),v=Number(n);
   need(Number.isFinite(v)&&String(v)===n,"CUSTOM_SCALAR_NUMERIC_FIXED_POINT");
   return true;
  }
  // END numeric custom-scalar extension
  need(t.kind==="SCALAR"&&SCALARS.has(t.name),"CUSTOM_SCALAR_DEFAULT");
  if(t.name==="String"){string();return true;}
  if(t.name==="Boolean"){need(eat("true")||eat("false"));return true;}
  if(t.name==="ID"){
   if(text![at]==='"'){const {value:v}=string();need(!INTEGER.test(v));}
   else{const n=number();need(INTEGER.test(n)&&Number.isSafeInteger(Number(n))&&String(Number(n))===n);}
   return true;
  }
  const n=number(),v=Number(n);need(Number.isFinite(v)&&String(v)===n);
  if(t.name==="Int")need(INTEGER.test(n)&&Number.isInteger(v)&&v>=-2147483648&&v<=2147483647);
  else need(t.name==="Float");
  return true;
 }
 value(type,0);need(at===text.length);
}
