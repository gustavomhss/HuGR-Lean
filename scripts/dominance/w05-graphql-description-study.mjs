// Offline representation diagnostic. Reads one retained paired baseline only;
// no producer, reducer, native process, model or external service is invoked.
import assert from "node:assert/strict";
import {readFileSync,writeFileSync,mkdirSync,realpathSync} from "node:fs";
import {createHash} from "node:crypto";
import {dirname,join,resolve,relative,isAbsolute} from "node:path";
import {fileURLToPath,pathToFileURL} from "node:url";
import {performance} from "node:perf_hooks";
import {encodeDescriptionDictionary,decodeDescriptionDictionary} from "./w05-graphql-description-dictionary.mjs";

const args={};for(let i=2;i<process.argv.length;i+=2){const k=process.argv[i],v=process.argv[i+1];assert.ok(["--baseline-dir","--tokenizer-module","--output-dir"].includes(k)&&v&&!args[k]);args[k]=resolve(v);}
assert.equal(Object.keys(args).length,3,"Provide --baseline-dir PATH --tokenizer-module FILE --output-dir PATH");
const root=realpathSync(args["--baseline-dir"]),out=args["--output-dir"],tokenizer=args["--tokenizer-module"];
const outside=(base,path)=>{const r=relative(base,path);return r===".."||r.startsWith("../")||isAbsolute(r);};
assert.ok(outside(root,out)&&outside(out,root),"Output and input directories must be disjoint");
const sha=value=>createHash("sha256").update(value).digest("hex"),inputs=new Map();
function read(path){const b=readFileSync(path);assert.ok(b.length<=16*1024*1024);const p=realpathSync(path),digest=sha(b);if(inputs.has(p))assert.equal(digest,inputs.get(p));inputs.set(p,digest);return b;}
function artifact(path){assert.equal(typeof path,"string");assert.ok(path&&!isAbsolute(path)&&!path.split(/[\\/]/u).includes(".."));const p=realpathSync(resolve(root,path));assert.ok(!outside(root,p));return p;}
const report=JSON.parse(read(join(root,"report.json")));assert.equal(report.sampleAudit.length,608);assert.equal(report.sourceCaseAudit.length,38);assert.equal(report.cohorts.length,96);
assert.equal(report.correctnessPassed,true);assert.equal(report.modelCalls,0);assert.deepEqual(report.errors,[]);
const packageBytes=readFileSync(resolve(dirname(tokenizer),"../package.json")),pkg=JSON.parse(packageBytes);
assert.equal(pkg.name,"js-tiktoken");assert.equal(pkg.version,"1.0.21");
const {getEncoding}=await import(pathToFileURL(tokenizer)),enc=getEncoding("o200k_base"),tokens=text=>enc.encode(text,[],[]).length;
const sources=new Map(),bodies=new Map();mkdirSync(out,{recursive:true});mkdirSync(join(out,"bodies"),{recursive:true});

