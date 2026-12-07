import assert from "node:assert/strict";
import {readFile, writeFile, lstat} from "node:fs/promises";
import {execFileSync} from "node:child_process";
import path from "node:path";
import {pathToFileURL} from "node:url";
const root="/workspace/scratch/0bf89586e39f/p12-plan";
const base=path.join(root,"scripts/observed-output/contract-v11");
const {validateBundle,builtFiles}=await import(pathToFileURL(path.join(base,"bundle.mjs")));
const {verifyArchive}=await import(pathToFileURL(path.join(base,"archive-evidence.mjs")));
const {verifyCIRecords,verifyQualificationMembers}=await import(pathToFileURL(path.join(base,"admission-evidence.mjs")));
const {validateCurrentNode,validateNativeDependencySource,hash}=await import(pathToFileURL(path.join(base,"plan.mjs")));
const {validateNativeDependencies}=await import(pathToFileURL(path.join(root,"scripts/observed-output/utility-client-dependencies.mjs")));
const admissionRoot=path.join(root,"fixtures/observed-output/contract-p12/admission/source-3ca6ca31");
const planning=path.join(root,"fixtures/observed-output/contract-p12/planning");
const read=async f=>readFile(f);
const parse=async f=>JSON.parse(await read(f));
const sha=async f=>hash(await read(f));
const campaign=await parse(path.join(planning,"campaign.json"));
const input=await parse(path.join(admissionRoot,"review-input.json"));
const commands=await parse(path.join(planning,"commands.json"));
const authorization=await parse(path.join(planning,"authorization.json"));
const declaredFinal={
 campaignPlanSHA256:"65ac27d0d829a4ef36dc52c79a5ef6e8556455cfa2e712fd4a0809f6639d1353",
 authorizationSHA256:"fba6f2c00280318fa612e0b7eb322c5b60b23a0e3ac17da3c24c5416b1296a30",
 protocolDocumentSHA256:"b308c724d71b9a98393bf94f3cc8d3c7655de24278f013eb9cb8ed4c167c69b2",
 launcherSHA256:"ae5451a8dc47413872cd2c05bc55468c1d0101558fa22cb35efed701c3221b45",
 reviewInputSHA256:"42a4ce99a8b72628126484b02c2cb04bd50823d51a65cb3a769c1dcabf39f198",
 commandsProposalSHA256:"f2cc53414f0d5079e07d1d6b8f7fce4f8621de7a2eccd6f39475057aa9415799"
};
const actual={
 campaignPlanSHA256:await sha(path.join(planning,"campaign.json")),
 authorizationSHA256:await sha(path.join(planning,"authorization.json")),
 protocolDocumentSHA256:await sha(path.join(root,campaign.protocolDocument.repositoryPath)),
 launcherSHA256:await sha(path.join(root,campaign.launcher.repositoryPath)),
 reviewInputSHA256:await sha(path.join(admissionRoot,"review-input.json")),
 commandsProposalSHA256:await sha(path.join(planning,"commands.json"))
};
assert.deepEqual(actual,declaredFinal);
for(const key of ["campaignPlanSHA256","authorizationSHA256","protocolDocumentSHA256","launcherSHA256"]){
 assert.equal(input[key],actual[key]);assert.equal(commands[key],actual[key]);
}
assert.equal(campaign.authorization.sha256,actual.authorizationSHA256);
assert.equal(campaign.protocolDocument.sha256,actual.protocolDocumentSHA256);
assert.equal(campaign.launcher.sha256,actual.launcherSHA256);
assert.equal(campaign.campaignID,input.campaignID);assert.equal(campaign.campaignID,authorization.campaignID);
assert.equal(campaign.campaignProtocol,12);assert.equal(campaign.engineProtocol,11);
assert.equal(input.campaignProtocol,12);assert.equal(input.engineProtocol,11);
assert.equal(authorization.answer,"Autorizar a nova rodada de 32 testes");
assert.deepEqual(authorization.scope.destinationServices,["OpenRouter","NVIDIA"]);
assert.equal(authorization.scope.model,"nvidia/nemotron-3-ultra-550b-a55b:free");
assert.equal(authorization.scope.plannedNativeWorkflows,32);
assert.equal(authorization.scope.existingTemporaryCredentialAuthorized,true);
assert.equal(authorization.scope.credentialIncludedInReceipt,false);
assert.equal(authorization.scope.priorUnknownUsageRemainsUnknown,true);
assert.equal(authorization.userMessageTimestamp,null);
assert.equal(campaign.budget.maxNativeWorkflowSubmissions,32);
for(const k of ["operatorRetries","modelRepairs","availabilityModelProbes","replacementSlots"])assert.equal(campaign.budget[k],0);
assert.equal(campaign.outputDirectory,"/tmp/louis100-p12-execution-20261206");
assert.equal(input.outputDirectory,campaign.outputDirectory);assert.equal(commands.newRunDirectory,campaign.outputDirectory);
assert.equal(campaign.launcherDirectory,"/tmp/louis100-p12-launch-20261206");
assert.equal(input.launcherDirectory,campaign.launcherDirectory);assert.equal(commands.newLauncherDirectory,campaign.launcherDirectory);
assert.equal(campaign.inputs.manifestSHA256,input.manifestSHA256);
assert.equal(campaign.inputs.pinsSHA256,input.pinsSHA256);
assert.equal(campaign.methodSourceSHA,input.candidateSHA);
await validateCurrentNode();
const checked=await validateBundle(path.join(admissionRoot,"prepared"),input.manifestSHA256,input.pinsSHA256);
for(const [file,expected] of Object.entries(checked.pins.sourcesSHA256)){
 assert.equal(hash(execFileSync("git",["show",input.candidateSHA+":"+file],{cwd:root})),expected,"Qualified commit source differs: "+file);
}
const built=await builtFiles(path.join(admissionRoot,"prepared/candidate"));
assert.deepEqual(built,checked.qualification.builtFiles);
const archive=await verifyArchive(admissionRoot,input.evidence);
verifyCIRecords(input,checked.pins,checked.qualification,await parse(path.join(admissionRoot,"ci-run.json")),await parse(path.join(admissionRoot,"artifact.json")),archive.archiveBytes);
const controls=verifyQualificationMembers(archive.files,checked.qualification,checked.files.get("qualification.json"),checked.pins);
const descriptor=async file=>{const bytes=await read(path.join(admissionRoot,file));return {file,bytes:bytes.length,sha256:hash(bytes)}};
const prepared=await verifyArchive(admissionRoot,{archive:await descriptor("prepared.zip"),index:await descriptor("prepared-index.json"),unpackedDirectory:"prepared"});
assert.equal(hash(prepared.archiveBytes),campaign.inputs.preparedArchiveSHA256);
assert.equal(hash(archive.archiveBytes),input.artifactSHA256);
const dependencies=await validateNativeDependencies({dependenciesRoot:commands.runtime.nativeDependenciesRoot});
validateNativeDependencySource(checked.pins,checked.localInstallation,dependencies,commands.runtime.nativeDependenciesRoot);
const binarySHA=await sha(commands.runtime.opencodeExecutable);
assert.equal(binarySHA,checked.manifest.client.binarySHA256);
for(const kind of ["decision","ledger","accounting"]){
 assert.equal(await sha(path.join(root,campaign.priorP11[kind+"Path"])),campaign.priorP11[kind+"SHA256"]);
}
assert.equal(input.priorP11LedgerSHA256,campaign.priorP11.ledgerSHA256);
assert.equal(campaign.priorP11.nativeSubmissionKnown,1);
assert.equal(campaign.priorP11.remainingSlotsNotInitiated,31);
for(const key of ["providerRequests","observedSDKCalls","primaryTokens","monetaryCost"])assert.equal(campaign.priorP11[key],null);
assert.equal(campaign.priorP11.priorCostsOrAnswersImportedIntoP12,false);
const priorAudit=await parse("/tmp/louis100-p11-interruption-audit.json");
for(const item of priorAudit.sourceEvidenceInventory){
 const bytes=await read(item.path);assert.equal(bytes.length,item.bytes);assert.equal(hash(bytes),item.sha256);
}
const freshPaths={};
for(const file of [campaign.outputDirectory,campaign.launcherDirectory,path.join(admissionRoot,"admission.json")]){
 try{await lstat(file);assert.fail("Reserved path already exists: "+file);}
 catch(error){assert.equal(error.code,"ENOENT");freshPaths[file]=true;}
}
const script="/tmp/louis100-p12-lamport-validation-final.mjs";
const report={
 schema:"contract-p12-independent-method-validation-1",reviewer:"Lamport",validatedAt:new Date().toISOString(),
 campaignID:campaign.campaignID,campaignProtocol:12,engineProtocol:11,...actual,
 candidateSHA:input.candidateSHA,manifestSHA256:input.manifestSHA256,pinsSHA256:input.pinsSHA256,
 qualificationSHA256:input.qualificationSHA256,artifactSHA256:input.artifactSHA256,taskRevisionSHA256:input.taskRevisionSHA256,
 outputDirectory:campaign.outputDirectory,launcherDirectory:campaign.launcherDirectory,
 priorP11LedgerSHA256:input.priorP11LedgerSHA256,priorP11OriginalEvidenceFilesUnchanged:priorAudit.sourceEvidenceInventory.length,
 ciRunID:input.ci.id,runAttempt:input.ci.run_attempt,
 runtime:{version:process.version,executableSHA256:await sha(process.execPath)},
 opencodeExecutableSHA256:binarySHA,sourceFilesComparedToQualifiedCommit:Object.keys(checked.pins.sourcesSHA256).length,
 builtJavaScriptFiles:built.length,frozenAssets:checked.files.size,workflows:checked.manifest.workflows.length,
 ciArchive:archive.verified,preparedArchive:prepared.verified,rawControlReanalysis:controls,
 dependencies:Object.fromEntries(["treeSHA256","treeFiles","treeDirectories","treeLinks"].map(key=>[key,dependencies[key]])),
 freshPaths,launcherChecks:{sourceSHA256:actual.launcherSHA256,testSourceSHA256:await sha(path.join(planning,"test_launch.py")),
 testLogPath:"/tmp/louis100-p12-lamport-launcher-tests.log",testLogSHA256:await sha("/tmp/louis100-p12-lamport-launcher-tests.log"),
 command:["python3","-I","-B","fixtures/observed-output/contract-p12/planning/test_launch.py"],tests:6,passed:6,
 syntheticPythonChildrenOnly:true,realOpenCodeStarted:false,realCredentialRead:false,
 fullPublishedPlanCheckDeferred:"Requires both actual independent receipts, new admission and published resolved plan; mandated before execution."},
 validationScript:{file:script,sha256:await sha(script)},
 externalRequestsDuringReview:0,providerCallsDuringReview:0,sourceModified:false,otherFinalReviewRead:false,
 qualificationInterpretation:"Existing exact-source CI and local reanalysis qualify the unchanged engine; six local synthetic tests address the new launcher. No new native model execution or new method CI is claimed.",
 remainingExecutionGates:["Two real independent fresh P12 receipts","Construct and validate the new admission using actual receipts","Publish the exact campaign freeze and resolved execution plan","Run the guarded launcher --check against the published HEAD and resolved-plan digest","Single authorized campaign only; any platform rejection stops, without retry or bypass"]
};
await writeFile("/tmp/louis100-p12-lamport-validation-final.json",JSON.stringify(report,null,2)+"\n");
console.log(JSON.stringify({passed:true,campaignID:report.campaignID,validationSHA256:await sha("/tmp/louis100-p12-lamport-validation-final.json"),sourceFiles:report.sourceFilesComparedToQualifiedCommit,assets:report.frozenAssets,ciMembers:report.ciArchive.members,preparedMembers:report.preparedArchive.members,controls:controls.length,freshPaths,externalRequests:0}));

