// CI-only controls for the numeric extension. The caller supplies the unchanged
// independent GraphQL.js source/display oracle; runtime projection imports none.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {readFileSync} from "node:fs";
import {join} from "node:path";
import {verifiedNumericCompactProjection} from "./w05-graphql-numeric-projection.mjs";
import {verifiedProjection,isFrozenQuery} from "./w05-graphql-inverse.mjs";
import {compactFromDirect,inverseCompact,verifyCompactView} from "./w05-graphql-compact-render.mjs";
import {fingerprint} from "./w05-graphql-admission-guard.mjs";
import {PINNED_STANDARD_MANIFEST,verifiedPinnedCompactProjection} from "./w05-graphql-pinned-contract.mjs";

const sha=text=>createHash("sha256").update(text).digest("hex");
const DEFAULTS_SHA="9ee5e4cdbf6027ad26061c7fdb077b896095da8a774f8246c9458a59648f87a3";
const GUARD_SHA="7eb6e7aad63fb09a725d76d883830ba93ba3181c17b93da1acdb5525454dafa7";

export function verifyNumericSourceBoundary(root){
 const read=name=>readFileSync(join(root,"scripts/dominance/"+name),"utf8");
 const oldDefaults=read("w05-graphql-admission-defaults.mjs"),oldGuard=read("w05-graphql-admission-guard.mjs");
 assert.equal(sha(oldDefaults),DEFAULTS_SHA);assert.equal(sha(oldGuard),GUARD_SHA);
 const defaults=read("w05-graphql-numeric-defaults.mjs"),guard=read("w05-graphql-numeric-guard.mjs");
 const start="  // BEGIN numeric custom-scalar extension\n",end="  // END numeric custom-scalar extension\n";
 assert.equal(defaults.split(start).length,2);assert.equal(defaults.split(end).length,2);
 const a=defaults.indexOf(start),b=defaults.indexOf(end,a)+end.length;assert.ok(b>a);
 const normalizedDefaults=defaults.slice(0,a)+defaults.slice(b);
 assert.equal(normalizedDefaults,oldDefaults,"only the marked numeric branch may differ");
 const from='"./w05-graphql-numeric-defaults.mjs"',to='"./w05-graphql-admission-defaults.mjs"';
 assert.equal(guard.split(from).length,2);
 const normalizedGuard=guard.replace(from,to);assert.equal(normalizedGuard,oldGuard,"only the defaults import may differ");
 return {frozenDefaultsSha256:DEFAULTS_SHA,frozenGuardSha256:GUARD_SHA,
  normalizedDefaultsSha256:sha(normalizedDefaults),normalizedGuardSha256:sha(normalizedGuard),
  numericDefaultsSha256:sha(defaults),numericGuardSha256:sha(guard),
  projectionSha256:sha(read("w05-graphql-numeric-projection.mjs")),
  controlsSha256:sha(read("w05-graphql-numeric-controls.mjs"))};
}

