// CI-only staging experiment. A normal build is unchanged. The four exact
// package assets are pinned to the measured npm tarball and recorded hashes.
// Final redistribution requires the separate upstream licensing/notice gate.
import assert from "node:assert/strict";
import { readFileSync, writeFileSync, mkdirSync, statSync } from "node:fs";
import { createHash } from "node:crypto";
import { join, dirname, resolve } from "node:path";
const [tokenRoot, dist, receipt] = process.argv.slice(2);
assert.ok(tokenRoot && dist && receipt);
const pin = JSON.parse(readFileSync(join(tokenRoot,"package-lock.json"),"utf8")).packages["node_modules/@dqbd/tiktoken"];
assert.equal(pin.version,"1.0.22");
assert.equal(pin.integrity,"sha512-RYhO8xeHkMNX5Ixqf4M1Ve3siCYJY/dI0yLnlX4M4oIEDOvjMIQ+E+3OUpAaZcWTaMtQJzGcDAghYfllpx3i/w==");
const report=JSON.parse(readFileSync(receipt,"utf8"));
assert.equal(report.schema,"hugr-lean/tokenizer-feasibility/1");
assert.equal(report.tokenIdsEqual,true);
const expected=[
["lite/tiktoken.cjs",1033,"7fbe9fcd5d252b676bdd028fc0854b43a684957a49666cc576c24b9aee695cbe"],
["lite/tiktoken_bg.cjs",13469,"9112b2ae11d7cedd23915bfbf234269f21596fcdd8b73f5b2756bc6a63f02616"],
["lite/tiktoken_bg.wasm",1073364,"870fa4e0d8fe30a02b4703b2c4e24e7a8d99dcf6a1e8416c14b239f52a2eed55"],
["encoders/o200k_base.json",2325457,"df53e1a5f146e33a1b144d12ad9d685ee1b54dbc8b0950791ed45c933b119dc1"],
];
const source=resolve(tokenRoot,"node_modules/@dqbd/tiktoken"),dest=resolve(dist,"cli/structural-tokenizer-assets");
assert.deepEqual(report.assets.map(({path,bytes,sha256})=>[path,bytes,sha256]),expected);
for(const [path,n,hash] of expected){
  const src=join(source,path),target=join(dest,path);
  assert.ok(statSync(src).isFile());
  const data=readFileSync(src);
  assert.equal(data.length,n);assert.equal(createHash("sha256").update(data).digest("hex"),hash);
  mkdirSync(dirname(target),{recursive:true});writeFileSync(target,data,{flag:"wx"});
}
console.log(JSON.stringify({staged:expected.length,bytes:expected.reduce((s,x)=>s+x[1],0),candidateOnly:true}));
