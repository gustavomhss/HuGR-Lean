// Disposable test installation, adapted from w05-graphql-native-study.mjs
// at ac1694aae66f7c21c0061362deb953cfa92565f0. No tracked product mutation.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {execFileSync} from "node:child_process";
import {readFileSync,writeFileSync,mkdirSync,readdirSync,copyFileSync} from "node:fs";
import {join,dirname} from "node:path";

const sha=value=>createHash("sha256").update(value).digest("hex");
const profileNames=[
  "w05-graphql-direct-render.mjs",
  "w05-graphql-inverse.mjs",
  "w05-graphql-admission-defaults.mjs",
  "w05-graphql-admission-guard.mjs",
  "w05-graphql-compact-render.mjs",
  "w05-graphql-pinned-contract.mjs"
];
const relocated=new Set([
  "w05-graphql-direct-render.mjs",
  "w05-graphql-inverse.mjs",
  "w05-graphql-compact-render.mjs"
]);

function inventory(root) {
  const files=new Map();
  function walk(directory,prefix="") {
    for(const entry of readdirSync(directory,{withFileTypes:true})) {
      const name=prefix+entry.name,path=join(directory,entry.name);
      if(entry.isDirectory())walk(path,name+"/");
      else if(entry.isFile())files.set(name,sha(readFileSync(path)));
      else throw Error("unexpected non-regular installed package entry: "+name);
    }
  }
  walk(root);return files;
}

function install(label,tarball,tmp,work,cert) {
  const installRoot=join(tmp,label+"-install");mkdirSync(installRoot);
  execFileSync("npm",["install","--offline","--ignore-scripts","--no-audit","--no-fund","--prefix",installRoot,tarball],{
    cwd:work,env:{...process.env,npm_config_ignore_scripts:"true"},stdio:"pipe",timeout:90000
  });
  const pkg=join(installRoot,"node_modules","hugr-lean");
  const fixtureHome=join(tmp,label+"-home"),fixtureConfig=join(tmp,label+"-config");
  mkdirSync(fixtureHome);mkdirSync(fixtureConfig);
  const env={
    PATH:dirname(process.execPath)+":/usr/bin:/bin",SHELL:"/bin/bash",TERM:"dumb",LANG:"C.UTF-8",LC_ALL:"C.UTF-8",TZ:"UTC",
    NO_PROXY:"*",no_proxy:"*",HUGR_LEAN_PROBE_SENTINEL:"graphql-synthetic-native",
    HOME:fixtureHome,XDG_CONFIG_HOME:fixtureConfig,CURL_CA_BUNDLE:cert
  };
  writeFileSync(join(fixtureHome,".bash_profile"),"unset PROMPT_COMMAND\nset +o emacs\nset +o vi\nstty -echo -onlcr\nset -o pipefail\nPS1=$'\\036LEAN_PROMPT ''$?'$'\\037'\n");
  return {label,pkg,env,cli:join(pkg,"dist","cli","index.js")};
}

function overlay(baseline,candidate) {
  const before=inventory(baseline.pkg),copy=inventory(candidate.pkg);
  assert.deepEqual([...before.entries()].sort(),[...copy.entries()].sort());
  const cliDir=join(candidate.pkg,"dist","cli"),profileDir=join(candidate.pkg,"dist","profiles");
  const original=join(cliDir,"curl-json.js");
  copyFileSync(original,join(cliDir,"curl-json-original.js"));
  const sourceProof=[];
  for(const name of profileNames) {
    const bytes=readFileSync(new URL("./"+name,import.meta.url)),source=bytes.toString("utf8");
    assert.ok(Buffer.from(source).equals(bytes));
    const oldPath="../../dist/core/structured-json.js",newPath="../core/structured-json.js";
    const occurrences=source.split(oldPath).length-1;
    assert.equal(occurrences,relocated.has(name)?1:0,name);
    const installed=source.replaceAll(oldPath,newPath);
    assert.ok(!installed.includes("../../dist/"),name);
    writeFileSync(join(profileDir,name),installed);
    sourceProof.push({name,sourceSha256:sha(source),installedSha256:sha(installed),structuredJsonImportRelocated:occurrences===1});
  }
  const overlayName="w05-graphql-composition-overlay.mjs";
  const historicalOverlay=readFileSync(new URL("./w05-graphql-native-overlay.mjs",import.meta.url),"utf8");
  const sourceOverlay=readFileSync(new URL("./"+overlayName,import.meta.url),"utf8");
  const oldImport='import {isFrozenQuery,verifiedProjection} from "../profiles/w05-graphql-inverse.mjs";';
  assert.equal(historicalOverlay.split(oldImport).length-1,1);
  const expectedOverlay=historicalOverlay
    .replace("// Research-only overlay for the existing foreground curl document report.",
      "// Pinned compact composition of the frozen research foreground report.\n// Source: w05-graphql-native-overlay.mjs at ac1694aae66f7c21c0061362deb953cfa92565f0.\n// Only the projection import changes; capture and recovery logic stay identical.")
    .replace(oldImport,'import {isFrozenQuery} from "../profiles/w05-graphql-inverse.mjs";\nimport {verifiedPinnedCompactProjection as verifiedProjection} from "../profiles/w05-graphql-pinned-contract.mjs";');
  assert.equal(sourceOverlay,expectedOverlay,"unexpected operational change to frozen overlay");
  copyFileSync(new URL("./"+overlayName,import.meta.url),join(cliDir,overlayName));
  writeFileSync(original,'import {curlJsonTerminalReport as originalReport} from "./curl-json-original.js";\nimport {withGraphqlTerminalReport} from "./w05-graphql-composition-overlay.mjs";\nexport function curlJsonTerminalReport(args){return withGraphqlTerminalReport(args,originalReport(args));}\n');
  const after=inventory(candidate.pkg);
  const allowed=["dist/cli/curl-json.js","dist/cli/curl-json-original.js","dist/cli/"+overlayName,...profileNames.map(n=>"dist/profiles/"+n)].sort();
  const changed=[...new Set([...before.keys(),...after.keys()])].filter(k=>before.get(k)!==after.get(k)).sort();
  assert.deepEqual(changed,allowed);assert.equal(changed.length,9);
  assert.equal(after.get("dist/cli/curl-json-original.js"),before.get("dist/cli/curl-json.js"));
  return {changed,originalPackageFiles:before.size,candidateFiles:after.size,originalCurlReportSha:before.get("dist/cli/curl-json.js"),
    installedOverlayHashes:changed.map(path=>({path,sha256:after.get(path)})),sourceProof,
    historicalOverlaySha256:sha(historicalOverlay),sourceOverlaySha256:sha(sourceOverlay),projectionImportOnly:true};
}

export function createCompositionInstallations(tmp,work,cert) {
  const packed=join(tmp,"composition-pack");mkdirSync(packed);
  const pack=JSON.parse(execFileSync("npm",["pack","--ignore-scripts","--json","--pack-destination",packed],{encoding:"utf8",timeout:90000}));
  assert.equal(pack.length,1);
  const tarball=join(packed,pack[0].filename),basePackageSha=sha(readFileSync(tarball));
  const baseline=install("baseline",tarball,tmp,work,cert),candidate=install("candidate",tarball,tmp,work,cert);
  return {baseline,candidate,basePackageSha,overlayProof:overlay(baseline,candidate)};
}