// baseline is the original archived AuditRoot schema WITH LocalDecimal = 1.25.
// Neither the baseline nor its expected historical refusal is rewritten.
export function runNumericControls({graphql,query,baseline,validateSource,validateDisplay}){
 assert.equal(graphql.version,"16.11.0");assert.ok(isFrozenQuery(query));
 assert.equal(typeof baseline,"string");assert.equal(typeof validateSource,"function");assert.equal(typeof validateDisplay,"function");
 const original=JSON.parse(baseline),controls=[],errors=[];
 const custom=s=>s.types.find(t=>t.name==="AuditRoot").fields.find(f=>f.name==="custom").args[0];
 assert.equal(custom(original.data.__schema).defaultValue,"1.25");
 assert.deepEqual(custom(original.data.__schema).type,{kind:"SCALAR",name:"LocalDecimal",ofType:null});
 function check(label,run){
  try{controls.push({label,passed:true,...run()});}
  catch(e){const reason=String(e.message??e).slice(0,1200);controls.push({label,passed:false,reason});errors.push({label,reason});}
 }
 function source(change){const copy=structuredClone(original);change(copy.data.__schema);return JSON.stringify(copy)+"\n";}
 function evaluate(text,expected,invalid=false){
  let refusal=null;const body=verifiedNumericCompactProjection(text,query,r=>{refusal=r;});
  assert.equal(body!==undefined,expected,refusal??"unexpected numeric admission");
  const direct=verifiedProjection(text,query),sourceOracle=validateSource(text);
  const displayOracle=direct===undefined?null:validateDisplay(direct,JSON.parse(text));
  if(expected){
   assert.equal(sourceOracle.accepted,true,JSON.stringify(sourceOracle));
   assert.equal(displayOracle?.accepted,true,JSON.stringify(displayOracle));
   assert.equal(body,compactFromDirect(direct));
   assert.equal(verifyCompactView(text,body),true);assert.deepEqual(inverseCompact(body),JSON.parse(text));
  }else if(invalid){
   assert.ok(!sourceOracle.accepted||!displayOracle?.accepted,"negative must remain independently disqualified");
  }else{
   assert.equal(sourceOracle.accepted,true,"policy refusal must not be called invalid");
   assert.equal(displayOracle?.accepted,true,"policy refusal must not be called invalid");
  }
  return {sourceSha256:sha(text),accepted:body!==undefined,refusal,
   sourceAccepted:sourceOracle.accepted,displayAccepted:displayOracle?.accepted??false,
   sourcePhase:sourceOracle.phase,displayPhase:displayOracle?.phase??null};
 }
 check("historical custom numeric refusal remains unchanged",()=>{
  let refusal=null;assert.equal(verifiedPinnedCompactProjection(baseline,query,r=>{refusal=r;}),undefined);
  assert.equal(refusal,"CUSTOM_SCALAR_DEFAULT");return {refusal};
 });
 check("original LocalDecimal 1.25 is explicitly supported by the new candidate",()=>evaluate(baseline,true));
 const literals=[
  ["zero","0",true],["positive integer","100",true],["fraction","1.25",true],
  ["negative fraction","-2.5",true],["canonical exponent","1e+21",true],
  ["exact large integer","9007199254740992",true],
  ["negative zero","-0",false,true],["noncanonical fraction","1.0",false,true],
  ["noncanonical exponent","1e3",false,true],["uppercase exponent","1E+21",false,true],
  ["overflow","1e309",false,true],["rounded integer","9007199254740993",false,true],
  ["opaque object","{x: 1}",false,true],["opaque list","[1]",false,true],
  ["opaque enum","FOO",false,true],["Boolean outside numeric subset","true",false,false],
  ["String outside numeric subset",'"1.25"',false,false]
 ];
 for(const [label,literal,expected,invalid] of literals){
  check("custom scalar/"+label,()=>({literal,...evaluate(source(s=>{custom(s).defaultValue=literal;}),expected,invalid)}));
 }
 const scalar={kind:"SCALAR",name:"LocalDecimal",ofType:null};
 const nonnull={kind:"NON_NULL",name:null,ofType:scalar};
 const list=ofType=>({kind:"LIST",name:null,ofType});
 const wrappers=[
  ["nullable null",scalar,"null",true],
  ["required numeric",nonnull,"1.25",true],
  ["required null",nonnull,"null",false],
  ["numeric list",list(scalar),"[0, 1.25]",true],
  ["required numeric list elements",list(nonnull),"[0, 1.25]",true],
  ["nullable list element",list(scalar),"[null, 1.25]",true],
  ["required null list element",list(nonnull),"[null]",false],
  ["singleton list remains noncanonical",list(scalar),"1.25",false]
 ];
 for(const [label,type,literal,expected] of wrappers){
  check("custom scalar context/"+label,()=>evaluate(source(s=>Object.assign(custom(s),{type,defaultValue:literal})),expected,!expected));
 }
 check("specifiedByURL grants no numeric authority",()=>evaluate(source(s=>{s.types.find(t=>t.name==="LocalDecimal").specifiedByURL=null;}),true));
 check("exact query identity remains required",()=>{assert.equal(verifiedNumericCompactProjection(baseline,query+"\n"),undefined);});
 check("caller cannot replace the pinned standard manifest",()=>{
  const text=source(s=>{s.types.find(t=>t.name==="__Schema").description="Changed standard facts";});
  const changed=JSON.parse(text).data.__schema.types.find(t=>t.name==="__Schema");
  const forged=structuredClone(PINNED_STANDARD_MANIFEST);forged.types.__Schema=fingerprint(changed);
  let refusal=null;assert.equal(verifiedNumericCompactProjection(text,query,r=>{refusal=r;},forged),undefined);
  assert.equal(refusal,"STANDARD_TYPE_MISMATCH");
  return {refusal};
 });
 check("changed displayed custom numeric literal fails exact inversion",()=>{
  const body=verifiedNumericCompactProjection(baseline,query),before="value:LocalDecimal=1.25",after="value:LocalDecimal=1.5";
  assert.equal(typeof body,"string");assert.equal(body.split(before).length,2);
  const changed=body.replace(before,after);assert.notEqual(changed,body);assert.equal(verifyCompactView(baseline,changed),false);
 });
 return {controls,errors};
}
