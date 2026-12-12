// Freeze V4 public prompts/resources separately from private execution keys.
// This phase reads installed evidence only: zero model, HTTP or CLI invocations.
import assert from "node:assert/strict";
import {readFileSync,writeFileSync,mkdirSync,readdirSync,existsSync,copyFileSync} from "node:fs";
import {execFileSync} from "node:child_process";
import {join,resolve,relative,isAbsolute} from "node:path";
import {loadTaskV4Inputs,sha,exact} from "./w05-graphql-task-v4-input.mjs";
import {inspectDocument,executeWorlds,grade} from "./w05-graphql-task-v4-grade.mjs";
import {MODEL,PROVIDER,PROVIDER_CONFIG,RECOVERY_TOOL,MAX_RESPONSES,MAX_CAMPAIGN_CALLS,makePayload,publicTaskInstruction} from "./w05-graphql-task-v4-provider.mjs";

const args=process.argv.slice(2);assert.equal(args.length,3);
const [installed,deps,out]=args.map(x=>resolve(x));
assert.ok(!existsSync(out)||readdirSync(out).length===0,"preserve any prior frozen packet");mkdirSync(out,{recursive:true});
const dump=(path,value)=>writeFileSync(path,JSON.stringify(value,null,2)+"\n");
function read(path){
 assert.equal(typeof path,"string");assert.ok(!isAbsolute(path));const full=resolve(installed,path),rel=relative(installed,full);
 assert.ok(rel&&!rel.startsWith("..")&&!isAbsolute(rel));return readFileSync(full);
}
const reportBytes=read("report.json"),manifestBytes=read("manifest.json"),prior=JSON.parse(exact(reportBytes)),observed=JSON.parse(exact(manifestBytes));
const candidate=prior.candidate;assert.match(candidate,/^[a-f0-9]{40}$/u);assert.equal(observed.candidate,candidate);
if(process.env.GITHUB_SHA)assert.equal(process.env.GITHUB_SHA,candidate);
assert.equal(prior.disposition,"V4_INSTALLED_VIEWS_AND_RECOVERY_PREPARED");assert.deepEqual(prior.errors,[]);
assert.equal(sha(manifestBytes),prior.manifestSha256);assert.deepEqual(observed.cases,prior.archive);
assert.equal(prior.captures,16);assert.equal(prior.installedRecalls,8);assert.equal(prior.requestReceipts.length,16);
assert.equal(prior.modelCalls,0);assert.equal(prior.finalInstallationAudit.unchanged,true);
for(const [path,digest] of Object.entries(prior.sourceHashes)){
 assert.equal(sha(readFileSync(path)),digest,"working preparation source changed");
 assert.equal(sha(execFileSync("git",["show",candidate+":"+path])),digest,"evaluated source changed");
}
const inputs=loadTaskV4Inputs(deps),packetRoot=join(out,"packet"),privateRoot=join(out,"private"),errors=[];
const result={schema:"hugr-lean/w05-task-v4-preparation/1",candidate,disposition:"HOLD_V4_PACKET_PREPARATION",errors,
 installedReportSha256:sha(reportBytes),installedManifestSha256:sha(manifestBytes),modelCalls:0,producerRequests:0,cliRecallCalls:0,
 providerAuthorized:false,utilityQualified:false,latencyQualified:false,productionQualified:false,historicalCohortsRerun:false};
