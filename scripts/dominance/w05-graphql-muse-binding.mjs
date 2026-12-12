// Additive Muse policy binding. The original V4 packet, private key, installation
// receipt, messages and raw records are read only; no replacement capture occurs.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {execFileSync} from "node:child_process";
import {readFileSync,realpathSync,writeFileSync} from "node:fs";
import {dirname,join,resolve,sep} from "node:path";
import {fileURLToPath,pathToFileURL} from "node:url";
import {validatePacket} from "./w05-graphql-task-v4-execute.mjs";
import {MODEL,PROVIDER,PROVIDER_CONFIG,RECOVERY_TOOL,makePayload} from "./w05-graphql-muse-provider.mjs";

const repository=resolve(dirname(fileURLToPath(import.meta.url)),"../..");
const sha=bytes=>createHash("sha256").update(bytes).digest("hex");
const schema="hugr-lean/dominance/w05-graphql-muse-binding/1";
const original=Object.freeze({
  candidate:"0e63f92cfd560e1a2a5a0854f9dcdc9b73eac9ac",
  manifestSha256:"43b208d81a0a34aa10578da17bf4382da095c9db6aca748e8fae52a0856c5e03",
  privateKeySha256:"65c017ca925e565d2c7ba42a299506c9cb7348f3f497d319e375756f9babbf67",
  archiveSha256:"1e817ecfe8b2b086e6b3d20106bbe400fbbd47a0bee1686f0228f9662792e8f1"
});
const sourcePaths=["binding","binding-controls","execute","policy-controls","provider"]
  .map(name=>"scripts/dominance/w05-graphql-muse-"+name+".mjs").sort();
const bindingKeys=["schema","original","campaignCandidate","campaignSourceHashes","model","provider",
  "providerConfig","tool","executionOrder","firstPayloads"].sort();
const gitEnv=()=>Object.fromEntries(Object.entries(process.env).filter(([key])=>key!=="OPENROUTER_API_KEY"));
const git=args=>execFileSync("git",args,{cwd:repository,env:gitEnv(),encoding:"utf8",timeout:30000}).trim();

function originalInput(prepared,deps){
  // The archive digest identifies the already audited download; this API pins
  // its manifest/key bytes. The workflow separately verifies the archive itself.
  assert.equal(realpathSync(process.cwd()),realpathSync(repository),"REPOSITORY_CWD_REQUIRED");
  assert.equal(sha(readFileSync(join(prepared,"packet","manifest.json"))),original.manifestSha256,"ORIGINAL_MANIFEST_CHANGED");
  assert.equal(sha(readFileSync(join(prepared,"private","key.json"))),original.privateKeySha256,"ORIGINAL_PRIVATE_KEY_CHANGED");
  const input=validatePacket(prepared,deps);
  assert.equal(input.manifest.candidate,original.candidate,"ORIGINAL_CANDIDATE_CHANGED");
  return input;
}

function firstPayloads(input){
  return input.slots.map(slot=>({taskId:slot.t.taskId,payloadSha256:sha(JSON.stringify(makePayload(slot.prompt.messages)))}));
}

