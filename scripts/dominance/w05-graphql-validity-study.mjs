// Independent reference oracle versus the frozen dependency-free proof.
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
import {directRender,LABEL,START,MID,END} from "./w05-graphql-direct-render.mjs";
import {parseJson} from "../../dist/core/structured-json.js";
const [devArg,holdArg,v3Arg,depsArg,outArg]=process.argv.slice(2);assert.ok(outArg);
const [dev,hold,v3,deps,out]=[devArg,holdArg,v3Arg,depsArg,outArg].map(x=>resolve(x));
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
function inspect(source){
 const start=performance.now(),body=verifiedProjection(source,query),proofMs=performance.now()-start;
 const t=performance.now(),oracle=validateSource(source),sourceOracleMs=performance.now()-t;
 const u=performance.now(),display=body===undefined?null:validateDisplay(body,JSON.parse(source)),displayOracleMs=body===undefined?null:performance.now()-u;
 return {admitted:body!==undefined,bodySha:body===undefined?null:sha(body),proofMs,sourceOracleMs,displayOracleMs,sourceOracle:oracle,displayOracle:display,
  invalidAdmission:body!==undefined&&(!oracle.accepted||!display?.accepted)};
}
const archive=[],negative=[],positives=[],errors=[];
const initialReports=[
 ["development",dev,"4d36bb0ca85b0cc1b3478938c15a780f3b160de5",14],
 ["holdout",hold,"75aedb1eff6606aff9e9b6396d92ed5c40c29947",16]
];
try{
 for(const [corpus,dir,pin,count] of initialReports){
  const r=read(join(dir,"report.json"));assert.equal(r.candidate,pin);assert.equal(r.results.length,count);assert.equal(r.errors.length,0);
  for(const e of r.results){
   const native=exact(join(dir,"captures",e.id+".stdout")),stderr=exact(join(dir,"captures",e.id+".stderr"));
   assert.equal(sha(native),e.stdoutSha);assert.equal(sha(stderr),e.stderrSha);assert.equal(e.invocations,1);
   const result=inspect(native),row={corpus,id:e.id,eligible:e.eligible,layout:e.layout,...result};archive.push(row);
   if(e.eligible&&(!result.admitted||!result.sourceOracle.accepted||!result.displayOracle?.accepted))errors.push({id:corpus+"/"+e.id,reason:"archived positive not independently qualified",row});
   if(!e.eligible&&result.admitted)errors.push({id:corpus+"/"+e.id,reason:"archived native control admitted",row});
  }
 }
 const r=read(join(v3,"report.json"));assert.equal(r.candidate,"2a8211e164370660ceffe39e41b073684e22f094");assert.equal(r.controls.length,82);assert.ok(r.controls.every(c=>c.passed));
 for(const e of r.observations){
  const native=exact(join(v3,e.task+".json"));assert.equal(sha(native),e.sourceSha);
  const result=inspect(native),row={corpus:"v3",id:e.task,eligible:true,layout:e.layout,...result};archive.push(row);
  if(!result.admitted||!result.sourceOracle.accepted||!result.displayOracle?.accepted||result.bodySha!==e.bodySha)errors.push({id:e.task,reason:"V3 archive not independently qualified",row});
 }
 assert.equal(archive.length,38);assert.equal(archive.filter(x=>x.eligible).length,24);
 const schema=g.buildSchema(auditSchema);assert.deepEqual(g.validateSchema(schema),[]);
 const response=g.graphqlSync({schema,source:query});assert.ok(response.data&&!response.errors);
 const baseline=JSON.stringify(JSON.parse(JSON.stringify(response)))+"\n",baselineResult=inspect(baseline);
 assert.ok(baselineResult.admitted&&baselineResult.sourceOracle.accepted&&baselineResult.displayOracle?.accepted);
 writeFileSync(join(out,"synthetic-baseline.json"),baseline);
 positives.push({id:"unmodified-fresh-schema",...baselineResult});
 for(const [id,category,mutate] of mutations){
  const x=JSON.parse(baseline);mutate(x.data.__schema);
  const native=JSON.stringify(x)+"\n";assert.notEqual(native,baseline);
  const row={id,category,sourceSha:sha(native),...inspect(native)};
  if(category==="positive"){
   positives.push(row);
   if(!row.admitted||!row.sourceOracle.accepted||!row.displayOracle?.accepted)errors.push({id,reason:"positive witness not qualified",row});
  }else{
   negative.push(row);
   if(row.sourceOracle.accepted&&(!row.admitted||row.displayOracle?.accepted))errors.push({id,reason:"negative witness not independently disqualified",row});
   // Record exact reproducible counterexamples, including the candidate body
   // if it exists. Do not rewrite/patch the current implementation or its gates.
   if(row.invalidAdmission){
    const dir=join(out,"counterexamples");mkdirSync(dir,{recursive:true});
    writeFileSync(join(dir,id+".json"),native);
    writeFileSync(join(dir,id+".sdl"),verifiedProjection(native,query));
   }
  }
  console.log("WITNESS "+JSON.stringify(row));
 }
 assert.equal(mutations.length,42);assert.equal(negative.length,38);assert.equal(positives.length,5);
 const acceptedInvalid=negative.filter(x=>x.invalidAdmission);
 // Repeated time measurements on the existing eight V3 positives; record the
 // cost of the reference oracle only, not a proposal to add a runtime library.
 const sources=r.observations.map(e=>exact(join(v3,e.task+".json")));
 const metrics=[];
 for(let round=0;round<8;round++)for(let i=0;i<sources.length;i++){
  const s=sources[(i+round)%sources.length],result=inspect(s);
  assert.ok(result.admitted&&result.sourceOracle.accepted&&result.displayOracle?.accepted);
  metrics.push({round,id:r.observations[(i+round)%sources.length].task,proofMs:result.proofMs,sourceOracleMs:result.sourceOracleMs,displayOracleMs:result.displayOracleMs,
   combinedMs:result.proofMs+result.sourceOracleMs+result.displayOracleMs});
 }
 function quantile(key){const a=metrics.map(r=>r[key]).sort((a,b)=>a-b);return {p50:a[Math.ceil(.5*a.length)-1],p95:a[Math.ceil(.95*a.length)-1],max:a.at(-1)};}
 const timing=Object.fromEntries(["proofMs","sourceOracleMs","displayOracleMs","combinedMs"].map(k=>[k,quantile(k)]));
 console.log("TIMING "+JSON.stringify({samples:metrics.length,scope:"in-process offline reference validation only; not native overhead",...timing}));
 const disposition=errors.length?"AUDIT_INCOMPLETE":acceptedInvalid.length?"SEMANTIC_ADMISSION_GAPS_CONFIRMED":"NO_GAP_FOUND_IN_THIS_CORPUS";
 const report={candidate:process.env.GITHUB_SHA,sourceCandidate:"080c811a0d71706a1769f8a6c995970c67cbf648",oracle:"GraphQL.js 16.11.0",
  disposition,archive,negative,positives,acceptedInvalid:acceptedInvalid.map(x=>({id:x.id,category:x.category,sourceOracle:x.sourceOracle,displayOracle:x.displayOracle})),
  errors,timing,metrics,modelCalls:0,runtimeModified:false,productionPromotion:false,independentReviewer:false};
 dump(join(out,"report.json"),report);
 for(const e of errors)console.log("ERROR_DETAIL "+JSON.stringify(e).slice(0,1800));
 console.log("DISPOSITION "+JSON.stringify({disposition,archived:archive.length,archivedEligible:archive.filter(x=>x.eligible).length,
  negatives:negative.length,positives:positives.length,acceptedInvalid:acceptedInvalid.length,byCategory:Object.fromEntries([...new Set(negative.map(x=>x.category))].map(k=>[k,acceptedInvalid.filter(x=>x.category===k).length])),errors:errors.length,modelCalls:0}));
 // Red is an intentional finding when the oracle disqualifies a source that
 // the frozen fact-preservation proof admits; do not mistake it for CI failure.
 if(errors.length||acceptedInvalid.length)process.exitCode=1;
}finally{enc.free();}
