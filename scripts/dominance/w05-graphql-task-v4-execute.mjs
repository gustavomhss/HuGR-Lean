// Future one-shot execution entry. Current preparation uses --validate-only,
// has no provider credential, and makes zero network/provider requests.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {execFile} from "node:child_process";
import {promisify} from "node:util";
import {createRequire} from "node:module";
import {readFileSync,writeFileSync,mkdirSync,existsSync} from "node:fs";
import {mkdtemp,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join,resolve,sep} from "node:path";
import {pathToFileURL} from "node:url";
import {setTimeout as sleep} from "node:timers/promises";
import {createTaskV4Fixtures} from "./w05-graphql-task-v4-fixtures.mjs";
import {executeWorlds,grade} from "./w05-graphql-task-v4-grade.mjs";
import {preparePostInstallations,assertPostInstallations} from "./w05-graphql-post-install.mjs";
import {MODEL,PROVIDER,PROVIDER_CONFIG,RECOVERY_TOOL,MAX_CAMPAIGN_CALLS,MAX_RESPONSES,
  makePayload,publicTaskInstruction,inspectUsage,validateProviderResponse,runConversation,sumUsage} from "./w05-graphql-task-v4-provider.mjs";

const sha=x=>createHash("sha256").update(x).digest("hex");
const read=path=>JSON.parse(readFileSync(path,"utf8"));
const dump=(path,x)=>writeFileSync(path,JSON.stringify(x,null,2)+"\n");
const exact=bytes=>{const text=new TextDecoder("utf-8",{fatal:true,ignoreBOM:true}).decode(bytes);assert.ok(Buffer.from(text).equals(bytes));return text;};
function inside(root,path){const p=resolve(root,path);assert.ok(p.startsWith(resolve(root)+sep),"PACKET_PATH");return p;}

