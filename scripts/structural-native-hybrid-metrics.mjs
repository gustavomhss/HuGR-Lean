// Account for the complete actual installed display. No model usage claim.
import assert from "node:assert/strict";
import { readFileSync,writeFileSync } from "node:fs";
import { join,resolve } from "node:path";
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
const [folder,dist,pack]=process.argv.slice(2);
const read=p=>readFileSync(p);
const receipt=JSON.parse(read(join(folder,"receipt.json")));
assert.equal(receipt.schema,"hugr-lean/native-hybrid-docker/1");
const sha=b=>createHash("sha256").update(b).digest("hex");
const tokenizer=resolve(dist,"cli/structural-tokenizer-assets/tokenizer.cjs");
assert.equal(sha(read(tokenizer)),"e9e4dbd9f7c2a9c82cb1dc9369d319db3f96c28489337a0ea2c0c28979f2ccff");
const enc=createRequire(import.meta.url)(tokenizer).open();
const decode=b=>new TextDecoder("utf-8",{fatal:true,ignoreBOM:true}).decode(b);
const count=b=>enc.encode(decode(b),[],[]).length;
const {verifyDockerOperationalView,readDockerOperationalView}=await import(pathToFileURL(resolve(dist,"profiles/structural/docker-operational-read.js")).href);
const {decodeBoundDocker}=await import(pathToFileURL(resolve(dist,"profiles/structural/docker-bound-decode.js")).href);
const rows=receipt.rows.map(r=>{
  const raw=read(join(folder,r.nativeFile)),view=read(join(folder,r.visibleFile));
  assert.equal(sha(raw),r.nativeStdoutSHA256);assert.equal(sha(view),r.visibleSHA256);
  const nativeTokens=count(raw),selectedTokens=count(view);
  assert.equal(r.executions,1);assert.equal(r.status,0);
  if(r.structuralAdmitted){
    assert.ok(r.exactRecovery&&BigInt(selectedTokens)*10n<=BigInt(nativeTokens)*3n);
    const text=decode(view),original=decode(raw);
    if(r.kind==="strict")assert.equal(decodeBoundDocker(text)?.raw,original);
    else{
      const parsed=readDockerOperationalView(text);assert.ok(parsed&&parsed.tier===r.kind);
      assert.ok(verifyDockerOperationalView(text,{source:"shell",command:r.command,output:original,
        completeness:"complete",presentation:"unknown",termination:{kind:"exited",code:0}},parsed.id));
    }
  }else assert.deepEqual(view,raw);
  if(r.control)assert.ok(!r.structuralAdmitted);
  return {name:r.name,kind:r.kind??"native",containers:r.containers??null,control:!!r.control,
    nativeTokens,selectedTokens,reductionPct:100*(1-selectedTokens/nativeTokens),exactRecovery:r.exactRecovery??false};
});
assert.equal(rows.length,10);
const summary={schema:"hugr-lean/native-hybrid-docker-metrics/1",source:receipt.source,packageSHA256:sha(read(pack)),
  modelRequests:0,rows,admitted:rows.filter(r=>r.kind!=="native").length};
writeFileSync(join(folder,"metrics.json"),JSON.stringify(summary,null,2)+"\n");
console.log(JSON.stringify(summary));
// Count every fallback. The observed producer's original is never rerun.
assert.ok(summary.admitted>=4,"native coverage below four of eight observations");
assert.equal(rows.find(r=>r.name==="docker-real-empty").kind,"native");
assert.equal(rows.find(r=>r.name==="docker-real-single").kind,"native");