function validateBinding(binding,input){
  assert.deepEqual(Object.keys(binding).sort(),bindingKeys,"MUSE_BINDING_FIELDS_CHANGED");
  assert.equal(binding.schema,schema,"MUSE_BINDING_SCHEMA_CHANGED");
  assert.deepEqual(binding.original,original,"MUSE_ORIGINAL_PINS_CHANGED");
  assert.equal(MODEL,"meta/muse-ember-1.1:free");assert.equal(PROVIDER,"meta");
  assert.equal(binding.model,MODEL,"MUSE_MODEL_CHANGED");
  assert.equal(binding.provider,PROVIDER,"MUSE_PROVIDER_CHANGED");
  assert.deepEqual(binding.providerConfig,PROVIDER_CONFIG,"MUSE_CONFIG_CHANGED");
  assert.deepEqual(binding.tool,RECOVERY_TOOL,"MUSE_TOOL_CHANGED");
  assert.match(binding.campaignCandidate,/^[a-f0-9]{40}$/u,"MUSE_CAMPAIGN_COMMIT");
  assert.equal(git(["rev-parse",binding.campaignCandidate+"^{commit}"]),binding.campaignCandidate,"MUSE_CAMPAIGN_COMMIT");
  assert.deepEqual(Object.keys(binding.campaignSourceHashes).sort(),sourcePaths,"MUSE_SOURCE_SET_CHANGED");
  for(const path of sourcePaths){
    const digest=binding.campaignSourceHashes[path];assert.match(digest,/^[a-f0-9]{64}$/u,"MUSE_SOURCE_HASH");
    assert.equal(sha(readFileSync(join(repository,path))),digest,"MUSE_SOURCE_CHANGED: "+path);
    const committed=execFileSync("git",["show",binding.campaignCandidate+":"+path],{cwd:repository,env:gitEnv(),timeout:30000});
    assert.equal(sha(committed),digest,"MUSE_COMMITTED_SOURCE_CHANGED: "+path);
  }
  assert.deepEqual(binding.executionOrder,input.manifest.executionOrder,"MUSE_ORDER_CHANGED");
  assert.deepEqual(binding.firstPayloads,firstPayloads(input),"MUSE_FIRST_PAYLOAD_CHANGED");
}

export function createMuseBinding(prepared,deps,outFile){
  prepared=resolve(prepared);deps=resolve(deps);outFile=resolve(outFile);
  const preparedReal=realpathSync(prepared),parentReal=realpathSync(dirname(outFile));
  assert.ok(parentReal!==preparedReal&&!parentReal.startsWith(preparedReal+sep),"SEPARATE_BINDING_OUTPUT_REQUIRED");
  const input=originalInput(prepared,deps),campaignCandidate=git(["rev-parse","HEAD"]);
  if(process.env.GITHUB_SHA!==undefined)assert.equal(campaignCandidate,process.env.GITHUB_SHA,"CAMPAIGN_HEAD_MISMATCH");
  const binding={schema,original:{...original},campaignCandidate,
    campaignSourceHashes:Object.fromEntries(sourcePaths.map(path=>[path,sha(readFileSync(join(repository,path)))])),
    model:MODEL,provider:PROVIDER,providerConfig:structuredClone(PROVIDER_CONFIG),tool:structuredClone(RECOVERY_TOOL),
    executionOrder:[...input.manifest.executionOrder],firstPayloads:firstPayloads(input)};
  validateBinding(binding,input);
  writeFileSync(outFile,JSON.stringify(binding,null,2)+"\n",{flag:"wx"});
  return binding;
}

export function validateMuseBinding(prepared,bindingFile,deps){
  const input=originalInput(resolve(prepared),resolve(deps)),bytes=readFileSync(resolve(bindingFile));
  const museBinding=JSON.parse(new TextDecoder("utf-8",{fatal:true,ignoreBOM:true}).decode(bytes));
  validateBinding(museBinding,input);
  return {...input,museBinding,museBindingSha256:sha(bytes),
    museFirstPayloadHashes:Object.fromEntries(museBinding.firstPayloads.map(row=>[row.taskId,row.payloadSha256]))};
}

if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
  const args=process.argv.slice(2);assert.equal(args.length,3,"prepared-root oracle-deps output-file");
  const [prepared,deps,outFile]=args.map(path=>resolve(path));process.chdir(repository);
  const binding=createMuseBinding(prepared,deps,outFile);
  console.log(JSON.stringify({disposition:"MUSE_BINDING_CREATED",campaignCandidate:binding.campaignCandidate,
    museBindingSha256:sha(readFileSync(outFile)),slots:binding.firstPayloads.length,modelCalls:0,producerRequests:0,cliRecallCalls:0}));
}
