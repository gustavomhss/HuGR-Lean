// Compare the bounded semantic guard against the frozen independent reference oracle.
// CI-only GraphQL.js; the tested parser and inverse are not modified.
// No provider requests, target discovery, server calls or runtime registration.
import assert from "node:assert/strict";
import {isDeepStrictEqual} from "node:util";
import {createHash} from "node:crypto";
import {createRequire} from "node:module";
import {readFileSync,writeFileSync,mkdirSync} from "node:fs";
import {join,resolve} from "node:path";
import {performance} from "node:perf_hooks";
import {auditSchema,mutations} from "./w05-graphql-validity-fixtures.mjs";
import {verifiedProjection,isFrozenQuery} from "./w05-graphql-inverse.mjs";
import {LABEL,START,MID,END} from "./w05-graphql-direct-render.mjs";
import {parseJson} from "../../dist/core/structured-json.js";
import {guardedProjection,fingerprint,BUILTIN_TYPES,BUILTIN_SCALARS,BUILTIN_DIRECTIVES} from "./w05-graphql-admission-guard.mjs";
const [devArg,holdArg,v3Arg,proofArg,auditArg,depsArg,outArg]=process.argv.slice(2);assert.ok(outArg);
const [dev,hold,v3,proof,audit,deps,out]=[devArg,holdArg,v3Arg,proofArg,auditArg,depsArg,outArg].map(x=>resolve(x));
const require=createRequire(join(deps,"package.json")),g=require("graphql"),enc=require("@dqbd/tiktoken").get_encoding("o200k_base");
assert.equal(g.version,"16.11.0");
const sha=s=>createHash("sha256").update(s).digest("hex");
const exact=p=>{const b=readFileSync(p),s=new TextDecoder("utf-8",{fatal:true,ignoreBOM:true}).decode(b);assert.ok(Buffer.from(s).equals(b));return s;};
const read=p=>JSON.parse(exact(p)),dump=(p,x)=>writeFileSync(p,JSON.stringify(x,null,2)+"\n");
const query=exact(join(v3,"query.graphql"));assert.ok(isFrozenQuery(query));assert.equal(query,exact(join(dev,"query.graphql")));assert.equal(query,exact(join(hold,"query.graphql")));
assert.equal(query,g.getIntrospectionQuery({descriptions:true,schemaDescription:true,directiveIsRepeatable:true,specifiedByUrl:true,inputValueDeprecation:true,oneOf:true}));
mkdirSync(out,{recursive:true});
const standardNames=new Set(g.introspectionTypes.map(t=>t.name)),specified=new Set(g.specifiedScalarTypes.map(t=>t.name)),standardDirectives=new Set(g.specifiedDirectives.map(d=>d.name));
function ordered(xs,ns){
 const m=new Map(xs.map(x=>[x.name,x]));if(m.size!==xs.length||new Set(ns).size!==ns.length||m.size!==ns.length||ns.some(n=>!m.has(n)))throw Error("named list membership mismatch");
 return ns.map(n=>m.get(n));
}
function compareDefault(schema,source){
 // validateSchema alone can omit checks of already-coerced defaults. Check
 // the original literal against its declared input type before reprinting.
 const decode=r=>{
  if(r.kind==="NON_NULL")return new g.GraphQLNonNull(decode(r.ofType));
  if(r.kind==="LIST")return new g.GraphQLList(decode(r.ofType));
  const t=schema.getType(r.name);if(!t||!g.isInputType(t))throw Error("invalid input type");
  return t;
 };
 const inputs=[];
 for(const t of source.types){
  for(const f of t.fields??[])for(const a of f.args)inputs.push([t.name+"."+f.name+"("+a.name+")",a]);
  for(const f of t.inputFields??[])inputs.push([t.name+"."+f.name,f]);
 }
 for(const d of source.directives)for(const a of d.args)inputs.push(["@"+d.name+"("+a.name+")",a]);
 for(const [path,a] of inputs){
  if(a.defaultValue===null)continue;
  const ty=decode(a.type),ast=g.parseConstValue(a.defaultValue,{noLocation:true,maxTokens:4096});
  if(g.valueFromAST(ast,ty)===undefined)throw Error("invalid default: "+path);
 }
}
function compareReintrospection(schema,original){
 const r=g.graphqlSync({schema,source:query});if(r.errors?.length||!r.data)throw Error("schema introspection refused");
 const o=JSON.parse(JSON.stringify(r)),s=o.data.__schema,source=original.data.__schema;
 s.types=ordered(s.types,source.types.map(t=>t.name));s.directives=ordered(s.directives,source.directives.map(d=>d.name));
 if(!isDeepStrictEqual(o,original)){
  if(!isDeepStrictEqual(s.types.filter(t=>standardNames.has(t.name)||specified.has(t.name)),source.types.filter(t=>standardNames.has(t.name)||specified.has(t.name)))||
     !isDeepStrictEqual(s.directives.filter(d=>standardDirectives.has(d.name)),source.directives.filter(d=>standardDirectives.has(d.name))))throw Error("standard introspection facts mismatch");
  throw Error("exact introspection facts mismatch");
 }
}
function validateSource(text){
 let phase="strict-json";
 try{
  assert.ok(parseJson(text));const original=JSON.parse(text);
  assert.deepEqual(Object.keys(original),["data"]);assert.deepEqual(Object.keys(original.data),["__schema"]);
  const source=original.data.__schema;assert.ok(source&&Array.isArray(source.types)&&Array.isArray(source.directives));
  assert.equal(new Set(source.types.map(t=>t.name)).size,source.types.length);
  assert.equal(new Set(source.directives.map(d=>d.name)).size,source.directives.length);
  phase="build-client";const schema=g.buildClientSchema(original.data);
  phase="validate-schema";const errors=g.validateSchema(schema);
  if(errors.length)return {accepted:false,phase,reason:errors.map(e=>e.message).slice(0,3).join(" | ")};
  phase="default-coercion";compareDefault(schema,source);
  phase="source-reintrospection";compareReintrospection(schema,original);
  return {accepted:true,phase:"EXACT_VALID_SOURCE"};
 }catch(e){return {accepted:false,phase,reason:String(e.message??e).slice(0,450)};}
}
function shape(x){
 if(Array.isArray(x))return x.map(shape);
 if(x&&typeof x==="object")return Object.fromEntries(Object.entries(x).filter(([k])=>k!=="loc"&&k!=="block").map(([k,v])=>[k,shape(v)]));
 return x;
}
function definitions(text){
 const ast=g.parse(text,{noLocation:true,maxTokens:100000}),roots=[],named=[];
 for(const d of ast.definitions){if(d.kind==="SchemaDefinition"){roots.push(shape(d));continue;}assert.ok(d.name?.value);named.push(shape(d));}
 assert.ok(roots.length<=1);const key=d=>d.kind+":"+d.name.value;assert.equal(new Set(named.map(key)).size,named.length);
 return {root:roots[0]??null,named:named.sort((a,b)=>key(a).localeCompare(key(b)))};
}
function validateDisplay(body,original){
 let phase="split";
 try{
  assert.ok(body.startsWith(LABEL)&&body.endsWith(END));
  const a=body.indexOf("\n"+START,LABEL.length),m=body.indexOf(MID,a+START.length+1);
  assert.ok(a>=0&&m>a&&m===body.lastIndexOf(MID));
  const app=body.slice(a+START.length+1,m),std=body.slice(m+MID.length,-END.length);
  phase="application-sdl";const schema=g.buildSchema(app);
  const errors=g.validateSchema(schema);
  if(errors.length)return {accepted:false,phase,reason:errors.slice(0,3).map(e=>e.message).join(" | ")};
  phase="standard-sdl";const appDefs=definitions(app),actual=definitions(std),expected=definitions(g.printIntrospectionSchema(schema));
  assert.ok(appDefs.root);assert.equal(actual.root,null);
  if(expected.root)assert.deepEqual(expected.root,appDefs.root);
  assert.deepEqual(actual.named,expected.named);
  phase="display-reintrospection";compareReintrospection(schema,original);
  return {accepted:true,phase:"EXACT_VALID_DISPLAY"};
 }catch(e){return {accepted:false,phase,reason:String(e.message??e).slice(0,450)};}
}

