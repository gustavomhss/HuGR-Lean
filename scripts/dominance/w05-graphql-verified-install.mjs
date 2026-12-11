// Sized-read comparison: both lanes use the frozen verified-publication
// installation. Only the candidate's compiled RawStore reader differs.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {execFileSync} from "node:child_process";
import {readFileSync,copyFileSync,mkdirSync,readdirSync} from "node:fs";
import {join,resolve} from "node:path";
import {createCompositionInstallations} from "./w05-graphql-composition-install.mjs";
import {verifyPairedWorkerSource} from "./w05-graphql-scan-install.mjs";

const PACKAGE_BASE="ff7cb68c7c93f34333799517f0421d96b6913ece";
const BASELINE="2a0d1b6648cd1f349827177f2febccacbfe6e104";
const RAW_BASE="50e60283fd67e87409c3ceec1a840f6e883bfd9f2b9d5148d9498d8b36841d4f";
const RAW_CONTROL="dc9a7ee348ac96c7d7e8b748a5b622f5f507568840e55df082c5599659299b5b";
const HISTORICAL_OVERLAY="45dd17847f761f982d7c626cad2de86e3bb4bc579a5e74dbffc148cc6e6a38af";
const VERIFIED_OVERLAY="48b32b3381ac448864287574170f084d4e4b2ba68f949d604724396714fd581c";
const RAW_PATH="dist/raw/index.js",DECLARATION_PATH="dist/raw/index.d.ts",OVERLAY_PATH="dist/cli/w05-graphql-composition-overlay.mjs";
const SOURCE_OVERLAY="scripts/dominance/w05-graphql-verified-overlay.mjs";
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
 assert.equal(git(repo,["hash-object",path]),git(repo,["rev-parse","HEAD:"+path]),"working source differs from its commit");
 return readFileSync(join(repo,path));
}

export function verifyVerifiedOverlaySource(){
 const original=readFileSync(new URL("./w05-graphql-composition-overlay.mjs",import.meta.url),"utf8");
 const candidate=readFileSync(new URL("./w05-graphql-verified-overlay.mjs",import.meta.url),"utf8");
 assert.equal(sha(original),HISTORICAL_OVERLAY);
 const oldBlock='   const id=await store.put(source);\n   if(!/^[a-f0-9]{32}$/u.test(id))return;\n   const restored=await store.get(id);\n   if(restored===undefined||!Buffer.from(restored,"utf8").equals(bytes))return;\n';
 const newBlock='   const id=await store.putVerified(source);\n   if(!/^[a-f0-9]{32}$/u.test(id))return;\n';
 function splitHeader(source){
  const at=source.indexOf('import {createHash} from "node:crypto";\n');assert.ok(at>0);
  const header=source.slice(0,at);assert.match(header,/^(?:\/\/[^\r\n\u2028\u2029]*\n)+$/u);
  return {header,body:source.slice(at)};
 }
 const a=splitHeader(original),b=splitHeader(candidate);
 assert.equal(a.body.split(oldBlock).length,2);assert.equal(b.body.split(newBlock).length,2);
 assert.equal(b.body.replace(newBlock,oldBlock),a.body,"change outside verified publication block and comment header");
 return {historicalSourceSha256:sha(original),candidateSourceSha256:sha(candidate),
  historicalHeaderSha256:sha(a.header),candidateHeaderSha256:sha(b.header),normalizedBodyMatchesHistorical:true,
  recoveryCallChangeOnly:true,sourcePath:SOURCE_OVERLAY,installedPath:OVERLAY_PATH};
}

