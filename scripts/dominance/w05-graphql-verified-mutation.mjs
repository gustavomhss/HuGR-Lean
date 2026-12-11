// The exact corruption witness must reject a publication that skips readback.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {spawnSync} from "node:child_process";
import {readFileSync,writeFileSync,mkdirSync,mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join,resolve} from "node:path";

assert.equal(process.argv.length,3);
const out=resolve(process.argv[2]),repo=process.cwd(),sourcePath=join(repo,"src/raw/index.ts");
const source=readFileSync(sourcePath,"utf8"),testSource=readFileSync(join(repo,"tests/raw-verified.test.ts"),"utf8");
const sha=value=>createHash("sha256").update(value).digest("hex"),before=sha(source);
const name="verified publication rejects real text corruption before eviction";
assert.equal(source.split("if (verified) {").length,2);
const mutated=source.replace("if (verified) {","if (false && verified) {");
const temp=mkdtempSync(join(tmpdir(),"lean-verified-mutation-"));mkdirSync(out,{recursive:true});
try{
 mkdirSync(join(temp,"src/raw"),{recursive:true});mkdirSync(join(temp,"tests"));
 writeFileSync(join(temp,"package.json"),'{"type":"module"}\n');
 writeFileSync(join(temp,"src/raw/index.ts"),mutated);writeFileSync(join(temp,"tests/raw-verified.test.ts"),testSource);
 const result=spawnSync(process.execPath,["--import","tsx","--test","--test-reporter=tap","--test-name-pattern="+name,join(temp,"tests/raw-verified.test.ts")],
  {cwd:repo,encoding:"utf8",timeout:30000,maxBuffer:1024*1024});
 const output=(result.stdout??"")+(result.stderr??"");writeFileSync(join(out,"skip-verification.tap"),output);
 assert.ifError(result.error);assert.equal(result.signal,null);assert.equal(result.status,1);
 assert.match(output,new RegExp("not ok \\d+ - "+name));assert.match(output,/# fail 1(?:\r?\n|$)/u);
 assert.match(output,/ERR_ASSERTION/u);assert.match(output,/Missing expected rejection/u);
 assert.doesNotMatch(output,/ERR_MODULE_NOT_FOUND|ERR_UNKNOWN_FILE_EXTENSION|SyntaxError/u);
 assert.equal(sha(readFileSync(sourcePath)),before);
 const report={candidate:process.env.GITHUB_SHA,mutation:"Skip actual readback before eviction",test:name,rejected:true,
  exitCode:result.status,signal:result.signal,originalSourceSha256:before,mutatedSourceSha256:sha(mutated),candidateSourcePreserved:true,logSha256:sha(output)};
 writeFileSync(join(out,"report.json"),JSON.stringify(report,null,2)+"\n");console.log("VERIFIED_MUTATION "+JSON.stringify(report));
}finally{
 assert.equal(sha(readFileSync(sourcePath)),before);rmSync(temp,{recursive:true,force:true});
}
