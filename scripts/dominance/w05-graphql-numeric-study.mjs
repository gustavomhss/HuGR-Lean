// Research-only explicit numeric-default coverage extension. All historical
// corpora, counterexamples, oracle logic and old projection remain available.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {createRequire} from "node:module";
import {isDeepStrictEqual} from "node:util";
import {readFileSync,writeFileSync,mkdirSync} from "node:fs";
import {join,resolve} from "node:path";
import {parseJson} from "../../dist/core/structured-json.js";
import {LABEL,START,MID,END} from "./w05-graphql-direct-render.mjs";
import {verifiedProjection,isFrozenQuery} from "./w05-graphql-inverse.mjs";
import {verifiedPinnedCompactProjection,PINNED_STANDARD_MANIFEST} from "./w05-graphql-pinned-contract.mjs";
import {guardedProjection} from "./w05-graphql-numeric-guard.mjs";
import {verifiedNumericCompactProjection} from "./w05-graphql-numeric-projection.mjs";
import {verifyCompactView} from "./w05-graphql-compact-render.mjs";
import {verifyNumericSourceBoundary,runNumericControls} from "./w05-graphql-numeric-controls.mjs";
import {auditSchema,mutations} from "./w05-graphql-validity-fixtures.mjs";

const args=process.argv.slice(2);assert.equal(args.length,4);
const [archiveRoot,audit,deps,out]=args.map(x=>resolve(x));
const sha=x=>createHash("sha256").update(x).digest("hex");
const exact=p=>{const b=readFileSync(p),s=new TextDecoder("utf-8",{fatal:true,ignoreBOM:true}).decode(b);assert.ok(Buffer.from(s).equals(b));return s;};
const read=p=>JSON.parse(exact(p)),dump=(p,x)=>writeFileSync(p,JSON.stringify(x,null,2)+"\n");
const require=createRequire(join(deps,"package.json")),g=require("graphql"),enc=require("@dqbd/tiktoken").get_encoding("o200k_base");
assert.equal(g.version,"16.11.0");assert.equal(read(join(deps,"node_modules/@dqbd/tiktoken/package.json")).version,"1.0.22");
const tokens=s=>enc.encode(s,[],[]).length;
const query=g.getIntrospectionQuery({descriptions:true,schemaDescription:true,directiveIsRepeatable:true,specifiedByUrl:true,inputValueDeprecation:true,oneOf:true});
assert.equal(sha(query),"5734100704c67c9132dcb506b454d99a042aed6b6b77faffa0b8e44d06d1a663");assert.ok(isFrozenQuery(query));
mkdirSync(out,{recursive:true});mkdirSync(join(out,"sources"));mkdirSync(join(out,"bodies"));
const report={candidate:process.env.GITHUB_SHA??null,protocol:"W05_NUMERIC_DEFAULTS_V1",sourceBoundary:null,oracle:null,
 archive:[],historicalControls:[],numericControls:null,numericMutationControls:[],errors:[],modelCalls:0,productionQualified:false,
 modelUtilityQualified:false,nativeQualified:false,latencyQualified:false,tokenFloorQualified:false};