// Measure a prototype using CI-derived reference fingerprints. A separate
// reviewed, frozen manifest is required before any installed use.
const standardSchema=g.buildSchema("type Query { str: String bool: Boolean int: Int float: Float id: ID }");
assert.deepEqual(g.validateSchema(standardSchema),[]);
const standardResponse=g.graphqlSync({schema:standardSchema,source:query});assert.ok(standardResponse.data&&!standardResponse.errors);
const standard=JSON.parse(JSON.stringify(standardResponse)).data.__schema;
const names=[...BUILTIN_TYPES,...BUILTIN_SCALARS];
assert.deepEqual([...standardNames].sort(),[...BUILTIN_TYPES].sort());assert.deepEqual([...specified].sort(),[...BUILTIN_SCALARS].sort());
assert.deepEqual([...standardDirectives].sort(),[...BUILTIN_DIRECTIVES].sort());
const manifest={types:Object.fromEntries(names.map(n=>{const t=standard.types.find(x=>x.name===n);assert.ok(t);return [n,fingerprint(t)];})),
 directives:Object.fromEntries(BUILTIN_DIRECTIVES.map(n=>{const d=standard.directives.find(x=>x.name===n);assert.ok(d);return [n,fingerprint(d)];}))};
dump(join(out,"reference-fingerprints.json"),manifest);
console.log("REFERENCE_FINGERPRINTS "+JSON.stringify(manifest));
const previous=read(join(audit,"report.json"));
assert.equal(previous.candidate,"56390a0ce0006b10c8022e8ecb3f66239932d99d");assert.equal(previous.disposition,"SEMANTIC_ADMISSION_GAPS_CONFIRMED");
assert.equal(previous.errors.length,0);assert.equal(previous.acceptedInvalid.length,32);assert.equal(previous.negative.length,38);
// This immutable report predates a candidate field. Bind its exact bytes,
// whose ZIP digest and workflow head were checked against artifact metadata.
const inverseEvidence={run:48664969921,artifact:16463308801,candidate:"b5c42148750b17d6fff9f5e8bd099e5be3d375f7",
 archiveSha256:"d8f7cfe313a5f172bc6377c5867193d24b5d7df1570e3e5992accafed78135ca",
 reportSha256:"b34f2316883ca335c0db684a16fae958ecccb09370ff9eb7942dbee990efb115"};
