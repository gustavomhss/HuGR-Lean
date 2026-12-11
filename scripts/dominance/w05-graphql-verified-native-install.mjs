// Adapter for the unchanged native experiment interface, never a product adapter.
// The returned overlayProof is the complete new final installation proof.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {readFileSync,readdirSync} from "node:fs";
import {join,resolve} from "node:path";
import {prepareVerifiedInstallations} from "./w05-graphql-verified-install.mjs";

export function createVerifiedNativeInstallations(tmp,work,certificatePath){
 const required=["W05_VERIFIED_PACKAGE_BASE_REPO","W05_VERIFIED_BASELINE_REPO","W05_VERIFIED_PRIOR_COMPOSITION"];
 for(const name of required)assert.equal(typeof process.env[name],"string",name);
 const prior=JSON.parse(readFileSync(join(resolve(process.env.W05_VERIFIED_PRIOR_COMPOSITION),"foreground/report.json"),"utf8"));
 const {baselineLane,candidateLane,proof}=prepareVerifiedInstallations({
  packageBaseRepo:resolve(process.env.W05_VERIFIED_PACKAGE_BASE_REPO),baselineRepo:resolve(process.env.W05_VERIFIED_BASELINE_REPO),
  fixtureRoot:resolve(tmp),prior,certificatePath:resolve(certificatePath)
 });
 assert.equal(typeof work,"string");
 return {baseline:{...baselineLane,label:"baseline"},candidate:{...candidateLane,label:"candidate"},
  basePackageSha:proof.basePackageSha,overlayProof:proof};
}

export function assertVerifiedNativeInstallations(baseline,candidate,proof){
 const sha=x=>createHash("sha256").update(x).digest("hex");
 function digest(root){
  const rows=[];
  function walk(dir,prefix=""){
   for(const entry of readdirSync(dir,{withFileTypes:true})){
    const path=prefix+entry.name,full=join(dir,entry.name);
    if(entry.isDirectory())walk(full,path+"/");
    else{assert.ok(entry.isFile(),"nonregular final package entry");rows.push([path,sha(readFileSync(full))]);}
   }
  }
  walk(root);rows.sort(([a],[b])=>a<b?-1:a>b?1:0);
  assert.equal(rows.length,proof.installedInventories.count);return sha(JSON.stringify(rows));
 }
 const baselineDigest=digest(baseline.pkg),candidateDigest=digest(candidate.pkg);
 assert.equal(baselineDigest,proof.installedInventories.baselineDigest);
 assert.equal(candidateDigest,proof.installedInventories.candidateDigest);
 return {baselineDigest,candidateDigest,unchanged:true};
}
