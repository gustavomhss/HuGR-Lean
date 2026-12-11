// Bind the narrow source forks before running any installed experiment.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {execFileSync} from "node:child_process";
import {readFileSync,writeFileSync,mkdirSync} from "node:fs";
import {join,resolve} from "node:path";
import {verifyVerifiedOverlaySource} from "./w05-graphql-verified-install.mjs";
import {verifyPairedWorkerSource} from "./w05-graphql-scan-install.mjs";

assert.equal(process.argv.length,3);
const out=resolve(process.argv[2]),sha=x=>createHash("sha256").update(x).digest("hex");
const read=name=>readFileSync(new URL("./"+name,import.meta.url),"utf8");
const oldImport='import {createCompositionInstallations} from "./w05-graphql-composition-install.mjs";';
const newImport='import {createVerifiedNativeInstallations as createCompositionInstallations,assertVerifiedNativeInstallations} from "./w05-graphql-verified-native-install.mjs";';
const auditLine=' report.finalInstallationAudit=assertVerifiedNativeInstallations(baseline,candidate,overlayProof);\n';
const sourcePins=[];
for(const [oldName,newName,pin] of [
 ["w05-graphql-composition-study.mjs","w05-graphql-verified-foreground.mjs","8f7dc5d59d53dfa4b626cbc3d3b2a29ddd8de711c18ac03573ed5a205a0014f5"],
 ["w05-graphql-composition-lifecycle.mjs","w05-graphql-verified-lifecycle.mjs","26ebcda7db619f064c774529ef6395cb22e633e738c92a600a70b3dcc309ecc1"]
]){
 const original=read(oldName),current=read(newName);assert.equal(sha(original),pin);
 const body=s=>{const at=s.indexOf('import assert from "node:assert/strict";\n');assert.ok(at>0);assert.match(s.slice(0,at),/^(?:\/\/[^\r\n\u2028\u2029]*\n)+$/u);return s.slice(at);};
 assert.equal(body(original).split(oldImport).length,2);assert.equal(body(current).split(newImport).length,2);
 assert.equal(current.split(auditLine).length,2);
 let normalized=body(current).replace(newImport,oldImport).replace(auditLine,"");
 if(oldName.endsWith("-study.mjs")){
  const description=" // GraphQL rule. Compare against the activated batch-four control with its verified-publication recovery overlay.\n";
  assert.equal(normalized.split(description).length,2);
  normalized=normalized.replace(description," // GraphQL rule. Compare against the separately activated unmodified package.\n");
 }
 assert.equal(normalized,body(original),"native controls changed");
 sourcePins.push({historicalName:oldName,historicalSha256:pin,name:newName,sha256:sha(current),controlsUnchanged:true});
}
const oldWorkflow=execFileSync("git",["show","723eb0e73fb862d0890f335f26d8837402b095aa:.github/workflows/dominance-w05-graphql-scan.yml"],{encoding:"utf8"});
const currentWorkflow=readFileSync(".github/workflows/dominance-w05-graphql-scan.yml","utf8");
assert.equal(currentWorkflow,oldWorkflow.slice(0,oldWorkflow.indexOf("on:\n"))+"on:\n  workflow_dispatch:\n"+oldWorkflow.slice(oldWorkflow.indexOf("permissions:\n")),"historical experiment changed beyond trigger removal");
const baseline="2a0d1b6648cd1f349827177f2febccacbfe6e104";
const historical=path=>execFileSync("git",["show",baseline+":"+path],{encoding:"utf8"});
const originalRaw=historical("src/raw/index.ts"),currentRaw=readFileSync("src/raw/index.ts","utf8");
assert.equal(sha(originalRaw),"fd91d1de941a69be23d563d4928a0a7b1e19c7375a3a6a87a1a2ee0573b8c7b4");
function section(source,start,end){
 assert.equal(source.split(start).length,2);assert.equal(source.split(end).length,2);
 const from=source.indexOf(start),to=source.indexOf(end);assert.ok(to>from);
 return {before:source.slice(0,from),body:source.slice(from,to),after:source.slice(to)};
}
const helperStart="/** Read the already-sized immutable record through EOF without another descriptor stat. */\n";
const helperEnd="function checkFile(stat: Stats, links = 1): void {";
assert.equal(originalRaw.includes(helperStart),false);
const helper=section(currentRaw,helperStart,helperEnd);
assert.match(helper.body,/^\/\*\*[^\n]+\*\/\nasync function readSized\(handle: FileHandle, size: number\): Promise<Buffer> \{/u);
const sizedCall="await readSized(handle, stat.size)",oldCall="await handle.readFile()";
assert.equal(currentRaw.split(sizedCall).length,2);
const readerStart="  private async read(root:",readerEnd="  private async scan(root:";
assert.equal(section(currentRaw,readerStart,readerEnd).body.split(sizedCall).length,2);
assert.equal(section(originalRaw,readerStart,readerEnd).body.split(oldCall).length,2);
assert.equal(helper.before+helper.after.replace(sizedCall,oldCall),originalRaw,
 "change outside sized-read helper and its single call site");
const scanStart="  private async scan(root:",scanEnd="  private async clean(root:";
assert.equal(section(currentRaw,scanStart,scanEnd).body,section(originalRaw,scanStart,scanEnd).body,
 "scan, cache or concurrency changed");
const oldDriver=historical("scripts/dominance/w05-graphql-verified-comparison.mjs"),currentDriver=read("w05-graphql-verified-comparison.mjs");
assert.equal(sha(oldDriver),"b8ace0bb62e893bcc4d7e1ab1249a20fb0224d7cfd9008c894559fb60f6c245f");
for(const [start,end] of [["function quantiles(values){","\nmkdirSync(out,"],[" let active=null;"," for(const source of studySources)"]]){
 assert.equal(section(currentDriver,start,end).body,section(oldDriver,start,end).body,"paired schedule or worker/timer controller changed");
}
const sizedReadProof={baseline,originalSourceSha256:sha(originalRaw),candidateSourceSha256:sha(currentRaw),
 helperSha256:sha(helper.body),onlySizedHelperAndCallChanged:true,scanAndCacheUnchanged:true,
 decodingAndSchemaUnchanged:true,lockAndCleanupUnchanged:true,concurrencyCapUnchanged:true};
const pairedControllerProof={originalDriverSha256:sha(oldDriver),candidateDriverSha256:sha(currentDriver),controllerAndScheduleUnchanged:true};
const report={candidate:process.env.GITHUB_SHA,overlay:verifyVerifiedOverlaySource(),worker:verifyPairedWorkerSource(),
 nativeSources:sourcePins,historicalWorkflowStepsPreserved:true,sizedReadProof,pairedControllerProof,modelCalls:0};
mkdirSync(out,{recursive:true});writeFileSync(join(out,"preflight.json"),JSON.stringify(report,null,2)+"\n");
console.log("SIZED_READ_PREFLIGHT "+JSON.stringify(report));
