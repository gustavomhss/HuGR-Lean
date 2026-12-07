import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { test } from "node:test";

const bridge = String.raw`
import importlib.util, json, sys
from pathlib import Path
spec = importlib.util.spec_from_file_location("axis", Path.cwd() / "scripts/gh-actions-openhands-axis.py")
axis = importlib.util.module_from_spec(spec)
spec.loader.exec_module(axis)
r = json.load(sys.stdin)
try:
    result = axis.check_axis(r["receipt"], r["provenance"], r["candidate"], r["run"], r["attempt"], r["axis"])
    print(json.dumps({"passed": True, "result": result}))
except (AssertionError, KeyError, TypeError):
    print(json.dumps({"passed": False}))
`;
type Row = Record<string, any>;
function fixture(axis: string): Row {
  const candidate="a".repeat(40), run="123", attempt="1";
  const provenance={source:candidate,run,runAttempt:attempt,sha256:"b".repeat(64)};
  const host={verified:true,manifestDigest:"c".repeat(64),files:3};
  const receipt: Row={candidateSha:candidate,package:{...provenance},status:"passed_compact_native_harness",
    qualificationAxes:{nativeDelivery:"passed",modelAnswer:"passed"},activationCount:1,
    nativeEvidenceVerifiedBeforeHostIntegrity:true,distributionUnchangedAfter:true,harnessUnchangedAfter:true,
    hostInstallationAfter:{...host},hostInstallationBefore:{...host},
    nativeControls:{pipe:{stdoutStderrExitByteExact:true},redirect:{stdoutStderrExitByteExact:true}},
    recovery:{byteExact:true,originalSHA256:"d".repeat(64),recoveredSHA256:"d".repeat(64),rawUploaded:false,originalBytes:500000},
    firstView:{bytes:8703},independentOracle:{renderedRows:6},
    modelRecoveryDiagnostic:{fields:{receipt:{exactMatch:true},original_sha256:{exactMatch:true}}}};
  return {candidate,run,attempt,axis,receipt,provenance};
}
function probe(request: Row): Row {
  const child=spawnSync(process.platform==="win32"?"python":"python3",["-B","-c",bridge],{
    input:JSON.stringify(request),encoding:"utf8",timeout:10000,maxBuffer:1024*1024});
  assert.ifError(child.error);assert.equal(child.status,0,child.stderr);assert.equal(child.stderr,"");
  return JSON.parse(child.stdout);
}
test("OpenHands delivery axis can pass an independently rejected answer without changing combined failure",()=>{
  const f=fixture("nativeDelivery");
  f.receipt.status="failed";
  f.receipt.qualificationAxes.modelAnswer="rejected";
  f.receipt.modelAnswerFailure="model did not reproduce the fresh observed receipt and digest";
  assert.deepEqual(probe(f),{passed:true,result:{axis:"nativeDelivery",status:"passed",combinedStatus:"failed",
    candidateSha:f.candidate,run:f.run,runAttempt:f.attempt}});
  assert.equal(probe({...f,axis:"modelAnswer"}).passed,false);
});
test("a passing strict model answer cannot hide a separately failed native delivery",()=>{
  const f=fixture("modelAnswer");
  f.receipt.status="failed";f.receipt.qualificationAxes.nativeDelivery="failed";
  f.receipt.distributionUnchangedAfter=false;
  assert.equal(probe(f).passed,true);
  assert.equal(probe({...f,axis:"nativeDelivery"}).passed,false);
});
test("delivery gate rejects missing, altered or oversized evidence even if the axis string says passed",()=>{
  const changes: ((r:Row)=>void)[]=[
    r=>{delete r.harnessUnchangedAfter;},r=>{r.distributionUnchangedAfter=false;},
    r=>{r.hostInstallationAfter.verified=false;},r=>{r.nativeControls.pipe.stdoutStderrExitByteExact=false;},
    r=>{r.recovery.recoveredSHA256="e".repeat(64);},r=>{r.recovery.rawUploaded=true;},
    r=>{r.firstView.bytes=16385;},r=>{r.independentOracle.renderedRows=0;},r=>{r.activationCount=2;}
  ];
  for (const change of changes) {
    const f=fixture("nativeDelivery");change(f.receipt);assert.equal(probe(f).passed,false);
  }
});
test("both independent axes reject different candidate, package, run and attempt provenance",()=>{
  for (const axis of ["nativeDelivery","modelAnswer"]) {
    for (const change of [
      (f:Row)=>{f.candidate="f".repeat(40);},(f:Row)=>{f.run="999";},
      (f:Row)=>{f.attempt="2";},(f:Row)=>{f.receipt.package.sha256="f".repeat(64);},
      (f:Row)=>{delete f.receipt.qualificationAxes;}
    ]) {const f=fixture(axis);change(f);assert.equal(probe(f).passed,false);}
  }
});
test("answer gate requires exact recovery fields and absence of a recorded rejection",()=>{
  for(const change of [(r:Row)=>{r.modelAnswerFailure="rejected";},
    (r:Row)=>{r.modelRecoveryDiagnostic.fields.receipt.exactMatch=false;},
    (r:Row)=>{r.qualificationAxes.modelAnswer="not-run";}]) {
    const f=fixture("modelAnswer");change(f.receipt);assert.equal(probe(f).passed,false);
  }
});
