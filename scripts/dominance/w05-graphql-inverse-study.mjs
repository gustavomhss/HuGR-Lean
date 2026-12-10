// Exact-source roundtrip replay using the dependency-free inverse.
// GraphQL.js is confined to this CI oracle and query-shape inspection.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {createRequire} from "node:module";
import {readFileSync,writeFileSync,mkdirSync} from "node:fs";
import {mkdtemp,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join,resolve} from "node:path";
import {performance} from "node:perf_hooks";
import {RawStore} from "../../dist/raw/index.js";
import {directRender,END,LABEL} from "./w05-graphql-direct-render.mjs";
import {inverseDirect,verifyDirectView,verifiedProjection,isFrozenQuery,FROZEN_QUERY_SHA,FROZEN_REFERENCE_DEPTH} from "./w05-graphql-inverse.mjs";
const [devArg,holdArg,directArg,outArg,depsArg]=process.argv.slice(2);assert.ok(depsArg);
const [dev,hold,direct,out,deps]=[devArg,holdArg,directArg,outArg,depsArg].map(x=>resolve(x));
const require=createRequire(join(deps,"package.json")),g=require("graphql"),enc=require("@dqbd/tiktoken").get_encoding("o200k_base");
assert.equal(g.version,"16.11.0");
const sha=b=>createHash("sha256").update(b).digest("hex"),token=s=>enc.encode(s,[],[]).length;
const read=p=>JSON.parse(readFileSync(p,"utf8")),dump=(p,x)=>writeFileSync(p,JSON.stringify(x,null,2)+"\n");
const exact=b=>{const s=new TextDecoder("utf-8",{fatal:true,ignoreBOM:true}).decode(b);assert.ok(Buffer.from(s).equals(b));return s;};
mkdirSync(out,{recursive:true});
const query=readFileSync(join(hold,"query.graphql"),"utf8");
assert.equal(query,readFileSync(join(dev,"query.graphql"),"utf8"));
const fragment=g.parse(query).definitions.find(x=>x.kind==="FragmentDefinition"&&x.name.value==="TypeRef");
assert.ok(fragment);
function depth(s){
 const fields=s.selections;assert.ok(fields.every(x=>x.kind==="Field"&&!x.alias&&!x.arguments.length&&!x.directives.length));
 const names=fields.map(x=>x.name.value).sort(),nested=fields.find(x=>x.name.value==="ofType");
 assert.deepEqual(names,nested?["kind","name","ofType"]:["kind","name"]);
 return nested?1+depth(nested.selectionSet):0;
}
const referenceDepth=depth(fragment.selectionSet);assert.equal(referenceDepth,FROZEN_REFERENCE_DEPTH);assert.equal(sha(query),FROZEN_QUERY_SHA);assert.equal(isFrozenQuery(query),true);
console.log("QUERY_SHAPE "+JSON.stringify({sha:sha(query),referenceDepth}));
const previous=read(join(direct,"report.json"));
assert.equal(previous.disposition,"DIRECT_PROJECTION_FEASIBLE_OFFLINE_ONLY");assert.equal(previous.errors.length,0);
assert.equal(previous.controls.length,22);assert.ok(previous.controls.every(x=>x.passed));
assert.equal(previous.results.length,30);assert.equal(previous.results.filter(x=>x.state==="REDUCED").length,16);
const temp=await mkdtemp(join(tmpdir(),"lean-graphql-inverse-")),store=new RawStore({directory:join(temp,"raw")});
const results=[],controls=[],errors=[];
function check(label,fn){
 try{fn();controls.push({label,passed:true});}catch(e){controls.push({label,passed:false});errors.push({id:label,error:String(e)});}
}
try{
 for(const [corpus,root,pin,count] of [["development",dev,"4d36bb0ca85b0cc1b3478938c15a780f3b160de5",14],["holdout",hold,"75aedb1eff6606aff9e9b6396d92ed5c40c29947",16]]){
  const report=read(join(root,"report.json"));assert.equal(report.candidate,pin);assert.equal(report.results.length,count);assert.equal(report.errors.length,0);
  assert.equal(report.querySha,sha(query));
  for(const r of report.results){
   const old=previous.results.find(x=>x.corpus===corpus&&x.id===r.id);assert.ok(old);
   assert.equal(old.eligible,r.eligible);assert.equal(old.layout,r.layout);assert.equal(old.nativeTokens,r.nativeTokens);
   const raw=readFileSync(join(root,"captures",r.id+".stdout")),err=readFileSync(join(root,"captures",r.id+".stderr"));
   assert.equal(sha(raw),r.stdoutSha);assert.equal(sha(err),r.stderrSha);assert.equal(r.invocations,1);
   const native=exact(raw),stderr=exact(err),n=token(native)+token(stderr);assert.equal(n,r.nativeTokens);
   const row={corpus,id:r.id,layout:r.layout,eligible:r.eligible,nativeTokens:n,previousTokens:old.effectiveTokens,effectiveTokens:n,state:"NATIVE_CONTROL"};
   results.push(row);
   try{
    const start=performance.now(),body=verifiedProjection(native,query);row.proofMs=performance.now()-start;
    if(!r.eligible){assert.equal(body,undefined);assert.equal(old.state,"NATIVE_CONTROL");continue;}
    assert.equal(old.state,"REDUCED");assert.equal(typeof body,"string","independent inverse refused");
    const archived=exact(readFileSync(join(direct,corpus,r.id+".sdl")));assert.equal(sha(archived),old.viewSha);
    const boundary=archived.lastIndexOf(END)+END.length;assert.ok(boundary>=END.length);
    assert.equal(body,archived.slice(0,boundary),"frozen direct display changed");
    const actual=inverseDirect(body,referenceDepth);
    assert.deepEqual(actual,JSON.parse(native));assert.equal(verifyDirectView(native,body,referenceDepth),true);
    const id=await store.put(native);assert.match(id,/^[a-f0-9]{32}$/u);
    const restored=await store.get(id);assert.equal(restored,native);assert.equal(sha(Buffer.from(restored)),r.stdoutSha);
    const footer="# original "+raw.length+" bytes SHA-256 "+r.stdoutSha+"\n[full output: hugr-lean recall graphql-introspection:"+id+"]\n";
    const view=body+footer,ct=token(view)+token(stderr);
    assert.ok(ct<n&&Buffer.byteLength(view)<raw.length);
    const dir=join(out,corpus);mkdirSync(dir,{recursive:true});writeFileSync(join(dir,r.id+".sdl"),view);
    row.state="REDUCED";row.effectiveTokens=ct;row.bodySha=sha(body);row.viewSha=sha(view);row.recoveredSha=r.stdoutSha;
   }catch(e){row.state="HOLD";row.reason=String(e).slice(0,1500);errors.push({id:corpus+"/"+r.id,error:row.reason});}
  }
 }
 const source=readFileSync(join(hold,"captures","library-compact.stdout"),"utf8");
 const body=directRender(source);
 const mutateSource=fn=>{const x=JSON.parse(source);fn(x.data.__schema,x);return JSON.stringify(x);};
 const root=s=>s.types.find(t=>t.name===s.queryType.name);
 const loan=s=>s.types.find(t=>t.name==="LoanInput").inputFields.find(f=>f.name==="days");
 const variants=[
  ["duplicate source key",'{"data":null,'+source.slice(1)],
  ["missing source root kind",mutateSource(s=>delete s.queryType.kind)],
  ["extra source root field",mutateSource(s=>s.queryType.extra=true)],
  ["wrong root kind",mutateSource(s=>s.queryType.kind="SCALAR")],
  ["missing shallow reference ofType",mutateSource(s=>delete root(s).fields.find(f=>f.name==="greeting").type.ofType)],
  ["noncanonical default whitespace",mutateSource(s=>loan(s).defaultValue=" 14")],
  ["injected default",mutateSource(s=>loan(s).defaultValue="14 } type Injected { value: Int }")],
  ["duplicate type",mutateSource(s=>s.types.push(s.types[0]))],
  ["unknown source envelope",mutateSource((s,x)=>x.extra=true)],
  ["truncated source",source.slice(0,-10)]
 ];
 for(const [label,input] of variants)check("source refusal: "+label,()=>assert.equal(verifiedProjection(input,query),undefined));
 check("positive witness",()=>{assert.ok(body);assert.equal(verifiedProjection(source,query),body);});
 // A shallow source can be identical under multiple selection depths. That
 // is not proof of query identity. Test both the shallow witness and the
 // exact depth boundary against a synthetic GraphQL.js oracle response.
 check("shallow depth ambiguity witnessed",()=>{
  assert.equal(verifyDirectView(source,body,referenceDepth-1),true);
 });
 check("unrecognized query refused even for shallow source",()=>{
  assert.equal(isFrozenQuery(query+"\n"),false);
  assert.equal(verifiedProjection(source,query+"\n"),undefined);
  assert.equal(verifiedProjection(source,"query { __schema { queryType { name } } }"),undefined);
  assert.equal(verifiedProjection(source,referenceDepth),undefined);
 });
 const boundarySDL="type Query { deep: "+"[".repeat(referenceDepth)+"String"+"]".repeat(referenceDepth)+" }";
 const boundaryResult=g.graphqlSync({schema:g.buildSchema(boundarySDL),source:query});
 assert.ok(boundaryResult.data&&!boundaryResult.errors);
 const boundarySource=JSON.stringify(boundaryResult),boundaryBody=directRender(boundarySource);
 check("exact boundary query depth reconstructs",()=>{
  assert.ok(boundaryBody);
  assert.equal(verifyDirectView(boundarySource,boundaryBody,referenceDepth),true);
  assert.equal(verifiedProjection(boundarySource,query),boundaryBody);
  let t=boundaryResult.data.__schema.types.find(x=>x.name==="Query").fields.find(x=>x.name==="deep").type;
  for(let i=0;i<referenceDepth;i++){assert.equal(t.kind,"LIST");t=t.ofType;}
  assert.equal(t.kind,"SCALAR");assert.equal(t.name,"String");assert.equal(Object.hasOwn(t,"ofType"),false);
 });
 check("boundary rejects wrong depth",()=>{
  assert.ok(boundaryBody);
  assert.equal(verifyDirectView(boundarySource,boundaryBody,referenceDepth-1),false);
  assert.equal(verifyDirectView(boundarySource,boundaryBody,referenceDepth+1),false);
 });
 check("beyond selected depth refused",()=>{
  const schema=g.buildSchema("type Query { deep: "+"[".repeat(referenceDepth+1)+"String"+"]".repeat(referenceDepth+1)+" }");
  const r=g.graphqlSync({schema,source:query});assert.ok(r.data&&!r.errors);
  assert.equal(verifiedProjection(JSON.stringify(r),query),undefined);
 });
 check("extra source reference leaf is not ignored",()=>{
  const input=variants.find(x=>x[0]==="missing shallow reference ofType")[1];
  assert.ok(directRender(input),"witness must pass projection alone");
  assert.equal(verifiedProjection(input,query),undefined);
 });
 check("default whitespace is not normalized",()=>{
  const input=variants.find(x=>x[0]==="noncanonical default whitespace")[1];
  assert.ok(directRender(input),"witness must pass projection alone");
  assert.equal(verifiedProjection(input,query),undefined);
 });
 const changed=[
  ["root",b=>b.replace("query: LibraryRoot","query: Book")],
  ["field type",b=>b.replace("greeting: String","greeting: Int")],
  ["default",b=>b.replace("days: Int = 14","days: Int = 15")],
  ["deprecation",b=>b.replace("Use id","Different reason")],
  ["union",b=>b.replace("union SearchHit = Book | Audio | Author","union SearchHit = Book | Audio")],
  ["oneOf",b=>b.replace("input MemberSelector @oneOf","input MemberSelector")],
  ["standard definition",b=>b.replace("directive @include","directive @invalidInclude")],
  ["duplicate metadata key",b=>b.replace(LABEL,LABEL+'{"typeOrder":[],' ).replace(LABEL+'{"typeOrder":[],{',LABEL+'{"typeOrder":[],')],
  ["truncated display",b=>b.slice(0,-END.length)]
 ];
 for(const [label,change] of changed)check("view mismatch: "+label,()=>{
  assert.ok(body);const altered=change(body);assert.notEqual(altered,body);
  assert.equal(verifyDirectView(source,altered,referenceDepth),false);
 });
 assert.equal(results.length,30);assert.equal(results.filter(x=>x.eligible).length,16);
 assert.equal(controls.length,27);
 const summaries=[];
 for(const corpus of ["all","development","holdout"])for(const layout of ["all","compact","pretty"])for(const scope of ["eligible","global"]){
  const a=results.filter(r=>(corpus==="all"||r.corpus===corpus)&&(layout==="all"||r.layout===layout)&&(scope==="global"||r.eligible));
  if(!a.length)continue;
  const sum=k=>a.reduce((n,r)=>n+r[k],0),before=sum("nativeTokens"),after=sum("effectiveTokens");
  const row={corpus,layout,scope,cases:a.length,reduced:a.filter(r=>r.state==="REDUCED").length,before,after,previous:sum("previousTokens"),reductionPct:100*(1-after/before)};
  summaries.push(row);console.log("COHORT "+JSON.stringify(row));
 }
 for(const e of errors)console.log("ERROR_DETAIL "+JSON.stringify(e));
 const eligible=results.filter(r=>r.eligible),times=eligible.map(r=>r.proofMs).sort((a,b)=>a-b);
 const gates=summaries.filter(r=>r.corpus!=="all"&&r.layout!=="all"&&r.scope==="eligible");
 const passed=errors.length===0&&controls.every(x=>x.passed)&&eligible.every(x=>x.state==="REDUCED")&&gates.length===4&&gates.every(x=>x.reductionPct>=40);
 const disposition=passed?"DEPENDENCY_FREE_FACT_ROUNDTRIP_PASS_OFFLINE_ONLY":"HOLD_OR_INCOMPLETE";
 const report={disposition,referenceDepth,querySha:sha(query),queryIdentityBound:true,results,controls,errors,summaries,proofP95Ms:times[Math.ceil(times.length*.95)-1],
  modelCalls:0,historicalUtility:"FIRST_SCREEN_HOLD_RETAINED",schemaValidator:false,installedNative:false};
 dump(join(out,"report.json"),report);
 console.log("DISPOSITION "+JSON.stringify({disposition,observations:30,reduced:eligible.filter(x=>x.state==="REDUCED").length,controls:controls.length,errors:errors.length,referenceDepth,proofP95Ms:report.proofP95Ms,modelCalls:0}));
 if(!passed)process.exitCode=1;
}finally{enc.free();await rm(temp,{recursive:true,force:true});}
