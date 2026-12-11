// Diagnostic only: a self-contained visible description-template candidate.
// No reducer, producer, admission, storage, primary output or gate is changed.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {createRequire} from "node:module";
import {readFileSync,writeFileSync,mkdirSync,realpathSync} from "node:fs";
import {join,resolve,relative,isAbsolute,dirname,basename} from "node:path";
import {fileURLToPath} from "node:url";

const MAX=1048576,MAX_PAIRS=4096,MAX_CANDIDATES=8192,MAX_TEMPLATES=64;
const HEADER="# Named descriptions v1: @Dn(NAME) expands to JSON(prefix+transform(NAME)+suffix) immediately followed by NAME.\n# transforms: id=unchanged; lower=lowercase; words=lowercase words split at underscores and camel-case boundaries.\n";
const BODY="# TEMPLATE BODY\n";
const PAIR=/((?:"(?:[^"\\\u0000-\u001f]|\\(?:["\\/bfnrt]|u[0-9A-Fa-f]{4}))*"))([_A-Za-z][_0-9A-Za-z]*)/gu;
const MARKER=/@D([0-9]+)\(([_A-Za-z][_0-9A-Za-z]*)\)/gu;
const bytes=x=>Buffer.byteLength(x),sha=x=>createHash("sha256").update(x).digest("hex");
const bounded=x=>{assert.equal(typeof x,"string");assert.ok(x.isWellFormed()&&bytes(x)<=MAX);return x;};
function transform(name,mode){
 if(mode==="id")return name;if(mode==="lower")return name.toLowerCase();assert.equal(mode,"words");
 return name.replace(/([A-Z]+)([A-Z][a-z])/gu,"$1 $2").replace(/([a-z0-9])([A-Z])/gu,"$1 $2").replaceAll("_"," ").toLowerCase();
}
function compareTemplate(a,b){for(let i=0;i<3;i++){if(a[i]<b[i])return -1;if(a[i]>b[i])return 1;}return 0;}

export function decodeNamedDescriptions(text){
 bounded(text);if(!text.startsWith(HEADER))return text;
 const at=text.indexOf(BODY,HEADER.length);assert.ok(at>=HEADER.length);
 const definitions=text.slice(HEADER.length,at),templates=[];
 for(const line of definitions.split("\n").filter(Boolean)){
  assert.ok(templates.length<MAX_TEMPLATES);const prefix="# D"+templates.length+": ";assert.ok(line.startsWith(prefix));
  const value=JSON.parse(line.slice(prefix.length));assert.ok(Array.isArray(value)&&value.length===3);
  assert.ok(["id","lower","words"].includes(value[0]));bounded(value[1]);bounded(value[2]);templates.push(value);
 }
 const body=text.slice(at+BODY.length),pieces=[];let from=0,total=0,count=0;
 const append=part=>{total+=bytes(part);assert.ok(total<=MAX,"Expanded body exceeds bound");pieces.push(part);};
 for(const match of body.matchAll(MARKER)){
  const [,id,name]=match;assert.ok(++count<=MAX_PAIRS&&name.length<=256);
  assert.ok(Number.isSafeInteger(Number(id))&&Number(id)<templates.length);
  const [mode,prefix,suffix]=templates[Number(id)];append(body.slice(from,match.index));
  append(JSON.stringify(bounded(prefix+transform(name,mode)+suffix))+name);from=match.index+match[0].length;
 }
 append(body.slice(from));return bounded(pieces.join(""));
}

export function encodeNamedDescriptions(body){
 bounded(body);assert.ok(!new RegExp(MARKER.source,"u").test(body),"Reserved marker collision");
 const pairs=[],candidates=new Map();let matched=0;
 for(const match of body.matchAll(PAIR)){
  const value=JSON.parse(match[1]);if(JSON.stringify(value)!==match[1])continue;
  assert.ok(pairs.length<MAX_PAIRS&&match[2].length<=256);
  pairs.push({start:match.index,end:match.index+match[0].length,value,name:match[2],raw:match[0]});
 }
 for(const [i,pair] of pairs.entries())for(const mode of ["id","lower","words"]){
  const target=transform(pair.name,mode);let start=0;
  while(true){
   const at=pair.value.indexOf(target,start);if(at<0)break;assert.ok(++matched<=MAX_CANDIDATES);
   const template=[mode,pair.value.slice(0,at),pair.value.slice(at+target.length)],key=JSON.stringify(template);
   if(!candidates.has(key))candidates.set(key,{template,members:new Set()});candidates.get(key).members.add(i);start=at+1;
  }
 }
 const selected=[],used=new Set();
 for(let iteration=0;iteration<MAX_TEMPLATES;iteration++){
  let best;
  for(const {template,members} of candidates.values()){
   const available=[...members].filter(i=>!used.has(i));if(available.length<2)continue;
   const definition="# D"+selected.length+": "+JSON.stringify(template)+"\n";
   const gain=available.reduce((n,i)=>n+bytes(pairs[i].raw)-bytes("@D"+selected.length+"("+pairs[i].name+")"),0)-bytes(definition);
   if(!best||gain>best.gain||(gain===best.gain&&compareTemplate(template,best.template)>0))best={gain,template,available};
  }
  if(!best||best.gain<=0)break;selected.push(best);for(const i of best.available)used.add(i);
 }
 const replacements=selected.flatMap((s,id)=>s.available.map(i=>({...pairs[i],text:"@D"+id+"("+pairs[i].name+")"}))).sort((a,b)=>b.start-a.start);
 let encoded=body;for(const {start,end,text} of replacements)encoded=encoded.slice(0,start)+text+encoded.slice(end);
 encoded=HEADER+selected.map((s,id)=>"# D"+id+": "+JSON.stringify(s.template)+"\n").join("")+BODY+encoded;
 bounded(encoded);assert.equal(decodeNamedDescriptions(encoded),body);
 return {body:encoded,templates:selected.map(s=>({mode:s.template[0],prefix:s.template[1],suffix:s.template[2],uses:s.available.length}))};
}

export function runDiagnostic(pairedRoot,depsRoot,out){
 pairedRoot=realpathSync(pairedRoot);depsRoot=realpathSync(depsRoot);out=resolve(out);
 out=join(realpathSync(dirname(out)),basename(out));
 const outside=(base,path)=>{const r=relative(base,path);return r===".."||r.startsWith("../")||isAbsolute(r);};
 assert.ok(outside(pairedRoot,out)&&outside(out,pairedRoot),"Diagnostic output must be separate from paired inputs");
 assert.ok(outside(depsRoot,out)&&outside(out,depsRoot),"Diagnostic output must be separate from tokenizer dependencies");
 const laneRoot=realpathSync(join(pairedRoot,"candidate")),inputs=new Map();
 const read=path=>{
  const data=readFileSync(path);assert.ok(data.length<=16*MAX,"Diagnostic input exceeds bound");
  const text=new TextDecoder("utf-8",{fatal:true,ignoreBOM:true}).decode(data);assert.ok(Buffer.from(text).equals(data));
  const full=realpathSync(path);if(inputs.has(full))assert.equal(sha(data),inputs.get(full));inputs.set(full,sha(data));return text;
 };
 const json=path=>JSON.parse(read(path));
 const artifact=(base,path)=>{
  assert.equal(typeof path,"string");assert.ok(path&&!isAbsolute(path)&&!path.split(/[\\/]/u).includes(".."));
  const full=realpathSync(resolve(base,path)),rel=relative(base,full);assert.ok(rel&&!rel.startsWith("../")&&!isAbsolute(rel));return full;
 };
 const manifest=json(join(pairedRoot,"measurement-inputs.json")),paired=json(join(pairedRoot,"report.json")),current=json(join(laneRoot,"report.json"));
 const candidate=process.env.GITHUB_SHA;assert.match(candidate??"",/^[a-f0-9]{40}$/u);
 for(const report of [manifest,paired,current])assert.equal(report.candidate,candidate);
 for(const report of [paired,current]){assert.deepEqual(report.errors,[]);assert.equal(report.modelCalls,0);assert.equal(report.productionQualified,false);}
 assert.equal(current.correctnessDisposition,"INSTALLED_REDUCER_COST_EVIDENCE_PASS");assert.equal(manifest.rounds,8);
 assert.equal(manifest.cases.length,38);assert.equal(current.sampleAudit.length,608);assert.equal(current.cohorts.length,96);
 assert.equal(sha(read(join(pairedRoot,"measurement-inputs.json"))),current.manifestSha256);
 const cases=manifest.cases.filter(x=>x.corpus==="holdout"&&x.eligible),expected=[];
 for(const family of ["library","telemetry","finance","laboratory"])for(const layout of ["compact","pretty"])expected.push(family+"-"+layout);
 assert.deepEqual(cases.map(x=>x.id).sort(),expected.sort());assert.equal(cases.filter(x=>x.accepted).length,6);
 const pkg=json(join(depsRoot,"node_modules/@dqbd/tiktoken/package.json"));assert.equal(pkg.name,"@dqbd/tiktoken");assert.equal(pkg.version,"1.0.22");
 const require=createRequire(join(depsRoot,"package.json")),enc=require("@dqbd/tiktoken").get_encoding("o200k_base");
 const tokens=text=>{const n=enc.encode(text,[],[]).length;assert.ok(Number.isSafeInteger(n)&&n>=0);return n;};
 const frozen=cases.map(c=>({identity:"holdout/"+c.id,sourceSha:c.sourceSha,bodySha:c.bodySha,nativeTokens:c.nativeTokens,accepted:c.accepted}));
 const sources=new Map(),bodyCache=new Map(),samples=[],cohorts=[];
 try{
  mkdirSync(out);mkdirSync(join(out,"bodies"));
  for(const c of cases){
   assert.ok(isAbsolute(c.sourcePath));const source=read(c.sourcePath);bounded(source);
   assert.equal(sha(source),c.sourceSha);assert.equal(bytes(source),c.bytes);assert.equal(tokens(source),c.nativeTokens);sources.set(c.id,source);
   assert.equal(c.accepted,!c.id.startsWith("laboratory-"));if(!c.accepted){assert.equal(c.bodySha,null);assert.equal(c.refusal,"CUSTOM_SCALAR_DEFAULT");}
  }
  const selected=current.sampleAudit.filter(x=>x.corpus==="holdout"&&x.eligible);assert.equal(selected.length,128);
  const seen=new Set();
  for(const sample of selected){
   const c=cases.find(x=>x.id===sample.id);assert.ok(c);const key=sample.scenario+"/"+sample.round+"/"+sample.id;assert.ok(!seen.has(key));seen.add(key);
   assert.ok(["fresh-store","growing-store"].includes(sample.scenario)&&Number.isInteger(sample.round)&&sample.round>=0&&sample.round<8);
   assert.equal(sample.identity,"holdout/"+c.id);assert.equal(sample.layout,c.layout);assert.equal(sample.accepted,c.accepted);
   assert.equal(sample.sourceSha,c.sourceSha);assert.equal(sample.nativeTokens,c.nativeTokens);assert.equal(sample.sourceBytes,c.bytes);
   const view=read(artifact(laneRoot,sample.viewPath));bounded(view);assert.equal(sha(view),sample.viewSha);assert.equal(tokens(view),sample.effectiveTokens);
   let hypothetical=view,bodySha=null,footerSha=null,hypotheticalPath=null;
   if(c.accepted){
    assert.match(sample.recallId,/^[a-f0-9]{32}$/u);
    const footer="# original "+c.bytes+" bytes SHA-256 "+c.sourceSha+"\n[full output: hugr-lean recall "+sample.recallId+"]\n";
    assert.ok(view.endsWith(footer));assert.equal(sha(footer),sample.footerSha);const body=view.slice(0,-footer.length);
    assert.equal(sha(body),c.bodySha);assert.equal(sample.bodySha,c.bodySha);
    if(!bodyCache.has(c.id)){
     const encoded=encodeNamedDescriptions(body);bodyCache.set(c.id,{original:body,...encoded});writeFileSync(join(out,"bodies",c.id+".txt"),encoded.body);
    }
    const encoded=bodyCache.get(c.id);assert.equal(encoded.original,body);assert.equal(decodeNamedDescriptions(encoded.body),body);
    hypothetical=encoded.body+footer;assert.ok(Buffer.from(hypothetical.slice(-footer.length)).equals(Buffer.from(footer)));
    bodySha=sha(encoded.body);footerSha=sha(footer);hypotheticalPath="views/"+sample.scenario+"/"+sample.round+"-"+sample.position+".txt";
    mkdirSync(join(out,"views",sample.scenario),{recursive:true});writeFileSync(join(out,hypotheticalPath),hypothetical);
   }else{assert.equal(view,sources.get(c.id));assert.equal(sample.recallId,null);assert.equal(sample.bodySha,null);}
   samples.push({scenario:sample.scenario,round:sample.round,position:sample.position,identity:sample.identity,id:c.id,layout:c.layout,accepted:c.accepted,
    sourceSha:c.sourceSha,nativeTokens:c.nativeTokens,currentViewPath:sample.viewPath,currentViewSha:sample.viewSha,currentTokens:sample.effectiveTokens,
    hypotheticalViewPath:hypotheticalPath,hypotheticalViewSha:sha(hypothetical),hypotheticalTokens:tokens(hypothetical),hypotheticalBodySha:bodySha,
    footerSha,originalBodyRoundTrip:c.accepted?true:null,refusalUnchanged:c.accepted?null:hypothetical===sources.get(c.id)});
  }
  assert.equal(samples.filter(x=>x.accepted).length,96);assert.equal(samples.filter(x=>!x.accepted).length,32);assert.equal(bodyCache.size,6);
  for(const scenario of ["fresh-store","growing-store"])for(let round=0;round<8;round++)for(const layout of ["compact","pretty"]){
   const rows=samples.filter(x=>x.scenario===scenario&&x.round===round&&x.layout===layout);assert.equal(rows.length,4);assert.equal(rows.filter(x=>x.accepted).length,3);
   const before=rows.reduce((n,x)=>n+x.nativeTokens,0),actualAfter=rows.reduce((n,x)=>n+x.currentTokens,0),hypotheticalAfter=rows.reduce((n,x)=>n+x.hypotheticalTokens,0);
   const saved=current.cohorts.find(x=>x.scenario===scenario&&x.round===round&&x.corpus==="holdout"&&x.layout===layout);assert.ok(saved);
   assert.equal(saved.before,before);assert.equal(saved.after,actualAfter);assert.equal(saved.count,4);assert.equal(saved.passed,actualAfter*10<=before*3);
   cohorts.push({scenario,round,layout,count:4,admitted:3,before,currentAfter:actualAfter,hypotheticalAfter,
    currentPassed:saved.passed,hypotheticalPassed:hypotheticalAfter*10<=before*3,currentReductionPct:100*(1-actualAfter/before),hypotheticalReductionPct:100*(1-hypotheticalAfter/before)});
  }
  assert.equal(cohorts.length,32);for(const [path,digest] of inputs)assert.equal(sha(readFileSync(path)),digest,"Diagnostic changed an input");
  const report={schema:"hugr-lean/dominance/w05-name-template-diagnostic/1",candidate,disposition:"DIAGNOSTIC_ONLY_NO_PROMOTION",
   sourceSha256:sha(readFileSync(fileURLToPath(import.meta.url))),pairedReportSha256:inputs.get(realpathSync(join(pairedRoot,"report.json"))),
   candidateReportSha256:inputs.get(realpathSync(join(laneRoot,"report.json"))),manifestSha256:current.manifestSha256,
   tokenizer:{package:pkg.name,version:pkg.version,encoding:"o200k_base",allowedSpecial:[],disallowedSpecial:[]},
   scope:"All original eligible holdout observations; six admitted cases transformed, two laboratory refusals and all native denominators unchanged.",
   observations:128,transformedObservations:96,unchangedRefusals:32,cohortDecisions:32,
   hypotheticalFailedCohorts:cohorts.filter(x=>!x.hypotheticalPassed).length,hypotheticalFloorPassed:cohorts.every(x=>x.hypotheticalPassed),
   originalCasePins:frozen,bodies:[...bodyCache].map(([id,x])=>({id,originalSha256:sha(x.original),hypotheticalSha256:sha(x.body),originalBytes:bytes(x.original),hypotheticalBytes:bytes(x.body),templates:x.templates})),
   samples,cohorts,inputHashesPreserved:true,primaryOutputsChanged:false,admissionChanged:false,qualificationGatesChanged:false,
   modelCalls:0,modelUtilityQualified:false,productionQualified:false};
  writeFileSync(join(out,"report.json"),JSON.stringify(report,null,2)+"\n");
  console.log("HOLDOUT_NAME_TEMPLATES "+JSON.stringify({candidate,observations:128,cohortDecisions:32,hypotheticalFailedCohorts:report.hypotheticalFailedCohorts,
   hypotheticalFloorPassed:report.hypotheticalFloorPassed,disposition:report.disposition,modelCalls:0}));return report;
 }finally{enc.free();}
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 assert.equal(process.argv.length,5,"Usage: node diagnostic.mjs PAIRED_RESULTS TIKTOKEN_PREFIX DIAGNOSTIC_OUTPUT");
 runDiagnostic(...process.argv.slice(2));
}