function descriptionRanges(body,source){
 const descriptions=[];function walk(x){if(!x||typeof x!=="object")return;if(Array.isArray(x)){x.forEach(walk);return;}for(const[k,v]of Object.entries(x)){if(k==="description"&&v!==null){assert.equal(typeof v,"string");descriptions.push(v);}walk(v);}}walk(JSON.parse(source));
 const expected=new Map();for(const value of descriptions){const literal=JSON.stringify(value);expected.set(literal,(expected.get(literal)??0)+1);}
 const found=new Map(),ranges=[];
 for(const match of body.matchAll(/"(?:[^"\\\u0000-\u001f]|\\(?:["\\/bfnrt]|u[0-9A-Fa-f]{4}))*"/gu))if(expected.has(match[0])){
  found.set(match[0],(found.get(match[0])??0)+1);ranges.push({start:match.index,end:match.index+match[0].length});
 }
 assert.deepEqual([...found].sort(),[...expected].sort(),"Ambiguous/missing description occurrence");
 return {ranges,count:descriptions.length};
}

for(const c of report.sourceCaseAudit.filter(x=>x.accepted)){
 const sample=report.sampleAudit.find(x=>x.identity===c.identity&&x.scenario==="growing-store"&&x.round===0);assert.ok(sample?.accepted);
 const recallPath=sample.viewPath.replace("/views/","/recalls/").replace(/\.txt$/u,".bin"),source=read(artifact(recallPath));
 assert.equal(sha(source),c.sourceSha);assert.equal(sha(source),sample.recalledSha);assert.equal(source.length,c.sourceBytes);assert.equal(tokens(source.toString("utf8")),c.nativeTokens);
 sources.set(c.identity,{sourceSha:c.sourceSha,sourceBytes:source.length,recallPath});
 const view=read(artifact(sample.viewPath)).toString("utf8"),body=view.slice(0,view.lastIndexOf("# original"));assert.equal(sha(body),c.bodySha);
 if(bodies.has(c.bodySha)){bodies.get(c.bodySha).identities.push(c.identity);continue;}
 const descriptions=descriptionRanges(body,source.toString("utf8")),start=performance.now();
 const encoded=encodeDescriptionDictionary(body,descriptions.ranges,tokens),optimizerMs=performance.now()-start;
 assert.equal(decodeDescriptionDictionary(encoded.body),body);assert.equal(sha(decodeDescriptionDictionary(encoded.body)),c.bodySha);
 const entry={...encoded,original:body,originalBodySha256:c.bodySha,encodedBodySha256:sha(encoded.body),descriptionCount:descriptions.count,identities:[c.identity],optimizerMs};
 bodies.set(c.bodySha,entry);writeFileSync(join(out,"bodies",c.bodySha+".txt"),encoded.body);
 console.log(JSON.stringify({body:c.identity,rules:encoded.rules.length,originalTokens:encoded.originalTokens,encodedTokens:encoded.encodedTokens,optimizerMs}));
}
assert.equal(sources.size,22);

const rows=[];let roundTrips=0,refusals=0;
for(const sample of report.sampleAudit){
 const viewBytes=read(artifact(sample.viewPath)),view=viewBytes.toString("utf8");assert.equal(sha(viewBytes),sample.viewSha);assert.equal(tokens(view),sample.effectiveTokens);
 let transformed=view,encodedBodySha=null;
 if(sample.accepted){
  const c=report.sourceCaseAudit.find(x=>x.identity===sample.identity);assert.equal(sample.bodySha,c.bodySha);const encoded=bodies.get(sample.bodySha);assert.ok(encoded);
  const footer="# original "+sample.sourceBytes+" bytes SHA-256 "+sample.sourceSha+"\n[full output: hugr-lean recall "+sample.recallId+"]\n";
  assert.ok(view.endsWith(footer));assert.equal(sha(footer),sample.footerSha);assert.equal(view.slice(0,-footer.length),encoded.original);
  transformed=encoded.body+footer;assert.equal(decodeDescriptionDictionary(transformed),view);roundTrips++;encodedBodySha=encoded.encodedBodySha256;
 }else{assert.equal(sha(viewBytes),sample.sourceSha);assert.equal(sample.effectiveTokens,sample.nativeTokens);refusals++;}
 const path=sample.viewPath;mkdirSync(dirname(join(out,path)),{recursive:true});writeFileSync(join(out,path),transformed);
 rows.push({scenario:sample.scenario,round:sample.round,identity:sample.identity,corpus:sample.corpus,layout:sample.layout,eligible:sample.eligible,accepted:sample.accepted,
  sourceSha256:sample.sourceSha,nativeTokens:sample.nativeTokens,currentViewSha256:sample.viewSha,currentTokens:sample.effectiveTokens,hypotheticalViewPath:path,hypotheticalViewSha256:sha(transformed),hypotheticalTokens:tokens(transformed),
  hypotheticalBodySha256:encodedBodySha,footerSha256:sample.footerSha,exactInverse:sample.accepted?true:null,refusalUnchanged:sample.accepted?null:true});
}
assert.equal(roundTrips,352);assert.equal(refusals,256);
const cohorts=report.cohorts.map(c=>{
 const xs=rows.filter(x=>x.eligible&&x.scenario===c.scenario&&x.round===c.round&&x.corpus===c.corpus&&x.layout===c.layout);assert.equal(xs.length,4);
 assert.deepEqual(xs.map(x=>x.identity).sort(),[...c.members].sort());const before=xs.reduce((n,x)=>n+x.nativeTokens,0),oldAfter=xs.reduce((n,x)=>n+x.currentTokens,0),after=xs.reduce((n,x)=>n+x.hypotheticalTokens,0);
 assert.equal(before,c.before);assert.equal(oldAfter,c.after);assert.equal(oldAfter*10<=before*3,c.passed);
 return {scenario:c.scenario,round:c.round,corpus:c.corpus,layout:c.layout,count:4,reduced:xs.filter(x=>x.accepted).length,before,currentAfter:oldAfter,hypotheticalAfter:after,
  currentReductionPct:100*(1-oldAfter/before),hypotheticalReductionPct:100*(1-after/before),currentPassed:c.passed,hypotheticalPassed:after*10<=before*3};
});
for(const[path,digest]of inputs)assert.equal(sha(readFileSync(path)),digest,"Input changed");
const bodyRows=[...bodies.values()].map(({original,body,...rest})=>({...rest,originalBytes:Buffer.byteLength(original),encodedBytes:Buffer.byteLength(body)}));
const result={schema:"hugr-lean/dominance/w05-description-dictionary-diagnostic/1",disposition:"DIAGNOSTIC_ONLY_NO_PROMOTION",
 sourceBaselineReportSha256:sha(readFileSync(join(root,"report.json"))),sourceExperimentCommit:report.candidate,frozenControlCommit:report.installationProof.baselineCommit,
 studySourceSha256:sha(readFileSync(fileURLToPath(import.meta.url))),codecSourceSha256:sha(readFileSync(new URL("./w05-graphql-description-dictionary.mjs",import.meta.url))),
 tokenizer:{package:pkg.name,version:pkg.version,encoding:"o200k_base",allowedSpecial:[],disallowedSpecial:[],packageJsonSha256:sha(packageBytes),moduleSha256:sha(readFileSync(tokenizer))},
 nodeVersion:process.version,observations:rows.length,eligibleObservations:rows.filter(x=>x.eligible).length,transformedObservations:roundTrips,unchangedRefusals:refusals,uniqueAdmittedSources:22,uniqueBodies:bodies.size,
 cohortDecisions:cohorts.length,currentPassedCohorts:cohorts.filter(x=>x.currentPassed).length,hypotheticalPassedCohorts:cohorts.filter(x=>x.hypotheticalPassed).length,
 sources:[...sources].map(([identity,value])=>({identity,...value})),bodies:bodyRows,samples:rows,cohorts,
 inputHashesPreserved:true,primaryOutputsChanged:false,admissionChanged:false,qualificationGatesChanged:false,modelCalls:0,producerCalls:0,reducerCalls:0,modelUtilityQualified:false,productionQualified:false,
 scope:"Generic per-body phrases extracted only from canonical description values. The full inline dictionary and legend count. Outside description spans, source body bytes stay unchanged; all actual recovery footers and native refusals are preserved. No cross-output dictionary or fixture-specific name rule.",
 limitations:"Greedy bounded search over lexical substrings up to24 lexical pieces and160characters, at most16definitions and96ranked candidates per step; not an optimal-grammar proof. Local optimizer timing is not native latency. Visible references require interpretation; model usability and utility remain unmeasured."};
const full=Buffer.from(JSON.stringify(result,null,2)+"\n");writeFileSync(join(out,"report.json"),full);
const grouped=[];
for(const corpus of ["development","holdout","v3"])for(const layout of ["compact","pretty"]){const xs=cohorts.filter(x=>x.corpus===corpus&&x.layout===layout);grouped.push({corpus,layout,before:xs[0].before,decisions:xs.length,
 currentAfterMin:Math.min(...xs.map(x=>x.currentAfter)),currentAfterMax:Math.max(...xs.map(x=>x.currentAfter)),hypotheticalAfterMin:Math.min(...xs.map(x=>x.hypotheticalAfter)),hypotheticalAfterMax:Math.max(...xs.map(x=>x.hypotheticalAfter)),
 hypotheticalReductionMin:Math.min(...xs.map(x=>x.hypotheticalReductionPct)),hypotheticalReductionMax:Math.max(...xs.map(x=>x.hypotheticalReductionPct)),passed:xs.filter(x=>x.hypotheticalPassed).length});}
const summary={...result,bodies:bodyRows,samples:undefined,cohorts:grouped,fullReport:{filename:"report.json",bytes:full.length,sha256:sha(full)}};
writeFileSync(join(out,"summary.json"),JSON.stringify(summary,null,2)+"\n");
console.log(JSON.stringify({observations:rows.length,roundTrips,refusals,uniqueBodies:bodies.size,hypotheticalPassedCohorts:result.hypotheticalPassedCohorts,cohorts:grouped},null,2));
