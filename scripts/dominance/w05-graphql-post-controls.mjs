// Pure prospective POST admission controls and one isolated preservation mutant.
// No producer/native execution, provider calls or changes to candidate sources.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {spawnSync,execFileSync} from "node:child_process";
import childProcess from "node:child_process";
import fs from "node:fs";
import net from "node:net";
import http from "node:http";
import https from "node:https";
import {syncBuiltinESMExports} from "node:module";
import {tmpdir} from "node:os";
import {join,resolve} from "node:path";
import {pathToFileURL} from "node:url";
import {exactQueryFromPostArgs,verifiedPostProjection} from "./w05-graphql-post-projection.mjs";
import {loadPostInput} from "./w05-graphql-post-input.mjs";

const args=process.argv.slice(2);assert.equal(args.length,2);
const [inputRoot,out]=args.map(x=>resolve(x)),sha=x=>createHash("sha256").update(x).digest("hex");
fs.mkdirSync(out,{recursive:true});
if(process.env.GITHUB_SHA){
 assert.equal(execFileSync("git",["rev-parse","HEAD"],{encoding:"utf8"}).trim(),process.env.GITHUB_SHA);
 for(const stem of ["projection","overlay","input","install","controls","native"]){
  const path="scripts/dominance/w05-graphql-post-"+stem+".mjs";
  assert.deepEqual(fs.readFileSync(path),execFileSync("git",["show","HEAD:"+path]),"uncommitted POST study source");
 }
}
const input=loadPostInput(inputRoot),query=input.manifest.query,body=JSON.stringify({query}),url="https://example.invalid/graphql";
const good=["-q","-fsS","--request","POST","--header","Content-Type: application/json","--data-raw",body,url];
const controls=[],errors=[];
function check(label,fn){try{fn();controls.push({label,passed:true});}catch(e){controls.push({label,passed:false});errors.push({label,error:String(e)});}}
const sources=["post-projection","post-overlay","post-input","numeric-defaults","numeric-guard","numeric-projection"];
const snapshots=()=>Object.fromEntries(sources.map(s=>{const p="scripts/dominance/w05-graphql-"+s+".mjs";return [p,sha(fs.readFileSync(p))];}));
const before=snapshots();
check("canonical actual argv binds the frozen query",()=>assert.equal(exactQueryFromPostArgs(good),query));
for(const [label,value] of [["non-array",{}],["short argv",good.slice(0,-1)],["extra argv",[...good,"extra"]]])
 check(label,()=>assert.equal(exactQueryFromPostArgs(value),undefined));
for(const [index,value] of [[0,"-fsS"],[1,"-sS"],[2,"-X"],[3,"GET"],[4,"-H"],[5,"Content-Type: application/graphql"],[6,"--data-binary"]])
 check("reject argv position "+index,()=>{const a=good.slice();a[index]=value;assert.equal(exactQueryFromPostArgs(a),undefined);});
