// Read-only, hash-bound input and immutable numeric/source audit for POST study.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {execFileSync} from "node:child_process";
import {readFileSync} from "node:fs";
import {join,resolve} from "node:path";
import {isFrozenQuery} from "./w05-graphql-inverse.mjs";
import {verifiedNumericCompactProjection} from "./w05-graphql-numeric-projection.mjs";

const NUMERIC="18420f6eef7b05e0e2dcedb413d806ea015ff90e";
const PINS={
 "semantic/report.json":"180ca4d001342217d2aca8e185af6d0df9bab5e2a8f363013004273a4237bb7e",
 "semantic/manifest.json":"bbe15b563e9fd099940e669427a347e488fc5727509236f50e9a9149d7d50a3e",
 "native/report.json":"9af72a35f13cdad4cc7e985051f1b08ba98c48d6f7b7ee6d9891f054e80235f3",
 "qualification.json":"949a25b796b7f4b373a93b2c662a14ae3b7fa8961536926c4a3d54a03b485356"
};
const FROZEN=["inverse","direct-render","compact-render","pinned-contract","admission-study","admission-defaults","admission-guard",
 "validity-fixtures","numeric-defaults","numeric-guard","numeric-projection","numeric-controls","verified-overlay","numeric-install"];
const sha=x=>createHash("sha256").update(x).digest("hex");
const exact=path=>{const b=readFileSync(path),s=new TextDecoder("utf-8",{fatal:true,ignoreBOM:true}).decode(b);assert.ok(Buffer.from(s).equals(b));return s;};
export function loadPostInput(artifactRoot){
 const root=resolve(artifactRoot),reports={};
 for(const [path,digest] of Object.entries(PINS)){
  const bytes=readFileSync(join(root,path));assert.equal(sha(bytes),digest,path);
  const report=JSON.parse(bytes);assert.equal(report.candidate,NUMERIC);reports[path]=report;
 }
 const semantic=reports["semantic/report.json"],manifest=reports["semantic/manifest.json"],native=reports["native/report.json"],qualification=reports["qualification.json"];
 assert.deepEqual(semantic.errors,[]);assert.deepEqual(native.errors,[]);assert.deepEqual(semantic.archive,manifest.cases);
 assert.equal(qualification.disposition,"NUMERIC_COVERAGE_GATES_PASS_OVERALL_HOLD");
 assert.equal(semantic.disposition,"NUMERIC_SEMANTIC_AND_FACT_RECONSTRUCTION_PASS");
 assert.equal(sha(manifest.query),manifest.querySha256);assert.ok(isFrozenQuery(manifest.query));
 const sourceHashes={};
 for(const stem of FROZEN){
  const path="scripts/dominance/w05-graphql-"+stem+".mjs",working=readFileSync(path);
  const committed=execFileSync("git",["show",NUMERIC+":"+path],{timeout:30000});
  assert.deepEqual(working,committed,"frozen numeric/proof source changed: "+path);sourceHashes[path]=sha(working);
 }
 const cases=manifest.cases.map((c,index)=>{
  assert.equal(c.index,index);assert.equal(c.identity,c.corpus+"/"+c.id);assert.match(c.identity,/^[a-z0-9-]+\/[a-z0-9-]+$/u);
  assert.equal(c.sourcePath,"sources/"+index+".bin");assert.equal(c.bodyPath,c.accepted?"bodies/"+index+".txt":null);
  const source=exact(join(root,"semantic",c.sourcePath)),bytes=Buffer.from(source);assert.equal(sha(bytes),c.sourceSha);assert.equal(bytes.length,c.sourceBytes);
  const body=c.bodyPath===null?undefined:exact(join(root,"semantic",c.bodyPath));assert.equal(body===undefined?null:sha(body),c.bodySha);
  let refusal=null;assert.equal(verifiedNumericCompactProjection(source,manifest.query,r=>{refusal=r;}),body);assert.equal(refusal,c.refusal);
  assert.equal(c.accepted,c.eligible);return {...c,native:source,bytes,body};
 });
 assert.equal(cases.length,38);assert.equal(new Set(cases.map(c=>c.identity)).size,38);assert.equal(cases.filter(c=>c.accepted).length,24);
 const source=exact(new URL("./w05-graphql-verified-overlay.mjs",import.meta.url)),post=exact(new URL("./w05-graphql-post-overlay.mjs",import.meta.url));
 const block=s=>s.slice(s.indexOf("async reduce(source){"),s.lastIndexOf("}};"));
 assert.ok(block(source).startsWith("async reduce(source){"));assert.equal(block(post),block(source),"verified recovery block changed");
 const inputEvidence={candidate:NUMERIC,run:48889639767,reportHashes:PINS,querySha256:manifest.querySha256,sourceHashes,
  cases:cases.length,admitted:24,priorControls:178,historicalControlsRerun:false,recoveryBlockSha256:sha(block(source)),recoveryBlockUnchanged:true};
 return {manifest,semantic,native,qualification,cases,inputEvidence};
}
