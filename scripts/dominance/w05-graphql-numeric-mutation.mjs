// Portable, isolated preservation witness for the custom numeric extension.
// No GraphQL dependency, source edits, producer execution or performance claim.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {spawnSync,execFileSync} from "node:child_process";
import {readFileSync,writeFileSync,mkdirSync,mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {dirname,join,resolve} from "node:path";
import {fileURLToPath} from "node:url";

assert.equal(process.argv.length,3,"usage: node w05-graphql-numeric-mutation.mjs <output-dir>");
const out=resolve(process.argv[2]),here=dirname(fileURLToPath(import.meta.url)),repo=resolve(here,"../..");
const sha=value=>createHash("sha256").update(value).digest("hex");
const sourceNames=["numeric-defaults","numeric-guard","numeric-projection","numeric-controls","admission-defaults","admission-guard"];
const snapshots=()=>Object.fromEntries(sourceNames.map(name=>["w05-graphql-"+name+".mjs",sha(readFileSync(join(here,"w05-graphql-"+name+".mjs")))]));
const before=snapshots(),source=readFileSync(join(here,"w05-graphql-numeric-defaults.mjs"),"utf8");
const needle='need(Number.isFinite(v)&&String(v)===n,"CUSTOM_SCALAR_NUMERIC_FIXED_POINT");';
assert.equal(source.split(needle).length,2,"mutate only the custom-scalar equality, never the built-in Float branch");
const mutated=source.replace(needle,'need(Number.isFinite(v),"CUSTOM_SCALAR_NUMERIC_FIXED_POINT");');
assert.notEqual(mutated,source);
const testName="custom numeric defaults preserve canonical spelling";
const witness=`import assert from "node:assert/strict";
import {test} from "node:test";
import {validateCanonicalDefault} from __NUMERIC_MODULE__;
const type={kind:"SCALAR",name:"WitnessNumber",ofType:null};
const types=new Map([[type.name,{kind:"SCALAR",name:type.name}]]);
test(${JSON.stringify(testName)},()=>{
 assert.doesNotThrow(()=>validateCanonicalDefault("1.25",type,types));
 assert.throws(()=>validateCanonicalDefault("-0",type,types),{message:"CUSTOM_SCALAR_NUMERIC_FIXED_POINT"});
});
`;
mkdirSync(out,{recursive:true});
const temporary=mkdtempSync(join(tmpdir(),"lean-numeric-mutation-")),results=[],errors=[];
try{
 for(const item of [{name:"control",source,expectedExit:0},{name:"drop-canonical-equality",source:mutated,expectedExit:1}]){
  const moduleURL="data:text/javascript;base64,"+Buffer.from(item.source).toString("base64");
  const testSource=witness.replace("__NUMERIC_MODULE__",JSON.stringify(moduleURL)),testPath=join(temporary,item.name+".test.mjs");
  writeFileSync(testPath,testSource);
  const child=spawnSync(process.execPath,["--test","--test-reporter=tap",testPath],
   {cwd:repo,encoding:"utf8",timeout:30000,maxBuffer:1024*1024});
  const output=(child.stdout??"")+(child.stderr??"");
  writeFileSync(join(out,item.name+".tap"),output);
  assert.ifError(child.error);assert.equal(child.signal,null);assert.equal(child.status,item.expectedExit);
  assert.equal(child.stderr,"");assert.match(output,/# tests 1(?:\r?\n|$)/u);
  for(const field of ["cancelled","skipped","todo"])assert.match(output,new RegExp("# "+field+" 0(?:\\r?\\n|$)","u"));
  assert.doesNotMatch(output,/ERR_MODULE_NOT_FOUND|ERR_UNKNOWN_FILE_EXTENSION|SyntaxError|ReferenceError|TypeError/u);
  if(item.expectedExit===0){
   assert.match(output,new RegExp("^ok 1 - "+testName+"$","mu"));
   assert.match(output,/# pass 1(?:\r?\n|$)/u);assert.match(output,/# fail 0(?:\r?\n|$)/u);
   assert.doesNotMatch(output,/^not ok /mu);
  }else{
   assert.match(output,new RegExp("^not ok 1 - "+testName+"$","mu"));
   assert.equal((output.match(/^not ok /gmu)??[]).length,1);
   assert.match(output,/# pass 0(?:\r?\n|$)/u);assert.match(output,/# fail 1(?:\r?\n|$)/u);
   assert.match(output,/code: ['"]ERR_ASSERTION['"]/u);assert.match(output,/Missing expected exception/u);
  }
  assert.deepEqual(snapshots(),before,"candidate and historical sources must remain unchanged");
  results.push({name:item.name,test:testName,exitCode:child.status,signal:child.signal,tests:1,
   passed:item.expectedExit===0,mutationRejected:item.expectedExit===1,
   expectedFailure:item.expectedExit===1?"ERR_ASSERTION: Missing expected exception":null,
   testedSourceSha256:sha(item.source),testSourceSha256:sha(testSource),logSha256:sha(output)});
 }
}catch(error){errors.push(String(error?.stack??error));process.exitCode=1;}
finally{rmSync(temporary,{recursive:true,force:true});}
const after=snapshots(),preserved=JSON.stringify(before)===JSON.stringify(after);
if(!preserved){errors.push("candidate or historical source changed");process.exitCode=1;}
const passed=errors.length===0&&preserved&&results.length===2;
if(!passed)process.exitCode=1;
const report={schema:"hugr-lean/dominance/w05-numeric-mutation/1",
 candidate:process.env.GITHUB_SHA??execFileSync("git",["rev-parse","HEAD"],{cwd:repo,encoding:"utf8"}).trim(),
 disposition:passed?"NUMERIC_CANONICAL_MUTATION_PASS":"HOLD_NUMERIC_CANONICAL_MUTATION",
 scope:"One identical test admits canonical 1.25 and rejects noncanonical -0. Correct source passes; deleting only the custom-scalar canonical equality produces exactly one intended assertion failure. No runtime or native qualification.",
 sourceSha256:sha(readFileSync(fileURLToPath(import.meta.url))),witnessSha256:sha(witness),
 originalSourceSha256:sha(source),mutatedSourceSha256:sha(mutated),
 sourceHashesBefore:before,sourceHashesAfter:after,candidateSourcesPreserved:preserved,
 node:process.version,platform:process.platform,results,errors};
writeFileSync(join(out,"report.json"),JSON.stringify(report,null,2)+"\n");
console.log("NUMERIC_MUTATION "+JSON.stringify(report));
