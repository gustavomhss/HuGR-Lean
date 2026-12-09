// Offline schedule only. The answer key is never delivered to the evaluation job.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {readFileSync,writeFileSync} from "node:fs";
import {join} from "node:path";
const [packet,previous,out]=process.argv.slice(2);assert.ok(packet&&previous&&out);
const sha=b=>createHash("sha256").update(b).digest("hex");
const read=p=>JSON.parse(readFileSync(p,"utf8"));
const manifest=read(join(packet,"manifest.json")),key=read(join(packet,"answer-key.json"));
const old=read(join(previous,"evaluation.json"));
assert.equal(old.candidate,"36cf4b7aa0d7508a7ba04a7d4542b85067d2233f");
assert.equal(old.stopReason,"MISSING_CONFIGURED_OPENROUTER_API_KEY");
assert.equal(old.submitted,0);assert.equal(old.unknownCostRequests,0);assert.equal(old.knownCostUsd,0);
assert.equal(old.records.length,144);assert.ok(old.records.every(r=>r.state==="NOT_SUBMITTED"));
assert.equal(key.disposition,"PREPARED_NOT_RUN");
assert.equal(manifest.tasks.length,144);assert.equal(key.tasks.length,144);
const pairs=new Map(),ids=new Set(manifest.tasks.map(x=>x.task_id));
for(const t of key.tasks){
 assert.ok(ids.delete(t.task_id));
 if(!pairs.has(t.pair_id))pairs.set(t.pair_id,[]);
 pairs.get(t.pair_id).push(t);
}
assert.equal(ids.size,0);assert.equal(pairs.size,72);
for(const a of pairs.values())assert.deepEqual(a.map(x=>x.arm).sort(),["candidate","original"]);
const ordered=[...pairs.entries()].sort((a,b)=>sha("W05-free-schedule-v1:"+a[0]).localeCompare(sha("W05-free-schedule-v1:"+b[0])));
const batches=[ordered.slice(0,25),ordered.slice(25,50),ordered.slice(50)].map(a=>a.flatMap(([_,pair])=>pair.map(x=>x.task_id).sort()));
const result={schema:"hugr-lean/dominance/w05-sqlite-free-schedule/1",manifestSha:sha(readFileSync(join(packet,"manifest.json"))),batches};
writeFileSync(out,JSON.stringify(result,null,2)+"\n");
console.log(JSON.stringify({pairs:72,trancheSizes:batches.map(b=>b.length),previousSubmissions:0}));
