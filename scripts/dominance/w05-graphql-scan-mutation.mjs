// Negative witness: an early-reject scan must fail the pending-reader drain test.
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
const name="a failed scan drains pending readers before lock cleanup and preserves failure identity";
const helper='async function rejectBeforeDrain<T>(values: Iterable<Promise<T>>): Promise<PromiseSettledResult<T>[]> {\n'+
 '  return Promise.all([...values].map(p => p.then(value => ({status: "fulfilled" as const, value}))));\n}\n\n';
assert.equal(source.split("Promise.allSettled(").length,2);
assert.equal(source.split("const ID =").length,2);
const mutated=source.replace("const ID =",helper+"const ID =").replace("Promise.allSettled(","rejectBeforeDrain(");
const temp=mkdtempSync(join(tmpdir(),"lean-raw-scan-mutation-"));mkdirSync(out,{recursive:true});
try{
 mkdirSync(join(temp,"src/raw"),{recursive:true});mkdirSync(join(temp,"tests"));
 writeFileSync(join(temp,"package.json"),'{"type":"module"}\n');
 writeFileSync(join(temp,"src/raw/index.ts"),mutated);writeFileSync(join(temp,"tests/raw-scan.test.ts"),testSource);
 const result=spawnSync(process.execPath,["--import","tsx","--test","--test-reporter=tap","--test-name-pattern="+name,join(temp,"tests/raw-scan.test.ts")],
  {cwd:repo,encoding:"utf8",timeout:30000,maxBuffer:1024*1024});
 const output=(result.stdout??"")+(result.stderr??"");writeFileSync(join(out,"early-reject-mutation.tap"),output);
 assert.ifError(result.error);assert.equal(result.signal,null);assert.equal(result.status,1);
 assert.match(output,new RegExp("not ok \\d+ - "+name));
 assert.match(output,/# fail 1(?:\r?\n|$)/u);assert.doesNotMatch(output,/ERR_MODULE_NOT_FOUND|ERR_UNKNOWN_FILE_EXTENSION|SyntaxError/u);
 assert.equal(sha(readFileSync(sourcePath)),before);
 const report={candidate:process.env.GITHUB_SHA??null,mutation:"Promise.all fails before other launched readers settle",
  test:name,rejected:true,exitCode:result.status,signal:result.signal,originalSourceSha256:before,
  mutatedSourceSha256:sha(mutated),candidateSourcePreserved:true,logSha256:sha(output)};
 writeFileSync(join(out,"report.json"),JSON.stringify(report,null,2)+"\n");console.log("SCAN_MUTATION "+JSON.stringify(report));
}finally{
 assert.equal(sha(readFileSync(sourcePath)),before);rmSync(temp,{recursive:true,force:true});
}
