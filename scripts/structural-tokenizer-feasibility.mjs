// Compare pinned full and minimal tokenizer implementations, with no runtime
// dependency or publication change. Count actual tokens, not bytes or estimates.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { gzipSync } from "node:zlib";
import { performance } from "node:perf_hooks";
const [input, tokenRoot, out] = process.argv.slice(2);
assert.ok(input && tokenRoot && out);
const root = resolve(tokenRoot,"node_modules/@dqbd/tiktoken");
const require = createRequire(join(resolve(tokenRoot),"package.json"));
const lock = JSON.parse(readFileSync(join(tokenRoot,"package-lock.json"),"utf8"));
const pin = lock.packages["node_modules/@dqbd/tiktoken"];
assert.equal(pin.version,"1.0.22");
assert.equal(pin.integrity,"sha512-RYhO8xeHkMNX5Ixqf4M1Ve3siCYJY/dI0yLnlX4M4oIEDOvjMIQ+E+3OUpAaZcWTaMtQJzGcDAghYfllpx3i/w==");
const manifest = JSON.parse(readFileSync(join(root,"package.json"),"utf8"));
assert.equal(manifest.version,"1.0.22");assert.deepEqual(manifest.dependencies,{});
const paths=["lite/tiktoken.cjs","lite/tiktoken_bg.cjs","lite/tiktoken_bg.wasm","encoders/o200k_base.json"];
const assets=paths.map(path=>{
  const bytes=readFileSync(join(root,path));
  assert.ok(statSync(join(root,path)).isFile());
  return {path,bytes:bytes.length,gzipBytes:gzipSync(bytes,{level:9}).length,sha256:createHash("sha256").update(bytes).digest("hex")};
});
const start=performance.now();
const full=require("@dqbd/tiktoken").get_encoding("o200k_base");
const fullInitMs=performance.now()-start;
const liteStart=performance.now();
const {Tiktoken}=require("@dqbd/tiktoken/lite");
const ranks=require("@dqbd/tiktoken/encoders/o200k_base.json");
const lite=new Tiktoken(ranks.bpe_ranks,ranks.special_tokens,ranks.pat_str);
const liteInitMs=performance.now()-liteStart;
const receipt=JSON.parse(readFileSync(join(input,"receipt.json"),"utf8"));
const documents=JSON.parse(readFileSync(join(input,"document-receipt.json"),"utf8"));
const read=name=>readFileSync(join(input,name),"utf8");
const samples=[];
const check=(name,s)=>{
  const f=full.encode(s,[],[]),l=lite.encode(s,[],[]);
  assert.deepEqual(l,f,name);
  const times={full:[],lite:[]};
  for(let i=0;i<5;i++)for(const [kind,enc] of [["full",full],["lite",lite]]){
    const t=performance.now();assert.equal(enc.encode(s,[],[]).length,f.length);times[kind].push(performance.now()-t);
  }
  samples.push({name,bytes:Buffer.byteLength(s),tokens:f.length,...times});
};
try{
  for(const row of receipt.results){check(row.name+".native",read(row.name+".native.txt"));check(row.name+".selected",read(row.name+".selected.txt"));}
  for(const row of documents.rows.filter(x=>x.admitted))check(row.name+".document",read(row.name+".document.txt"));
  for(const [i,s] of ["", "café 🧪 漢字", " \r\n\t\0", "<|endoftext|>", "x".repeat(4096)].entries())check("extra-"+i,s);
  // Separate cold process samples so the full implementation cannot warm lite.
  const largest=samples.filter(x=>x.name.endsWith(".native")).sort((a,b)=>b.bytes-a.bytes)[0];
  const cold=[];
  const code=String.raw`
const {createRequire}=require("node:module"),{performance}=require("node:perf_hooks"),{readFileSync}=require("node:fs");
const [root,mode,file]=process.argv.slice(1);const req=createRequire(root+"/package.json");
const start=performance.now();let e;
if(mode==="full")e=req("@dqbd/tiktoken").get_encoding("o200k_base");
else{const {Tiktoken}=req("@dqbd/tiktoken/lite"),r=req("@dqbd/tiktoken/encoders/o200k_base.json");e=new Tiktoken(r.bpe_ranks,r.special_tokens,r.pat_str);}
const init=performance.now()-start, raw=readFileSync(file,"utf8"), t=performance.now(), count=e.encode(raw,[],[]).length, encode=performance.now()-t;
e.free();process.stdout.write(JSON.stringify({initMs:init,encodeMs:encode,count,rss:process.memoryUsage().rss}));
`;
  for(const kind of ["full","lite"])for(let i=0;i<5;i++){
    const start=performance.now(),p=spawnSync(process.execPath,["-e",code,resolve(tokenRoot),kind,join(input,largest.name+".txt")],{encoding:"utf8",timeout:20000,maxBuffer:65536});
    assert.ifError(p.error);assert.equal(p.status,0,p.stderr);const r=JSON.parse(p.stdout);
    assert.equal(r.count,largest.tokens);cold.push({kind,wallMs:performance.now()-start,...r});
  }
  const report={schema:"hugr-lean/tokenizer-feasibility/1",version:pin.version,integrity:pin.integrity,
    encoding:"o200k_base",packageLicense:manifest.license,assets,assetBytes:assets.reduce((s,x)=>s+x.bytes,0),
    assetGzipBytes:assets.reduce((s,x)=>s+x.gzipBytes,0),fullInitMs,liteInitMs,tokenIdsEqual:true,samples,cold,
    modelRequests:0,productionDependency:false,licenseReview:"pending upstream source and WASM transitive notices"};
  writeFileSync(out,JSON.stringify(report,null,2)+"\n");
  console.log(JSON.stringify({assetBytes:report.assetBytes,assetGzipBytes:report.assetGzipBytes,fullInitMs,liteInitMs,cold,comparisons:samples.length,assets}));
}finally{full.free();lite.free();}