const priorText=exact(join(proof,"report.json"));assert.equal(sha(priorText),inverseEvidence.reportSha256);
const prior=JSON.parse(priorText);assert.equal(prior.querySha,sha(query));assert.equal(prior.referenceDepth,9);assert.equal(prior.queryIdentityBound,true);
assert.equal(prior.disposition,"DEPENDENCY_FREE_FACT_ROUNDTRIP_PASS_OFFLINE_ONLY");
assert.equal(prior.errors.length,0);assert.equal(prior.results.length,30);assert.equal(prior.controls.length,27);assert.ok(prior.controls.every(x=>x.passed));
const token=s=>enc.encode(s,[],[]).length;
function evaluate(source,withOracle=true){
 const began=performance.now();let refusal=null;
 const body=guardedProjection(source,query,manifest,r=>{refusal=r;});
 const elapsedMs=performance.now()-began;
 const oracle=withOracle?validateSource(source):null;
 const display=withOracle&&body!==undefined?validateDisplay(body,JSON.parse(source)):null;
 return {body,refusal,elapsedMs,oracle,display,accepted:body!==undefined,invalidAdmission:body!==undefined&&withOracle&&(!oracle?.accepted||!display?.accepted)};
}
const archive=[],controls=[],errors=[],metrics=[],sources=[];
function check(label,fn){try{fn();controls.push({label,passed:true});}catch(e){controls.push({label,passed:false});errors.push({id:label,reason:String(e).slice(0,500)});}}
function rowResult(result){const {body,...rest}=result;return {...rest,bodySha:body===undefined?null:sha(body)};}
function observe(corpus,id,layout,eligible,native,stderr,oldView,expectedOldTokens){
 const result=evaluate(native);
 const before=token(native)+token(stderr);
 const r={corpus,id,layout,eligible,nativeTokens:before,effectiveTokens:before,...rowResult(result)};
 if(eligible){
  assert.equal(result.oracle.accepted,true);
  assert.equal(typeof oldView,"string");assert.ok(oldView.includes(END));
  const edge=oldView.lastIndexOf(END)+END.length,oldBody=oldView.slice(0,edge);
  assert.equal(verifiedProjection(native,query),oldBody);
  assert.equal(token(oldView)+token(stderr),expectedOldTokens);
  r.previousTokens=expectedOldTokens;
  if(result.body!==undefined){
   assert.equal(result.body,oldBody,"visible proof body changed");
   r.effectiveTokens=token(oldView)+token(stderr);assert.ok(r.effectiveTokens<before);
  }
  sources.push({corpus,id,source:native,admitted:result.accepted,refusal:result.refusal});
 }else{
  assert.equal(result.accepted,false);
  r.previousTokens=before;
 }
 if(result.invalidAdmission)errors.push({id:corpus+"/"+id,reason:"invalid admission survived guard",row:r});
 archive.push(r);console.log("ARCHIVE "+JSON.stringify({corpus,id,eligible,layout,accepted:r.accepted,refusal:r.refusal,before:r.nativeTokens,after:r.effectiveTokens,invalidAdmission:r.invalidAdmission}));
}
try{
 for(const [corpus,dir,pin,count] of [["development",dev,"4d36bb0ca85b0cc1b3478938c15a780f3b160de5",14],["holdout",hold,"75aedb1eff6606aff9e9b6396d92ed5c40c29947",16]]){
  const r=read(join(dir,"report.json"));assert.equal(r.candidate,pin);assert.equal(r.results.length,count);assert.equal(r.errors.length,0);
  for(const e of r.results){
   const native=exact(join(dir,"captures",e.id+".stdout")),stderr=exact(join(dir,"captures",e.id+".stderr"));
   assert.equal(sha(native),e.stdoutSha);assert.equal(sha(stderr),e.stderrSha);assert.equal(token(native)+token(stderr),e.nativeTokens);
   const old=prior.results.find(x=>x.corpus===corpus&&x.id===e.id);assert.ok(old);assert.equal(old.eligible,e.eligible);assert.equal(old.nativeTokens,e.nativeTokens);
   const view=e.eligible?exact(join(proof,corpus,e.id+".sdl")):undefined;
   if(view!==undefined)assert.equal(sha(view),old.viewSha);
   observe(corpus,e.id,e.layout,e.eligible,native,stderr,view,old.effectiveTokens);
  }
 }
 const v3r=read(join(v3,"report.json"));assert.equal(v3r.candidate,"2a8211e164370660ceffe39e41b073684e22f094");assert.equal(v3r.controls.length,82);assert.ok(v3r.controls.every(c=>c.passed));
 for(const e of v3r.observations){
  const native=exact(join(v3,e.task+".json")),view=exact(join(v3,e.task+".sdl"));
  assert.equal(sha(native),e.sourceSha);assert.equal(sha(view),e.viewSha);assert.equal(token(native),e.nativeTokens);
  observe("v3",e.task,e.layout,true,native,"",view,e.candidateTokens);
 }
 assert.equal(archive.length,38);assert.equal(sources.length,24);
 // First replay the exact negative witnesses, then isolate the same
 // mutation on an otherwise admitted fresh schema. This prevents a refusal
 // of the unrelated custom-scalar default from masking every defect.
 const originalBaseline=exact(join(audit,"synthetic-baseline.json"));
 assert.equal(validateSource(originalBaseline).accepted,true);assert.ok(verifiedProjection(originalBaseline,query));
 const supportedSchema=g.buildSchema(auditSchema.replace("LocalDecimal = 1.25","LocalDecimal"));
 assert.deepEqual(g.validateSchema(supportedSchema),[]);
 const response=g.graphqlSync({schema:supportedSchema,source:query});assert.ok(response.data&&!response.errors);
 const baseline=JSON.stringify(JSON.parse(JSON.stringify(response)))+"\n";
 const bas=evaluate(baseline);assert.ok(bas.accepted&&bas.oracle.accepted&&bas.display.accepted,JSON.stringify(rowResult(bas)));
 check("custom scalar default explicitly unsupported",()=>{
  const x=evaluate(originalBaseline);assert.equal(x.accepted,false);assert.equal(x.refusal,"CUSTOM_SCALAR_DEFAULT");
 });
 const witnesses=[];
 for(const [id,category,mutate] of mutations){
  const obj=JSON.parse(baseline);mutate(obj.data.__schema);
  const source=JSON.stringify(obj)+"\n";assert.notEqual(source,baseline);
  const x=evaluate(source),row={id,category,sourceSha:sha(source),...rowResult(x)};
  if(category==="positive"){
   check("valid isolated/"+id,()=>assert.ok(x.accepted&&x.oracle.accepted&&x.display.accepted,JSON.stringify(row)));
  }else{
   check("invalid isolated/"+id,()=>{assert.equal(x.accepted,false,JSON.stringify(row));
    // The old independent source/display verdict provides the negative
    // definition. Reconfirm source or display invalidity on the isolated
    // baseline, without relying on the new guard's own rejection.
    const oldBody=verifiedProjection(source,query);
    const display=oldBody===undefined?null:validateDisplay(oldBody,JSON.parse(source));
    assert.ok(!x.oracle.accepted||!display?.accepted,"isolated mutation not independently disqualified");
   });
   const old=previous.negative.find(n=>n.id===id);assert.ok(old);
   if(old.invalidAdmission){
    const archived=exact(join(audit,"counterexamples",id+".json"));
    assert.equal(sha(archived),old.sourceSha);
    assert.equal(sha(verifiedProjection(archived,query)),old.bodySha);
    const repaired=evaluate(archived);
    check("exact archived counterexample/"+id,()=>assert.equal(repaired.accepted,false,JSON.stringify(rowResult(repaired))));
    row.archivedRefusal=repaired.refusal;
   }
  }
  witnesses.push(row);console.log("MUTATION "+JSON.stringify({id,category,accepted:x.accepted,refusal:x.refusal,archivedRefusal:row.archivedRefusal??null,invalidAdmission:x.invalidAdmission}));
 }
 assert.equal(witnesses.length,42);
 function changed(id,mutate,expected,reason){
  const x=JSON.parse(baseline);mutate(x.data.__schema);const source=JSON.stringify(x)+"\n",r=evaluate(source);
  check(id,()=>{assert.equal(r.accepted,expected,JSON.stringify(rowResult(r)));if(reason)assert.equal(r.refusal,reason);if(expected)assert.ok(r.oracle.accepted&&r.display.accepted);});
 }
 const type=(s,n)=>s.types.find(t=>t.name===n);
 const arg=(s,t,f,a)=>type(s,t).fields.find(x=>x.name===f).args.find(x=>x.name===a);
 const field=(s,t,f)=>type(s,t).fields.find(x=>x.name===f);
 const input=(s,t,n)=>type(s,t).inputFields.find(x=>x.name===n);
 changed("valid covariance deliberately outside subset",s=>{field(s,"Labelled","id").type={kind:"SCALAR",name:"ID",ofType:null};field(s,"Entity","id").type={kind:"SCALAR",name:"ID",ofType:null};},false,"INTERFACE_RETURN_SUBSET");
 changed("noncanonical int -0 refused",s=>arg(s,"AuditRoot","count","limit").defaultValue="-0",false,"DEFAULT_UNSUPPORTED");
 changed("explicit nested object missing inserted default refused",s=>arg(s,"AuditRoot","match","settings").defaultValue="{level: LOW, limit: 7}",false,"DEFAULT_OMITTED_FIELD");
 changed("explicit scalar singleton list refused",s=>input(s,"Settings","weights").defaultValue="1.25",false,"DEFAULT_UNSUPPORTED");
 changed("typed canonical enum accepted",s=>input(s,"Settings","level").defaultValue="LOW",true);
 changed("nullable scalar null default accepted",s=>input(s,"Settings","level").defaultValue="null",true);
 changed("valid one-of default accepted",s=>arg(s,"AuditRoot","match","selector").defaultValue='{id: "abc"}',true);
 changed("reserved introspection type reference refused",s=>field(s,"Note","text").type={kind:"OBJECT",name:"__Schema",ofType:null},false,"RESERVED_TYPE_REFERENCE");
 changed("reserved introspection union member outside subset",s=>type(s,"Match").possibleTypes.push({kind:"OBJECT",name:"__Schema",ofType:null}),false,"RESERVED_TYPE_REFERENCE");
 changed("unreferenced specified scalar refused",s=>{if(s.types.some(t=>t.name==="Float")){for(const t of s.types){for(const f of t.inputFields??[]){if(t.name==="Settings"&&f.name==="weights"){f.type={kind:"SCALAR",name:"String",ofType:null};f.defaultValue=null;}}}const a=arg(s,"AuditRoot","match","settings");a.defaultValue="{level: LOW, limit: 7}";}},false,"UNREFERENCED_STANDARD_SCALAR");
 // Independently reviewed regression: JSON spellings of these controls
 // passed the old proof but are not GraphQL canonical defaults.
 function setTextDefault(s,scalar,token){
  if(scalar==="String")s.directives.find(d=>d.name==="tag").args[0].defaultValue=token;
  else arg(s,"AuditRoot","match","selector").defaultValue="{id: "+token+"}";
 }
 for(const scalar of ["String","ID"]){
  for(const cp of [0x0b,0x0e,0x1a,0x7f,0x80,0x9f]){
   const x=JSON.parse(baseline);setTextDefault(x.data.__schema,scalar,JSON.stringify(String.fromCodePoint(cp)));
   const source=JSON.stringify(x)+"\n",r=evaluate(source);
   check("reviewed "+scalar+" control U+"+cp.toString(16).toUpperCase(),()=>{
    assert.ok(verifiedProjection(source,query),"regression must reach the semantic guard");
    assert.equal(r.oracle.accepted,false,"independent oracle must detect the noncanonical source");
    assert.equal(r.accepted,false);assert.equal(r.refusal,"DEFAULT_STRING_SUBSET");
   });
  }
  for(const [label,value] of [["newline","\n"],["tab","\t"],["NUL","\u0000"],["NBSP","\u00a0"]])
   changed("reviewed "+scalar+" canonical "+label,s=>setTextDefault(s,scalar,JSON.stringify(value)),true);
 }
 assert.equal(controls.length,105);
 // Repeated guarded proof timings on every V3 eligible case; refused
 // cases remain included, not silently dropped from a latency denominator.
 const v3Inputs=sources.filter(r=>r.corpus==="v3");assert.equal(v3Inputs.length,8);
 for(let round=0;round<8;round++)for(let i=0;i<v3Inputs.length;i++){
  const a=v3Inputs[(i+round)%v3Inputs.length],r=evaluate(a.source,false);
  assert.equal(r.accepted,a.admitted);assert.equal(r.refusal,a.refusal);
  metrics.push({round,id:a.id,admitted:r.accepted,elapsedMs:r.elapsedMs});
 }
 const sorted=metrics.map(r=>r.elapsedMs).sort((a,b)=>a-b),timing={samples:metrics.length,p50:sorted[Math.ceil(.5*sorted.length)-1],p95:sorted[Math.ceil(.95*sorted.length)-1],max:sorted.at(-1)};
 const cohorts=[];
 for(const corpus of ["development","holdout","v3","all"])for(const layout of ["compact","pretty","all"])for(const scope of ["eligible","global"]){
  const rows=archive.filter(r=>(corpus==="all"||r.corpus===corpus)&&(layout==="all"||r.layout===layout)&&(scope==="global"||r.eligible));
  if(!rows.length)continue;
  const before=rows.reduce((n,r)=>n+r.nativeTokens,0),after=rows.reduce((n,r)=>n+r.effectiveTokens,0),previous=rows.reduce((n,r)=>n+r.previousTokens,0);
  const cohort={corpus,layout,scope,count:rows.length,reduced:rows.filter(r=>r.accepted).length,before,after,previous,reductionPct:100*(1-after/before),previousReductionPct:100*(1-previous/before)};
  cohorts.push(cohort);console.log("COHORT "+JSON.stringify(cohort));
 }
 const gated=cohorts.filter(c=>c.corpus!=="all"&&c.layout!=="all"&&c.scope==="eligible");
 assert.equal(gated.length,6);
 const historicalMissed=gated.filter(c=>c.reductionPct<40),missed=gated.filter(c=>c.reductionPct<70);
 const semanticDisposition=errors.length?"HOLD_SEMANTIC_GUARD":"BOUNDED_SEMANTIC_SUITE_PASS";
 const disposition=errors.length?"HOLD_SEMANTIC_GUARD":missed.length?"HOLD_CURRENT_70_PERCENT_FLOOR":"BOUNDED_GUARD_FEASIBLE_OFFLINE_ONLY";
 const report={candidate:process.env.GITHUB_SHA,sourceCandidate:"56390a0ce0006b10c8022e8ecb3f66239932d99d",disposition,
  referenceManifest:manifest,referenceManifestPinned:false,inverseEvidence,semanticDisposition,
  requiredReductionPct:70,historicalReductionPct:40,historicalMissed,archive,witnesses,controls,errors,cohorts,missed,timing,metrics,
  modelCalls:0,productionModified:false,fullSchemaValidator:false,nativePromotion:false};
 dump(join(out,"report.json"),report);
 console.log("TIMING "+JSON.stringify(timing));
 for(const e of errors)console.log("ERROR_DETAIL "+JSON.stringify(e).slice(0,2000));
 console.log("DISPOSITION "+JSON.stringify({disposition,semanticDisposition,requiredReductionPct:70,historicalMissed:historicalMissed.length,archive:archive.length,eligible:sources.length,reduced:sources.filter(x=>x.admitted).length,controls:controls.length,passed:controls.filter(x=>x.passed).length,errors:errors.length,missed,modelCalls:0}));
 if(errors.length||missed.length)process.exitCode=1;
}finally{enc.free();}
