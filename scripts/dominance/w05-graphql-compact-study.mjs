// Distinct presentation study; frozen admission and all prior evidence remain unchanged.
// GraphQL and the tokenizer are isolated CI oracles. No provider/native qualification.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {createRequire} from "node:module";
import {readFileSync,writeFileSync,mkdirSync} from "node:fs";
import {join,resolve} from "node:path";
import {performance} from "node:perf_hooks";
import {guardedProjection,fingerprint,BUILTIN_TYPES,BUILTIN_SCALARS,BUILTIN_DIRECTIVES} from "./w05-graphql-admission-guard.mjs";
import {verifiedProjection,isFrozenQuery} from "./w05-graphql-inverse.mjs";
import {LABEL,START,MID,END} from "./w05-graphql-direct-render.mjs";
import {COMPACT_LABEL,compactSDL,compactSections,inverseCompact,verifyCompactView,verifiedCompactProjection} from "./w05-graphql-compact-render.mjs";
const argv=process.argv.slice(2);assert.equal(argv.length,7);
const [dev,hold,v3,proof,priorDir,deps,out]=argv.map(x=>resolve(x));
const require=createRequire(join(deps,"package.json")),g=require("graphql"),enc=require("@dqbd/tiktoken").get_encoding("o200k_base");
assert.equal(g.version,"16.11.0");
const sha=x=>createHash("sha256").update(x).digest("hex"),tokens=x=>enc.encode(x,[],[]).length;
const exact=p=>{const b=readFileSync(p),s=new TextDecoder("utf-8",{fatal:true,ignoreBOM:true}).decode(b);assert.ok(Buffer.from(s).equals(b));return s;};
const read=p=>JSON.parse(exact(p)),dump=(p,x)=>writeFileSync(p,JSON.stringify(x,null,2)+"\n");
mkdirSync(out,{recursive:true});
const priorText=exact(join(priorDir,"report.json"));
assert.equal(sha(priorText),"3d31a5317f8a8af3eb16191c63128304b0a37e23da65c9ec2a8f6aee2aaaffd5");
const prior=JSON.parse(priorText);
assert.equal(prior.candidate,"8e15d127ba3a43499b6f7019400ead0a203c9e23");
assert.equal(prior.errors.length,0);assert.equal(prior.controls.length,105);assert.ok(prior.controls.every(x=>x.passed));
assert.equal(prior.archive.length,38);assert.equal(prior.archive.filter(x=>x.eligible).length,24);
const key=x=>x.corpus+"/"+x.id,priorRows=new Map(prior.archive.map(x=>[key(x),x]));assert.equal(priorRows.size,38);
const proofText=exact(join(proof,"report.json"));assert.equal(sha(proofText),"b34f2316883ca335c0db684a16fae958ecccb09370ff9eb7942dbee990efb115");
const inverse=JSON.parse(proofText);
assert.equal(inverse.disposition,"DEPENDENCY_FREE_FACT_ROUNDTRIP_PASS_OFFLINE_ONLY");assert.equal(inverse.errors.length,0);
assert.equal(inverse.results.length,30);assert.equal(inverse.controls.length,27);assert.ok(inverse.controls.every(x=>x.passed));
const oldRows=new Map(inverse.results.map(x=>[key(x),x]));assert.equal(oldRows.size,30);
const query=exact(join(v3,"query.graphql"));assert.ok(isFrozenQuery(query));
assert.equal(query,exact(join(dev,"query.graphql")));assert.equal(query,exact(join(hold,"query.graphql")));
assert.equal(query,g.getIntrospectionQuery({descriptions:true,schemaDescription:true,directiveIsRepeatable:true,specifiedByUrl:true,inputValueDeprecation:true,oneOf:true}));
assert.equal(inverse.querySha,sha(query));assert.equal(inverse.referenceDepth,9);
const standardSchema=g.buildSchema("type Query { str: String bool: Boolean int: Int float: Float id: ID }");
assert.deepEqual(g.validateSchema(standardSchema),[]);
const standardResult=g.graphqlSync({schema:standardSchema,source:query});assert.ok(standardResult.data&&!standardResult.errors);
const standard=JSON.parse(JSON.stringify(standardResult)).data.__schema;
const manifest={types:Object.fromEntries([...BUILTIN_TYPES,...BUILTIN_SCALARS].map(n=>[n,fingerprint(standard.types.find(t=>t.name===n))])),
 directives:Object.fromEntries(BUILTIN_DIRECTIVES.map(n=>[n,fingerprint(standard.directives.find(d=>d.name===n))]))};
