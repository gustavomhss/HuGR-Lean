// The only GraphQL.js consumer is this offline oracle, not the direct renderer.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {createRequire} from "node:module";
import {readFileSync,writeFileSync,mkdirSync} from "node:fs";
import {join,resolve} from "node:path";
import {performance} from "node:perf_hooks";
import {directRender,LABEL,START,MID,END} from "./w05-graphql-direct-render.mjs";
const [devArg,holdArg,forensicArg,outArg,depsArg]=process.argv.slice(2);
assert.ok(depsArg);const [dev,hold,forensic,out,deps]=[devArg,holdArg,forensicArg,outArg,depsArg].map(x=>resolve(x));
const require=createRequire(join(deps,"package.json")),g=require("graphql"),enc=require("@dqbd/tiktoken").get_encoding("o200k_base");
assert.equal(g.version,"16.11.0");mkdirSync(out,{recursive:true});
const sha=b=>createHash("sha256").update(b).digest("hex");
const read=p=>JSON.parse(readFileSync(p,"utf8"));
const dump=(p,x)=>writeFileSync(p,JSON.stringify(x,null,2)+"\n");
const token=s=>enc.encode(s,[],[]).length;
const query=readFileSync(join(hold,"query.graphql"),"utf8");
assert.equal(query,readFileSync(join(dev,"query.graphql"),"utf8"));
const scalars=new Set(g.specifiedScalarTypes.map(t=>t.name));
function ordered(list,order){
 const m=new Map(list.map(x=>[x.name,x]));assert.equal(m.size,list.length);assert.equal(order.length,list.length);
 assert.equal(new Set(order).size,order.length);assert.ok(order.every(n=>m.has(n)));return order.map(n=>m.get(n));
}
function astShape(ast){
 if(Array.isArray(ast))return ast.map(astShape);
 if(ast&&typeof ast==="object")return Object.fromEntries(Object.entries(ast).filter(([k])=>k!=="loc"&&k!=="block").map(([k,v])=>[k,astShape(v)]));
 return ast;
}
function splitDefinitions(sdl){
 const ast=g.parse(sdl,{noLocation:true}),roots=[],named=[];
 for(const d of ast.definitions){
  if(d.kind==="SchemaDefinition"){roots.push(astShape(d));continue;}
  assert.ok(d.name?.kind==="Name"&&typeof d.name.value==="string","unexpected unnamed definition");
  named.push(astShape(d));
 }
 assert.ok(roots.length<=1,"duplicate schema definition");
 const key=d=>d.kind+":"+d.name.value;
 assert.equal(new Set(named.map(key)).size,named.length,"duplicate named definition");
 return {root:roots[0]??null,named:named.sort((a,b)=>key(a).localeCompare(key(b)))};
}
function checkStandardDefinitions(app,builtin,schema){
 const application=splitDefinitions(app),actual=splitDefinitions(builtin);
 const expected=splitDefinitions(g.printIntrospectionSchema(schema));
 // GraphQL.js can print the schema declaration in its standard-only
 // output (non-conventional root names or schema description). The direct
 // display stores this declaration once, in the application section.
 // Prove any oracle copy is identical to the visible application root;
 // do not discard it or manufacture root metadata.
 assert.ok(application.root,"missing application schema declaration");
 assert.equal(actual.root,null,"unexpected duplicate schema in standard section");
 if(expected.root!==null)assert.deepEqual(expected.root,application.root);
 assert.deepEqual(actual.named,expected.named);
 return expected.root!==null;
}
function reconstruct(body){
 assert.ok(body.startsWith(LABEL)&&body.endsWith(END));
 const start=body.indexOf("\n"+START,LABEL.length),mid=body.indexOf(MID,start+START.length+1);
 assert.ok(start>=0&&mid>start&&body.lastIndexOf(MID)===mid);
 const meta=JSON.parse(body.slice(LABEL.length,start));
 assert.deepEqual(Object.keys(meta),["typeOrder","directiveOrder","standardScalars"]);
 const app=body.slice(start+1+START.length,mid),builtin=body.slice(mid+MID.length,-END.length);
 const schema=g.buildSchema(app);assert.deepEqual(g.validateSchema(schema),[]);
 // Descriptions may use ordinary string literals instead of block strings;
 // compare complete standard definition ASTs (ignore only spelling of strings).
 checkStandardDefinitions(app,builtin,schema);
 const result=g.graphqlSync({schema,source:query});assert.ok(result.data&&!result.errors);
 const actual=JSON.parse(JSON.stringify(result)),s=actual.data.__schema;
 s.types=ordered(s.types,meta.typeOrder);s.directives=ordered(s.directives,meta.directiveOrder);
 assert.deepEqual(s.types.filter(t=>scalars.has(t.name)),meta.standardScalars);
 return actual;
}
const results=[],errors=[],controls=[],observedGrammar=[];
function check(label,fn){
 try{fn();controls.push({label,passed:true});}catch(e){controls.push({label,passed:false});errors.push({id:label,error:String(e).slice(0,500)});}
}
try{
 for(const [corpus,root,pin,count] of [["development",dev,"4d36bb0ca85b0cc1b3478938c15a780f3b160de5",14],["holdout",hold,"75aedb1eff6606aff9e9b6396d92ed5c40c29947",16]]){
  const report=read(join(root,"report.json"));assert.equal(report.candidate,pin);assert.equal(report.results.length,count);assert.equal(report.errors.length,0);
  assert.equal(report.querySha,sha(query));
  for(const r of report.results){
   const native=readFileSync(join(root,"captures",r.id+".stdout"),"utf8"),err=readFileSync(join(root,"captures",r.id+".stderr"),"utf8");
   assert.equal(sha(native),r.stdoutSha);assert.equal(sha(err),r.stderrSha);assert.equal(r.invocations,1);
   assert.equal(token(native)+token(err),r.nativeTokens);
   const row={corpus,id:r.id,eligible:r.eligible,layout:r.layout,nativeTokens:r.nativeTokens,frozenTokens:r.effectiveTokens,effectiveTokens:r.nativeTokens,state:"NATIVE_CONTROL"};
   results.push(row);
   try{
    const begin=performance.now(),body=directRender(native,(reason,stack)=>{row.refusal={reason,stack};});row.renderMs=performance.now()-begin;
    if(!r.eligible){assert.equal(body,undefined,"control admitted");continue;}
    if(body===undefined){row.state="NATIVE_DIRECT_REFUSAL";const s=JSON.parse(native).data.__schema;observedGrammar.push({corpus,id:r.id,schemaKeys:Object.keys(s),typeKeys:Object.keys(s.types[0]),oneOfByKind:[...new Map(s.types.map(t=>[t.kind,t.isOneOf])).entries()],rootKeys:Object.keys(s.queryType),fieldKeys:Object.keys(s.types.find(t=>t.fields?.length).fields[0]),directiveKeys:Object.keys(s.directives[0]),inputKeys:Object.keys(s.directives[0].args[0]??{})});continue;}
    const original=JSON.parse(native);
    try{assert.deepEqual(reconstruct(body),original);}
    catch(e){row.state="NATIVE_ORACLE_REFUSAL";row.reason=String(e).slice(0,1200);row.oracleStack=String(e?.stack??"").split("\n").slice(1,7).map(x=>x.trim());continue;}
    const frozen=readFileSync(join(root,"views",r.id+".sdl"),"utf8");assert.equal(sha(frozen),r.viewSha);
    const at=frozen.lastIndexOf(END);assert.ok(at>0);const footer=frozen.slice(at+END.length);
    assert.ok(footer.startsWith("# original "+Buffer.byteLength(native)+" bytes SHA-256 "+r.stdoutSha+"\n"));
    assert.match(footer,/\[full output: hugr-lean recall graphql-introspection:[a-f0-9]{32}\]\n$/u);
    // Use the previously verified recovery footer, not an invented receipt.
    const view=body+footer,ct=token(view);
    row.frozenBodyIdentical=body===frozen.slice(0,at+END.length);row.candidateTokens=ct;
    if(ct>=r.nativeTokens||Buffer.byteLength(view)>=Buffer.byteLength(native)){row.state="NATIVE_UNPROFITABLE";continue;}
    row.effectiveTokens=ct;row.state="REDUCED";row.viewSha=sha(view);
    const dir=join(out,corpus);mkdirSync(dir,{recursive:true});writeFileSync(join(dir,r.id+".sdl"),view);
   }catch(e){row.state="ERROR";errors.push({id:corpus+"/"+r.id,error:String(e).slice(0,500)});}
  }
 }
 const raw=readFileSync(join(hold,"captures","library-compact.stdout"),"utf8"),original=JSON.parse(raw);
 const mutate=(fn)=>{const x=JSON.parse(raw);fn(x.data.__schema,x);return JSON.stringify(x);};
 const queryType=s=>s.types.find(t=>t.name===s.queryType.name);
 const firstInput=s=>s.types.find(t=>t.name==="LoanInput").inputFields.find(f=>f.name==="days");
 const bad=[
  ["duplicate key",'{"data":null,'+raw.slice(raw.indexOf("{")+1)],
  ["unknown envelope",mutate((s,x)=>x.extra=true)],
  ["unknown type field",mutate(s=>s.types[0].extra=true)],
  ["duplicate type",mutate(s=>s.types.push(s.types[0]))],
  ["missing required field",mutate(s=>delete s.types[0].description)],
  ["wrong root kind",mutate(s=>s.queryType.kind="SCALAR")],
  ["missing root kind",mutate(s=>delete s.queryType.kind)],
  ["non-input oneOf",mutate(s=>queryType(s).isOneOf=false)],
  ["unresolved reference",mutate(s=>queryType(s).fields.find(f=>f.name==="greeting").type.name="NoSuchType")],
  ["missing wrapped reference",mutate(s=>queryType(s).fields.find(f=>f.name==="enabled").type.ofType=null)],
  ["injected default",mutate(s=>firstInput(s).defaultValue="14 } type Injected { value: Int }")],
  ["non-scalar URL",mutate(s=>queryType(s).specifiedByURL="https://example.invalid")],
  ["wrong oneOf type",mutate(s=>s.types.find(t=>t.name==="MemberSelector").isOneOf="true")],
  ["truncated JSON",raw.slice(0,-10)]
 ];
 for(const [label,text] of bad)check("reject "+label,()=>assert.equal(directRender(text),undefined));
 const body=directRender(raw);
 check("direct exact original facts",()=>{assert.ok(body);assert.deepEqual(reconstruct(body),original);});
 check("changed literal default",()=>{assert.ok(body&&body.includes("days: Int = 14"));const altered=body.replace("days: Int = 14","days: Int = 15");assert.throws(()=>assert.deepEqual(reconstruct(altered),original));});
 // Regression probes exercise the actual unnamed definition that crashed
 // the previous oracle; verify its contents rather than excluding it.
 check("standard printer root witness: nonstandard root",()=>{
  assert.ok(body);
  const start=body.indexOf("\n"+START,LABEL.length),mid=body.indexOf(MID,start+START.length+1);
  const app=body.slice(start+1+START.length,mid),standard=body.slice(mid+MID.length,-END.length);
  const schema=g.buildSchema(app);
  assert.equal(schema.getQueryType().name,"LibraryRoot");
  assert.equal(checkStandardDefinitions(app,standard,schema),true);
 });
 check("standard printer root witness: schema description",()=>{
  const native=readFileSync(join(dev,"captures","commerce-compact.stdout"),"utf8");
  const view=directRender(native);assert.ok(view);
  const start=view.indexOf("\n"+START,LABEL.length),mid=view.indexOf(MID,start+START.length+1);
  const app=view.slice(start+1+START.length,mid),standard=view.slice(mid+MID.length,-END.length);
  const schema=g.buildSchema(app);assert.ok(schema.description);
  assert.equal(checkStandardDefinitions(app,standard,schema),true);
 });
 check("changed root rejected by full oracle",()=>{
  assert.ok(body&&body.includes("query: LibraryRoot"));
  const altered=body.replace("query: LibraryRoot","query: Book");
  assert.throws(()=>assert.deepEqual(reconstruct(altered),original));
 });
 check("duplicate standard schema rejected",()=>{
  assert.ok(body);const altered=body.slice(0,-END.length)+"\n\nschema { query: LibraryRoot }\n"+END;
  assert.throws(()=>reconstruct(altered));
 });
 // Independently execute the two archived read-only GraphQL documents on an
 // in-memory fixture that includes every union member. No external operation.
 const f=read(join(forensic,"forensics.json"));assert.equal(f.disposition,"FIRST_SCREEN_HOLD_RETAINED");assert.equal(f.misses.length,1);
 const miss=f.misses[0];assert.equal(miss.pair,"library-compact");assert.equal(miss.question,"documents[0]");
 const schema=g.buildClientSchema(original.data);
 const rootValue={search:()=>[
  {__typename:"Book",id:"book",title:"Book",binding:"PAPERBACK",authors:[{name:"Synthetic Author"}]},
  {__typename:"Audio",id:"audio",duration:120},
  {__typename:"Author",id:"author",name:"Synthetic Author"}
 ]};
 // Build from the original fixture rather than the client schema for execution:
 // introspection client types are intended for validation, not application I/O.
 const executable=g.buildSchema(readFileSync(join(hold,"captures","library.graphql"),"utf8"));
 const run=source=>JSON.parse(JSON.stringify(g.graphqlSync({schema:executable,source,rootValue,variableValues:{term:"fixture"}})));
 const expected=run(miss.expected),actual=run(miss.actual);
 check("both archived operations validate",()=>{for(const q of [miss.expected,miss.actual])assert.deepEqual(g.validate(schema,g.parse(q)),[]);});
 check("semantic union regression reproduced",()=>{
  assert.ok(!expected.errors&&!actual.errors);assert.equal(expected.data.search.length,3);assert.equal(actual.data.search.length,3);
  assert.equal(expected.data.search[2].__typename,"Author");assert.ok(!Object.hasOwn(actual.data.search[2],"__typename"));
  assert.notDeepEqual(expected.data,actual.data);
 });
 dump(join(out,"union-regression.json"),{expected,actual,historicalGradeUnchanged:true});
 assert.equal(results.length,30);assert.equal(results.filter(r=>r.eligible).length,16);
 const summaries=[];
 for(const corpus of ["all","development","holdout"])for(const layout of ["all","compact","pretty"])for(const scope of ["eligible","global"]){
  const a=results.filter(r=>(corpus==="all"||r.corpus===corpus)&&(layout==="all"||r.layout===layout)&&(scope==="global"||r.eligible));
  if(!a.length)continue;
  const before=a.reduce((s,r)=>s+r.nativeTokens,0),after=a.reduce((s,r)=>s+r.effectiveTokens,0),frozen=a.reduce((s,r)=>s+r.frozenTokens,0);
  const row={corpus,layout,scope,observations:a.length,reduced:a.filter(r=>r.state==="REDUCED").length,before,after,frozen,
   reductionPct:100*(1-after/before)};
  summaries.push(row);if(scope==="eligible")console.log("COHORT "+JSON.stringify(row));
 }
 for(const r of results)console.log("CASE "+JSON.stringify(r));
 for(const a of observedGrammar)console.log("GRAMMAR "+JSON.stringify(a));
 for(const e of errors)console.log("ERROR_DETAIL "+JSON.stringify(e));
 const eligible=results.filter(r=>r.eligible),times=eligible.map(r=>r.renderMs).sort((a,b)=>a-b);
 const gates=summaries.filter(r=>r.corpus!=="all"&&r.layout!=="all"&&r.scope==="eligible");
 const passed=errors.length===0&&controls.every(c=>c.passed)&&eligible.every(r=>r.state==="REDUCED")&&gates.length===4&&gates.every(r=>r.reductionPct>=40);
 const disposition=passed?"DIRECT_PROJECTION_FEASIBLE_OFFLINE_ONLY":"HOLD_OR_INCOMPLETE";
 dump(join(out,"report.json"),{disposition,results,summaries,controls,errors,renderP95Ms:times[Math.ceil(times.length*.95)-1],
  observedGrammar,modelCalls:0,historicalUtility:"FIRST_SCREEN_HOLD_RETAINED",installedNative:false,productionDependencyAdded:false});
 console.log("DISPOSITION "+JSON.stringify({disposition,observations:results.length,reduced:eligible.filter(r=>r.state==="REDUCED").length,controls:controls.length,errors:errors.length,renderP95Ms:times[Math.ceil(times.length*.95)-1],modelCalls:0}));
 if(!passed)process.exitCode=1;
}finally{enc.free();}