export function validatePacket(prepared,deps){
  const packet=join(prepared,"packet"),manifestBytes=readFileSync(join(packet,"manifest.json")),manifest=JSON.parse(exact(manifestBytes));
  assert.equal(manifest.schema,"hugr-lean/dominance/w05-task-v4/1");assert.match(manifest.candidate,/^[a-f0-9]{40}$/u);
  assert.equal(manifest.model,MODEL);assert.equal(manifest.provider,PROVIDER);
  assert.deepEqual(manifest.providerConfig,PROVIDER_CONFIG);assert.deepEqual(manifest.tool,RECOVERY_TOOL);
  assert.equal(manifest.maxModelCalls,MAX_CAMPAIGN_CALLS);assert.equal(manifest.maxResponsesPerSlot,MAX_RESPONSES);
  assert.equal(manifest.maxRecallCallsPerSlot,1);assert.equal(manifest.maxRepairCallsPerSlot,1);
  assert.equal(manifest.tasks.length,16);assert.equal(manifest.slotCount,16);assert.equal(manifest.pairCount,8);
  assert.ok(manifest.earliestRawRecordExpiry>Date.now(),"EXPIRED_PACKET");
  const sources=Object.entries(manifest.sourceHashes);assert.ok(sources.length>=8);
  for(const [path,digest] of sources){assert.match(path,/^scripts\/dominance\/w05-graphql-task-v4-[a-z-]+\.mjs$/u);assert.equal(sha(readFileSync(path)),digest,"SOURCE_CHANGED: "+path);}
  assert.equal(manifest.installationPath,"installation.json");
  const installationBytes=readFileSync(inside(packet,manifest.installationPath));assert.equal(sha(installationBytes),manifest.installationSha256,"INSTALLATION_CHANGED");
  const installation=JSON.parse(exact(installationBytes));assert.equal(installation.candidate,manifest.candidate);
  assert.equal(installation.finalInstallationAudit.unchanged,true);
  for(const [path,digest] of sources)assert.equal(installation.sourceHashes[path],digest,"INSTALLATION_SOURCE_CHANGED: "+path);
  const g=createRequire(join(resolve(deps),"package.json"))("graphql");assert.equal(g.version,"16.11.0");
  const {query,cases}=createTaskV4Fixtures(g);assert.equal(cases.length,8);assert.equal(sha(query),manifest.querySha256);
  const key=read(join(prepared,"private","key.json"));assert.equal(key.packetManifestSha256,sha(manifestBytes));
  assert.equal(key.candidate,manifest.candidate);assert.equal(key.cases.length,8);assert.equal(key.slots.length,16);
  const byCase=new Map(cases.map(c=>[c.id,c])),slots=[];
  for(const t of manifest.tasks){
    assert.match(t.taskId,/^v4-[a-f0-9]{24}$/u);assert.ok(t.lane==="baseline"||t.lane==="candidate");
    const c=byCase.get(t.caseId);assert.ok(c);assert.equal(t.index,c.index);assert.equal(t.layout,c.layout);assert.equal(t.domain,c.domain);
    assert.equal(t.promptPath,"prompts/"+t.taskId+".json");assert.equal(t.sourcePath,"sources/"+c.index+".bin");
    assert.equal(t.viewPath,"views/"+t.lane+"/"+c.index+".txt");
    assert.match(t.recallId,/^[a-f0-9]{32}$/u);assert.equal(t.rawRecordPath,"raw-records/"+t.recallId+".json");
    assert.equal(t.maxModelCalls,3);assert.equal(t.maxRecallCalls,1);assert.equal(t.maxRepairCalls,1);
    const promptBytes=readFileSync(inside(packet,t.promptPath));assert.equal(sha(promptBytes),t.promptSha256);
    const prompt=JSON.parse(exact(promptBytes));assert.deepEqual(Object.keys(prompt).sort(),["messages","taskId"]);assert.equal(prompt.taskId,t.taskId);
    assert.equal(prompt.messages.length,1);assert.equal(prompt.messages[0].role,"user");assert.equal(typeof prompt.messages[0].content,"string");
    assert.equal(sha(JSON.stringify(makePayload(prompt.messages))),t.payloadSha256);
    const sourceBytes=readFileSync(inside(packet,t.sourcePath));assert.equal(sha(sourceBytes),t.sourceSha256);assert.equal(sourceBytes.length,t.sourceBytes);
    const source=exact(sourceBytes);assert.equal(source,c.source);
    const viewBytes=readFileSync(inside(packet,t.viewPath));assert.equal(sha(viewBytes),t.viewSha256,"VIEW_CHANGED");assert.equal(viewBytes.length,t.viewBytes);
    if(t.lane==="baseline")assert.ok(viewBytes.equals(sourceBytes),"BASELINE_VIEW_CHANGED");
    const instruction=publicTaskInstruction(c.task);assert.equal(sha(instruction),t.publicInstructionSha256,"INSTRUCTION_CHANGED");
    assert.deepEqual(prompt.messages,[{role:"user",content:instruction+"\n\nSchema output:\n"+exact(viewBytes)}],"PROMPT_VIEW_BINDING_CHANGED");
    const rawBytes=readFileSync(inside(packet,t.rawRecordPath));assert.equal(sha(rawBytes),t.rawRecordSha256);
    const record=JSON.parse(exact(rawBytes));assert.deepEqual(Object.keys(record).sort(),["createdAt","expiresAt","format","id","text"]);
    assert.equal(record.format,"hugr-lean/raw/2");assert.equal(record.id,t.recallId);assert.equal(record.text,source);
    assert.equal(record.expiresAt,t.rawRecordExpiresAt);assert.ok(record.expiresAt>Date.now());
    assert.ok(Number.isSafeInteger(record.createdAt)&&record.createdAt>=0);assert.equal(record.expiresAt-record.createdAt,7*24*60*60*1000);
    const expected=executeWorlds(g,c.schema,c.fixture,c.task,g.parse(c.task.document)),k=key.cases.find(x=>x.caseId===c.id);assert.ok(k);
    assert.deepEqual(k.expected,expected);assert.equal(k.sourceSha256,t.sourceSha256);assert.equal(k.referenceDocument,c.task.document);
    assert.deepEqual(k.variables,c.task.variables);assert.deepEqual(k.variableNames,c.task.variableNames);
    assert.equal(grade(g,c.schema,c.fixture,c.task,{expected},c.task.document).correct,true);
    slots.push({t,c,prompt,source,sourceBytes,rawBytes,key:{expected}});
  }
  assert.equal(new Set(slots.map(s=>s.t.taskId)).size,16);assert.equal(new Set(slots.map(s=>s.t.recallId)).size,8);
  assert.equal(manifest.earliestRawRecordExpiry,Math.min(...slots.map(s=>s.t.rawRecordExpiresAt)),"EXPIRY_SUMMARY_CHANGED");
  assert.deepEqual(key.slots,slots.map(s=>({taskId:s.t.taskId,caseId:s.t.caseId,lane:s.t.lane})),"PRIVATE_SLOT_BINDING_CHANGED");
  assert.deepEqual(manifest.executionOrder,slots.map(s=>s.t.taskId));
  for(let index=0;index<8;index++){
    const pair=slots.slice(index*2,index*2+2);assert.equal(pair[0].t.index,index);assert.equal(pair[1].t.index,index);
    assert.deepEqual(pair.map(s=>s.t.lane),index%2===0?["baseline","candidate"]:["candidate","baseline"]);
    assert.equal(pair[0].t.sourceSha256,pair[1].t.sourceSha256);assert.equal(pair[0].t.recallId,pair[1].t.recallId);
    assert.equal(pair[0].t.publicInstructionSha256,pair[1].t.publicInstructionSha256);
  }
  return {packet,manifest,manifestSha256:sha(manifestBytes),slots,g,installation};
}

