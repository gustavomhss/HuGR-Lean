// Offline witnesses for the separate binding. Only disposable binding files are
// changed; the complete original preparation and all source files stay intact.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {existsSync,lstatSync,mkdirSync,readFileSync,readdirSync,realpathSync,writeFileSync} from "node:fs";
import {dirname,join,relative,resolve,sep} from "node:path";
import {fileURLToPath} from "node:url";
import {createMuseBinding,validateMuseBinding} from "./w05-graphql-muse-binding.mjs";

const args=process.argv.slice(2);assert.equal(args.length,3,"prepared-root oracle-deps output");
const [prepared,deps,out]=args.map(path=>resolve(path));
const repository=resolve(dirname(fileURLToPath(import.meta.url)),"../..");process.chdir(repository);
assert.ok(out!==prepared&&!out.startsWith(prepared+sep)&&!prepared.startsWith(out+sep),"SEPARATE_OUTPUT_REQUIRED");
assert.equal(existsSync(out),false,"OUTPUT_ALREADY_EXISTS");
let ancestor=out;while(!existsSync(ancestor))ancestor=dirname(ancestor);
const actualOut=resolve(realpathSync(ancestor),relative(ancestor,out)),actualInput=realpathSync(prepared);
assert.ok(actualOut!==actualInput&&!actualOut.startsWith(actualInput+sep)&&!actualInput.startsWith(actualOut+sep),"SEPARATE_OUTPUT_REQUIRED");
const sha=bytes=>createHash("sha256").update(bytes).digest("hex");
const dump=(path,value)=>writeFileSync(path,JSON.stringify(value,null,2)+"\n",{flag:"wx"});
function inventory(root){
  const rows=[];
  function visit(directory){
    for(const name of readdirSync(directory).sort()){
      const path=join(directory,name),stat=lstatSync(path);assert.equal(stat.isSymbolicLink(),false,"INPUT_SYMLINK");
      if(stat.isDirectory())visit(path);
      else{assert.ok(stat.isFile());const bytes=readFileSync(path);rows.push({path:relative(root,path),bytes:bytes.length,sha256:sha(bytes)});}
    }
  }
  visit(root);return rows;
}
const before=inventory(prepared),manifest=JSON.parse(readFileSync(join(prepared,"packet","manifest.json"),"utf8"));
const paths=[...Object.keys(manifest.sourceHashes),...["binding","binding-controls","execute","policy-controls","provider"]
  .map(name=>"scripts/dominance/w05-graphql-muse-"+name+".mjs")].sort();
const sources=()=>Object.fromEntries(paths.map(path=>[path,sha(readFileSync(join(repository,path)))]));
const sourceBefore=sources(),controls=[],errors=[];
mkdirSync(out,{recursive:true});
const bindingFile=join(out,"binding.json");let binding;
function check(label,fn){
  try{controls.push({label,passed:true,...fn()});}
  catch(error){controls.push({label,passed:false});errors.push({label,name:error?.name??"Error",code:error?.code??null,message:String(error?.message??error).slice(0,1000)});}
}
try{
  binding=createMuseBinding(prepared,deps,bindingFile);
  check("original packet with a separate valid Muse binding",()=>{
    const result=validateMuseBinding(prepared,bindingFile,deps);
    assert.equal(result.slots.length,16);assert.equal(result.manifestSha256,binding.original.manifestSha256);
    assert.equal(result.manifest.model,"nvidia/nemotron-3-ultra-550b-a55b:free");
    assert.deepEqual(result.manifest,manifest);assert.deepEqual(result.museBinding,binding);
    assert.deepEqual(Object.keys(result.museFirstPayloadHashes),manifest.executionOrder);
    assert.deepEqual(result.museFirstPayloadHashes,Object.fromEntries(binding.firstPayloads.map(row=>[row.taskId,row.payloadSha256])));
    return {slots:16,museBindingSha256:result.museBindingSha256,originalManifestSha256:result.manifestSha256};
  });
  const probes=[
    {name:"model",expected:"MUSE_MODEL_CHANGED",change:b=>{b.model="nvidia/nemotron-3-ultra-550b-a55b:free";}},
    {name:"first-payload",expected:"MUSE_FIRST_PAYLOAD_CHANGED",change:b=>{b.firstPayloads[0].payloadSha256="0".repeat(64);}},
    {name:"execution-order",expected:"MUSE_ORDER_CHANGED",change:b=>{[b.executionOrder[0],b.executionOrder[1]]=[b.executionOrder[1],b.executionOrder[0]];}},
    {name:"source-hash",expected:"MUSE_SOURCE_CHANGED",change:b=>{b.campaignSourceHashes[Object.keys(b.campaignSourceHashes)[0]]="0".repeat(64);}}
  ];
  for(const probe of probes)check("changed binding "+probe.name+" is rejected",()=>{
    const changed=structuredClone(binding);probe.change(changed);const path=join(out,probe.name+".json");dump(path,changed);
    let caught;try{validateMuseBinding(prepared,path,deps);}catch(error){caught=error;}
    assert.equal(caught?.code,"ERR_ASSERTION","must reject the intended binding defect");
    assert.ok(caught.message.startsWith(probe.expected),"unexpected rejection: "+String(caught.message).slice(0,300));
    return {expectedRejection:probe.expected,observedRejection:{name:caught.name,code:caught.code,message:caught.message.slice(0,1000)},
      changedBinding:{path:relative(out,path),sha256:sha(readFileSync(path))}};
  });
}catch(error){errors.push({label:"binding setup",name:error?.name??"Error",code:error?.code??null,message:String(error?.message??error).slice(0,1000)});}
finally{
  const after=inventory(prepared),sourceAfter=sources();
  try{assert.deepEqual(after,before);assert.deepEqual(sourceAfter,sourceBefore);}
  catch(error){errors.push({label:"original input and sources unchanged",message:String(error.message).slice(0,1000)});}
  const passed=controls.length===5&&controls.every(row=>row.passed)&&errors.length===0;
  const report={schema:"hugr-lean/dominance/w05-graphql-muse-binding-controls/1",candidate:process.env.GITHUB_SHA??binding?.campaignCandidate??null,
    disposition:passed?"MUSE_BINDING_CONTROLS_PASS":"HOLD_MUSE_BINDING_CONTROLS",originalCandidate:manifest.candidate,
    museBindingSha256:existsSync(bindingFile)?sha(readFileSync(bindingFile)):null,controls,errors,
    originalBefore:before,originalAfter:after,sourceBefore,sourceAfter,
    modelCalls:0,providerRequests:0,producerRequests:0,cliRecallCalls:0,installationCalls:0};
  dump(join(out,"report.json"),report);
  console.log(JSON.stringify({disposition:report.disposition,controls:controls.length,errors,modelCalls:0}));
  if(!passed)process.exitCode=1;
}
