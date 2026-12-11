// Disposable numeric-default qualification. The historical package and nine-file
// GraphQL stage remain pinned; both lanes use the frozen verified RawStore.
// Only three additive numeric modules and one projection import differ finally.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {execFileSync} from "node:child_process";
import {readFileSync,writeFileSync,copyFileSync,mkdirSync,readdirSync} from "node:fs";
import {join,resolve} from "node:path";
import {createCompositionInstallations} from "./w05-graphql-composition-install.mjs";

const PACKAGE_BASE="ff7cb68c7c93f34333799517f0421d96b6913ece";
const BASELINE="2a0d1b6648cd1f349827177f2febccacbfe6e104";
const RAW_BASE="50e60283fd67e87409c3ceec1a840f6e883bfd9f2b9d5148d9498d8b36841d4f";
const RAW_CONTROL="dc9a7ee348ac96c7d7e8b748a5b622f5f507568840e55df082c5599659299b5b";
const HISTORICAL_OVERLAY="45dd17847f761f982d7c626cad2de86e3bb4bc579a5e74dbffc148cc6e6a38af";
const VERIFIED_OVERLAY="48b32b3381ac448864287574170f084d4e4b2ba68f949d604724396714fd581c";
const RAW_PATH="dist/raw/index.js",DECLARATION_PATH="dist/raw/index.d.ts",OVERLAY_PATH="dist/cli/w05-graphql-composition-overlay.mjs";
const SOURCE_OVERLAY="scripts/dominance/w05-graphql-verified-overlay.mjs";
const NUMERIC=["w05-graphql-numeric-defaults.mjs","w05-graphql-numeric-guard.mjs","w05-graphql-numeric-projection.mjs"];
const sha=x=>createHash("sha256").update(x).digest("hex");
const git=(repo,args)=>execFileSync("git",["-C",repo,...args],{encoding:"utf8",timeout:30000}).trim();
function inventory(root){
 const result=new Map();
 function visit(path,prefix=""){
  for(const entry of readdirSync(path,{withFileTypes:true})){
   const key=prefix+entry.name,full=join(path,entry.name);
   if(entry.isDirectory())visit(full,key+"/");
   else{assert.ok(entry.isFile(),"nonregular package/build entry "+key);result.set(key,sha(readFileSync(full)));}
  }
 }
 visit(root);return result;
}
const sorted=map=>[...map].sort(([a],[b])=>a<b?-1:a>b?1:0);
const treeSha=map=>sha(JSON.stringify(sorted(map)));
const difference=(a,b)=>[...new Set([...a.keys(),...b.keys()])].filter(key=>a.get(key)!==b.get(key)).sort();
function checkedSource(repo,path){
 assert.equal(git(repo,["hash-object",path]),git(repo,["rev-parse","HEAD:"+path]),"working source differs from its commit: "+path);
 return readFileSync(join(repo,path));
}