export async function main(args){
  assert.equal(args.length,7,"prepared numeric-input base-repo control-repo oracle-deps output --validate-only|--execute");
  const [prepared,numericRoot,baseRepo,controlRepo,deps,out]=args.slice(0,6).map(x=>resolve(x)),mode=args[6];
  assert.ok(mode==="--validate-only"||mode==="--execute");assert.equal(existsSync(out),false,"OUTPUT_ALREADY_EXISTS");
  const input=validatePacket(prepared,deps);mkdirSync(out,{recursive:true});
  const records=input.slots.map(s=>({taskId:s.t.taskId,caseId:s.t.caseId,lane:s.t.lane,state:"NOT_SUBMITTED",requests:[],cycle:null}));
  const result={schema:"hugr-lean/dominance/w05-task-v4-execution/1",candidate:process.env.GITHUB_SHA??null,
    inputCandidate:input.manifest.candidate,manifestSha256:input.manifestSha256,mode,model:MODEL,provider:PROVIDER,
    disposition:"V4_EXECUTION_NOT_STARTED",submitted:0,knownCostUsd:0,unknownUsageRequests:0,stopReason:null,quota:null,
    records,modelCalls:0,providerAuthorized:mode==="--execute",productionQualified:false};
  const checkpoint=()=>{
    const requests=records.flatMap(r=>r.requests),known=requests.filter(x=>x.usage!==null).map(x=>x.usage);
    result.unknownUsageRequests=requests.filter(x=>x.usage===null).length;
    result.accountedUsage=sumUsage(known);result.accountedUsageIsComplete=result.unknownUsageRequests===0;
    result.knownCostUsd=known.reduce((n,u)=>n+u.costUsd,0);
    dump(join(out,"report.json"),result);
  };
  if(mode==="--validate-only"){
    result.disposition="V4_EXECUTOR_PREFLIGHT_PASS_NO_PROVIDER";
    checkpoint();console.log(JSON.stringify({disposition:result.disposition,slots:16,modelCalls:0}));return;
  }
  // This explicit mode is intentionally absent from the preparation workflow.
  const apiKey=process.env.OPENROUTER_API_KEY;
  delete process.env.OPENROUTER_API_KEY;
  const exec=promisify(execFile);let lanes,temporary,nextStart=0;
  checkpoint();
  try{
    assert.ok(apiKey,"MISSING_OPENROUTER_KEY");
    temporary=await mkdtemp(join(tmpdir(),"lean-task-v4-execute-"));
    lanes=preparePostInstallations({packageBaseRepo:baseRepo,baselineRepo:controlRepo,fixtureRoot:temporary,
      numericNative:read(join(numericRoot,"native","report.json")),certificatePath:"/dev/null"});
    assert.deepEqual(lanes.proof.installedInventories,input.installation.installationProof.installedInventories);
    const lane=lanes.candidateLane,rawDirectory=join(lane.env.HOME,".cache","hugr-lean","raw");
    mkdirSync(rawDirectory,{recursive:true,mode:0o700});
    for(const s of input.slots){const target=join(rawDirectory,s.t.recallId+".json");if(!existsSync(target))writeFileSync(target,s.rawBytes,{mode:0o600,flag:"wx"});}
    const childEnv={};for(const k of ["HOME","PATH","LANG","LC_ALL","TZ","TMPDIR"])if(lane.env[k]!==undefined)childEnv[k]=lane.env[k];
    assert.equal(childEnv.OPENROUTER_API_KEY,undefined);
    result.installationProof=lanes.proof;checkpoint();
    const quotaResponse=await fetch("https://openrouter.ai/api/v1/key",{method:"GET",redirect:"error",signal:AbortSignal.timeout(15000),headers:{Authorization:"Bearer "+apiKey}});
    assert.ok(quotaResponse.ok,"QUOTA_HTTP_FAILURE");const q=(await quotaResponse.json())?.data?.free_model_daily_requests;
    assert.ok(q&&[q.used,q.limit,q.remaining].every(x=>Number.isSafeInteger(x)&&x>=0),"MISSING_FREE_QUOTA");
    result.quota={used:q.used,limit:q.limit,remaining:q.remaining};assert.ok(q.remaining>=MAX_CAMPAIGN_CALLS,"INSUFFICIENT_FREE_QUOTA");
    checkpoint();
    for(let i=0;i<input.slots.length;i++){
      const s=input.slots[i],record=records[i],slotOut=join(out,s.t.taskId);mkdirSync(slotOut);
      record.state="RUNNING";checkpoint();
      const request=async(payload,turn)=>{
        assert.ok(result.submitted<MAX_CAMPAIGN_CALLS);assert.ok(turn<MAX_RESPONSES);
        await sleep(Math.max(0,nextStart-performance.now()));nextStart=performance.now()+3300;
        const bytes=Buffer.from(JSON.stringify(payload));if(turn===0)assert.equal(sha(bytes),s.t.payloadSha256);
        const n=String(turn+1).padStart(2,"0"),row={turn:turn+1,state:"SUBMITTED",requestSha256:sha(bytes),requestPath:s.t.taskId+"/"+n+".request.json",usage:null};
        writeFileSync(join(out,row.requestPath),bytes);record.requests.push(row);result.submitted++;result.modelCalls++;checkpoint();
        const start=performance.now();
        try{
          const response=await fetch("https://openrouter.ai/api/v1/chat/completions",{method:"POST",redirect:"error",signal:AbortSignal.timeout(300000),headers:{Authorization:"Bearer "+apiKey,"Content-Type":"application/json"},body:bytes});
          const raw=Buffer.from(await response.arrayBuffer());row.httpStatus=response.status;row.responseSha256=sha(raw);row.responseBytes=raw.length;
          assert.ok(raw.length<=4*1024*1024,"PROVIDER_BODY_BOUND");assert.equal(raw.includes(Buffer.from(apiKey)),false,"CREDENTIAL_IN_PROVIDER_BODY");
          row.responsePath=s.t.taskId+"/"+n+".response.json";writeFileSync(join(out,row.responsePath),raw);
          const value=JSON.parse(exact(raw));
          // Preserve any known usage even if identity/finish validation later fails.
          if(value?.usage){try{row.usage=inspectUsage(value.usage,{requireZeroCost:false});}catch{row.rawUsage=value.usage;}}
          row.reportedModel=typeof value?.model==="string"?value.model:null;
          row.reportedProvider=typeof value?.provider==="string"?value.provider:null;
          row.finishReason=value?.choices?.[0]?.finish_reason??null;
          assert.ok(response.ok,"PROVIDER_HTTP_FAILURE");const checked=validateProviderResponse(value);
          row.usage=checked.usage;row.reportedModel=value.model;row.reportedProvider=value.provider;row.finishReason=checked.finishReason;
          row.state="RESPONSE_RECEIVED";return checked;
        }catch(error){row.state="PROVIDER_FAULT";row.errorType=error?.name??"Error";throw error;}
        finally{row.elapsedMs=performance.now()-start;checkpoint();}
      };
      const recall=async()=>{
        assert.ok(s.t.rawRecordExpiresAt>Date.now(),"EXPIRED_RECALL");
        assert.equal(sha(readFileSync(join(rawDirectory,s.t.recallId+".json"))),s.t.rawRecordSha256);
        const start=performance.now(),r=await exec(process.execPath,[lane.cli,"recall",s.t.recallId],{cwd:temporary,env:childEnv,encoding:"buffer",timeout:20000,maxBuffer:8*1024*1024});
        assert.equal(r.stderr.length,0);assert.ok(r.stdout.equals(s.sourceBytes),"INSTALLED_RECALL_MISMATCH");
        const path=s.t.taskId+"/requested-recall.bin";writeFileSync(join(out,path),r.stdout);
        record.recall={path,recallId:s.t.recallId,sha256:sha(r.stdout),bytes:r.stdout.length,elapsedMs:performance.now()-start,actualInstalledCli:true};checkpoint();
        return exact(r.stdout);
      };
      record.cycle=await runConversation({messages:s.prompt.messages,tool:input.manifest.tool,request,
        grade:answer=>grade(input.g,s.c.schema,s.c.fixture,s.c.task,s.key,answer),recall});
      // Raw replies/requests already retain all messages; keep the compact cycle receipt too.
      delete record.cycle.history;record.state=record.cycle.state;checkpoint();
    }
    result.finalInstallationAudit=assertPostInstallations(lanes.baselineLane,lanes.candidateLane,lanes.proof);
    for(const s of input.slots)assert.equal(sha(readFileSync(join(rawDirectory,s.t.recallId+".json"))),s.t.rawRecordSha256);
    result.byLane=Object.fromEntries(["baseline","candidate"].map(lane=>{
      const rows=records.filter(r=>r.lane===lane);return [lane,{slots:rows.length,firstScreenCorrect:rows.filter(r=>r.cycle.firstScreenCorrect).length,
        firstAnswerCount:rows.filter(r=>r.cycle.firstAnswerCorrect!==null).length,noAnswerSlots:rows.filter(r=>r.cycle.firstAnswerCorrect===null).length,
        firstAnswerCorrect:rows.filter(r=>r.cycle.firstAnswerCorrect).length,finalCorrect:rows.filter(r=>r.cycle.finalCorrect).length,
        recalls:rows.reduce((n,r)=>n+r.cycle.recallCalls,0),repairs:rows.reduce((n,r)=>n+r.cycle.repairCalls,0),usage:sumUsage(rows.flatMap(r=>r.requests.map(x=>x.usage)))}];
    }));
    result.pairs=input.slots.filter(s=>s.t.lane==="candidate").map(s=>{
      const a=records.find(r=>r.caseId===s.t.caseId&&r.lane==="baseline"),b=records.find(r=>r.caseId===s.t.caseId&&r.lane==="candidate");
      return {caseId:s.t.caseId,layout:s.t.layout,firstAnswerRegression:a.cycle.firstAnswerCorrect===true&&b.cycle.firstAnswerCorrect!==true,
        finalRegression:a.cycle.finalCorrect&&!b.cycle.finalCorrect,baselineTotal:a.cycle.usage.totalTokens,candidateTotal:b.cycle.usage.totalTokens};
    });
    result.layoutTotals=["compact","pretty"].map(layout=>{const rows=result.pairs.filter(r=>r.layout===layout);return {layout,pairs:rows.length,
      baselineTotal:rows.reduce((n,r)=>n+r.baselineTotal,0),candidateTotal:rows.reduce((n,r)=>n+r.candidateTotal,0)};});
    const pass=result.unknownUsageRequests===0&&result.byLane.candidate.finalCorrect===8&&
      result.pairs.every(p=>!p.firstAnswerRegression&&!p.finalRegression)&&result.byLane.candidate.usage.totalTokens<result.byLane.baseline.usage.totalTokens;
    result.disposition=pass?"V4_BOUNDED_UTILITY_PASS_PRODUCTION_HOLD":"HOLD_V4_UTILITY_RESULT";
    if(!pass)process.exitCode=1;
  }catch(error){
    result.disposition="HOLD_V4_INCOMPLETE";
    for(const r of records)if(r.state==="RUNNING")r.state="INCOMPLETE";
    const message=String(error?.message??error);result.stopReason=(apiKey?message.replaceAll(apiKey,"[REDACTED]"):message).slice(0,1000);process.exitCode=1;
  }finally{
    try{checkpoint();}finally{if(temporary)await rm(temporary,{recursive:true,force:true});}
  }
  console.log(JSON.stringify({disposition:result.disposition,modelCalls:result.modelCalls,unknownUsageRequests:result.unknownUsageRequests,stopReason:result.stopReason}));
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href)await main(process.argv.slice(2));