const bodies=[
 ["undefined",undefined],["empty",""],["empty object","{}"],["null query",JSON.stringify({query:null})],
 ["numeric query",JSON.stringify({query:42})],["variables",JSON.stringify({query,variables:{}})],
 ["operationName",JSON.stringify({query,operationName:"IntrospectionQuery"})],["wrong query",JSON.stringify({query:query+"\n"})],
 ["leading space"," "+body],["trailing newline",body+"\n"],["pretty JSON",JSON.stringify({query},null,2)],
 ["duplicate query",'{"query":'+JSON.stringify(query)+',"query":'+JSON.stringify(query)+'}'],
 ["escaped member",'{"qu\\u0065ry":'+JSON.stringify(query)+'}'],["alternate escapes",body.replaceAll("\\n","\\u000a")],
 ["array",JSON.stringify([{query}])],["null envelope","null"],["string envelope",JSON.stringify("query")],
 ["incomplete JSON","{"],["oversize"," ".repeat(32769)+body],["stdin reference","@-"]
];
for(const [label,value] of bodies)check("reject body/"+label,()=>{const a=good.slice();a[7]=value;assert.equal(exactQueryFromPostArgs(a),undefined);});
const addresses=[
 ["HTTP","http://example.invalid/graphql"],["other protocol","file:///graphql"],["userinfo","https://user@example.invalid/graphql"],
 ["password","https://user:pass@example.invalid/graphql"],["query","https://example.invalid/graphql?query=x"],
 ["fragment","https://example.invalid/graphql#x"],["glob","https://example.invalid/{a,b}"],["range","https://example.invalid/[1-2]"],
 ["backslash","https://example.invalid/\\x"],["space","https://example.invalid/a b"],["newline",url+"\n"],
 ["Unicode host","https://exämple.invalid/graphql"],["dot path","https://example.invalid/x/../graphql"],
 ["default port","https://example.invalid:443/graphql"],["scheme case","HTTPS://example.invalid/graphql"],
 ["host case","https://EXAMPLE.invalid/graphql"],["empty query",url+"?"],["empty fragment",url+"#"]
];
for(const [label,value] of addresses)check("reject URL/"+label,()=>{const a=good.slice();a[8]=value;assert.equal(exactQueryFromPostArgs(a),undefined);});
const lab=input.cases.find(c=>c.identity==="holdout/laboratory-compact");assert.ok(lab?.accepted);
check("numeric laboratory projection remains byte-identical",()=>assert.equal(verifiedPostProjection(lab.native,good),lab.body));
check("recognized request does not admit invalid response",()=>assert.equal(verifiedPostProjection("{}",good),undefined));
check("immutable argv is not rewritten",()=>{const a=Object.freeze(good.slice()),copy=JSON.stringify(a);assert.equal(exactQueryFromPostArgs(a),query);assert.equal(JSON.stringify(a),copy);});
check("all original sources and accepted body hashes remain pinned",()=>{assert.equal(input.cases.length,38);assert.equal(input.cases.filter(c=>c.body!==undefined).length,24);});
check("numeric codec oracle and verified recovery source unchanged",()=>{assert.equal(Object.keys(input.inputEvidence.sourceHashes).length,14);assert.equal(input.inputEvidence.recoveryBlockUnchanged,true);});
const pureSource=fs.readFileSync("scripts/dominance/w05-graphql-post-projection.mjs","utf8");
check("pure POST module imports only frozen pure projection dependencies",()=>{
 const imports=[...pureSource.matchAll(/^import .* from "([^"]+)";/gmu)].map(x=>x[1]);
 assert.deepEqual(imports,["./w05-graphql-inverse.mjs","./w05-graphql-numeric-projection.mjs"]);
 assert.doesNotMatch(pureSource,/\b(?:process|fetch|require|eval|Function)\b/u);
});
let noIoCalls=0;
check("parsing and unsupported projection perform no filesystem process network or stdin IO",()=>{
 const targets=[[fs,"readFileSync"],[fs,"writeFileSync"],[fs,"openSync"],[fs,"readSync"],[fs,"writeSync"],[fs,"statSync"],[fs,"readdirSync"],
  [fs.promises,"readFile"],[fs.promises,"writeFile"],[fs.promises,"open"],[childProcess,"spawn"],[childProcess,"spawnSync"],
  [childProcess,"execFile"],[childProcess,"execFileSync"],[net,"connect"],[net.Socket.prototype,"connect"],[http,"request"],[https,"request"],
  [globalThis,"fetch"],[process.stdin,"read"],[process.stdin,"resume"],[process.stdin,"pipe"]];
 const saved=targets.map(([object,key])=>({object,key,value:object[key],own:Object.hasOwn(object,key)}));
 try{
  for(const {object,key} of saved)object[key]=()=>{noIoCalls++;throw Error("unexpected parser IO: "+key);};syncBuiltinESMExports();
  assert.equal(exactQueryFromPostArgs(good),query);
  for(const [,value] of bodies){const a=good.slice();a[7]=value;assert.equal(exactQueryFromPostArgs(a),undefined);assert.equal(verifiedPostProjection(lab.native,a),undefined);}
  for(const [,value] of addresses){const a=good.slice();a[8]=value;assert.equal(exactQueryFromPostArgs(a),undefined);assert.equal(verifiedPostProjection(lab.native,a),undefined);}
 }finally{
  for(const {object,key,value,own} of saved){if(own)object[key]=value;else delete object[key];}syncBuiltinESMExports();
 }
 assert.equal(noIoCalls,0);
});
assert.equal(controls.length,56);

