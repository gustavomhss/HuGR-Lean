// Verify immutable standard policy without changing compact-v1 admission or output.
// All old controls are historical evidence. The deletion diagnostic is not a candidate.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {createRequire} from "node:module";
import {readFileSync,writeFileSync,mkdirSync} from "node:fs";
import {join,resolve} from "node:path";
import {PINNED_STANDARD_MANIFEST,PINNED_STANDARD_PROVENANCE,verifiedPinnedCompactProjection} from "./w05-graphql-pinned-contract.mjs";
import {BUILTIN_TYPES,BUILTIN_SCALARS,BUILTIN_DIRECTIVES,fingerprint} from "./w05-graphql-admission-guard.mjs";
import {verifiedProjection,isFrozenQuery} from "./w05-graphql-inverse.mjs";
import {inverseCompact,verifyCompactView,verifiedCompactProjection} from "./w05-graphql-compact-render.mjs";
import {MID,END} from "./w05-graphql-direct-render.mjs";
const args=process.argv.slice(2);assert.equal(args.length,6);
const [compactDir,dev,hold,v3,deps,out]=args.map(x=>resolve(x));
const require=createRequire(join(deps,"package.json")),g=require("graphql"),enc=require("@dqbd/tiktoken").get_encoding("o200k_base");
assert.equal(g.version,"16.11.0");
const sha=x=>createHash("sha256").update(x).digest("hex"),tokens=x=>enc.encode(x,[],[]).length;
const exact=p=>{const b=readFileSync(p),s=new TextDecoder("utf-8",{fatal:true,ignoreBOM:true}).decode(b);assert.ok(Buffer.from(s).equals(b));return s;};
const read=p=>JSON.parse(exact(p)),dump=(p,x)=>writeFileSync(p,JSON.stringify(x,null,2)+"\n"),key=x=>x.corpus+"/"+x.id;
mkdirSync(out,{recursive:true});
const priorText=exact(join(compactDir,"report.json")),priorSha=sha(priorText);
assert.equal(priorSha,"6f296c3e8309a86eea7cc7966b934e30d41def3ad02e2143cd8a1ba0bd98f8d1");
const prior=JSON.parse(priorText);
assert.equal(prior.candidate,"0ba3f3db632083509cd222715d55f68fb2a81fc1");
assert.equal(prior.controls.length,39);assert.ok(prior.controls.every(x=>x.passed));assert.equal(prior.errors.length,0);
assert.equal(prior.historicalAdmissionControls.count,105);assert.equal(prior.historicalAdmissionControls.allPassed,true);
assert.equal(prior.archive.length,38);assert.equal(prior.archive.filter(x=>x.eligible).length,24);assert.equal(prior.archive.filter(x=>x.accepted).length,22);
assert.equal(prior.recoveryWitnesses.length,24);
const priorRows=new Map(prior.archive.map(x=>[key(x),x]));assert.equal(priorRows.size,38);
const oldFooters=new Map(prior.recoveryWitnesses.map(x=>[key(x),x]));assert.equal(oldFooters.size,24);
const query=exact(join(v3,"query.graphql"));assert.ok(isFrozenQuery(query));
assert.equal(query,exact(join(dev,"query.graphql")));assert.equal(query,exact(join(hold,"query.graphql")));
assert.equal(query,g.getIntrospectionQuery({descriptions:true,schemaDescription:true,directiveIsRepeatable:true,specifiedByUrl:true,inputValueDeprecation:true,oneOf:true}));
assert.equal(sha(query),prior.querySha256);
assert.deepEqual(PINNED_STANDARD_PROVENANCE,{producer:"graphql@16.11.0",querySha256:sha(query),referenceDepth:9,sourceCandidate:prior.candidate,sourceReportSha256:priorSha});
const producer=g.buildSchema("type Query { str: String bool: Boolean int: Int float: Float id: ID }");
assert.deepEqual(g.validateSchema(producer),[]);
const response=g.graphqlSync({schema:producer,source:query});assert.ok(response.data&&!response.errors);
const baseline=JSON.parse(JSON.stringify(response)),schema=baseline.data.__schema;
const derived={types:Object.fromEntries([...BUILTIN_TYPES,...BUILTIN_SCALARS].map(n=>[n,fingerprint(schema.types.find(t=>t.name===n))])),
 directives:Object.fromEntries(BUILTIN_DIRECTIVES.map(n=>[n,fingerprint(schema.directives.find(d=>d.name===n))]))};
