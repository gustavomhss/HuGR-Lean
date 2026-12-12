// Disposable scheduling experiment: raw/3 batch four versus the same module at
// batch eight. Eight deliberately raises the operational resource ceiling; no
// production, migration, native or latency qualification follows from loading it.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {readFile} from "node:fs/promises";

const LOADER_SHA="46225d352e9d566d5f5ff4eb0f205b9315e408bc63ae99d7bafdb1b9dea048c3";
const BASELINE_SHA="b724420a1fad2097edb8b2b9da5c9a5d1a42c5ee5e0173e6bc7f3b16279d2d5d";
const FROM="const SCAN_CONCURRENCY = 4;",TO="const SCAN_CONCURRENCY = 8;";
const sha=bytes=>createHash("sha256").update(bytes).digest("hex");
const moduleURL=bytes=>"data:text/javascript;base64,"+Buffer.from(bytes).toString("base64");

export async function loadBatchEightStores(){
  const loaderURL=new URL("./w05-raw-unescaped-store.mjs",import.meta.url),loader=await readFile(loaderURL);
  assert.equal(sha(loader),LOADER_SHA,"FROZEN_STORE_LOADER_CHANGED");
  const {loadUnescapedStores}=await import(loaderURL.href),original=await loadUnescapedStores();
  const baseline=original.modules.candidate;
  assert.equal(sha(baseline),BASELINE_SHA,"FROZEN_BATCH_FOUR_MODULE_CHANGED");
  assert.equal(original.proof.generatedModuleSha256,BASELINE_SHA);
  assert.equal(baseline.split(FROM).length,2,"NONUNIQUE_BATCH_FOUR_CONSTANT");
  const candidate=baseline.replace(FROM,TO);
  assert.equal(candidate.split(TO).length,2,"NONUNIQUE_BATCH_EIGHT_CONSTANT");
  const normalized=candidate.replace(TO,FROM);
  assert.equal(normalized,baseline,"BATCH_NORMALIZATION_MISMATCH");
  const loaded=await import(moduleURL(candidate));
  const proof={schema:"hugr-lean/research/raw-unescaped-batch-eight/1",
    originalLoaderSha256:sha(loader),originalStoreProof:original.proof,
    baselineModuleSha256:sha(baseline),candidateModuleSha256:sha(candidate),
    baselineModuleBytes:Buffer.byteLength(baseline),candidateModuleBytes:Buffer.byteLength(candidate),
    normalizedBaselineSha256:sha(normalized),normalizationExact:true,
    substitutions:[{label:"fixed scan batch size only",from:FROM,to:TO,occurrences:1}],
    baselineConcurrency:4,candidateConcurrency:8,allOtherModuleBytesUnchanged:true,
    resourceContractChanged:true,productionSourceChanged:false,productionQualified:false,
    scope:"Eight instead of four overlapping record validations permits more descriptors, buffers and work before failure. All current bytes are still validated. No hard memory/time bound, production adoption, migration or native qualification."};
  return {baseline:original.candidate,candidate:loaded.RawStore,proof,modules:{baseline,candidate}};
}
