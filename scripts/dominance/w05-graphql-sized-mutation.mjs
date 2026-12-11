// Independent preservation witnesses for EOF, shrink and partial-read handling.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {spawnSync} from "node:child_process";
import {readFileSync,writeFileSync,mkdirSync,mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join,resolve} from "node:path";

assert.equal(process.argv.length,3);
const out=resolve(process.argv[2]),repo=process.cwd(),sourcePath=join(repo,"src/raw/index.ts");
const source=readFileSync(sourcePath,"utf8"),testPath=join(repo,"tests/raw-sized-read.test.ts"),testSource=readFileSync(testPath,"utf8");
const sha=value=>createHash("sha256").update(value).digest("hex"),before=sha(source),testBefore=sha(testSource);
const step="    offset += bytesRead;\n",exact="      if (offset !== size) throw new Error(\"Raw record changed size during access\");\n";
const eof="    if (bytesRead === 0) {\n";
for(const anchor of [step,exact,eof])assert.equal(source.split(anchor).length,2);
const cases=[
 {name:"skip-eof",test:"sized read rejects growth after an exact-size read before EOF",
  mutated:source.replace(step,step+"    if (offset === size) return buffer.subarray(0, offset);\n"),
  edit:"Return at the stat-sized prefix without observing EOF",failure:"missing-rejection"},
 {name:"accept-shrink",test:"sized read rejects a valid shorter record after descriptor stat",
  mutated:source.replace(exact,""),edit:"Accept EOF before the validated descriptor size",failure:"missing-rejection"},
 {name:"short-is-eof",test:"sized read joins short chunks and validates actual EOF before parsing",
  mutated:source.replace(eof,"    if (bytesRead < buffer.length - (offset - bytesRead)) {\n"),
  edit:"Treat a short positive read as EOF",failure:"unexpected-size-rejection"}
];
mkdirSync(out,{recursive:true});const mutations=[];
for(const item of cases){
 const temp=mkdtempSync(join(tmpdir(),"lean-sized-mutation-"));
 try{
  mkdirSync(join(temp,"src/raw"),{recursive:true});mkdirSync(join(temp,"tests"));
  writeFileSync(join(temp,"package.json"),'{"type":"module"}\n');
  writeFileSync(join(temp,"src/raw/index.ts"),item.mutated);writeFileSync(join(temp,"tests/raw-sized-read.test.ts"),testSource);
  const result=spawnSync(process.execPath,["--import","tsx","--test","--test-reporter=tap","--test-name-pattern=^"+item.test+"$",join(temp,"tests/raw-sized-read.test.ts")],
   {cwd:repo,encoding:"utf8",timeout:30000,maxBuffer:1024*1024});
  const output=(result.stdout??"")+(result.stderr??"");writeFileSync(join(out,item.name+".tap"),output);
  assert.ifError(result.error);assert.equal(result.signal,null);assert.equal(result.status,1);
  assert.match(output,new RegExp("not ok \\d+ - "+item.test));assert.match(output,/# fail 1(?:\r?\n|$)/u);
  assert.doesNotMatch(output,/ERR_MODULE_NOT_FOUND|ERR_UNKNOWN_FILE_EXTENSION|SyntaxError|TypeError|not iterable/u);
  if(item.failure==="missing-rejection"){
   assert.match(output,/ERR_ASSERTION/u);assert.match(output,/Missing expected rejection/u);
  }else{
   assert.match(output,/Raw record changed size during access/u);
   assert.match(output,/testCodeFailure/u);
  }
  assert.equal(sha(readFileSync(sourcePath)),before);assert.equal(sha(readFileSync(testPath)),testBefore);
  mutations.push({name:item.name,test:item.test,edit:item.edit,witness:item.failure,rejected:true,
   exitCode:result.status,signal:result.signal,mutatedSourceSha256:sha(item.mutated),logSha256:sha(output)});
 }finally{
  assert.equal(sha(readFileSync(sourcePath)),before);assert.equal(sha(readFileSync(testPath)),testBefore);
  rmSync(temp,{recursive:true,force:true});
 }
}
const report={candidate:process.env.GITHUB_SHA,originalSourceSha256:before,testSourceSha256:testBefore,
 candidateSourcePreserved:true,candidateTestsPreserved:true,mutations};
writeFileSync(join(out,"report.json"),JSON.stringify(report,null,2)+"\n");console.log("SIZED_READ_MUTATIONS "+JSON.stringify(report));
