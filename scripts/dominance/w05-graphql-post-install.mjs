// Disposable additive POST installation. The qualified numeric package is the
// common control in both lanes; pure parser, recovery composer and selector only.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {execFileSync} from "node:child_process";
import {readFileSync,writeFileSync,copyFileSync,readdirSync} from "node:fs";
import {join} from "node:path";
import {prepareNumericInstallations} from "./w05-graphql-numeric-install.mjs";

const sha=x=>createHash("sha256").update(x).digest("hex");
function inventory(root){
 const rows=new Map();function walk(dir,prefix=""){
  for(const entry of readdirSync(dir,{withFileTypes:true})){
   const path=prefix+entry.name,full=join(dir,entry.name);
   if(entry.isDirectory())walk(full,path+"/");else{assert.ok(entry.isFile(),"nonregular installed entry");rows.set(path,sha(readFileSync(full)));}
  }
 }walk(root);return rows;
}
const sorted=tree=>[...tree].sort(([a],[b])=>a<b?-1:a>b?1:0),digest=tree=>sha(JSON.stringify(sorted(tree)));
const changed=(a,b)=>[...new Set([...a.keys(),...b.keys()])].filter(path=>a.get(path)!==b.get(path)).sort();
function source(name){
 const path="scripts/dominance/"+name,bytes=readFileSync(path);
 assert.deepEqual(bytes,execFileSync("git",["show","HEAD:"+path],{timeout:30000}),"uncommitted POST source: "+path);
 return {path,bytes,sha256:sha(bytes)};
}
export function preparePostInstallations({packageBaseRepo,baselineRepo,fixtureRoot,numericNative,certificatePath}){
 const prior={basePackageSha:numericNative.basePackageSha,overlayProof:numericNative.overlayProof.baseStage.historicalGraphqlOverlayProof};
 const {baselineLane:baseline,candidateLane:candidate,proof:numericProof}=prepareNumericInstallations({packageBaseRepo,baselineRepo,fixtureRoot,prior,certificatePath});
 const priorNumeric=numericNative.overlayProof;
 assert.equal(numericProof.installedInventories.candidateDigest,priorNumeric.installedInventories.candidateDigest,"common numeric package differs from qualified artifact");
 // Give the baseline the same four explicit numeric overlays. Nothing else
 // changes: both lanes now start at the original qualified 405-file package.
 for(const item of numericProof.additionalCandidateOverlays)copyFileSync(join(candidate.pkg,item.path),join(baseline.pkg,item.path));
 const base=inventory(baseline.pkg);assert.deepEqual(sorted(base),sorted(inventory(candidate.pkg)));assert.equal(base.size,405);
 assert.equal(digest(base),priorNumeric.installedInventories.candidateDigest);
 const projection=source("w05-graphql-post-projection.mjs"),overlay=source("w05-graphql-post-overlay.mjs");
 assert.ok(!projection.bytes.toString("utf8").includes("../../dist/"));
 const paths={projection:"dist/profiles/w05-graphql-post-projection.mjs",overlay:"dist/cli/w05-graphql-post-overlay.mjs",selector:"dist/cli/curl-json.js"};
 const oldSelector=readFileSync(join(candidate.pkg,paths.selector),"utf8");
 const expected='import {curlJsonTerminalReport as originalReport} from "./curl-json-original.js";\nimport {withGraphqlTerminalReport} from "./w05-graphql-composition-overlay.mjs";\nexport function curlJsonTerminalReport(args){return withGraphqlTerminalReport(args,originalReport(args));}\n';
 assert.equal(oldSelector,expected);
 const newSelector='import {curlJsonTerminalReport as originalReport} from "./curl-json-original.js";\nimport {withGraphqlTerminalReport} from "./w05-graphql-composition-overlay.mjs";\nimport {withGraphqlPostTerminalReport} from "./w05-graphql-post-overlay.mjs";\nexport function curlJsonTerminalReport(args){return withGraphqlPostTerminalReport(args,withGraphqlTerminalReport(args,originalReport(args)));}\n';
 writeFileSync(join(candidate.pkg,paths.projection),projection.bytes);writeFileSync(join(candidate.pkg,paths.overlay),overlay.bytes);
 writeFileSync(join(candidate.pkg,paths.selector),newSelector);
 const final=inventory(candidate.pkg),delta=Object.values(paths).sort();assert.deepEqual(changed(base,final),delta);assert.equal(final.size,407);
 const raw="dist/raw/index.js",numeric="dist/profiles/w05-graphql-numeric-projection.mjs",pinned="dist/profiles/w05-graphql-pinned-contract.mjs";
 for(const path of [raw,numeric,pinned,"dist/cli/w05-graphql-composition-overlay.mjs"])assert.equal(final.get(path),base.get(path));
 const proof={candidateCommit:process.env.GITHUB_SHA,basePackageSha:numericProof.basePackageSha,numericInputCandidate:numericNative.candidate,
  scope:"Both lanes retain the qualified numeric 405-file package. Candidate adds the pure POST parser/projection and verified recovery composer, and changes only selector composition.",
  numericBaseInstallationProof:numericProof,commonNumericDigest:digest(base),
  additionalCandidateOverlays:delta.map(path=>({path,baselineSha256:base.get(path)??null,candidateSha256:final.get(path)})),
  sourceHashes:{projectionSha256:projection.sha256,overlaySha256:overlay.sha256},
  selectorProof:{path:paths.selector,baselineSha256:sha(oldSelector),candidateSha256:sha(newSelector),legacyCompositionUnchanged:true},
  installedInventories:{baselineDigest:digest(base),candidateDigest:digest(final),baselineCount:base.size,candidateCount:final.size,changed:delta},
  installedRawSha256:base.get(raw),installedNumericProjectionSha256:base.get(numeric),installedOldPinnedModuleSha256:base.get(pinned),
  rawStoreUnchanged:true,numericProjectionUnchanged:true,oldPinnedModuleUnchanged:true,productionInstalled:false,newReleaseTarballQualified:false};
 return {baselineLane:baseline,candidateLane:candidate,proof};
}
export function assertPostInstallations(baseline,candidate,proof){
 const a=inventory(baseline.pkg),b=inventory(candidate.pkg);
 assert.equal(a.size,proof.installedInventories.baselineCount);assert.equal(b.size,proof.installedInventories.candidateCount);
 assert.equal(digest(a),proof.installedInventories.baselineDigest);assert.equal(digest(b),proof.installedInventories.candidateDigest);
 assert.deepEqual(changed(a,b),proof.installedInventories.changed);
 return {baselineDigest:digest(a),candidateDigest:digest(b),unchanged:true};
}
