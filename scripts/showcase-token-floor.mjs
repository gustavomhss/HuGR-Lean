import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";

const [depRoot, evidenceRoot, mode="frozen"] = process.argv.slice(2);
assert.ok(depRoot && evidenceRoot && ["frozen","historical-turbo"].includes(mode));
const require = createRequire(join(resolve(depRoot), "package.json"));
const { get_encoding } = require("@dqbd/tiktoken");
const lock = JSON.parse(readFileSync(join(depRoot,"package-lock.json"),"utf8"));
const dependency=lock.packages["node_modules/@dqbd/tiktoken"];
assert.equal(dependency.version,"1.0.22");
assert.match(dependency.integrity,/^sha512-/);
const encoding = get_encoding("o200k_base");
const sha = bytes => createHash("sha256").update(bytes).digest("hex");
const decoder = new TextDecoder("utf-8",{fatal:true,ignoreBOM:true});
const candidate = "54681f88d23f7b9041d68251c3075917d15bb2ce";
const archiveSha256 = "5f39ac38ca2a93dade86ac327ae0b540c038b9c27ee7aca18808f7dbb0e3a919";
const items = [];
const measure = (name, native, lean) => {
  const before=encoding.encode(decoder.decode(native),[],[]).length;
  const after=encoding.encode(decoder.decode(lean),[],[]).length;
  assert.ok(before>0);
  const ratio=1-after/before;
  return {name,nativeBytes:native.length,leanBytes:lean.length,nativeTokens:before,leanTokens:after,
    nativeSha256:sha(native),leanSha256:sha(lean),tokenReductionPct:100*ratio,
    floor40Passed:ratio>=0.4,target70Reached:ratio>=0.7,target90Reached:ratio>=0.9};
};
try {
  if(mode==="frozen"){
    const receipt=JSON.parse(readFileSync(join(evidenceRoot,"receipt.json"),"utf8"));
    assert.equal(receipt.candidate,candidate);
    assert.equal(receipt.archiveSha256,archiveSha256);
    assert.equal(receipt.cases.length,5);
    for(const c of receipt.cases){
      const n=readFileSync(join(evidenceRoot,c.name+".native.txt"));
      const l=readFileSync(join(evidenceRoot,c.name+".lean.txt"));
      assert.equal(sha(n),c.nativeSha256);
      assert.equal(sha(l),c.leanSha256);
      assert.equal(c.exactExpected,true);
      assert.equal(c.nonzeroPreservesOriginal,true);
      assert.equal(c.unknownPreservesOriginal,true);
      items.push(measure(c.name,n,l));
    }
  } else {
    const receipt=JSON.parse(readFileSync(join(evidenceRoot,"turbo-replay.json"),"utf8"));
    const n=readFileSync(join(evidenceRoot,"turbo.native.txt"));
    const l=readFileSync(join(evidenceRoot,"turbo.lean.txt"));
    assert.equal(sha(n),"12cabdea2a9cc0de21c7cc6c204bcaa835ea1814e918a87f7c7d93f87b675cee");
    assert.equal(receipt.sha256,sha(n));
    assert.equal(receipt.before.bytes,n.length);
    assert.equal(receipt.after.bytes,l.length);
    assert.equal(receipt.tasksVerified,32);
    assert.equal(receipt.simulatedNonzeroExact,true);
    items.push(measure("turbo-32-task-historical",n,l));
  }
  const report={schema:"hugr-lean/token-floor-audit/1",candidate,archiveSha256,mode,
    tokenizer:"o200k_base",tokenizerImplementation:"@dqbd/tiktoken@1.0.22",
    tokenizerIntegrity:dependency.integrity,metric:"UTF-8 decoded tool-output tokens; not full workflow/provider usage",
    floorPct:40,targetPct:[70,90],cases:items,
    performancePass:items.every(c=>c.floor40Passed),modelRequests:0,published:false};
  writeFileSync(join(evidenceRoot,"token-floor.json"),JSON.stringify(report,null,2)+"\n");
  console.log(JSON.stringify(report));
} finally { encoding.free(); }