assert.deepEqual(derived,PINNED_STANDARD_MANIFEST);assert.deepEqual(derived,prior.referenceManifest);
dump(join(out,"derived-reference-fingerprints.json"),derived);
const controls=[],errors=[],archive=[],footers=[],witnesses=[],counterfactualRows=[],originalSources=new Map();
function check(label,fn){try{fn();controls.push({label,passed:true});}catch(e){controls.push({label,passed:false});errors.push({id:label,reason:String(e).slice(0,1200)});}}
function observe(corpus,id,layout,eligible,source,stderr){
 const p=priorRows.get(corpus+"/"+id);assert.ok(p);assert.equal(p.layout,layout);assert.equal(p.eligible,eligible);
 assert.equal(sha(source),p.sourceSha);assert.equal(sha(stderr),p.stderrSha);
 const before=tokens(source)+tokens(stderr);assert.equal(before,p.nativeTokens);
 originalSources.set(corpus+"/"+id,source);
 let reason=null;const body=verifiedPinnedCompactProjection(source,query,r=>{reason=r;});
 assert.equal(body!==undefined,p.accepted,"immutable policy changed admission");assert.equal(reason,p.refusal);
 const row={corpus,id,layout,eligible,sourceSha:sha(source),stderrSha:sha(stderr),nativeTokens:before,
  previousTokens:p.effectiveTokens,effectiveTokens:before,accepted:body!==undefined,refusal:reason};
 if(body!==undefined){
  assert.equal(sha(body),p.bodySha);assert.deepEqual(inverseCompact(body),JSON.parse(source));
  const view=exact(join(compactDir,corpus,id+".sdl"));assert.equal(sha(view),p.viewSha);
  const edge=view.lastIndexOf(END)+END.length;assert.ok(edge>=END.length);assert.equal(view.slice(0,edge),body);
  const footer=view.slice(edge),f=/^# original ([0-9]+) bytes SHA-256 ([a-f0-9]{64})\n\[full output: hugr-lean recall graphql-introspection:([a-f0-9]{32})\]\n$/u.exec(footer);
  assert.ok(f);assert.equal(Number(f[1]),Buffer.byteLength(source));assert.equal(f[2],sha(source));
  const old=oldFooters.get(corpus+"/"+id);assert.ok(old);assert.equal(old.footerSha,sha(footer));assert.equal(old.recallId,f[3]);
  assert.equal(old.sourceSha,sha(source));assert.equal(old.bytes,Buffer.byteLength(source));
  assert.equal(body+footer,view);row.effectiveTokens=tokens(body+footer)+tokens(stderr);assert.equal(row.effectiveTokens,p.effectiveTokens);
  row.bodySha=sha(body);row.viewSha=sha(view);
  footers.push({corpus,id,footerSha:sha(footer),recallId:f[3],sourceSha:sha(source),bytes:Buffer.byteLength(source)});
  if(corpus==="holdout"){
   const middle=body.indexOf(MID);assert.ok(middle>0&&middle===body.lastIndexOf(MID));
   // Literal deletion only: keep the application end marker and every footer byte.
   // No replacement definitions, hash substitute, or hidden dictionary is added.
   const applicationEnd="\n# END APPLICATION SDL\n";assert.ok(MID.startsWith(applicationEnd));
   const removalStart=middle+applicationEnd.length,removed=body.slice(removalStart),deletedBody=body.slice(0,removalStart),deletedView=deletedBody+footer;
   assert.ok(removed.endsWith(END));assert.equal(verifyCompactView(source,deletedBody),false);
   counterfactualRows.push({corpus,id,layout,accepted:true,nativeTokens:before,actualTokens:row.effectiveTokens,
    counterfactualTokens:tokens(deletedView)+tokens(stderr),removedBytes:Buffer.byteLength(removed),removedSha256:sha(removed),
    resultingViewSha256:sha(deletedView),validCandidate:false,allFactsRetained:false});
  }
 }else{
  assert.equal(row.effectiveTokens,p.effectiveTokens);
  if(corpus==="holdout"&&eligible)counterfactualRows.push({corpus,id,layout,accepted:false,nativeTokens:before,actualTokens:before,counterfactualTokens:before,nativeFallbackUnchanged:true});
 }
 archive.push(row);console.log("ARCHIVE "+JSON.stringify(row));
}
try{
 for(const [corpus,dir,pin,count] of [["development",dev,"4d36bb0ca85b0cc1b3478938c15a780f3b160de5",14],["holdout",hold,"75aedb1eff6606aff9e9b6396d92ed5c40c29947",16]]){
  const report=read(join(dir,"report.json"));assert.equal(report.candidate,pin);assert.equal(report.results.length,count);assert.equal(report.errors.length,0);
  assert.equal(new Set(report.results.map(x=>x.id)).size,count);
  for(const e of report.results){
   const source=exact(join(dir,"captures",e.id+".stdout")),stderr=exact(join(dir,"captures",e.id+".stderr"));
   assert.equal(sha(source),e.stdoutSha);assert.equal(sha(stderr),e.stderrSha);assert.equal(tokens(source)+tokens(stderr),e.nativeTokens);
   observe(corpus,e.id,e.layout,e.eligible,source,stderr);
  }
 }
 const vr=read(join(v3,"report.json"));assert.equal(vr.candidate,"2a8211e164370660ceffe39e41b073684e22f094");
 assert.equal(vr.observations.length,8);assert.equal(new Set(vr.observations.map(x=>x.task)).size,8);
 assert.equal(vr.controls.length,82);assert.ok(vr.controls.every(x=>x.passed));
 for(const e of vr.observations){
  const source=exact(join(v3,e.task+".json"));assert.equal(sha(source),e.sourceSha);assert.equal(tokens(source),e.nativeTokens);
  observe("v3",e.task,e.layout,true,source,"");
 }
 assert.equal(archive.length,38);assert.equal(new Set(archive.map(key)).size,38);assert.equal(archive.filter(x=>x.eligible).length,24);
 assert.equal(archive.filter(x=>x.accepted).length,22);assert.equal(footers.length,22);
 const nativeBaseline=JSON.stringify(baseline)+"\n";
 check("Fresh complete producer schema is admitted",()=>{
  const body=verifiedPinnedCompactProjection(nativeBaseline,query);assert.equal(typeof body,"string");assert.deepEqual(inverseCompact(body),baseline);
 });
 for(const [kind,names,expected] of [["types",[...BUILTIN_TYPES,...BUILTIN_SCALARS],"STANDARD_TYPE_MISMATCH"],["directives",BUILTIN_DIRECTIVES,"STANDARD_DIRECTIVE_MISMATCH"]]){
  for(const name of names)check("Changed standard description: "+kind+" "+name,()=>{
   const changed=structuredClone(baseline),entry=changed.data.__schema[kind].find(x=>x.name===name);assert.ok(entry);
   entry.description=(entry.description??"")+" Changed pinned description.";
   const source=JSON.stringify(changed)+"\n";assert.notEqual(source,nativeBaseline);
   assert.equal(typeof verifiedProjection(source,query),"string","the old inverse must admit the exact changed facts");
   const forged=structuredClone(derived);forged[kind][name]=fingerprint(entry);
   const unpinned=verifiedCompactProjection(source,query,forged);assert.equal(typeof unpinned,"string","caller-provided matching fingerprints must reproduce the old admission gap");
   assert.deepEqual(inverseCompact(unpinned),changed);
   let reason=null;assert.equal(verifiedPinnedCompactProjection(source,query,r=>{reason=r;}),undefined);assert.equal(reason,expected);
   witnesses.push({kind:"changed standard description",entryKind:kind,name,sourceSha:sha(source),oldInverseAdmitted:true,oldParameterizedWrapperAdmittedForgedManifest:true,refusal:reason});
  });
 }
 for(const [kind,names] of [["types",BUILTIN_TYPES],["directives",BUILTIN_DIRECTIVES]]){
  for(const name of names)check("Missing mandatory standard entry: "+kind+" "+name,()=>{
   const changed=structuredClone(baseline);changed.data.__schema[kind]=changed.data.__schema[kind].filter(x=>x.name!==name);
   const source=JSON.stringify(changed)+"\n";let reason=null;
   assert.equal(verifiedPinnedCompactProjection(source,query,r=>{reason=r;}),undefined);
   assert.ok(["CLOSED_GRAMMAR","STANDARD_TYPE_MISSING","STANDARD_DIRECTIVE_MISSING"].includes(reason),String(reason));
   witnesses.push({kind:"missing mandatory standard entry",entryKind:kind,name,sourceSha:sha(source),oldInverseAdmitted:verifiedProjection(source,query)!==undefined,refusal:reason});
  });
 }
 check("Manifest and provenance objects are frozen",()=>{
  for(const object of [PINNED_STANDARD_MANIFEST,PINNED_STANDARD_MANIFEST.types,PINNED_STANDARD_MANIFEST.directives,PINNED_STANDARD_PROVENANCE])assert.equal(Object.isFrozen(object),true);
 });
 const attempts=[
  ["Replace the type map",()=>{PINNED_STANDARD_MANIFEST.types={};}],
  ["Replace a standard type fingerprint",()=>{PINNED_STANDARD_MANIFEST.types.__Schema="0".repeat(64);}],
  ["Delete a standard directive fingerprint",()=>{delete PINNED_STANDARD_MANIFEST.directives.include;}],
  ["Add an unknown scalar fingerprint",()=>{PINNED_STANDARD_MANIFEST.types.UnknownScalar="0".repeat(64);}],
  ["Redefine a directive fingerprint",()=>Object.defineProperty(PINNED_STANDARD_MANIFEST.directives,"skip",{value:"0".repeat(64)})],
  ["Replace the provenance candidate",()=>{PINNED_STANDARD_PROVENANCE.sourceCandidate="0".repeat(40);}]
 ];
 for(const [label,mutate] of attempts)check("Frozen mutation refusal: "+label,()=>{
  assert.throws(mutate,TypeError);assert.deepEqual(PINNED_STANDARD_MANIFEST,derived);assert.equal(PINNED_STANDARD_PROVENANCE.sourceCandidate,prior.candidate);
 });
 check("Exact query identity is still required",()=>{
  let reason=null;assert.equal(verifiedPinnedCompactProjection(nativeBaseline,query+"\n",r=>{reason=r;}),undefined);assert.equal(reason,"CLOSED_GRAMMAR");
 });
 for(const id of ["laboratory-compact","laboratory-pretty"])check("Native laboratory fallback: "+id,()=>{
  const source=originalSources.get("holdout/"+id);assert.equal(typeof source,"string");let reason=null;
  assert.equal(verifiedPinnedCompactProjection(source,query,r=>{reason=r;}),undefined);assert.equal(reason,"CUSTOM_SCALAR_DEFAULT");
  const row=archive.find(x=>x.corpus==="holdout"&&x.id===id);assert.equal(row.effectiveTokens,row.nativeTokens);
 });
 assert.equal(controls.length,42);assert.equal(witnesses.length,31);
 const cohorts=[];
 for(const old of prior.cohorts){
  const {corpus,layout,scope}=old,rows=archive.filter(x=>(corpus==="all"||x.corpus===corpus)&&(layout==="all"||x.layout===layout)&&(scope==="global"||x.eligible));
  const sum=k=>rows.reduce((n,x)=>n+x[k],0),before=sum("nativeTokens"),after=sum("effectiveTokens");
  const c={corpus,layout,scope,count:rows.length,reduced:rows.filter(x=>x.accepted).length,before,after,reductionPct:100*(1-after/before)};
  assert.equal(c.count,old.count);assert.equal(c.reduced,old.reduced);assert.equal(before,old.before);assert.equal(after,old.after);
  assert.equal(c.reductionPct,old.reductionPct);cohorts.push(c);console.log("COHORT "+JSON.stringify(c));
 }
 const gated=cohorts.filter(x=>x.corpus!=="all"&&x.layout!=="all"&&x.scope==="eligible");assert.equal(gated.length,6);
 const missed=gated.filter(x=>x.reductionPct<70),counterfactuals=[];
 assert.equal(counterfactualRows.length,8);
 for(const layout of ["compact","pretty"]){
  const rows=counterfactualRows.filter(x=>x.layout===layout);assert.equal(rows.length,4);assert.equal(rows.filter(x=>x.accepted).length,3);
  const before=rows.reduce((n,x)=>n+x.nativeTokens,0),after=rows.reduce((n,x)=>n+x.counterfactualTokens,0),actual=rows.reduce((n,x)=>n+x.actualTokens,0);
  const fallback=rows.filter(x=>!x.accepted).reduce((n,x)=>n+x.nativeTokens,0),budget=Math.floor(before*30/100)-fallback;
  const c={layout,count:4,nativeFallbackTokens:fallback,acceptedOutputBudgetAt70Tokens:budget,before,actualAfter:actual,counterfactualAfter:after,
   counterfactualAcceptedTokens:after-fallback,counterfactualReductionPct:100*(1-after/before),counterfactualMeets70:100*(1-after/before)>=70,
   diagnosticOnly:true,validCandidate:false,allFactsRetained:false,scope:"Delete the standard BEGIN marker, complete standard section and standard END marker; preserve the application end marker, header, metadata, application and actual footer bytes; keep laboratory native.",
   universalLowerBound:false,universalRepresentationCeiling:false,tokenCounting:"Retokenize each complete modified view; no addition or subtraction of standalone section counts."};
  counterfactuals.push(c);console.log("COUNTERFACTUAL "+JSON.stringify(c));
 }
 const semanticDisposition=errors.length?"HOLD_PINNED_CONTRACT":"PINNED_STANDARD_CONTRACT_SUITE_PASS";
 const disposition=errors.length?"HOLD_PINNED_CONTRACT":missed.length?"HOLD_CURRENT_70_PERCENT_FLOOR":"PINNED_COMPACT_FLOOR_PASS_OFFLINE_ONLY";
 const report={candidate:process.env.GITHUB_SHA,disposition,semanticDisposition,requiredReductionPct:70,sourceCandidate:prior.candidate,sourceReportSha256:priorSha,
  pinnedProvenance:PINNED_STANDARD_PROVENANCE,referenceManifest:PINNED_STANDARD_MANIFEST,referenceManifestPinned:true,
  historicalControls:{compact:{count:39,allPassed:true,rerun:false,candidate:prior.candidate},admission:{...prior.historicalAdmissionControls,rerun:false}},
  archive,footers,verifiedArchivedFooters:22,priorRecoveryWitnessesRetained:24,controls,witnesses,errors,cohorts,missed,counterfactualRows,counterfactuals,
  modelCalls:0,productionModified:false,admissionChanged:false,bodyChanged:false,fullSchemaValidator:false,nativeQualified:false,utilityQualified:false};
 dump(join(out,"report.json"),report);
 for(const e of errors)console.log("ERROR_DETAIL "+JSON.stringify(e));
 console.log("DISPOSITION "+JSON.stringify({disposition,semanticDisposition,archive:archive.length,eligible:24,reduced:22,controls:controls.length,passed:controls.filter(x=>x.passed).length,errors:errors.length,missed,modelCalls:0}));
 if(errors.length||missed.length)process.exitCode=1;
}finally{enc.free();}
