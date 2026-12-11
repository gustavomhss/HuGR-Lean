// Genuine frozen-base installations plus one explicit, built RawStore overlay.
// The existing GraphQL installation/projection proof remains unchanged.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {execFileSync} from "node:child_process";
import {readFileSync,copyFileSync,mkdirSync,readdirSync} from "node:fs";
import {join,resolve} from "node:path";
import {createCompositionInstallations} from "./w05-graphql-composition-install.mjs";

const BASELINE="ff7cb68c7c93f34333799517f0421d96b6913ece";
const RAW_BASE="50e60283fd67e87409c3ceec1a840f6e883bfd9f2b9d5148d9498d8b36841d4f";
const WORKER_BASE="e4da3ebc700fd3b33f87c8c707cd22a00c1655a91672158de76443f55630bc4a";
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

export function verifyPairedWorkerSource(){
 const original=readFileSync(new URL("./w05-graphql-cost-worker.mjs",import.meta.url),"utf8");
 const current=readFileSync(new URL("./w05-graphql-scan-worker.mjs",import.meta.url),"utf8");
 assert.equal(sha(original),WORKER_BASE);
 const begin="// BEGIN OUTSIDE-TIMER PAIR COORDINATION\n",end="// END OUTSIDE-TIMER PAIR COORDINATION\n";
 assert.equal(current.split(begin).length,2);assert.equal(current.split(end).length,2);
 const a=current.indexOf(begin),b=current.indexOf(end)+end.length;assert.ok(b>a);
 let normalized=current.slice(0,a)+current.slice(b);
 const additions=[
  '      await waitForPair({phase:"sample",scenario,round,position,index:c.index,identity:c.identity});\n',
  '      await sendPair({type:"done",phase:"sample",scenario,round,position});\n',
  '  await waitForPair({phase:"diagnostic",scenario});\n',
  '  if(process.connected)process.disconnect();\n'
 ];
 for(const addition of additions){assert.equal(normalized.split(addition).length,2,addition);normalized=normalized.replace(addition,"");}
 assert.equal(normalized,original,"coordination fork changed the original measurement or evidence loop");
 return {historicalWorkerSha256:WORKER_BASE,pairedWorkerSha256:sha(current),coordinationBlockSha256:sha(current.slice(a,b)),
  outsideTimerCallSites:4,normalizedWorkerMatchesHistorical:true};
}

export function prepareScanInstallations({baselineRepo,fixtureRoot,prior}){
 const currentRepo=process.cwd(),base=resolve(baselineRepo),root=resolve(fixtureRoot);
 assert.notEqual(base,currentRepo);assert.equal(git(base,["rev-parse","HEAD"]),BASELINE);
 assert.equal(git(currentRepo,["rev-parse","HEAD"]),process.env.GITHUB_SHA);
 const sourcePath="src/raw/index.ts",baselineSource=readFileSync(join(base,sourcePath)),candidateSource=readFileSync(join(currentRepo,sourcePath));
 assert.equal(git(base,["hash-object",sourcePath]),"0dfa732fcd894399c383c8f410b6f376988b01c4");
 assert.equal(git(currentRepo,["hash-object",sourcePath]),git(currentRepo,["rev-parse","HEAD:"+sourcePath]));
 assert.notEqual(sha(baselineSource),sha(candidateSource));
 const baselineDist=inventory(join(base,"dist")),candidateDist=inventory(join(currentRepo,"dist"));
 assert.deepEqual(difference(baselineDist,candidateDist),["raw/index.js"],"unexpected compiled production change");
 assert.equal(baselineDist.get("raw/index.js"),RAW_BASE);
 const workerProof=verifyPairedWorkerSource(),lanes={};let common;
 try{
  // Both underlying installations are genuinely packed from the immutable base.
  process.chdir(base);
  for(const label of ["baseline","candidate"]){
   const laneRoot=join(root,label);mkdirSync(laneRoot);
   const work=join(laneRoot,"work");mkdirSync(work);
   const installed=createCompositionInstallations(laneRoot,work,join(laneRoot,"unused-ca.pem"));
   assert.equal(installed.basePackageSha,prior.basePackageSha);assert.deepEqual(installed.overlayProof,prior.overlayProof);
   common??={basePackageSha:installed.basePackageSha,overlayProof:installed.overlayProof};
   lanes[label]={...installed.candidate,work};
  }
 }finally{process.chdir(currentRepo);}
 const oldTree=inventory(lanes.baseline.pkg),pristineCandidate=inventory(lanes.candidate.pkg);
 assert.deepEqual(sorted(oldTree),sorted(pristineCandidate));
 const rawPath="dist/raw/index.js";
 assert.equal(oldTree.get(rawPath),RAW_BASE);
 copyFileSync(join(currentRepo,rawPath),join(lanes.candidate.pkg,rawPath));
 const newTree=inventory(lanes.candidate.pkg);
 assert.deepEqual(difference(oldTree,newTree),[rawPath]);assert.equal(newTree.get(rawPath),candidateDist.get("raw/index.js"));
 const modulePaths={installedSelectorSha256:"dist/cli/curl-json.js",installedProjectionSha256:"dist/profiles/w05-graphql-pinned-contract.mjs",installedRawSha256:rawPath};
 const installedModuleHashes=Object.fromEntries(Object.entries(lanes).map(([label,lane])=>[label,
  Object.fromEntries(Object.entries(modulePaths).map(([name,path])=>[name,sha(readFileSync(join(lane.pkg,path)))]))]));
 const proof={...common,baselineCommit:BASELINE,candidateCommit:process.env.GITHUB_SHA,
  scope:"Two genuine frozen-base packages with identical GraphQL overlays; candidate receives only the actual newly compiled RawStore module.",
  additionalRawOverlay:{path:rawPath,baselineSha256:RAW_BASE,candidateSha256:newTree.get(rawPath),
   baselineSourceSha256:sha(baselineSource),candidateSourceSha256:sha(candidateSource)},
  buildInventories:{baselineDigest:treeSha(baselineDist),candidateDigest:treeSha(candidateDist),changed:["raw/index.js"],count:baselineDist.size},
  installedInventories:{baselineDigest:treeSha(oldTree),candidateDigest:treeSha(newTree),changed:[rawPath],count:oldTree.size},
  installedModuleHashes,workerProof,newReleaseTarballQualified:false};
 return {baselineLane:lanes.baseline,candidateLane:lanes.candidate,proof};
}
