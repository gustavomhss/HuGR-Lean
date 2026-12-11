// Three trailing in-memory validation observations retaining only scan metadata.
// No storage/reducer timing claim. Exact text comparisons run after all three passes.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {execFileSync} from "node:child_process";
import {readFileSync,writeFileSync,mkdirSync} from "node:fs";
import {join,resolve} from "node:path";
import {performance} from "node:perf_hooks";

assert.equal(process.argv.length,4);
const artifact=resolve(process.argv[2]),out=resolve(process.argv[3]);
const sha=value=>createHash("sha256").update(value).digest("hex");
const raw=readFileSync("src/raw/index.ts","utf8");
assert.equal(sha(raw),"fd91d1de941a69be23d563d4928a0a7b1e19c7375a3a6a87a1a2ee0573b8c7b4");
const from=raw.indexOf('      const data: unknown = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(await handle.readFile()));');
const until=raw.indexOf('\n    }, () => handle.close(), "Raw read and close failed");',from);
assert.ok(from>0&&until>from);
const actualBody=raw.slice(from,until);
assert.equal(actualBody.split("await handle.readFile()").length,2);
// Only erase the local TS type and replace the awaited disk bytes with the
// preloaded Buffer. The real decoder, JSON parser, schema predicate and returned
// record fields remain exact source text. Source is pinned before compilation.
const body=actualBody.replace("const data: unknown =","const data =").replace("await handle.readFile()","bytes");
const validate=new Function("id","stat","bytes","FORMAT",body);
assert.ok(raw.includes('const FORMAT = "hugr-lean/raw/2";'));
const workerPath=join(artifact,"paired/baseline/growing-store/worker-report.json"),workerBytes=readFileSync(workerPath),worker=JSON.parse(workerBytes);
assert.equal(worker.candidate,"1ebbb5aadb623570d3aee897a7d0600db1affe84");assert.equal(worker.scenario,"growing-store");assert.deepEqual(worker.errors,[]);
const inputs=worker.samples.filter(s=>s.accepted).map(s=>{
 assert.match(s.recordPath,/^growing-store\/records\/[0-9]+-[0-9]+\.json$/u);
 const path=join(artifact,"paired/baseline",s.recordPath),bytes=readFileSync(path);
 assert.equal(sha(bytes),s.recordWitness.sha256);assert.equal(bytes.length,s.recordWitness.bytes);
 const expected=JSON.parse(bytes);assert.equal(expected.id,s.recallId);
 return {bytes,id:s.recallId,stat:{size:bytes.length},expected,sha256:sha(bytes)};
});
assert.equal(inputs.length,176);assert.equal(new Set(inputs.map(x=>x.id)).size,176);
const serializedBytes=inputs.reduce((n,x)=>n+x.bytes.length,0);assert.equal(serializedBytes,worker.finalSerializedBytes);
const observations=[];
for(let repeat=0;repeat<3;repeat++){
 const start=performance.now();
 const actual=inputs.map(x=>{
  const record=validate(x.id,x.stat,x.bytes,"hugr-lean/raw/2");
  return {id:record.id,createdAt:record.createdAt,expiresAt:record.expiresAt,bytes:record.bytes,stat:record.stat};
 });
 const elapsedMs=performance.now()-start;
 for(let i=0;i<inputs.length;i++){
  const input=inputs[i],record=actual[i];
  assert.equal(record.id,input.id);assert.equal(record.createdAt,input.expected.createdAt);assert.equal(record.expiresAt,input.expected.expiresAt);
  assert.equal(record.bytes,input.bytes.length);assert.equal(record.stat,input.stat);
 }
 observations.push({repeat,records:actual.length,serializedBytes,elapsedMs,exactMetadataVerified:true});
}
// Check the full text in a separate untimed pass after every timed observation.
for(const input of inputs){
 const record=validate(input.id,input.stat,input.bytes,"hugr-lean/raw/2");
 assert.equal(record.id,input.id);assert.equal(record.createdAt,input.expected.createdAt);assert.equal(record.expiresAt,input.expected.expiresAt);
 assert.equal(record.bytes,input.bytes.length);assert.equal(record.text,input.expected.text);assert.equal(record.stat,input.stat);
}
assert.equal(sha(readFileSync("src/raw/index.ts")),sha(raw));assert.equal(sha(readFileSync(workerPath)),sha(workerBytes));
const values=observations.map(x=>x.elapsedMs).sort((a,b)=>a-b);
const result={schema:"hugr-lean/dominance/w05-storage-cpu-study/2",candidate:execFileSync("git",["rev-parse","HEAD"],{encoding:"utf8"}).trim(),
 disposition:"EXPLORATORY_CPU_VALIDATION_PASS",scope:"Three sequential in-memory passes over all 176 already-loaded actual raw-record byte buffers. Exact pinned RawStore UTF-8 decoding, JSON parsing and schema checking and projection to the same metadata fields that scan retains. No decoded text retained by timed outputs. Filesystem metadata/locking/IO/publication/cleanup/imports/input loading and independent result checks excluded.",
 interpretation:"Finite CPU-only observations, not an end-to-end lower-bound proof or packed-format performance prediction. Do not subtract these durations or quantiles from the primary reducer/list timings. All three passes, including the first, are reported; warmed inputs and runtime reuse remain explicit. Preloaded expected records remain in memory; this is not the production heap shape.",
 sourceSha256:sha(readFileSync(new URL(import.meta.url))),rawSourceSha256:sha(raw),actualValidationBodySha256:sha(actualBody),compiledValidationBodySha256:sha(body),
 inputReportSha256:sha(workerBytes),recordCount:inputs.length,serializedBytes,observations,medianCpuMs:values[1],maximumCpuMs:values[2],
 node:process.version,platform:process.platform,originalProductionSourceUnchanged:true,inputBuffersLoadedBeforeTiming:true,timedOutputsRetainText:false,untimedExactTextCheckAfterAllObservations:true,modelCalls:0,producerCalls:0,
 productionQualified:false,latencyTargetQualified:false,packedFormatImplemented:false};
mkdirSync(out,{recursive:true});writeFileSync(join(out,"report.json"),JSON.stringify(result,null,2)+"\n");console.log(JSON.stringify(result));