assert.deepEqual(manifest,prior.referenceManifest);dump(join(out,"reference-fingerprints.json"),manifest);
const archive=[],controls=[],errors=[],recoveryWitnesses=[],metrics=[],sources=[],views=new Map();
function check(label,fn){try{fn();controls.push({label,passed:true});}catch(e){controls.push({label,passed:false});errors.push({id:label,reason:String(e).slice(0,1000)});}}
function shape(x){
 if(Array.isArray(x))return x.map(shape);
 if(x&&typeof x==="object")return Object.fromEntries(Object.entries(x).filter(([k])=>k!=="loc"&&k!=="block").map(([k,v])=>[k,shape(v)]));
 return x;
}
const ast=text=>g.parse(text,{noLocation:true,maxTokens:100000});
function definitions(text){
 const nodes=ast(text).definitions,roots=nodes.filter(x=>x.kind==="SchemaDefinition"),named=nodes.filter(x=>x.kind!=="SchemaDefinition");
 assert.ok(roots.length<=1);const k=d=>d.kind+":"+d.name.value;
 assert.equal(new Set(named.map(k)).size,named.length);
 return {root:roots[0]?shape(roots[0]):null,named:named.map(shape).sort((a,b)=>k(a).localeCompare(k(b)))};
}
function reorder(xs,names){
 const m=new Map(xs.map(x=>[x.name,x]));assert.equal(m.size,xs.length);assert.equal(names.length,xs.length);
 assert.equal(new Set(names).size,names.length);assert.ok(names.every(n=>m.has(n)));return names.map(n=>m.get(n));
}
function directParts(body){
 assert.ok(body.startsWith(LABEL)&&body.endsWith(END));
 const a=body.indexOf("\n"+START,LABEL.length),m=body.indexOf(MID,a+1+START.length);
 assert.ok(a>=0&&m>a&&m===body.lastIndexOf(MID));
 return {application:body.slice(a+1+START.length,m),standard:body.slice(m+MID.length,-END.length)};
}
function defaultSpans(text){
 const values=[],tree=g.parse(text,{maxTokens:100000});
 g.visit(tree,{InputValueDefinition(n){if(n.defaultValue)values.push(text.slice(n.defaultValue.loc.start,n.defaultValue.loc.end));}});
 return values;
}
function oracle(source,body,direct){
 assert.deepEqual(inverseCompact(body),JSON.parse(source));assert.equal(verifyCompactView(source,body),true);
 const a=compactSections(body),b=directParts(direct);
 assert.deepEqual(shape(ast(a.application)),shape(ast(b.application)));
 assert.deepEqual(shape(ast(a.standard)),shape(ast(b.standard)));
 assert.deepEqual(defaultSpans(a.application),defaultSpans(b.application));
 assert.deepEqual(defaultSpans(a.standard),defaultSpans(b.standard));
 const schema=g.buildSchema(a.application);assert.deepEqual(g.validateSchema(schema),[]);
 const actualStandard=definitions(a.standard),expectedStandard=definitions(g.printIntrospectionSchema(schema)),app=definitions(a.application);
 assert.ok(app.root);assert.equal(actualStandard.root,null);
 if(expectedStandard.root)assert.deepEqual(expectedStandard.root,app.root);
 assert.deepEqual(actualStandard.named,expectedStandard.named);
 const result=g.graphqlSync({schema,source:query});assert.ok(result.data&&!result.errors);
 const rebuilt=JSON.parse(JSON.stringify(result)),original=JSON.parse(source),s=rebuilt.data.__schema,originalSchema=original.data.__schema;
 s.types=reorder(s.types,originalSchema.types.map(t=>t.name));s.directives=reorder(s.directives,originalSchema.directives.map(d=>d.name));
 assert.deepEqual(rebuilt,original);
}
function sectionDiagnostics(body,footer){
 const p=compactSections(body),literals=[];
 g.visit(ast(p.standard),{StringValue(n){literals.push(n.value);}});
 return {metadataTokens:tokens(JSON.stringify(p.metadata)),applicationTokens:tokens(p.application),standardTokens:tokens(p.standard),
  footerTokens:tokens(footer),standardBytes:Buffer.byteLength(p.standard),standardSha256:sha(p.standard),
  quotedLiteralCount:literals.length,quotedLiteralArrayTokens:tokens(JSON.stringify(literals)),
  standaloneSectionCountsAreAdditive:false,quotedLiteralCostIsUniversalLowerBound:false};
}
function observe(corpus,id,layout,eligible,source,stderr,oldView,expectedOldTokens){
 const identity=corpus+"/"+id,p=priorRows.get(identity);assert.ok(p);
 assert.equal(p.layout,layout);assert.equal(p.eligible,eligible);
 const before=tokens(source)+tokens(stderr);assert.equal(before,p.nativeTokens);
 const row={corpus,id,layout,eligible,sourceSha:sha(source),stderrSha:sha(stderr),nativeTokens:before,
  previousTokens:p.effectiveTokens,effectiveTokens:before,accepted:false,refusal:null};
 archive.push(row);if(eligible)sources.push({corpus,id,source,expectedAccepted:p.accepted});
 try{
  let oldReason=null,newReason=null;
  const direct=guardedProjection(source,query,manifest,r=>{oldReason=r;});
  assert.equal(direct!==undefined,p.accepted);assert.equal(oldReason,p.refusal);
  assert.equal(direct===undefined?null:sha(direct),p.bodySha);
  let footer=null,oldBody=null;
  if(eligible){
   assert.ok(oldView&&oldView.includes(END));
   const edge=oldView.lastIndexOf(END)+END.length;oldBody=oldView.slice(0,edge);footer=oldView.slice(edge);
   assert.equal(verifiedProjection(source,query),oldBody);assert.equal(tokens(oldView)+tokens(stderr),expectedOldTokens);
   assert.equal(p.previousTokens,expectedOldTokens);
   const f=/^# original ([0-9]+) bytes SHA-256 ([a-f0-9]{64})\n\[full output: hugr-lean recall graphql-introspection:([a-f0-9]{32})\]\n$/u.exec(footer);
   assert.ok(f);assert.equal(Number(f[1]),Buffer.byteLength(source));assert.equal(f[2],sha(source));
   recoveryWitnesses.push({corpus,id,sourceSha:sha(source),bytes:Buffer.byteLength(source),footerSha:sha(footer),recallId:f[3],reusedArchivedFooter:true});
  }
  const body=verifiedCompactProjection(source,query,manifest,r=>{newReason=r;});
  assert.equal(body!==undefined,p.accepted,"presentation changed admission");assert.equal(newReason,p.refusal);
  row.refusal=newReason;
  if(body!==undefined){
   assert.equal(direct,oldBody);oracle(source,body,direct);
   const view=body+footer,after=tokens(view)+tokens(stderr);assert.ok(after<before&&Buffer.byteLength(view)<Buffer.byteLength(source));
   row.accepted=true;row.effectiveTokens=after;row.bodySha=sha(body);row.viewSha=sha(view);row.directBodySha=sha(direct);
   row.sections=sectionDiagnostics(body,footer);
   assert.match(id,/^[A-Za-z0-9_-]+$/u);mkdirSync(join(out,corpus),{recursive:true});writeFileSync(join(out,corpus,id+".sdl"),view);
   views.set(identity,{source,body,direct});
  }
 }catch(e){row.accepted=false;row.effectiveTokens=before;row.error=String(e).slice(0,1000);errors.push({id:identity,reason:row.error});}
 console.log("ARCHIVE "+JSON.stringify(row));
}
try{
 for(const [corpus,dir,pin,count] of [["development",dev,"4d36bb0ca85b0cc1b3478938c15a780f3b160de5",14],["holdout",hold,"75aedb1eff6606aff9e9b6396d92ed5c40c29947",16]]){
  const report=read(join(dir,"report.json"));assert.equal(report.candidate,pin);assert.equal(report.results.length,count);assert.equal(report.errors.length,0);
  assert.equal(new Set(report.results.map(x=>x.id)).size,count);
  for(const e of report.results){
   const source=exact(join(dir,"captures",e.id+".stdout")),stderr=exact(join(dir,"captures",e.id+".stderr"));
   assert.equal(sha(source),e.stdoutSha);assert.equal(sha(stderr),e.stderrSha);assert.equal(tokens(source)+tokens(stderr),e.nativeTokens);
   const old=oldRows.get(corpus+"/"+e.id);assert.ok(old);assert.equal(old.eligible,e.eligible);assert.equal(old.layout,e.layout);assert.equal(old.nativeTokens,e.nativeTokens);
   const view=e.eligible?exact(join(proof,corpus,e.id+".sdl")):undefined;
   if(e.eligible){assert.equal(sha(view),old.viewSha);assert.equal(old.recoveredSha,e.stdoutSha);}
   observe(corpus,e.id,e.layout,e.eligible,source,stderr,view,old.effectiveTokens);
  }
 }
 const v3report=read(join(v3,"report.json"));assert.equal(v3report.candidate,"2a8211e164370660ceffe39e41b073684e22f094");
 assert.equal(v3report.controls.length,82);assert.ok(v3report.controls.every(x=>x.passed));assert.equal(v3report.observations.length,8);
 assert.equal(new Set(v3report.observations.map(x=>x.task)).size,8);
 for(const e of v3report.observations){
  const source=exact(join(v3,e.task+".json")),view=exact(join(v3,e.task+".sdl"));
  assert.equal(sha(source),e.sourceSha);assert.equal(sha(view),e.viewSha);assert.equal(tokens(source),e.nativeTokens);
  observe("v3",e.task,e.layout,true,source,"",view,e.candidateTokens);
 }
 assert.equal(archive.length,38);assert.equal(new Set(archive.map(key)).size,38);assert.equal(sources.length,24);
 check("24 genuine archived recovery footers",()=>assert.equal(recoveryWitnesses.length,24));
 const snippets=[
  ["quoted and empty strings",'type Query { q(a: String = '+JSON.stringify('a = b, "quoted"')+', b: String = ""): String }'],
  ["nested literal spaces and commas",'enum Flag { A B } input Child { code: Flag } input Packet { values: [Float] words: [String] child: Child } type Query { q(p: Packet = {values: [1, -2.50e+3], words: ["x y", ""], child: {code: A}}): String }'],
  ["empty description after empty default",'input Options { a: String = "" "" b: String = "x" } type Query { q(p: Options): String }'],
  ["numbers and exponent spelling",'type Query { q(a: Float = 1.00e+2, b: Float = -0.25, c: Int = 42): Float }'],
  ["union and interface membership",'interface Node { id: ID! } type A implements Node { id: ID! } type B implements Node { id: ID! } union Result = A | B type Query { q: Result }'],
  ["empty list and object defaults",'input Options { x: Int } type Query { q(p: Options = {}, xs: [Int] = []): String }']
 ];
 for(const [label,text] of snippets)check("lexer/"+label,()=>{
  assert.deepEqual(g.validateSchema(g.buildSchema(text)),[]);const compact=compactSDL(text);
  assert.deepEqual(shape(ast(compact)),shape(ast(text)));assert.deepEqual(defaultSpans(compact),defaultSpans(text));
 });
 for(const [label,sdl,description] of [
  ["numeric input default before description",'input Options { first: Int = 1 "second field" second: Int = 2 } type Query { lookup(opts: Options): Int }',"second field"],
  ["numeric argument default before description",'type Query { lookup(first: Int = 1 "second argument" second: Int = 2): Int }',"second argument"]
 ])check("full wrapper/"+label,()=>{
  const schema=g.buildSchema(sdl);assert.deepEqual(g.validateSchema(schema),[]);
  const r=g.graphqlSync({schema,source:query});assert.ok(r.data&&!r.errors);
  const source=JSON.stringify(JSON.parse(JSON.stringify(r)))+"\n",direct=guardedProjection(source,query,manifest),body=verifiedCompactProjection(source,query,manifest);
  assert.equal(typeof direct,"string");assert.equal(typeof body,"string");oracle(source,body,direct);
  assert.ok(compactSections(body).application.includes('=1 "'+description+'"'));
 });
 const witness=views.get("holdout/library-compact");assert.ok(witness,"the valid corruption-test witness must compact");
 const parts=compactSections(witness.body);
 const repack=(metadata=parts.metadata,application=parts.application,standard=parts.standard)=>COMPACT_LABEL+JSON.stringify(metadata)+"\n"+START+application+MID+standard+END;
 const metadataMutations=[
  ["outer arity",m=>m.pop()],["scalar tuple arity",m=>m[2][0].push(null)],
  ["duplicate type order",m=>m[0]+=" "+m[0].split(" ")[0]],["duplicate directive order",m=>m[1]+=" "+m[1].split(" ")[0]],
  ["changed type order",m=>{const a=m[0].split(" ");[a[0],a[1]]=[a[1],a[0]];m[0]=a.join(" ");}],
  ["missing type",m=>m[0]=m[0].split(" ").slice(1).join(" ")],["unknown scalar",m=>m[2][0][0]="UnknownScalar"],
  ["changed scalar description",m=>m[2][0][1]+=" altered"],["duplicate scalar",m=>m[2].push(m[2][0])],["missing scalar",m=>m[2].pop()]
 ];
 for(const [label,mutate] of metadataMutations)check("metadata/"+label,()=>{
  const m=structuredClone(parts.metadata);mutate(m);const bad=repack(m);
  assert.notEqual(bad,witness.body);assert.equal(verifyCompactView(witness.source,bad),false);
 });
 const factualMutations=[
  ["root",b=>b.replace("query:LibraryRoot","query:Book")],["field type",b=>b.replace("greeting:String","greeting:Int")],
  ["default value",b=>b.replace("days:Int=14","days:Int=15")],["deprecation reason",b=>b.replace("Use id","Changed reason")],
  ["union membership",b=>b.replace("Book|Audio|Author","Book|Audio")],["standard description",b=>b.replace("Directs the executor","Changes the executor")]
 ];
 for(const [label,mutate] of factualMutations)check("facts/"+label,()=>{
  const bad=mutate(witness.body);assert.notEqual(bad,witness.body);assert.equal(verifyCompactView(witness.source,bad),false);
 });
 const envelopeMutations=[
  ["version",b=>b.replace("compact v1","compact v2")],["missing end",b=>b.slice(0,-END.length)],
  ["oversize",b=>b+" ".repeat(1048577)],["ill formed Unicode",b=>b+"\ud800"],
  ["duplicate section boundary",b=>b.replace(MID,MID+MID)],["malformed metadata",b=>b.replace(COMPACT_LABEL,COMPACT_LABEL+"[")]
 ];
 for(const [label,mutate] of envelopeMutations)check("envelope/"+label,()=>assert.equal(verifyCompactView(witness.source,mutate(witness.body)),false));
 const lexerRefusals=[
  ["block string",'"""block""" type Query { value: String }'],["unterminated string",'"unfinished'],
  ["unbalanced argument",'type Query { value(a: Int: String }'],["unbalanced type",'type Query { value: String'],
  ["missing default",'type Query { value(a: Int = ): String }'],["variable default",'type Query { value(a: Int = $x): String }'],
  ["default nesting limit",'type Query { value(a: [Int] = '+"[".repeat(17)+"1"+"]".repeat(17)+'): String }']
 ];
 for(const [label,text] of lexerRefusals)check("refusal/"+label,()=>assert.throws(()=>compactSDL(text)));
 check("wrapper retains exact query identity",()=>assert.equal(verifiedCompactProjection(witness.source,query+"\n",manifest),undefined));
 assert.equal(controls.length,39);
 const v3Inputs=sources.filter(x=>x.corpus==="v3");assert.equal(v3Inputs.length,8);
 for(let round=0;round<8;round++)for(let i=0;i<8;i++){
  const x=v3Inputs[(i+round)%8],start=performance.now(),body=verifiedCompactProjection(x.source,query,manifest),elapsedMs=performance.now()-start;
  const measured=archive.find(a=>a.corpus==="v3"&&a.id===x.id);
  if(!measured.error){assert.equal(body!==undefined,x.expectedAccepted);if(body!==undefined)assert.equal(sha(body),measured.bodySha);}
  metrics.push({round,id:x.id,accepted:body!==undefined,elapsedMs});
 }
 const times=metrics.map(x=>x.elapsedMs).sort((a,b)=>a-b),timing={samples:times.length,p50:times[Math.ceil(times.length*.5)-1],p95:times[Math.ceil(times.length*.95)-1],max:times.at(-1)};
 const cohorts=[];
 for(const corpus of ["development","holdout","v3","all"])for(const layout of ["compact","pretty","all"])for(const scope of ["eligible","global"]){
  const rows=archive.filter(x=>(corpus==="all"||x.corpus===corpus)&&(layout==="all"||x.layout===layout)&&(scope==="global"||x.eligible));
  if(!rows.length)continue;const sum=k=>rows.reduce((n,x)=>n+x[k],0),before=sum("nativeTokens"),after=sum("effectiveTokens"),previous=sum("previousTokens");
  const c={corpus,layout,scope,count:rows.length,reduced:rows.filter(x=>x.accepted).length,before,after,previous,reductionPct:100*(1-after/before),previousReductionPct:100*(1-previous/before)};
  const old=prior.cohorts.find(x=>x.corpus===corpus&&x.layout===layout&&x.scope===scope);
  assert.ok(old);assert.equal(old.before,before);assert.equal(old.after,previous);assert.equal(old.count,rows.length);cohorts.push(c);console.log("COHORT "+JSON.stringify(c));
 }
 const gated=cohorts.filter(c=>c.corpus!=="all"&&c.layout!=="all"&&c.scope==="eligible");assert.equal(gated.length,6);
 const missed=gated.filter(c=>c.reductionPct<70),fallbackBudgets=[];
 for(const layout of ["compact","pretty"]){
  const rows=archive.filter(x=>x.corpus==="holdout"&&x.layout===layout&&x.eligible),before=rows.reduce((n,x)=>n+x.nativeTokens,0);
  const nativeFallback=rows.filter(x=>!priorRows.get(key(x)).accepted).reduce((n,x)=>n+x.nativeTokens,0);
  fallbackBudgets.push({layout,before,nativeFallback,absoluteReductionCeilingPct:100*(1-nativeFallback/before),
   acceptedOutputBudgetAt70Tokens:Math.floor(before*.3)-nativeFallback,assumption:"unchanged admission; all other output zero for the ceiling"});
 }
 const semanticDisposition=errors.length?"HOLD_COMPACT_CODEC":"COMPACT_EXACT_FACT_SUITE_PASS";
 const disposition=errors.length?"HOLD_COMPACT_CODEC":missed.length?"HOLD_CURRENT_70_PERCENT_FLOOR":"COMPACT_OUTPUT_FLOOR_PASS_OFFLINE_ONLY";
 const report={candidate:process.env.GITHUB_SHA,disposition,semanticDisposition,requiredReductionPct:70,sourceCandidate:prior.candidate,
  priorAdmissionReportSha256:sha(priorText),inverseReportSha256:sha(proofText),querySha256:sha(query),
  historicalAdmissionControls:{count:105,allPassed:true,rerun:false,candidate:prior.candidate},
  referenceManifest:manifest,referenceManifestPinned:false,archive,recoveryWitnesses,controls,errors,cohorts,missed,fallbackBudgets,timing,metrics,
  sectionTokenCountsAreAdditive:false,quotedLiteralDiagnosticsAreUniversalLowerBounds:false,modelCalls:0,
  productionModified:false,admissionChanged:false,fullSchemaValidator:false,nativeQualified:false,utilityQualified:false};
 dump(join(out,"report.json"),report);console.log("TIMING "+JSON.stringify(timing));
 for(const e of errors)console.log("ERROR_DETAIL "+JSON.stringify(e));
 console.log("DISPOSITION "+JSON.stringify({disposition,semanticDisposition,archive:archive.length,eligible:sources.length,reduced:archive.filter(x=>x.accepted).length,controls:controls.length,passed:controls.filter(x=>x.passed).length,errors:errors.length,missed,modelCalls:0}));
 if(errors.length||missed.length)process.exitCode=1;
}finally{enc.free();}
