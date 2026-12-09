// Deterministic build-time bundling of the exact audited MIT-only JS closure.
// No npm runtime dependencies, no generated asset fetched at runtime.
import assert from "node:assert/strict";
import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import esbuild from "esbuild";

const root = fileURLToPath(new URL("../", import.meta.url));
const sha = b => createHash("sha256").update(b).digest("hex");
const inputs = [
  ["lean-tokenizer-entry.cjs","433d1e67dd8621668e2c85dc43d6eb5d3eefb3a3474a6e4708049ddd28669ed2"],
  ["node_modules/base64-js/index.js","829eadd8a1a441d25be0cb93b00e16a0d0c20fd294db95d8f2ed87e6954b7182"],
  ["node_modules/js-tiktoken/dist/lite.cjs","e055861839442275fc6934696b102b3a5a09c34b5199b4e8d5ea8f4d3587e327"],
  ["node_modules/js-tiktoken/dist/ranks/o200k_base.cjs","d2a4d9f263b2de045dcd98f347c50e38d71104141948918b6c30a92fb2411f42"],
];
const entry = 'const {Tiktoken}=require("js-tiktoken/lite");\nconst ranks=require("js-tiktoken/ranks/o200k_base");\nif(typeof ranks.pat_str!=="string"||typeof ranks.bpe_ranks!=="string")throw Error("rank module shape");\nexports.open=()=>new Tiktoken(ranks);\n';
const bundleSha256 = "e9e4dbd9f7c2a9c82cb1dc9369d319db3f96c28489337a0ea2c0c28979f2ccff";
const pins = [
  ["base64-js","1.5.1","sha512-AKpaYlHn8t4SVbOHCy+b5+KKgvR4vrsD8vbvrbiQJps7fKDTkjkDry6ji0rUJjC0kzbNePLwzxq8iypo41qeWA=="],
  ["js-tiktoken","1.0.21","sha512-biOj/6M5qdgx5TKjDnFT1ymSpM5tbd3ylwDtrQvFQSu0Z7bBYko2dF+W/aUkXUPuk6IVpRxk/3Q2sHOzGlS36g=="],
  ["esbuild","0.28.2","sha512-HKVLS8dvII+xoKW9kmqxbRKrnWEXfJJr/FZhhJmiqIB0e053QNYFqOBouTMO/k5sID4MvCiUCvv8b9M4h32wIA=="],
];

export async function stageStructuralTokenizer(outDir = join(root,"dist")) {
  const lock = JSON.parse(readFileSync(join(root,"package-lock.json"),"utf8"));
  for (const [name,version,integrity] of pins) {
    const pin = lock.packages["node_modules/"+name];
    assert.equal(pin.version,version);
    assert.equal(pin.integrity,integrity);
    assert.equal(pin.dev,true);
  }
  assert.equal(esbuild.version,"0.28.2");
  for (const [path,hash] of inputs) {
    const data = path === "lean-tokenizer-entry.cjs" ? Buffer.from(entry) : readFileSync(join(root,path));
    assert.equal(sha(data),hash,"tokenizer source identity: "+path);
  }
  const jsLicense = readFileSync(join(root,"licenses/TIKTOKEN-MIT.txt"));
  const base64License = readFileSync(join(root,"licenses/BASE64-JS-MIT.txt"));
  assert.equal(sha(jsLicense),"418cb499b436128d653d79941333a5437b7be2ea9213dcc2f04d15d5d2c51d86");
  assert.equal(sha(base64License),"5b37224c080cdcc97c871ada971c224e9926370fe74f11b539aa1cf9f3b1aca1");
  assert.deepEqual(base64License,readFileSync(join(root,"node_modules/base64-js/LICENSE")));
  const result = await esbuild.build({
    stdin:{contents:entry,resolveDir:root,sourcefile:"lean-tokenizer-entry.cjs",loader:"js"},
    absWorkingDir:root,bundle:true,platform:"node",format:"cjs",target:"node22",minify:true,
    legalComments:"inline",metafile:true,write:false,logLevel:"silent",charset:"utf8",
  });
  assert.equal(result.outputFiles.length,1);
  assert.deepEqual(Object.keys(result.metafile.inputs).sort(),inputs.map(([p])=>p).sort());
  assert.ok(Object.values(result.metafile.outputs).every(o=>o.imports.length===0));
  const bytes=Buffer.concat([Buffer.from("/*\n"),jsLicense,Buffer.from("\n"),base64License,Buffer.from("\n*/\n"),Buffer.from(result.outputFiles[0].contents)]);
  assert.equal(bytes.length,2334713);
  assert.equal(sha(bytes),bundleSha256,"tokenizer bundle differs from qualified bytes");
  const folder=join(outDir,"cli/structural-tokenizer-assets");
  mkdirSync(folder,{recursive:true});
  writeFileSync(join(folder,"tokenizer.cjs"),bytes,{flag:"wx"});
}
