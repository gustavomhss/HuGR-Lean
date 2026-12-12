// Disposable research classes only. Production src/raw/index.ts and its compiled
// module are never written. The candidate keeps .json names for this prototype;
// old readers cannot decode its raw/3 files. No migration or release is implied.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {readFile} from "node:fs/promises";

const SOURCE_SHA="fd91d1de941a69be23d563d4928a0a7b1e19c7375a3a6a87a1a2ee0573b8c7b4";
const COMPILED_SHA="dc9a7ee348ac96c7d7e8b748a5b622f5f507568840e55df082c5599659299b5b";
const CODEC_SHA="d081ac10472d900ea233a50f7b4200c46878841a2eca489d1f56a72e7de9c0c7";
const sha=bytes=>createHash("sha256").update(bytes).digest("hex");
const moduleURL=bytes=>"data:text/javascript;base64,"+Buffer.from(bytes).toString("base64");

const substitutions=[
  {label:"writer encoding only",
    from:"const record = JSON.stringify({ format: FORMAT, id, createdAt, expiresAt, text });",
    to:"const record = encodeUnescapedRecord({ id, createdAt, expiresAt, text });"},
  {label:"optional metadata-only reader argument",
    from:"    async read(root, id) {",
    to:"    async read(root, id, metadataOnly = false) {"},
  {label:"scan alone requests metadata",
    from:"                const record = await this.read(root, id);\n                if (record) {",
    to:"                const record = await this.read(root, id, true);\n                if (record) {"},
  {label:"decode current full bytes; preserve descriptor-size accounting",
    from:[
      '            const data = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(await handle.readFile()));',
      '            if (typeof data !== "object" || data === null || Array.isArray(data) || !("format" in data) || data.format !== FORMAT ||',
      '                !("id" in data) || data.id !== id || !("createdAt" in data) || typeof data.createdAt !== "number" ||',
      '                !Number.isSafeInteger(data.createdAt) || data.createdAt < 0 || !("expiresAt" in data) || typeof data.expiresAt !== "number" ||',
      '                !Number.isSafeInteger(data.expiresAt) || data.expiresAt <= data.createdAt || !("text" in data) || typeof data.text !== "string" ||',
      '                Object.keys(data).length !== 5) {',
      '                throw new Error("Invalid raw record");',
      '            }',
      '            return { id, createdAt: data.createdAt, expiresAt: data.expiresAt, bytes: stat.size, stat, text: data.text };'
    ].join("\n"),
    to:[
      '            const data = (metadataOnly ? scanUnescapedRecord : decodeUnescapedRecord)(await handle.readFile(), id);',
      '            return { id, createdAt: data.createdAt, expiresAt: data.expiresAt, bytes: stat.size, stat, ...(metadataOnly ? {} : { text: data.text }) };'
    ].join("\n")}
];

/** Both classes use the original constructor/options and all original I/O paths. */
export async function loadUnescapedStores(){
  const [source,compiled,codec]=await Promise.all([
    readFile(new URL("../../src/raw/index.ts",import.meta.url)),
    readFile(new URL("../../dist/raw/index.js",import.meta.url)),
    readFile(new URL("./w05-raw-unescaped-codec.mjs",import.meta.url))
  ]);
  assert.equal(sha(source),SOURCE_SHA,"ORIGINAL_RAW_SOURCE_CHANGED");
  assert.equal(sha(compiled),COMPILED_SHA,"ORIGINAL_COMPILED_RAW_CHANGED");
  assert.equal(sha(codec),CODEC_SHA,"RESEARCH_CODEC_CHANGED");
  const original=compiled.toString("utf8");let changed=original;
  for(const item of substitutions){
    assert.equal(changed.split(item.from).length,2,"NONUNIQUE_SUBSTITUTION: "+item.label);
    changed=changed.replace(item.from,item.to);
  }
  // Embed the exact pinned codec bytes, keeping generated-module hashes stable
  // across checkouts rather than depending on an absolute local import path.
  const codecImport='import {encodeUnescapedRecord,scanUnescapedRecord,decodeUnescapedRecord} from '+JSON.stringify(moduleURL(codec))+';\n';
  const generated=codecImport+changed;
  let normalized=generated.slice(codecImport.length);
  for(const item of [...substitutions].reverse()){
    assert.equal(normalized.split(item.to).length,2,"NONUNIQUE_NORMALIZATION: "+item.label);
    normalized=normalized.replace(item.to,item.from);
  }
  assert.equal(normalized,original,"ORIGINAL_NORMALIZATION_MISMATCH");
  const [baseline,candidate]=await Promise.all([import(moduleURL(compiled)),import(moduleURL(generated))]);
  const proof={schema:"hugr-lean/research/raw-unescaped-store/1",originalSourceSha256:sha(source),
    originalCompiledSha256:sha(compiled),codecSha256:sha(codec),generatedModuleSha256:sha(generated),
    originalCompiledBytes:compiled.length,generatedModuleBytes:Buffer.byteLength(generated),
    normalizedOriginalSha256:sha(normalized),normalizationExact:true,
    codecImport:{kind:"embedded-data-module",sha256:sha(codec),bytes:codec.length},
    substitutions:substitutions.map(item=>({...item,occurrences:1})),
    filesystemAndLifecycleSourceUnchanged:true,descriptorSizeAccountingUnchanged:true,
    productionSourceChanged:false,productionQualified:false,
    scope:"Disposable raw/3 encoding and scan decoder only; .json names retained. Legacy readers reject new frames. No migration, native qualification or complete crash qualification."};
  return {baseline:baseline.RawStore,candidate:candidate.RawStore,proof,
    modules:{baseline:original,candidate:generated}};
}
