// Offline package decision evidence: compare the exact pinned WASM reference
// with a pure-JS alternative. No runtime dependency or build change.
import assert from "node:assert/strict";
import { readFileSync, writeFileSync, readdirSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { createHash } from "node:crypto";
import { performance } from "node:perf_hooks";
import { resolve, join } from "node:path";
import { spawnSync } from "node:child_process";
const [planDir, depRoot, out] = process.argv.slice(2);
assert.ok(planDir && depRoot && out);
const req = createRequire(join(resolve(depRoot),"package.json"));
const lock = JSON.parse(readFileSync(join(depRoot,"package-lock.json"),"utf8"));
const wasmPin=lock.packages["node_modules/@dqbd/tiktoken"];
const jsPin=lock.packages["node_modules/js-tiktoken"];
assert.equal(wasmPin.version,"1.0.22");
assert.equal(wasmPin.integrity,"sha512-RYhO8xeHkMNX5Ixqf4M1Ve3siCYJY/dI0yLnlX4M4oIEDOvjMIQ+E+3OUpAaZcWTaMtQJzGcDAghYfllpx3i/w==");
assert.equal(jsPin.version,"1.0.21");
assert.equal(jsPin.integrity,"sha512-biOj/6M5qdgx5TKjDnFT1ymSpM5tbd3ylwDtrQvFQSu0Z7bBYko2dF+W/aUkXUPuk6IVpRxk/3Q2sHOzGlS36g==");
assert.equal(lock.packages["node_modules/base64-js"].version,"1.5.1");
const plan=JSON.parse(readFileSync(join(planDir,"plan.json"),"utf8"));
const start=performance.now(),wasm=req("@dqbd/tiktoken").get_encoding("o200k_base"),wasmInit=performance.now()-start;
const jsStart=performance.now();
const js=req("js-tiktoken").getEncoding("o200k_base");
const jsInit=performance.now()-jsStart;
const rows=[];
const tests=plan.slots.map(s=>[s.id,JSON.parse(readFileSync(join(planDir,s.request),"utf8")).messages.at(-1).content]);
tests.push(["unicode","café 🧪 漢字 \n\r\t <|endoftext|>"],["empty",""],["repeat","x".repeat(4096)]);
try {
  for(const [id,text] of tests){
    const t=performance.now(),w=Array.from(wasm.encode(text,[],[])),wasmMs=performance.now()-t;
    const u=performance.now(),j=Array.from(js.encode(text,[],[])),jsMs=performance.now()-u;
    rows.push({id,bytes:Buffer.byteLength(text),wasmTokens:w.length,jsTokens:j.length,equal:JSON.stringify(w)===JSON.stringify(j),wasmMs,jsMs});
  }
  const packages=[];
  for(const [name,version] of [["@dqbd/tiktoken","1.0.22"],["js-tiktoken","1.0.21"],["base64-js","1.5.1"]]){
    const dir=join(depRoot,"node_modules",name),pin=lock.packages["node_modules/"+name];
    const manifest=JSON.parse(readFileSync(join(dir,"package.json"),"utf8"));
    assert.equal(manifest.version,version);
    const cmd=spawnSync("npm",["view",name+"@"+version,"version","license","gitHead","dist","repository","--json"],{encoding:"utf8",timeout:30000,maxBuffer:1024*1024});
    assert.ifError(cmd.error);assert.equal(cmd.status,0,cmd.stderr);
    const meta=JSON.parse(cmd.stdout);
    assert.equal(meta.version,version);assert.equal(meta.dist.integrity,pin.integrity);
    const licenseFiles=readdirSync(dir).filter(n=>/^(license|licence|copying|notice)([.-]|$)/i.test(n)&&statSync(join(dir,n)).isFile()).map(n=>{
      const b=readFileSync(join(dir,n));
      return {name:n,bytes:b.length,sha256:createHash("sha256").update(b).digest("hex"),text:b.toString("utf8")};
    });
    packages.push({name,version,declaredLicense:manifest.license,registryLicense:meta.license,
      gitHead:meta.gitHead??null,repository:meta.repository??null,integrity:pin.integrity,
      dependencies:manifest.dependencies??{},licenseFiles});
  }
  const summary={schema:"hugr-lean/tokenizer-alternatives/1",reference:"@dqbd/tiktoken@1.0.22 o200k_base",
    alternative:"js-tiktoken@1.0.21",equalTokenIds:rows.every(r=>r.equal),wasmInitMs:wasmInit,jsInitMs:jsInit,
    rows,packages,releaseLicenseGate:"pending exact upstream provenance and applicable notices",
    runtimeChanges:false,modelRequests:0};
  writeFileSync(out,JSON.stringify(summary,null,2)+"\n");
  console.log(JSON.stringify({equalTokenIds:summary.equalTokenIds,comparisons:rows.length,wasmInitMs:wasmInit,jsInitMs:jsInit,
    packages:packages.map(p=>({name:p.name,license:p.declaredLicense,gitHead:p.gitHead,licenseFiles:p.licenseFiles.map(f=>f.name)})),
    rows:rows.map(r=>({id:r.id,equal:r.equal,wasmMs:r.wasmMs,jsMs:r.jsMs}))}));
}finally{wasm.free();}