const controls=report.historicalControls,errors=report.errors;
function check(label,fn){try{fn();controls.push({label,passed:true});}catch(e){controls.push({label,passed:false});errors.push({label,reason:String(e).slice(0,700)});}}
function rowResult(result){const {body,...rest}=result;return {...rest,bodySha:body===undefined?null:sha(body)};}
try{
 report.sourceBoundary=verifyNumericSourceBoundary(process.cwd());
 // Execute only this exact reviewed local oracle block; the subject input is
 // data. No generated schema or external text becomes executable source.
 const frozen=exact(new URL("./w05-graphql-admission-study.mjs",import.meta.url));
 const helper=frozen.slice(frozen.indexOf("const standardNames="),frozen.indexOf("// Measure a prototype"));
 assert.equal(sha(helper),"ef50b31aaff7d3d21122dfcda5e08a34f63f6ba47eca588551d61e50fa67584c");
 const {validateSource,validateDisplay}=new Function("g","query","assert","isDeepStrictEqual","parseJson","LABEL","START","MID","END",
  helper+"\nreturn {validateSource,validateDisplay};")(g,query,assert,isDeepStrictEqual,parseJson,LABEL,START,MID,END);
 report.oracle={package:"graphql@16.11.0",helperSha256:sha(helper),unchangedSourceAndDisplayOracle:true,
  scope:"GraphQL.js client-schema validation and exact source/display reintrospection; no claim about a remote server's custom coercion or execution."};
 const evaluate=source=>{
  let refusal=null;const body=guardedProjection(source,query,PINNED_STANDARD_MANIFEST,r=>{refusal=r;});
  const oracle=validateSource(source),display=body===undefined?null:validateDisplay(body,JSON.parse(source));
  return {body,refusal,oracle,display,accepted:body!==undefined,invalidAdmission:body!==undefined&&(!oracle.accepted||!display?.accepted)};
 };
 const auditText=exact(join(audit,"report.json"));assert.equal(sha(auditText),"786ee523e6b6d136d3fd854210a9a27e9b0f04b1647f47ad47742dbc78cb4b1e");
 const previous=JSON.parse(auditText);assert.equal(previous.candidate,"56390a0ce0006b10c8022e8ecb3f66239932d99d");assert.deepEqual(previous.errors,[]);
 assert.equal(previous.acceptedInvalid.length,32);assert.equal(previous.negative.filter(x=>x.invalidAdmission).length,32);
 const originalBaseline=exact(join(audit,"synthetic-baseline.json"));assert.equal(sha(originalBaseline),"744b51d3f98b3fb2cb21f29a49e5e7e97ae786229e5491836f54416e0ed5cf0a");
 // Replay all 105 frozen semantic controls. Exactly one former policy
 // refusal becomes an explicitly qualified numeric positive. Every original
 // invalid witness and the independently disqualifying oracle stay intact.
 const controlStart=" const originalBaseline=exact",controlEnd=" assert.equal(controls.length,105);";
 const rawControl=frozen.slice(frozen.indexOf(controlStart),frozen.indexOf(controlEnd)+controlEnd.length);
 assert.equal(sha(rawControl),"43c78081574a43cb90fb99d22cdf368fae4497798abd357b847bf55c4e4990a1");
 const oldAssertion='const x=evaluate(originalBaseline);assert.equal(x.accepted,false);assert.equal(x.refusal,"CUSTOM_SCALAR_DEFAULT");';
 const newAssertion='const x=evaluate(originalBaseline);assert.ok(x.accepted&&x.oracle.accepted&&x.display.accepted);assert.equal(x.refusal,null);';
 assert.equal(rawControl.split(oldAssertion).length,2);
 const oldLabel='"custom scalar default explicitly unsupported"',newLabel='"canonical numeric custom scalar explicitly supported"';
 assert.equal(rawControl.split(oldLabel).length,2);
 const control=rawControl.replace(oldAssertion,newAssertion).replace(oldLabel,newLabel);
 new Function("assert","exact","join","audit","validateSource","verifiedProjection","query","g","auditSchema","evaluate","rowResult","check","mutations","previous","sha","validateDisplay","controls","console",control)
  (assert,exact,join,audit,validateSource,verifiedProjection,query,g,auditSchema,evaluate,rowResult,check,mutations,previous,sha,validateDisplay,controls,{log(){}});
 report.historicalControlProof={sourceBlockSha256:sha(rawControl),executedBlockSha256:sha(control),count:controls.length,
  deliberatePolicyChange:{from:"CUSTOM_SCALAR_DEFAULT for LocalDecimal = 1.25",to:"Exact numeric source and display reintrospection"},
  originalInvalidArchivedWitnesses:32,originalIsolatedMutations:42,otherControlLogicUnchanged:true};
 assert.equal(controls.length,105);
 report.numericControls=runNumericControls({graphql:g,query,baseline:originalBaseline,validateSource,validateDisplay});
 assert.deepEqual(report.numericControls.errors,[]);
 // The original 42 mutations also run with the newly supported numeric
 // default retained, so a rejected unrelated default cannot mask a defect.
 for(const [id,category,mutate] of mutations){
  const obj=JSON.parse(originalBaseline);mutate(obj.data.__schema);const source=JSON.stringify(obj)+"\n";
  assert.notEqual(source,originalBaseline);const result=evaluate(source),positive=category==="positive";
  assert.equal(result.accepted,positive,id+": unexpected admission");assert.equal(result.invalidAdmission,false,id);
  const oldBody=verifiedProjection(source,query),oldDisplay=oldBody===undefined?null:validateDisplay(oldBody,JSON.parse(source));
  if(positive)assert.ok(result.oracle.accepted&&result.display?.accepted,id+": positive must pass both oracles");
  else assert.ok(!result.oracle.accepted||!oldDisplay?.accepted,id+": negative must be independently disqualified");
  report.numericMutationControls.push({id,category,passed:true,sourceSha256:sha(source),...rowResult(result)});
 }
 assert.equal(report.numericMutationControls.length,42);
 assert.equal(report.numericMutationControls.filter(x=>x.category==="positive").length,4);
 // The source bytes below are original recorded CLI recoveries or recorded
 // native refusals. Pin the whole receipt before trusting case metadata.
 const lane=join(archiveRoot,"paired/baseline"),laneText=exact(join(lane,"report.json"));
 assert.equal(sha(laneText),"d6f084f9f31b39da0fd7f6b99bff86667a663275abe8a186d25618ae2fa34671");
 const prior=JSON.parse(laneText);assert.equal(prior.candidate,"1ebbb5aadb623570d3aee897a7d0600db1affe84");assert.deepEqual(prior.errors,[]);
 assert.deepEqual(prior.sourceCaseAudit,prior.provenance.sourceCaseAudit);assert.equal(prior.sourceCaseAudit.length,38);
 const samples=prior.sampleAudit.filter(x=>x.scenario==="fresh-store"&&x.round===0).sort((a,b)=>a.index-b.index);
 assert.equal(samples.length,38);const cases=[];
 for(let index=0;index<38;index++){
  const old=samples[index],pin=prior.sourceCaseAudit[index];assert.equal(old.index,index);assert.equal(old.position,index);
  assert.equal(old.identity,pin.identity);assert.equal(old.sourceSha,pin.sourceSha);assert.equal(old.accepted,pin.accepted);
  const view=readFileSync(join(lane,"fresh-store/views/0-"+index+".txt"));assert.equal(sha(view),old.viewSha);
  const bytes=old.accepted?readFileSync(join(lane,"fresh-store/recalls/0-"+index+".bin")):view;
  assert.equal(sha(bytes),pin.sourceSha);assert.equal(bytes.length,pin.sourceBytes);
  const source=new TextDecoder("utf-8",{fatal:true,ignoreBOM:true}).decode(bytes);assert.ok(Buffer.from(source).equals(bytes));assert.equal(tokens(source),pin.nativeTokens);
  assert.equal(tokens(view.toString("utf8")),old.effectiveTokens);
  let oldRefusal=null;const oldBody=verifiedPinnedCompactProjection(source,query,r=>{oldRefusal=r;});
  assert.equal(oldBody!==undefined,pin.accepted);assert.equal(oldRefusal,pin.refusal);
  if(oldBody!==undefined){assert.equal(sha(oldBody),pin.bodySha);assert.ok(view.toString("utf8").startsWith(oldBody));}
  const direct=evaluate(source);assert.equal(direct.invalidAdmission,false);
  let refusal=null;const body=verifiedNumericCompactProjection(source,query,r=>{refusal=r;});
  assert.equal(body!==undefined,direct.accepted);assert.equal(refusal,direct.refusal);assert.equal(body!==undefined,pin.eligible);
  if(body!==undefined){assert.equal(direct.oracle.accepted,true);assert.equal(direct.display.accepted,true);assert.ok(verifyCompactView(source,body));}
  if(oldBody!==undefined)assert.equal(body,oldBody,"previous admitted display changed");
  if(pin.accepted!==direct.accepted){assert.ok(["holdout/laboratory-compact","holdout/laboratory-pretty"].includes(pin.identity));assert.equal(oldRefusal,"CUSTOM_SCALAR_DEFAULT");}
  const sourcePath="sources/"+index+".bin",bodyPath=body===undefined?null:"bodies/"+index+".txt";
  writeFileSync(join(out,sourcePath),bytes);if(bodyPath)writeFileSync(join(out,bodyPath),body);
  const row={index,identity:pin.identity,corpus:old.corpus,id:old.id,layout:pin.layout,eligible:pin.eligible,oldAccepted:pin.accepted,
   accepted:direct.accepted,refusal,sourcePath,bodyPath,sourceSha:sha(bytes),sourceBytes:bytes.length,bodySha:body===undefined?null:sha(body),
   oldBodySha:pin.bodySha,nativeTokens:tokens(source),bodyTokens:body===undefined?null:tokens(body),sourceOracle:direct.oracle,displayOracle:direct.display};
  cases.push(row);report.archive.push(row);
 }
 assert.equal(cases.filter(x=>x.eligible).length,24);assert.equal(cases.filter(x=>x.oldAccepted).length,22);
 assert.equal(cases.filter(x=>x.accepted).length,24);assert.equal(cases.filter(x=>!x.accepted).length,14);
 assert.deepEqual(cases.filter(x=>x.oldAccepted!==x.accepted).map(x=>x.identity),["holdout/laboratory-compact","holdout/laboratory-pretty"]);
 report.inputEvidence={sizedRun:48875948288,sizedArtifact:16568264596,sizedCandidate:prior.candidate,baselineReportSha256:sha(laneText),
  validityRun:48693643035,validityArtifact:16478236994,validityCandidate:previous.candidate,validityReportSha256:sha(auditText),querySha256:sha(query)};
 const manifest={candidate:report.candidate,protocol:report.protocol,query,querySha256:sha(query),sourceEvidence:report.inputEvidence,cases};
 dump(join(out,"manifest.json"),manifest);report.manifestSha256=sha(readFileSync(join(out,"manifest.json")));
 report.disposition=errors.length?"HOLD_NUMERIC_SEMANTICS":"NUMERIC_SEMANTIC_AND_FACT_RECONSTRUCTION_PASS";
 report.scope="Pure source/display qualification and complete original corpus replay. Body token counts exclude footers and are not output-reduction qualification. Installed output, recovery, native contracts and utility require separate evidence.";
}catch(e){errors.push({label:"fatal",reason:String(e),stack:String(e?.stack??"").split("\n").slice(0,8)});report.disposition="HOLD_NUMERIC_SEMANTICS";}
finally{enc.free();dump(join(out,"report.json"),report);console.log("NUMERIC_SEMANTICS "+JSON.stringify({disposition:report.disposition,archive:report.archive.length,historicalControls:controls.length,numericControls:report.numericControls?.controls?.length,numericMutationControls:report.numericMutationControls.length,errors:report.errors,modelCalls:0}));if(errors.length)process.exitCode=1;}