try{
 assert.equal(observed.query,inputs.query);assert.equal(sha(inputs.query),observed.querySha256);
 for(const dir of ["prompts","sources","views/baseline","views/candidate","raw-records","input"])mkdirSync(join(packetRoot,dir),{recursive:true});
 mkdirSync(privateRoot,{recursive:true});
 const tasks=[],keys=[],usedRequests=new Set(),recallIds=new Set(),cohorts=[];
 const requests=prior.requestReceipts.map((r,index)=>{
  assert.equal(r.index,index);assert.equal(r.ok,true);assert.equal(r.status,0);assert.equal(r.method,"POST");assert.equal(r.contentType,"application/json");
  const body=read(r.bodyPath),output=read(r.outputPath),stderr=read(r.stderrPath);
  for(const [bytes,digest,length] of [[body,r.bodySha256,r.bodyBytes],[output,r.outputSha256,r.outputBytes],[stderr,r.stderrSha256,r.stderrBytes]]){
   assert.equal(sha(bytes),digest);assert.equal(bytes.length,length);
  }
  assert.equal(stderr.length,0);assert.equal(exact(body),JSON.stringify({query:inputs.query}));assert.equal(r.querySha256,sha(inputs.query));
  assert.equal(r.argv.length,10);assert.equal(sha(JSON.stringify(r.argv)),r.argvSha256);assert.equal(r.argv[8],exact(body));
  assert.deepEqual(r.argv.slice(0,8),["curl","-q","-fsS","--request","POST","--header","Content-Type: application/json","--data-raw"]);
  assert.equal(new URL(r.argv[9]).pathname,r.target);assert.equal(new URL(r.argv[9]).protocol,"https:");
  assert.equal(r.descriptors.length,3);assert.ok(r.descriptors.every(d=>d.tty));assert.equal(Boolean(r.wrapperIdentity),r.lane==="candidate");
  assert.equal(r.childrenExited,true);assert.equal(r.cwdMatched,true);assert.equal(r.selectedEnvironmentMatched,true);
  return {r,body,output};
 });
 for(const c of inputs.cases){
  const saved=observed.cases[c.index];assert.equal(saved.index,c.index);assert.equal(saved.caseId,c.id);assert.equal(saved.domain,c.domain);assert.equal(saved.layout,c.layout);
  assert.equal(saved.sourcePath,"sources/"+c.index+".bin");assert.equal(saved.bodyPath,"bodies/"+c.index+".txt");
  assert.ok(read(saved.sourcePath).equals(c.bytes));assert.equal(saved.sourceSha256,c.sourceSha256);assert.equal(saved.sourceBytes,c.sourceBytes);
  assert.equal(saved.nativeTokens,c.nativeTokens);assert.equal(exact(read(saved.bodyPath)),c.body);assert.equal(saved.bodySha256,c.bodySha256);
  const recovery=saved.candidate;assert.match(recovery.recallId,/^[a-f0-9]{32}$/u);assert.ok(!recallIds.has(recovery.recallId));recallIds.add(recovery.recallId);
  assert.ok(read(recovery.recallPath).equals(c.bytes));assert.equal(recovery.recalledSha256,c.sourceSha256);assert.equal(recovery.recalledBytes,c.sourceBytes);assert.equal(recovery.installedRecallExact,true);
  const record=read(recovery.rawRecordPath),raw=JSON.parse(exact(record));assert.equal(sha(record),recovery.rawRecordSha256);
  assert.deepEqual(Object.keys(raw).sort(),["createdAt","expiresAt","format","id","text"]);assert.equal(raw.format,"hugr-lean/raw/2");assert.equal(raw.id,recovery.recallId);assert.equal(raw.text,c.source);
  assert.equal(raw.createdAt,recovery.rawRecordCreatedAt);assert.equal(raw.expiresAt,recovery.rawRecordExpiresAt);
  assert.equal(raw.expiresAt-raw.createdAt,7*24*60*60*1000);assert.ok(raw.expiresAt>Date.now(),"expired recovery packet must be regenerated explicitly, never extended");
  const rawRecordPath="raw-records/"+raw.id+".json",sourcePath="sources/"+c.index+".bin";
  writeFileSync(join(packetRoot,rawRecordPath),record);writeFileSync(join(packetRoot,sourcePath),c.bytes);
  const reference=inspectDocument(inputs.g,c.schema,c.task,c.task.document);assert.equal(reference.state,"VALID");
  const expected=executeWorlds(inputs.g,c.schema,c.fixture,c.task,reference.ast),key={expected};
  const referenceGrade=grade(inputs.g,c.schema,c.fixture,c.task,key,JSON.stringify({document:c.task.document}));assert.equal(referenceGrade.correct,true);
  keys.push({caseId:c.id,index:c.index,domain:c.domain,layout:c.layout,expected,referenceDocument:c.task.document,variables:c.task.variables,
   variableNames:c.task.variableNames,sourceSha256:c.sourceSha256,referenceGrade});
  const instruction=publicTaskInstruction(c.task);
  const pair=[];
  for(const lane of ["baseline","candidate"]){
   const view=saved[lane],bytes=read(view.viewPath),receipt=requests[view.requestIndex];assert.ok(!usedRequests.has(view.requestIndex));usedRequests.add(view.requestIndex);
   assert.equal(receipt.r.caseId,c.id);assert.equal(receipt.r.lane,lane);assert.equal(receipt.r.sourceSha256,c.sourceSha256);assert.ok(receipt.output.equals(bytes));
   assert.equal(sha(bytes),view.viewSha256);assert.equal(bytes.length,view.viewBytes);assert.equal(inputs.tokens(exact(bytes)),view.effectiveTokens);assert.equal(view.accepted,lane==="candidate");
   if(lane==="baseline")assert.ok(bytes.equals(c.bytes));
   else{
    const footer="# original "+c.sourceBytes+" bytes SHA-256 "+c.sourceSha256+"\n[full output: hugr-lean recall "+raw.id+"]\n";
    assert.equal(exact(bytes),c.body+footer);assert.equal(sha(footer),view.footerSha256);
   }
   const viewPath="views/"+lane+"/"+c.index+".txt";writeFileSync(join(packetRoot,viewPath),bytes);
   const taskId="v4-"+sha(candidate+"\0"+c.id+"\0"+lane).slice(0,24),promptPath="prompts/"+taskId+".json";
   const content=instruction+"\n\nSchema output:\n"+exact(bytes),messages=[{role:"user",content}],payload=makePayload(messages);
   assert.ok(!content.includes(c.task.document),"reference document reached public prompt");assert.deepEqual(payload.tools,[RECOVERY_TOOL]);
   dump(join(packetRoot,promptPath),{taskId,messages});const promptBytes=readFileSync(join(packetRoot,promptPath));
   pair.push({taskId,caseId:c.id,index:c.index,domain:c.domain,layout:c.layout,lane,promptPath,promptSha256:sha(promptBytes),payloadSha256:sha(JSON.stringify(payload)),
    publicInstructionSha256:sha(instruction),viewPath,viewSha256:sha(bytes),viewBytes:bytes.length,viewTokens:view.effectiveTokens,
    localPromptTextTokens:inputs.tokens(content),sourcePath,sourceSha256:c.sourceSha256,sourceBytes:c.sourceBytes,sourceTokens:c.nativeTokens,
    recallId:raw.id,rawRecordPath,rawRecordSha256:sha(record),rawRecordExpiresAt:raw.expiresAt,maxRecallCalls:1,maxRepairCalls:1,maxModelCalls:MAX_RESPONSES});
  }
  assert.equal(pair[0].publicInstructionSha256,pair[1].publicInstructionSha256);
  assert.equal(requests[saved.baseline.requestIndex].r.argvSha256,requests[saved.candidate.requestIndex].r.argvSha256);
  tasks.push(...(c.index%2===0?pair:pair.reverse()));
 }
 assert.equal(tasks.length,16);assert.equal(keys.length,8);assert.equal(usedRequests.size,16);assert.equal(recallIds.size,8);
 assert.equal(new Set(tasks.map(t=>t.taskId)).size,16);
 for(const layout of ["compact","pretty"]){
  const rows=tasks.filter(t=>t.layout===layout&&t.lane==="candidate"),before=rows.reduce((n,t)=>n+t.sourceTokens,0),after=rows.reduce((n,t)=>n+t.viewTokens,0);
  assert.equal(rows.length,4);assert.ok(after*10<=before*3,"new utility subset missed its separately frozen70percent floor");
  const priorRow=prior.cohorts.find(r=>r.layout===layout);assert.equal(priorRow.before,before);assert.equal(priorRow.after,after);assert.equal(priorRow.floorPassed,true);
  cohorts.push({layout,count:4,before,after,integer70Budget:Math.floor(before*3/10),reductionPct:100*(1-after/before),floorPassed:true});
 }
 for(const name of ["numeric-native.json","numeric-qualification.json"])writeFileSync(join(packetRoot,"input",name),read("input/"+name));
 dump(join(packetRoot,"installation.json"),{candidate,installationProof:prior.installationProof,recoveryInstallation:prior.recoveryInstallation,finalInstallationAudit:prior.finalInstallationAudit,
  sourceHashes:prior.sourceHashes,installedReportSha256:sha(reportBytes)});
 const packet={schema:"hugr-lean/dominance/w05-task-v4/1",candidate,disposition:"PREPARED_NOT_AUTHORIZED",model:MODEL,provider:PROVIDER,
  providerConfig:PROVIDER_CONFIG,tool:RECOVERY_TOOL,maxModelCalls:MAX_CAMPAIGN_CALLS,maxResponsesPerSlot:MAX_RESPONSES,maxRecallCallsPerSlot:1,maxRepairCallsPerSlot:1,
  pairCount:8,slotCount:16,querySha256:sha(inputs.query),oracle:inputs.oracle,cohorts,tasks,executionOrder:tasks.map(t=>t.taskId),
  sourceHashes:Object.fromEntries(Object.entries(prior.sourceHashes).filter(([path])=>path.startsWith("scripts/dominance/w05-graphql-task-v4-"))),
  installationPath:"installation.json",installationSha256:sha(readFileSync(join(packetRoot,"installation.json"))),
  earliestRawRecordExpiry:Math.min(...tasks.map(t=>t.rawRecordExpiresAt)),providerAuthorized:false,modelCalls:0,
  privacy:{answerKeyIncluded:false,privateWorldsIncluded:false,fullOriginalSchemaIncludedForRequestedRecall:true},
  scope:"Fresh eight-task research packet. Complete installed views and actual raw/2 records; all provider slots pending. Original38-case cohorts unchanged, not rerun."};
 dump(join(packetRoot,"manifest.json"),packet);
 const privateSources={};for(const stem of ["fixtures","grade"]){
  const name="w05-graphql-task-v4-"+stem+".mjs",source=readFileSync(join("scripts/dominance",name));copyFileSync(join("scripts/dominance",name),join(privateRoot,name));privateSources[name]=sha(source);
 }
 dump(join(privateRoot,"key.json"),{schema:"hugr-lean/dominance/w05-task-v4-key/1",candidate,packetManifestSha256:sha(readFileSync(join(packetRoot,"manifest.json"))),
  graphql:"16.11.0",sourceHashes:privateSources,executionContract:{sourceCandidate:candidate,fixtures:"scripts/dominance/w05-graphql-task-v4-fixtures.mjs",
   grader:"scripts/dominance/w05-graphql-task-v4-grade.mjs",copiedModulesAreSourceReceipts:true,relativeImportsUseEvaluatedCheckout:true},
  cases:keys,slots:tasks.map(t=>({taskId:t.taskId,caseId:t.caseId,lane:t.lane}))});
 result.disposition="V4_INSTALLED_PACKET_PREPARED_NOT_AUTHORIZED";result.pairs=8;result.slots=16;result.cohorts=cohorts;
 result.packetManifestSha256=sha(readFileSync(join(packetRoot,"manifest.json")));result.privateKeySha256=sha(readFileSync(join(privateRoot,"key.json")));
 result.earliestRawRecordExpiry=packet.earliestRawRecordExpiry;result.privateReferenceChecks=keys.map(k=>({caseId:k.caseId,...k.referenceGrade}));
 result.packetDirectory="packet";result.privateDirectory="private";result.installedRecallsReused=8;result.publicPromptsContainExpectedAnswers=false;
}catch(error){errors.push({stage:"fatal",error:String(error),stack:String(error?.stack??"").split("\n").slice(0,8)});process.exitCode=1;}
finally{inputs.close();dump(join(out,"report.json"),result);console.log("TASK_V4_PREPARE "+JSON.stringify({disposition:result.disposition,pairs:result.pairs,slots:result.slots,errors,cohorts:result.cohorts,modelCalls:0}));}