const needle='  if(JSON.stringify({query:value.query})!==body)return;';assert.equal(pureSource.split(needle).length,2);
const mutated=pureSource.replace(needle,"");
// A data URL must resolve its two original relative imports explicitly. Both
// control and mutant use the exact same transformation and test template.
const moduleBaseURL=pathToFileURL(resolve("scripts/dominance/w05-graphql-post-projection.mjs")).href;
const relocated=source=>source.replace(/from "(\.\/[^ "]+)"/gu,(_,path)=>"from "+JSON.stringify(new URL(path,moduleBaseURL).href));
const duplicate=good.slice();duplicate[7]='{"query":'+JSON.stringify(query)+',"query":'+JSON.stringify(query)+'}';
const testName="POST canonical JSON rejects duplicate query members";
const witness=`import assert from "node:assert/strict";
import {test} from "node:test";
import {exactQueryFromPostArgs} from __POST_MODULE__;
test(${JSON.stringify(testName)},()=>{
 assert.equal(exactQueryFromPostArgs(${JSON.stringify(good)}),${JSON.stringify(query)});
 assert.equal(exactQueryFromPostArgs(${JSON.stringify(duplicate)}),undefined,"duplicate query members must be rejected");
});
`;
const temp=fs.mkdtempSync(join(tmpdir(),"lean-post-mutation-")),results=[],mutationErrors=[];
try{
 for(const item of [{name:"control",source:pureSource,exit:0},{name:"drop-canonical-equality",source:mutated,exit:1}]){
  const tested=relocated(item.source),url="data:text/javascript;base64,"+Buffer.from(tested).toString("base64");
  const testSource=witness.replace("__POST_MODULE__",JSON.stringify(url)),path=join(temp,item.name+".test.mjs");fs.writeFileSync(path,testSource);
  const child=spawnSync(process.execPath,["--test","--test-reporter=tap",path],{encoding:"utf8",timeout:30000,maxBuffer:1024*1024});
  const output=(child.stdout??"")+(child.stderr??"");fs.writeFileSync(join(out,item.name+".tap"),output);
  assert.ifError(child.error);assert.equal(child.status,item.exit);assert.equal(child.signal,null);assert.equal(child.stderr,"");
  assert.match(output,/# tests 1(?:\r?\n|$)/u);assert.doesNotMatch(output,/ERR_MODULE_NOT_FOUND|ERR_UNKNOWN_FILE_EXTENSION|SyntaxError|ReferenceError|TypeError/u);
  for(const field of ["cancelled","skipped","todo"])assert.match(output,new RegExp("# "+field+" 0(?:\\r?\\n|$)","u"));
  if(item.exit===0){assert.match(output,/^ok 1 - /mu);assert.match(output,/# pass 1\n# fail 0/u);}
  else{assert.equal((output.match(/^not ok /gmu)??[]).length,1);assert.match(output,/code: ['"]ERR_ASSERTION['"]/u);assert.match(output,/duplicate query members must be rejected/u);assert.match(output,/# pass 0\n# fail 1/u);}
  results.push({name:item.name,exitCode:child.status,signal:child.signal,tests:1,passed:item.exit===0,mutationRejected:item.exit===1,
   expectedFailure:item.exit===1?"ERR_ASSERTION: duplicate query members must be rejected":null,
   originalSourceSha256:sha(item.source),testedSourceSha256:sha(tested),testSourceSha256:sha(testSource),logSha256:sha(output)});
 }
}catch(e){mutationErrors.push(String(e));}finally{fs.rmSync(temp,{recursive:true,force:true});}
const after=snapshots();assert.deepEqual(after,before);
const mutation={candidate:process.env.GITHUB_SHA??null,disposition:mutationErrors.length?"HOLD_POST_CANONICAL_MUTATION":"POST_CANONICAL_MUTATION_PASS",
 runnerSourceSha256:sha(fs.readFileSync(new URL(import.meta.url))),moduleBaseURL,
 witnessSha256:sha(witness),originalSourceSha256:sha(pureSource),mutatedSourceSha256:sha(mutated),sourceHashesBefore:before,sourceHashesAfter:after,
 candidateSourcesPreserved:true,results,errors:mutationErrors,producerRequests:0,modelCalls:0};
fs.writeFileSync(join(out,"mutation-report.json"),JSON.stringify(mutation,null,2)+"\n");
const report={candidate:process.env.GITHUB_SHA??null,protocol:"W05_POST_LITERAL_V1",disposition:errors.length||mutationErrors.length?"HOLD_POST_PURE_CONTROLS":"POST_PURE_CONTROLS_PASS",
 controls,errors,inputEvidence:input.inputEvidence,noIoCalls,sourceHashesBefore:before,sourceHashesAfter:after,candidateSourcesPreserved:true,
 requestBodySha256:sha(body),requestBodyBytes:Buffer.byteLength(body),exactArgvEntries:9,querySha256:sha(query),
 mutationReportSha256:sha(fs.readFileSync(join(out,"mutation-report.json"))),producerRequests:0,modelCalls:0,productionQualified:false};
fs.writeFileSync(join(out,"report.json"),JSON.stringify(report,null,2)+"\n");
console.log("POST_PURE "+JSON.stringify({disposition:report.disposition,controls:controls.length,passed:controls.filter(x=>x.passed).length,noIoCalls,errors,mutationErrors}));
if(errors.length||mutationErrors.length)process.exitCode=1;
