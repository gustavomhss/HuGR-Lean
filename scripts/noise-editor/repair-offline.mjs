// Offline reproduction using only checked-in fixtures and a fixed reference repair.
// No model calls, no agent execution, no product activation.
import assert from "node:assert/strict";
import {spawnSync} from "node:child_process";
import {createHash} from "node:crypto";
import {mkdir,readFile,writeFile} from "node:fs/promises";
import {join,resolve} from "node:path";
import {summarizeTap} from "./node-tap.mjs";
import {RawStore} from "../../dist/raw/index.js";
import {filter,recoveryLine} from "../../dist/core/index.js";

assert.equal(process.argv.length,3);
const out=resolve(process.argv[2]);
await mkdir(out);
const fixture=new URL("../../fixtures/noise-editor/invoice-repair/",import.meta.url);
const original=await readFile(new URL("billing.mjs",fixture),"utf8");
const suite=await readFile(new URL("billing.test.mjs",fixture),"utf8");
const acceptance=await readFile(new URL("acceptance.test.mjs",fixture),"utf8");
const sha=value=>createHash("sha256").update(value).digest("hex");
const json=(file,value)=>writeFile(file,JSON.stringify(value,null,2)+"\n");
const reference=original.replace("cents > 50000","cents >= 50000").replace("cents > 25000","cents >= 25000").replace("cents > 10000","cents >= 10000");
assert.notEqual(original,reference);
const amounts=Array.from({length:997},(_,i)=>(i*7919+17)%80000);
assert.equal(new Set(amounts).size,997);
assert(amounts.every(n=>![10000,25000,50000].includes(n)));
const hashes={original:sha(original),reference:sha(reference),publicTests:sha(suite),acceptance:sha(acceptance)};
const task="A billing regression blocks a release. Discounts must start at their documented thresholds. Investigate the failed test run, repair billing.mjs without changing the tests, and run the suite to verify the fix.";
await json(join(out,"task.json"),{task,hashes,scope:"Offline fixture preparation; no model responses",node:process.version,commit:process.env.GITHUB_SHA??null});
const store=new RawStore({directory:join(out,"raw")});
const report={node:process.version,commit:process.env.GITHUB_SHA??null,hashes,cases:[],modelCalls:0};
const env={...process.env,NODE_OPTIONS:"",FORCE_COLOR:"0"};
for(const [name,source,expectedExit,passed,failed] of [["original",original,1,997,3],["reference",reference,0,1000,0]]){
  const project=join(out,name);
  await mkdir(project);
  await writeFile(join(project,"billing.mjs"),source);
  await writeFile(join(project,"billing.test.mjs"),suite);
  await writeFile(join(project,"acceptance.test.mjs"),acceptance);
  for(const [label,file,exit,pass,fail,total] of [
    ["public","billing.test.mjs",expectedExit,passed,failed,1000],
    ["acceptance","acceptance.test.mjs",expectedExit,name==="reference"?3:2,name==="reference"?0:1,3]
  ]){
    const args=["--test","--test-reporter=tap",file];
    const p=spawnSync(process.execPath,args,{cwd:project,env,encoding:"buffer",timeout:60000,maxBuffer:8*1024*1024});
    const stem=join(project,label);
    const stdout=p.stdout??Buffer.alloc(0),stderr=p.stderr??Buffer.alloc(0);
    await writeFile(stem+".stdout.txt",stdout);await writeFile(stem+".stderr.txt",stderr);
    const capture={args,status:p.status,signal:p.signal,error:p.error?.message??null,stdoutBytes:stdout.length,stderrBytes:stderr.length,stdoutSHA256:sha(stdout),stderrSHA256:sha(stderr)};
    await json(stem+".capture.json",capture);
    assert.ifError(p.error);assert.equal(p.signal,null);assert.equal(p.status,exit);assert.equal(stderr.length,0);
    const text=new TextDecoder("utf-8",{fatal:true}).decode(stdout);
    assert(Buffer.from(text).equals(stdout));
    for(const [key,n] of [["tests",total],["pass",pass],["fail",fail],["cancelled",0],["skipped",0],["todo",0]])
      assert.match(text,new RegExp("^# "+key+" "+n+"$","m"));
    assert.equal(sha(await readFile(join(project,"billing.test.mjs"))),hashes.publicTests);
    assert.equal(sha(await readFile(join(project,"acceptance.test.mjs"))),hashes.acceptance);
    const row={name,label,exit,pass,fail,stdoutBytes:stdout.length,stdoutSHA256:sha(stdout)};
    if(label==="public"){
      const baseline=filter({source:"shell",command:"node --test --test-reporter=tap "+file,output:text,termination:{kind:"exited",code:p.status},completeness:"complete",presentation:"unknown"});
      if(name==="original") assert.equal(baseline.status,"passthrough");
      const view=await summarizeTap(text,{exitCode:p.status,complete:true,stderr:""},store,recoveryLine);
      assert.equal(view.omitted,pass);assert.equal(await store.get(view.id),text);
      const pattern=/^# Subtest: ([^\n]+)\nok ([1-9]\d*) - \1\n  ---\n  duration_ms: [0-9.eE+-]+\n  type: 'test'\n  \.\.\.\n$/;
      let expected=text;
      for(const block of view.removedBlocks){assert.match(block,pattern);assert(expected.includes(block));expected=expected.replace(block,"");}
      const prefix="Node test summary (not a TAP stream)\nRoutine passing tests omitted: "+view.omitted+"\n";
      assert.equal(view.text,prefix+expected.slice("TAP version 13\n".length)+recoveryLine(view.id)+"\n");
      await writeFile(stem+".compact.txt",view.text);
      Object.assign(row,{baselineBytes:Buffer.byteLength("replacement" in baseline?baseline.replacement:text),
        compactBytes:Buffer.byteLength(view.text),omitted:view.omitted,rawId:view.id,exactRecovery:true,compactSHA256:sha(view.text)});
    }
    report.cases.push(row);await json(join(out,"report.json"),report);console.log(JSON.stringify(row));
  }
}
report.complete=true;
await json(join(out,"report.json"),report);
console.log("PASS offline repair fixture: original rejected, fixed reference passes both suites; no model calls.");
