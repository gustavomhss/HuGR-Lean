// Separate dispatch-stop and cleanup-drain witnesses for the rolling scan.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {spawnSync} from "node:child_process";
import {readFileSync,writeFileSync,mkdirSync,mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join,resolve} from "node:path";

assert.equal(process.argv.length,3);
const out=resolve(process.argv[2]),repo=process.cwd(),sourcePath=join(repo,"src/raw/index.ts");
const source=readFileSync(sourcePath,"utf8"),testSource=readFileSync(join(repo,"tests/raw-scan.test.ts"),"utf8");
const sha=value=>createHash("sha256").update(value).digest("hex"),before=sha(source);
const stopLine="          stopped = true;\n",drain="await Promise.allSettled(Array.from(";
assert.equal(source.split(stopLine).length,2);assert.equal(source.split(drain).length,2);
const cases=[
 {name:"stop-dispatch",test:"a refilled scan failure stops dispatch and preserves input-order error identity",
  mutated:source.replace(stopLine,"          stopped = false;\n"),edits:["Disable stop flag after observed rejection"]},
 {name:"early-release",test:"a failed scan drains pending readers before lock cleanup and preserves failure identity",
  mutated:source.replace(drain,"await Promise.all(Array.from(").replace(stopLine,stopLine+"          throw reason;\n"),
  edits:["Use fail-fast worker aggregation","Rethrow the caught per-record failure from its worker"]}
];
mkdirSync(out,{recursive:true});const mutations=[];
for(const item of cases){
 const temp=mkdtempSync(join(tmpdir(),"lean-rolling-mutation-"));
 try{
  mkdirSync(join(temp,"src/raw"),{recursive:true});mkdirSync(join(temp,"tests"));
  writeFileSync(join(temp,"package.json"),'{"type":"module"}\n');
  writeFileSync(join(temp,"src/raw/index.ts"),item.mutated);writeFileSync(join(temp,"tests/raw-scan.test.ts"),testSource);
  const result=spawnSync(process.execPath,["--import","tsx","--test","--test-reporter=tap","--test-name-pattern=^"+item.test+"$",join(temp,"tests/raw-scan.test.ts")],
   {cwd:repo,encoding:"utf8",timeout:30000,maxBuffer:1024*1024});
  const output=(result.stdout??"")+(result.stderr??"");writeFileSync(join(out,item.name+".tap"),output);
  assert.ifError(result.error);assert.equal(result.signal,null);assert.equal(result.status,1);
  assert.match(output,new RegExp("not ok \\d+ - "+item.test));assert.match(output,/# fail 1(?:\r?\n|$)/u);
  assert.match(output,/ERR_ASSERTION/u);assert.doesNotMatch(output,/ERR_MODULE_NOT_FOUND|ERR_UNKNOWN_FILE_EXTENSION|SyntaxError|TypeError|not iterable/u);
  let witness;
  if(item.name==="stop-dispatch"){
   assert.match(output,/no new read starts after the refilled rejection is observed/u);assert.match(output,/expected: 6\b/u);
   const actual=Number(output.match(/actual: (\d+)\b/u)?.[1]);assert.ok(Number.isSafeInteger(actual)&&actual>6&&actual<=12);
   witness={expected:6,actual};
  }else{
   assert.match(output,/expected: false\b/u);assert.match(output,/actual: true\b/u);witness={expected:false,actual:true};
  }
  assert.equal(sha(readFileSync(sourcePath)),before);
  mutations.push({name:item.name,test:item.test,edits:item.edits,rejected:true,exitCode:result.status,signal:result.signal,
   mutatedSourceSha256:sha(item.mutated),logSha256:sha(output),witness});
 }finally{
  assert.equal(sha(readFileSync(sourcePath)),before);rmSync(temp,{recursive:true,force:true});
 }
}
const report={candidate:process.env.GITHUB_SHA,originalSourceSha256:before,testSourceSha256:sha(testSource),candidateSourcePreserved:true,mutations};
writeFileSync(join(out,"report.json"),JSON.stringify(report,null,2)+"\n");console.log("ROLLING_MUTATIONS "+JSON.stringify(report));
