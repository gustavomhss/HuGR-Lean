/** Developer-only preservation mutants on a disposable copy of the exact installed package. */
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const {INSTALLED_PACKAGE,EVIDENCE_DIR,RUNNER_TEMP,CANDIDATE_SHA}=process.env;
assert.ok(INSTALLED_PACKAGE && EVIDENCE_DIR && RUNNER_TEMP && CANDIDATE_SHA);
const work=mkdtempSync(join(RUNNER_TEMP,"gh-generic-mutations-"));
const installed=join(work,"package"), report={candidate:CANDIDATE_SHA,checks:[]};
const sha=bytes=>createHash("sha256").update(bytes).digest("hex");
cpSync(INSTALLED_PACKAGE,installed,{recursive:true});
try{
  const probes=[
    {name:"outer-fifo-must-stay-native",file:"dist/cli/captured-shell.js",
      before:"!out.isSocket() || !err.isSocket() ||",
      after:"!(out.isSocket() || out.isFIFO()) || !(err.isSocket() || err.isFIFO()) ||",
      expected:/explicit-collector-outer-pipe stdout length/u},
    {name:"late-descendant-eof-must-remain-native",file:"dist/cli/runner.js",
      before:"const code = drained && !interrupted ? 0 : null;",
      after:"const code = exit.code === 0 && !interrupted ? 0 : null;",
      expected:/descendant-writer-after-native-exit stdout length/u}
  ];
  for(const probe of probes){
    const path=join(installed,probe.file), original=readFileSync(path), source=original.toString("utf8");
    assert.deepEqual(original,readFileSync(join(INSTALLED_PACKAGE,probe.file)));
    assert.equal(source.split(probe.before).length,2,"unique mutation "+probe.name);
    const privateEvidence=join(work,probe.name);
    mkdirSync(privateEvidence);
    let status;
    try{
      writeFileSync(path,source.replace(probe.before,()=>probe.after));
      const result=spawnSync(process.execPath,["scripts/gh-actions-generic-capture-smoke.mjs"],{
        env:{...process.env,INSTALLED_PACKAGE:installed,EVIDENCE_DIR:privateEvidence},
        encoding:"utf8",timeout:90000,maxBuffer:2*1024*1024
      });
      assert.ifError(result.error);
      assert.equal(result.signal,null);
      assert.equal(result.status,1,"preservation mutation survived: "+probe.name);
      assert.match(result.stderr,probe.expected,"wrong rejection: "+probe.name);
      status=result.status;
    }finally{
      writeFileSync(path,original);
      assert.deepEqual(readFileSync(path),original);
      assert.deepEqual(readFileSync(join(INSTALLED_PACKAGE,probe.file)),original);
    }
    report.checks.push({name:probe.name,redExit:status,mutationKilled:true,sourceSha256:sha(original),
      restoredSha256:sha(readFileSync(path)),installedUnchanged:true});
  }
  // Re-run the unmodified installed copy after both mutations.
  const greenEvidence=join(work,"restored-green");
  mkdirSync(greenEvidence);
  const result=spawnSync(process.execPath,["scripts/gh-actions-generic-capture-smoke.mjs"],{
    env:{...process.env,INSTALLED_PACKAGE:installed,EVIDENCE_DIR:greenEvidence},
    encoding:"utf8",timeout:90000,maxBuffer:2*1024*1024});
  assert.ifError(result.error);
  assert.equal(result.signal,null);
  assert.equal(result.status,0,"restored installed copy must pass");
  report.restoredGreen=true;
}finally{
  writeFileSync(join(EVIDENCE_DIR,"generic-capture-mutations.json"),JSON.stringify(report,null,2)+"\n");
  console.log(JSON.stringify(report));
  rmSync(work,{recursive:true,force:true});
}