export function prepareNumericInstallations({packageBaseRepo,baselineRepo,fixtureRoot,prior,certificatePath}){
 const currentRepo=process.cwd(),packageBase=resolve(packageBaseRepo),baseline=resolve(baselineRepo),root=resolve(fixtureRoot);
 assert.equal(new Set([currentRepo,packageBase,baseline]).size,3);
 assert.equal(git(packageBase,["rev-parse","HEAD"]),PACKAGE_BASE);assert.equal(git(baseline,["rev-parse","HEAD"]),BASELINE);
 assert.match(process.env.GITHUB_SHA??"",/^[a-f0-9]{40}$/u);assert.equal(git(currentRepo,["rev-parse","HEAD"]),process.env.GITHUB_SHA);
 const rawSources={packageBase:checkedSource(packageBase,"src/raw/index.ts"),baseline:checkedSource(baseline,"src/raw/index.ts"),candidate:checkedSource(currentRepo,"src/raw/index.ts")};
 assert.deepEqual(rawSources.candidate,rawSources.baseline,"numeric qualification must retain the frozen verified RawStore source");
 const historical=checkedSource(baseline,"scripts/dominance/w05-graphql-composition-overlay.mjs");
 const control=checkedSource(baseline,SOURCE_OVERLAY),candidate=checkedSource(currentRepo,SOURCE_OVERLAY);
 assert.equal(sha(historical),HISTORICAL_OVERLAY);assert.equal(sha(control),VERIFIED_OVERLAY);assert.deepEqual(candidate,control);
 const oldImport='import {verifiedPinnedCompactProjection as verifiedProjection} from "../profiles/w05-graphql-pinned-contract.mjs";';
 const newImport='import {verifiedNumericCompactProjection as verifiedProjection} from "../profiles/w05-graphql-numeric-projection.mjs";';
 assert.equal(candidate.toString("utf8").split(oldImport).length,2);
 const installedOverlay=candidate.toString("utf8").replace(oldImport,newImport);
 assert.equal(installedOverlay.replace(newImport,oldImport),candidate.toString("utf8"));
 const numeric=NUMERIC.map(name=>{
  const sourcePath="scripts/dominance/"+name,bytes=checkedSource(currentRepo,sourcePath),source=bytes.toString("utf8");
  assert.ok(Buffer.from(source).equals(bytes));assert.ok(!source.includes("../../dist/"),"numeric module unexpectedly needs relocation");
  return {name,sourcePath,installedPath:"dist/profiles/"+name,bytes,sha256:sha(bytes)};
 });
 const built={packageBase:inventory(join(packageBase,"dist")),baseline:inventory(join(baseline,"dist")),candidate:inventory(join(currentRepo,"dist"))};
 assert.deepEqual(difference(built.packageBase,built.baseline),["raw/index.d.ts","raw/index.js"]);
 assert.deepEqual(sorted(built.candidate),sorted(built.baseline),"numeric modules must not change the compiled product");
 assert.equal(built.packageBase.get("raw/index.js"),RAW_BASE);assert.equal(built.baseline.get("raw/index.js"),RAW_CONTROL);
 mkdirSync(root,{recursive:true});const lanes={};let common,baseStageTree;
 try{
  process.chdir(packageBase);
  for(const label of ["baseline","candidate"]){
   const laneRoot=join(root,label);mkdirSync(laneRoot);const work=join(laneRoot,"work");mkdirSync(work);
   const installed=createCompositionInstallations(laneRoot,work,resolve(certificatePath));
   assert.equal(installed.basePackageSha,prior.basePackageSha);assert.deepEqual(installed.overlayProof,prior.overlayProof);
   common??={packageSha256:installed.basePackageSha,historicalGraphqlOverlayProof:installed.overlayProof};
   lanes[label]={...installed.candidate,label,work};
   const tree=inventory(lanes[label].pkg);if(baseStageTree)assert.deepEqual(sorted(tree),sorted(baseStageTree));else baseStageTree=tree;
  }
 }finally{process.chdir(currentRepo);}
 assert.equal(baseStageTree.get(RAW_PATH),RAW_BASE);assert.equal(baseStageTree.get(OVERLAY_PATH),HISTORICAL_OVERLAY);
 for(const lane of Object.values(lanes)){
  for(const path of [RAW_PATH,DECLARATION_PATH])copyFileSync(join(baseline,path),join(lane.pkg,path));
  copyFileSync(join(baseline,SOURCE_OVERLAY),join(lane.pkg,OVERLAY_PATH));
 }
 const controlChanges=[OVERLAY_PATH,DECLARATION_PATH,RAW_PATH].sort(),baselineTree=inventory(lanes.baseline.pkg);
 assert.deepEqual(difference(baseStageTree,baselineTree),controlChanges);assert.deepEqual(sorted(inventory(lanes.candidate.pkg)),sorted(baselineTree));
 for(const item of numeric)writeFileSync(join(lanes.candidate.pkg,item.installedPath),item.bytes);
 writeFileSync(join(lanes.candidate.pkg,OVERLAY_PATH),installedOverlay);
 const candidateTree=inventory(lanes.candidate.pkg),changed=[OVERLAY_PATH,...numeric.map(x=>x.installedPath)].sort();
 assert.deepEqual(difference(baselineTree,candidateTree),changed);assert.equal(changed.length,4);
 for(const tree of [baselineTree,candidateTree]){
  assert.equal(tree.get(RAW_PATH),RAW_CONTROL);assert.equal(tree.get(DECLARATION_PATH),built.baseline.get("raw/index.d.ts"));
  for(const item of prior.overlayProof.installedOverlayHashes){
   if(item.path!==OVERLAY_PATH)assert.equal(tree.get(item.path),item.sha256,"historical module changed");
  }
 }
 assert.equal(baselineTree.get(OVERLAY_PATH),VERIFIED_OVERLAY);assert.equal(candidateTree.get(OVERLAY_PATH),sha(installedOverlay));
 const proof={basePackageSha:common.packageSha256,packageBaseCommit:PACKAGE_BASE,baselineCommit:BASELINE,candidateCommit:process.env.GITHUB_SHA,
  scope:"Same frozen package, historical nine-file GraphQL stage, and verified RawStore in both lanes; candidate adds three numeric modules and changes one installed projection import.",
  baseStage:{...common,installedInventoryDigest:treeSha(baseStageTree),installedFileCount:baseStageTree.size},
  sharedControlOverlays:controlChanges.map(path=>({path,baseSha256:baseStageTree.get(path),controlSha256:baselineTree.get(path)})),
  additionalCandidateOverlays:changed.map(path=>({path,baselineSha256:baselineTree.get(path)??null,candidateSha256:candidateTree.get(path)})),
  sourceHashes:{packageBaseRawSha256:sha(rawSources.packageBase),baselineRawSha256:sha(rawSources.baseline),candidateRawSha256:sha(rawSources.candidate),
   historicalRecoveryOverlaySha256:sha(historical),baselineRecoveryOverlaySha256:sha(control),candidateRecoveryOverlaySha256:sha(candidate)},
  numericModules:numeric.map(({bytes,...item})=>item),
  recoveryImportProof:{sourcePath:SOURCE_OVERLAY,installedPath:OVERLAY_PATH,sourceSha256:sha(candidate),installedSha256:sha(installedOverlay),oldImport,newImport,projectionImportOnly:true},
  buildInventories:{packageBaseDigest:treeSha(built.packageBase),baselineDigest:treeSha(built.baseline),candidateDigest:treeSha(built.candidate),
   baseToBaselineChanged:["raw/index.d.ts","raw/index.js"],changed:[],count:built.baseline.size},
  installedInventories:{baseStageDigest:treeSha(baseStageTree),baselineDigest:treeSha(baselineTree),candidateDigest:treeSha(candidateTree),
   baseToBaselineChanged:controlChanges,changed,baselineCount:baselineTree.size,candidateCount:candidateTree.size},
  installedRawSha256:RAW_CONTROL,oldPinnedModuleSha256:baselineTree.get("dist/profiles/w05-graphql-pinned-contract.mjs"),
  rawStoreUnchanged:true,oldPinnedModuleUnchanged:true,productionInstalled:false,newReleaseTarballQualified:false};
 return {baselineLane:lanes.baseline,candidateLane:lanes.candidate,proof};
}

export function assertNumericInstallations(baseline,candidate,proof){
 const a=inventory(baseline.pkg),b=inventory(candidate.pkg);
 assert.equal(a.size,proof.installedInventories.baselineCount);assert.equal(b.size,proof.installedInventories.candidateCount);
 assert.equal(treeSha(a),proof.installedInventories.baselineDigest);assert.equal(treeSha(b),proof.installedInventories.candidateDigest);
 assert.deepEqual(difference(a,b),proof.installedInventories.changed);
 return {baselineDigest:treeSha(a),candidateDigest:treeSha(b),unchanged:true};
}
