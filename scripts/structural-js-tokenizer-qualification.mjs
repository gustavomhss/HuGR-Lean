// A release-feasible pure-JS candidate. No WASM in the candidate bundle.
// Reuse the exact locked bundler; retain the complete source/package inventory.
// No production route changes or external model calls.
import assert from "node:assert/strict";
import { readFileSync, writeFileSync, mkdirSync, statSync } from "node:fs";
import { join, resolve, relative } from "node:path";
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import { gzipSync } from "node:zlib";
import { performance } from "node:perf_hooks";
import { Worker, isMainThread, parentPort, workerData } from "node:worker_threads";
import { pathToFileURL } from "node:url";

const sha = b => createHash("sha256").update(b).digest("hex");
const write = (p,x) => writeFileSync(p,JSON.stringify(x,null,2)+"\n");
if (!isMainThread) {
  const start=performance.now();
  try {
    const req=createRequire(workerData.bundle);
    const {open}=req(workerData.bundle);
    const counter=open(), initMs=performance.now()-start;
    if(workerData.mode==="repeat"){
      const ids=counter.encode(workerData.raw,[],[]);
      parentPort.postMessage({initMs,ids,elapsedMs:performance.now()-start});
    }else{
      const {selectStructuralDocument}=await import(pathToFileURL(workerData.document).href);
      const result=selectStructuralDocument(workerData.observation,s=>counter.encode(s,[],[]).length);
      parentPort.postMessage({initMs,text:result?.text,elapsedMs:performance.now()-start,rss:process.memoryUsage().rss});
    }
  } catch (e) {parentPort.postMessage({error:e?.name??"Error"});}
} else {
  const [depRoot, evidence, dist, out] = process.argv.slice(2).map(x=>resolve(x));
  assert.ok(depRoot&&evidence&&dist&&out);
  mkdirSync(out);
  const lock=JSON.parse(readFileSync(join(depRoot,"package-lock.json"),"utf8"));
  const pins=[
    ["js-tiktoken","1.0.21","sha512-biOj/6M5qdgx5TKjDnFT1ymSpM5tbd3ylwDtrQvFQSu0Z7bBYko2dF+W/aUkXUPuk6IVpRxk/3Q2sHOzGlS36g=="],
    ["base64-js","1.5.1",null],
    ["@dqbd/tiktoken","1.0.22","sha512-RYhO8xeHkMNX5Ixqf4M1Ve3siCYJY/dI0yLnlX4M4oIEDOvjMIQ+E+3OUpAaZcWTaMtQJzGcDAghYfllpx3i/w=="]
  ];
  const req=createRequire(join(depRoot,"package.json"));
  for(const [name,version,integrity] of pins){
    const p=lock.packages["node_modules/"+name];
    assert.equal(p.version,version); if(integrity)assert.equal(p.integrity,integrity);
    assert.equal(p.license,"MIT");
  }
  assert.deepEqual(Object.keys(lock.packages).sort(),["","node_modules/@dqbd/tiktoken","node_modules/base64-js","node_modules/js-tiktoken"]);
  const b64License=readFileSync(join(depRoot,"node_modules/base64-js/LICENSE"));
  assert.deepEqual(b64License,readFileSync("docs/showcase/base64-js-license.txt"));
  const jsLicense=readFileSync("docs/showcase/tiktoken-license.txt");
  const esbuildReq=createRequire(join(process.cwd(),"package.json"));
  const esbuild=esbuildReq("esbuild");
  assert.equal(esbuild.version,"0.28.2");
  const entry=join(depRoot,"lean-tokenizer-entry.cjs");
  writeFileSync(entry,'const {Tiktoken}=require("js-tiktoken/lite");\nconst ranks=require("js-tiktoken/ranks/o200k_base");\nif(typeof ranks.pat_str!=="string"||typeof ranks.bpe_ranks!=="string")throw Error("rank module shape");\nexports.open=()=>new Tiktoken(ranks);\n');
  const opts={entryPoints:[entry],absWorkingDir:depRoot,bundle:true,platform:"node",format:"cjs",target:"node22",minify:true,
    legalComments:"inline",metafile:true,write:false,logLevel:"silent",charset:"utf8"};
  const first=await esbuild.build(opts),second=await esbuild.build(opts);
  assert.equal(first.outputFiles.length,1);assert.deepEqual(first.outputFiles[0].contents,second.outputFiles[0].contents);
  const inputs=Object.keys(first.metafile.inputs).sort();
  assert.ok(inputs.every(p=>p==="lean-tokenizer-entry.cjs"||p.startsWith("node_modules/js-tiktoken/")||p.startsWith("node_modules/base64-js/")),inputs);
  assert.ok(inputs.some(p=>p.startsWith("node_modules/js-tiktoken/")));
  assert.ok(inputs.some(p=>p.startsWith("node_modules/base64-js/")));
  assert.ok(Object.values(first.metafile.outputs).every(o=>o.imports.length===0),"not a self-contained bundle");
  const license=Buffer.concat([Buffer.from("/*\n"),jsLicense,Buffer.from("\n"),b64License,Buffer.from("\n*/\n")]);
  const bytes=Buffer.concat([license,Buffer.from(first.outputFiles[0].contents)]);
  const bundle=join(out,"tokenizer.cjs");
  writeFileSync(bundle,bytes);
  assert.equal(sha(readFileSync(bundle)),sha(bytes));
  const {open}=createRequire(bundle)(bundle);
  const start=performance.now(), js=open(), initMs=performance.now()-start;
  const wasm=req("@dqbd/tiktoken").get_encoding("o200k_base");
  const docker=join(evidence,"structural-docker-scale"),turbo=join(evidence,"structural-turbo-scale"),frozen=join(evidence,"admission-evidence");
  const dr=JSON.parse(readFileSync(join(docker,"receipt.json"),"utf8"));
  const tr=JSON.parse(readFileSync(join(turbo,"receipt.json"),"utf8"));
  const fr=JSON.parse(readFileSync(join(frozen,"document-receipt.json"),"utf8"));
  const cases=[];
  function add(name,command,raw,view){
    cases.push({name,command,raw:raw.toString("utf8"),view:view.toString("utf8")});
  }
  for(const r of dr.rows.filter(x=>x.structuralAdmitted)){
    const raw=readFileSync(join(docker,r.nativeFile)),view=readFileSync(join(docker,r.visibleFile));
    assert.equal(sha(raw),r.nativeStdoutSHA256);assert.equal(sha(view),r.visibleSHA256);
    add(r.name,Array.isArray(r.command)?r.command.join(" "):r.command,raw,view);
  }
  const t=tr.rows.find(x=>x.name==="turbo-real-default");
  const raw=readFileSync(join(turbo,t.name+".native")),view=readFileSync(join(turbo,t.name+".visible"));
  assert.equal(sha(raw),t.nativeSha256);assert.equal(sha(view),t.visibleSha256);
  add(t.name,t.command,raw,view);
  assert.equal(cases.length,6);
  const {corpus}=await import("./showcase-structural-corpus.mjs");
  const original=new Map(corpus(process.cwd()).map(x=>[x.name,x]));
  for(const r of fr.rows.filter(x=>x.admitted)){
    const c=original.get(r.name.replace(/-valid-duration$/,""));
    assert.ok(c,r.name);
    const raw=readFileSync(join(frozen,r.name+".native.txt")),view=readFileSync(join(frozen,r.name+".document.txt"));
    assert.equal(sha(raw),r.nativeSha256);assert.equal(sha(view),r.documentSha256);
    add(r.name,c.command,raw,view);
  }
  assert.equal(cases.length,12);
  const counts=[];
  for(const c of cases)for(const [kind,s] of [["raw",c.raw],["view",c.view]]){
    const a=Array.from(wasm.encode(s,[],[])),t=performance.now(),b=js.encode(s,[],[]);
    assert.deepEqual(b,a,c.name+" "+kind);
    counts.push({name:c.name,kind,tokens:a.length,ms:performance.now()-t});
  }
  for(const s of ["","café 🧪 漢字 \r\n\t <|endoftext|>"]){
    assert.deepEqual(js.encode(s,[],[]),Array.from(wasm.encode(s,[],[])));
  }
  const document=join(dist,"profiles/structural/document.js");
  const budget=1500;
  function cold(data,ms=budget){
    return new Promise(resolve=>{
      const start=performance.now(),worker=new Worker(new URL(import.meta.url),{workerData:{bundle,document,...data},
        execArgv:[],resourceLimits:{maxOldGenerationSizeMb:128}});
      let done=false;
      const finish=result=>{
        if(done)return;done=true;clearTimeout(timer);
        worker.unref();void worker.terminate().catch(()=>{});
        resolve({...result,wallMs:performance.now()-start});
      };
      const timer=setTimeout(()=>finish({timeout:true}),ms);
      worker.once("message",finish);
      worker.on("error",e=>finish({error:e.name}));
      worker.once("exit",code=>finish({exit:code}));
    });
  }
  const trials=[];
  for(const c of cases){
    assert.equal(typeof c.command,"string");
    const observation={source:"shell",command:c.command,output:c.raw,completeness:"complete",presentation:"unknown",termination:{kind:"exited",code:0}};
    const result=await cold({mode:"view",observation});
    trials.push({name:c.name,exact:result.text===c.view,wallMs:result.wallMs,initMs:result.initMs??null,
      elapsedMs:result.elapsedMs??null,rss:result.rss??null,timeout:!!result.timeout,error:result.error??null});
  }
  const repeated=await cold({mode:"repeat",raw:"x".repeat(4096)});
  const repeatedExact=repeated.ids===undefined?null:JSON.stringify(repeated.ids)===JSON.stringify(Array.from(wasm.encode("x".repeat(4096),[],[])));
  assert.ok(repeatedExact===true||repeated.timeout||repeated.error,"unexpected repeat result");
  wasm.free();
  const summary={schema:"hugr-lean/js-tokenizer-bundle-candidate/1",bundleSha256:sha(bytes),bytes:bytes.length,
    gzipBytes:gzipSync(bytes,{level:9}).length,inputs:inputs.map(p=>({path:p,sha256:sha(readFileSync(join(depRoot,p)))})),
    pins:pins.map(([name])=>({name,version:lock.packages["node_modules/"+name].version,integrity:lock.packages["node_modules/"+name].integrity})),
    bundler:{version:esbuild.version,integrity:JSON.parse(readFileSync("package-lock.json","utf8")).packages["node_modules/esbuild"].integrity},
    licenseHashes:{tiktoken:sha(jsLicense),base64:sha(b64License)},identicalBundleTwice:true,noExternalImports:true,wasmInBundle:false,
    equalTokenIds:true,initMs,counts,trials,repeated:{exact:repeatedExact,timeout:!!repeated.timeout,wallMs:repeated.wallMs,error:repeated.error??null},
    allCasesWithinExistingBudget:trials.every(t=>t.exact&&t.wallMs<=budget),productionActivation:false,externalModelRequests:0};
  write(join(out,"receipt.json"),summary);
  console.log(JSON.stringify(summary));
  // Retain a negative feasibility result rather than silently increase the budget.
  assert.equal(summary.allCasesWithinExistingBudget,true,"JS bundle cannot reproduce all twelve cases under current worker limits");
}
