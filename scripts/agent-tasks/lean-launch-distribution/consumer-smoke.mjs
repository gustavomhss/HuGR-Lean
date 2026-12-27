#!/usr/bin/env node
// Installed exact-archive proof, deliberately no npm build/repack in consumers.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { access, lstat, mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { runPackageSmoke, withIsolation, npmProcess, isolatedProcess } from "../../package-smoke.mjs";

const [stageArg,candidate,digest,expected,laneArch,outArg] = process.argv.slice(2);
assert.match(candidate,/^[0-9a-f]{40}$/);
assert.match(digest,/^[0-9a-f]{64}$/);
assert.ok(["active","fallback","standalone"].includes(expected));
assert.equal(process.arch,laneArch);
const stage=path.resolve(stageArg),out=path.resolve(outArg);
const metadata=JSON.parse(await readFile(path.join(stage,"pack.json"),"utf8"));
const entry=metadata[0],archive=path.join(stage,entry.filename);
const archiveBytes=await readFile(archive);
const sha=b=>createHash("sha256").update(b).digest("hex");
assert.equal(sha(archiveBytes),digest);
assert.equal((await readFile(path.join(stage,"source-commit.txt"),"utf8")).trim(),candidate);
assert.equal((await readFile(path.join(stage,entry.filename+".sha256"),"utf8")).trim(),digest+"  "+entry.filename);
const header=process.report?.getReport()?.header;
const libc=header?.glibcVersionRuntime??null;
if(expected==="active"&&process.platform==="linux")assert.equal(libc,"2.39");
if(expected==="fallback"){assert.equal(process.platform,"linux");assert.notEqual(libc,"2.39");}
if(expected==="standalone")assert.equal(process.platform,"win32");
const smoke=await runPackageSmoke({archive:{path:archive,sha256:digest,metadata},expectedLaunch:expected});
assert.equal(smoke.archiveSha256,digest);
assert.equal(smoke.cli.launch.expected,expected);
assert.equal(smoke.cli.launch.verified,true);
const CARGO="   Compiling cli_fixture v0.1.0 (/tmp/fixture)\n    Finished \x60dev\x60 profile [unoptimized + debuginfo] target(s) in 0.46s\n";
const SUMMARY=CARGO.slice(CARGO.indexOf("\n")+1);
const checks=await withIsolation(async temporary=>{
  const consumer=path.join(temporary,"consumer");await mkdir(consumer);
  await writeFile(path.join(consumer,"package.json"),JSON.stringify({name:"native-archive-consumer",private:true,type:"module"}));
  const options={cwd:consumer,isolation:temporary,timeout:120000};
  // Same already verified tarball; installation must not run build scripts.
  await npmProcess(["install",archive,"--ignore-scripts","--no-audit","--no-fund","--package-lock=false"],options);
  const installed=path.join(consumer,"node_modules","hugr-lean");
  const manifest=JSON.parse(await readFile(path.join(installed,"licenses/native-launch/manifest.json"),"utf8"));
  assert.equal(manifest.candidate,candidate);
  assert.equal(manifest.durable_delivery_verified,false);
  assert.deepEqual(manifest.architectures,["x64","arm64"]);
  for(const [file,meta] of Object.entries(manifest.files)){
    assert.ok(!file.split("/").some(p=>!p||p===".."||p==="."),"Unsafe notice path");
    const bytes=await readFile(path.join(installed,"licenses/native-launch",...file.split("/")));
    assert.equal(sha(bytes),meta.sha256);assert.equal(bytes.length,meta.bytes);
  }
  const native=path.join(installed,"dist/cli/launch-shells/native"),helpers={};
  for(const arch of ["x64","arm64"]){
    const m=JSON.parse(await readFile(path.join(native,arch,"manifest.json"),"utf8"));
    assert.equal(m.arch,arch);assert.equal(m.schema,2);assert.deepEqual(m.libc,{family:"glibc",version:"2.39"});
    for(const name of ["shell","bash","sh"]){
      const f=path.join(native,arch,name,name),b=await readFile(f);
      assert.equal(sha(b),m.sha256);assert.equal(b.length,m.bytes);
      assert.equal(b.readUInt16LE(18),arch==="x64"?62:183);
      if(process.platform!=="win32")assert.ok((await lstat(f)).mode&0o111,"Installed helper not executable");
    }
    helpers[arch]={sha256:m.sha256,bytes:m.bytes};
  }
  if(expected==="standalone")return{helpers,notices:Object.keys(manifest.files).length,positive:"N/A standalone"};
  const cli=path.join(installed,"dist/cli/index.js");
  const fixture=path.join(consumer,"fixture-bin");await mkdir(fixture);
  await writeFile(path.join(fixture,"cargo"),"#!/bin/sh\nprintf '%s' '"+CARGO+"'\n",{mode:0o700});
  const driver="const {spawnSync}=require('node:child_process');const env={...process.env,PATH:process.argv[1]+':'+process.env.PATH};const r=spawnSync(process.argv[2],['-c','cargo build'],{env});if(r.error)throw r.error;process.stdout.write(r.stdout);process.stderr.write(r.stderr);process.exitCode=r.status";
  // Alpine deliberately needs no added Bash or compiler package.
  const shell=expected==="fallback"?"sh":"bash",args=["-e",driver,fixture,shell];
  const raw=await isolatedProcess(process.execPath,args,options);
  assert.equal(raw.code,0);assert.equal(raw.stderr,"");assert.deepEqual(raw.stdoutBytes,Buffer.from(CARGO));
  const launched=await isolatedProcess(process.execPath,[cli,"launch","--",process.execPath,...args],options);
  assert.equal(launched.code,0);assert.equal(launched.stderr,"");
  const list=await isolatedProcess(process.execPath,[cli,"raw","list"],options);
  assert.equal(list.code,0);const receipts=JSON.parse(list.stdout);
  if(expected==="fallback"){
    assert.deepEqual(launched.stdoutBytes,raw.stdoutBytes);assert.equal(receipts.length,0);
    return{helpers,notices:Object.keys(manifest.files).length,positive:"native passthrough",receiptCount:0,exactNative:true};
  }
  assert.deepEqual(launched.stdoutBytes,Buffer.from(SUMMARY));assert.equal(receipts.length,1);
  const get=await isolatedProcess(process.execPath,[cli,"raw","get",receipts[0].id],options);
  assert.equal(get.code,0);assert.deepEqual(get.stdoutBytes,raw.stdoutBytes);
  return{helpers,notices:Object.keys(manifest.files).length,positive:"captured",receiptCount:1,exactRecall:true,rawBytes:raw.stdoutBytes.length,viewBytes:launched.stdoutBytes.length};
});
const report={candidate,archiveSha256:digest,platform:process.platform,arch:process.arch,node:process.version,libc,expected,smoke:true,launch:smoke.cli.launch,checks,new_model_calls:0};
await writeFile(out,JSON.stringify(report,null,2)+"\n");
console.log("SAME ARCHIVE "+JSON.stringify(report));