// Optional certificatePath lets the same prepared lanes serve foreground and
// lifecycle controls; it does not affect module bytes or measurement defaults.
export function prepareVerifiedInstallations({packageBaseRepo,baselineRepo,fixtureRoot,prior,certificatePath}){
 const currentRepo=process.cwd(),packageBase=resolve(packageBaseRepo),baseline=resolve(baselineRepo),root=resolve(fixtureRoot);
 const certificate=certificatePath?resolve(certificatePath):null;
 assert.equal(new Set([currentRepo,packageBase,baseline]).size,3);
 assert.equal(git(packageBase,["rev-parse","HEAD"]),PACKAGE_BASE);assert.equal(git(baseline,["rev-parse","HEAD"]),BASELINE);
 assert.equal(git(currentRepo,["rev-parse","HEAD"]),process.env.GITHUB_SHA);
 const sourcePath="src/raw/index.ts",sources={packageBase:checkedSource(packageBase,sourcePath),baseline:checkedSource(baseline,sourcePath),candidate:checkedSource(currentRepo,sourcePath)};
 const historicalSource=checkedSource(baseline,"scripts/dominance/w05-graphql-composition-overlay.mjs");
 const controlOverlay=checkedSource(baseline,SOURCE_OVERLAY),candidateOverlay=checkedSource(currentRepo,SOURCE_OVERLAY);
 assert.equal(sha(historicalSource),HISTORICAL_OVERLAY);assert.notEqual(sha(sources.baseline),sha(sources.candidate));
 assert.equal(sha(controlOverlay),VERIFIED_OVERLAY);assert.deepEqual(candidateOverlay,controlOverlay,"verified recovery overlay changed");
 const built={packageBase:inventory(join(packageBase,"dist")),baseline:inventory(join(baseline,"dist")),candidate:inventory(join(currentRepo,"dist"))};
 assert.deepEqual(difference(built.packageBase,built.baseline),["raw/index.d.ts","raw/index.js"],"control build differs beyond verified publication");
 assert.deepEqual(difference(built.baseline,built.candidate),["raw/index.js"],"unexpected candidate compiled change");
 assert.equal(built.packageBase.get("raw/index.js"),RAW_BASE);assert.equal(built.baseline.get("raw/index.js"),RAW_CONTROL);
 const workerProof=verifyPairedWorkerSource(),overlaySourceProof=verifyVerifiedOverlaySource();
 assert.equal(overlaySourceProof.candidateSourceSha256,sha(candidateOverlay));
 const lanes={};let common,baseStageTree;
 try{
  process.chdir(packageBase);
  for(const label of ["baseline","candidate"]){
   const laneRoot=join(root,label);mkdirSync(laneRoot);const work=join(laneRoot,"work");mkdirSync(work);
   const installed=createCompositionInstallations(laneRoot,work,certificate??join(laneRoot,"unused-ca.pem"));
   assert.equal(installed.basePackageSha,prior.basePackageSha);assert.deepEqual(installed.overlayProof,prior.overlayProof);
   common??={packageSha256:installed.basePackageSha,historicalGraphqlOverlayProof:installed.overlayProof};
   lanes[label]={...installed.candidate,work};
   const tree=inventory(lanes[label].pkg);if(baseStageTree)assert.deepEqual(sorted(tree),sorted(baseStageTree));else baseStageTree=tree;
  }
 }finally{process.chdir(currentRepo);}
 assert.equal(baseStageTree.get(RAW_PATH),RAW_BASE);assert.equal(baseStageTree.get(OVERLAY_PATH),HISTORICAL_OVERLAY);
 assert.equal(baseStageTree.get(DECLARATION_PATH),built.packageBase.get("raw/index.d.ts"));
 // Both lanes receive the exact frozen verified-publication installation.
 for(const lane of Object.values(lanes)){
  for(const path of [RAW_PATH,DECLARATION_PATH])copyFileSync(join(baseline,path),join(lane.pkg,path));
  copyFileSync(join(baseline,SOURCE_OVERLAY),join(lane.pkg,OVERLAY_PATH));
 }
 const controlChanges=[OVERLAY_PATH,DECLARATION_PATH,RAW_PATH].sort();
 const baselineTree=inventory(lanes.baseline.pkg);assert.deepEqual(difference(baseStageTree,baselineTree),controlChanges);
 assert.deepEqual(sorted(inventory(lanes.candidate.pkg)),sorted(baselineTree));
 copyFileSync(join(currentRepo,RAW_PATH),join(lanes.candidate.pkg,RAW_PATH));
 const candidateTree=inventory(lanes.candidate.pkg),changed=[RAW_PATH];
 assert.deepEqual(difference(baselineTree,candidateTree),changed);
 for(const [label,tree] of [["baseline",baselineTree],["candidate",candidateTree]]){
  assert.equal(tree.get(RAW_PATH),built[label].get("raw/index.js"));assert.equal(tree.get(DECLARATION_PATH),built[label].get("raw/index.d.ts"));
  for(const item of prior.overlayProof.installedOverlayHashes){
   const expected=item.path===OVERLAY_PATH?VERIFIED_OVERLAY:item.sha256;
   assert.equal(tree.get(item.path),expected,"historical overlay exception mismatch");
  }
 }
 const modulePaths={installedSelectorSha256:"dist/cli/curl-json.js",installedProjectionSha256:"dist/profiles/w05-graphql-pinned-contract.mjs",installedRawSha256:RAW_PATH};
 const finalPaths={...modulePaths,installedRawDeclarationSha256:DECLARATION_PATH,installedRecoveryOverlaySha256:OVERLAY_PATH};
 const hashLanes=paths=>Object.fromEntries(Object.entries(lanes).map(([label,lane])=>[label,Object.fromEntries(Object.entries(paths).map(([name,path])=>[name,sha(readFileSync(join(lane.pkg,path)))]))]));
 const proof={basePackageSha:common.packageSha256,packageBaseCommit:PACKAGE_BASE,baselineCommit:BASELINE,candidateCommit:process.env.GITHUB_SHA,
  scope:"Historical package and GraphQL overlay form a base stage. Both lanes then receive identical verified-publication overlays; only the candidate RawStore reader differs.",
  baseStage:{...common,installedInventoryDigest:treeSha(baseStageTree),installedFileCount:baseStageTree.size,finalHistoricalOverlayUnchanged:false},
  sharedControlOverlays:controlChanges.map(path=>({path,baseSha256:baseStageTree.get(path),controlSha256:baselineTree.get(path)})),
  additionalCandidateOverlays:changed.map(path=>({path,baselineSha256:baselineTree.get(path),candidateSha256:candidateTree.get(path)})),
  sourceHashes:{packageBaseRawSha256:sha(sources.packageBase),baselineRawSha256:sha(sources.baseline),candidateRawSha256:sha(sources.candidate),
   historicalRecoveryOverlaySha256:sha(historicalSource),baselineRecoveryOverlaySha256:sha(controlOverlay),candidateRecoveryOverlaySha256:sha(candidateOverlay)},
  buildInventories:{packageBaseDigest:treeSha(built.packageBase),baselineDigest:treeSha(built.baseline),candidateDigest:treeSha(built.candidate),
   baseToBaselineChanged:["raw/index.d.ts","raw/index.js"],changed:["raw/index.js"],count:built.baseline.size},
  installedInventories:{baseStageDigest:treeSha(baseStageTree),baselineDigest:treeSha(baselineTree),candidateDigest:treeSha(candidateTree),
   baseToBaselineChanged:controlChanges,changed,count:baselineTree.size},
  installedModuleHashes:hashLanes(modulePaths),installedFinalFileHashes:hashLanes(finalPaths),workerProof,overlaySourceProof,
  newReleaseTarballQualified:false};
 return {baselineLane:lanes.baseline,candidateLane:lanes.candidate,proof};
}
