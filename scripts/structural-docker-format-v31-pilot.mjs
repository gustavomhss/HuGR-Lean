// Frozen typed Docker candidate: archived replay plus independently
// captured holdout. Actual installed recovery CLI; no native activation.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {createRequire} from "node:module";
import {readFileSync,writeFileSync,mkdirSync,mkdtempSync,rmSync} from "node:fs";
import {join,resolve} from "node:path";
import {tmpdir} from "node:os";
import {pathToFileURL} from "node:url";
import {spawnSync} from "node:child_process";
import {performance} from "node:perf_hooks";

const [root,dist,out]=process.argv.slice(2);assert.ok(root&&dist&&out);
const load=path=>import(pathToFileURL(resolve(dist,path)).href);
const {selectBoundDocker}=await load("profiles/structural/docker-bound-admission.js");
const {decodeBoundDocker}=await load("profiles/structural/docker-bound-decode.js");
const {prepareBoundDocker}=await load("cli/structural-bound-docker.js");
const {selectStructuralDocument}=await load("profiles/structural/document.js");
const {RawStore}=await load("raw/index.js");
const enc=createRequire(import.meta.url)(resolve(dist,"cli/structural-tokenizer-assets/tokenizer.cjs")).open();
const count=s=>enc.encode(s,[],[]).length,sha=s=>createHash("sha256").update(s,"utf8").digest("hex");
const utf8=b=>new TextDecoder("utf-8",{fatal:true,ignoreBOM:true}).decode(b);
const read=p=>utf8(readFileSync(p)),json=p=>JSON.parse(read(p)),bytes=s=>Buffer.byteLength(s,"utf8");
const old=json(join(root,"v30-receipt.json")),source=json(join(root,"v26-receipt.json")),captures=json(join(root,"v20-receipt.json"));
assert.equal(old.schema,"hugr-lean/docker-bound-typed-candidate/1");
assert.equal(old.admitted,21);assert.equal(old.exact,25);assert.equal(old.priorAdmissionsRetained,21);
assert.equal(source.rows.length,25);assert.equal(old.rows.length,25);
mkdirSync(out,{mode:0o700});
const privateRoot=mkdtempSync(join(tmpdir(),"lean-v31-")),home=join(privateRoot,"home"),emptyHome=join(privateRoot,"empty");
mkdirSync(home,{mode:0o700});mkdirSync(emptyHome,{mode:0o700});
const directory=join(home,".cache","hugr-lean","structural-docker"),cli=resolve(dist,"cli/index.js");
const env={...process.env,DOCKER_HOST:"unix:///var/run/docker.sock",LC_ALL:"C",TZ:"UTC"};
delete env.DOCKER_CONTEXT;
const installedEnv={PATH:process.env.PATH,HOME:home,LC_ALL:"C",TZ:"UTC"};
const obs=(command,output)=>({source:"shell",command,output,termination:{kind:"exited",code:0},completeness:"complete",presentation:"unknown"});
const archive=[],rows=[],controls={},owned=[],imageIds={};
let dockerVersion="",finished=false;
const images=["busybox:1.37.0","alpine:3.22"];
function recover(view,{expected,missing=false,otherHome=home,args=["recover","structural"]}={}){
  const r=spawnSync(process.execPath,[cli,...args],{env:{...installedEnv,HOME:otherHome},
    input:Buffer.isBuffer(view)?view:Buffer.from(view),timeout:15000,maxBuffer:1024*1024});
  assert.ifError(r.error);assert.notEqual(r.status,null);
  if(missing){assert.notEqual(r.status,0);assert.equal(r.stdout.length,0);assert.ok(r.stderr.length>0);}
  else {assert.equal(r.status,0,r.stderr.toString("utf8"));assert.equal(r.stderr.length,0);assert.deepEqual(r.stdout,Buffer.from(expected));}
}
async function validateRecovery(view,raw){
  assert.equal(decodeBoundDocker(view)?.raw,raw);
  recover(view,{expected:raw});
  recover(view.slice(0,-1),{missing:true});
  const id=/[a-f0-9]{12}/.exec(view);assert.ok(id);
  const changed=view.slice(0,id.index)+(id[0][0]==="0"?"1":"0")+id[0].slice(1)+view.slice(id.index+12);
  assert.notEqual(changed,view);recover(changed,{missing:true});
}
function docker(args){
  const r=spawnSync("docker",args,{env,timeout:120000,maxBuffer:4*1024*1024});
  assert.ifError(r.error);assert.equal(r.status,0,args[0]+": "+utf8(r.stderr).slice(-1000));return r;
}
const dockerText=args=>utf8(docker(args).stdout);
function make(name,i,state="running",image=0,port=false){
  return {name,state,image,port,cmd:state==="exited"?["sh","-c","exit "+(i%7)]:["sleep",String(600+(i%4)*30)],
    exit:state==="exited"?i%7:null};
}
const numbered=(prefix,i,width=3)=>prefix+"-"+String(i).padStart(width,"0");
// Fixed before capture, never rewritten based on measured compression.
// Natural short names, literal IDs, varied image/command/state associations.
const plans=[
  {name:"six-created",args:["ps","-a"],specs:Array.from({length:6},(_,i)=>({...make(numbered("api",i,2),i,"created"),cmd:["sleep","600"]}))},
  {name:"twelve-running",args:["ps"],specs:Array.from({length:12},(_,i)=>make(numbered("frontend",i,2),i,"running",i%2,i%4===0))},
  {name:"eighteen-batch",args:["ps","--all"],specs:Array.from({length:18},(_,i)=>make(numbered("batch",i),i,i%3===0?"exited":i%3===1?"created":"running",i%2,i%3===2&&i%5===0))},
  {name:"thirtysix-replicas",args:["ps","-a"],specs:Array.from({length:36},(_,i)=>({...make(numbered("worker",i),i,"created"),cmd:["sleep","600"]}))},
  {name:"fortyeight-services",args:["ps","--all"],specs:Array.from({length:48},(_,i)=>make(
    ["queue","billing","cache","search","auth","worker","metrics","proxy"][i%8]+"-"+["east","west","canary","stable","blue","green"][Math.floor(i/8)],
    i,i%4===0?"exited":i%4===1?"created":"running",i%2,i%4>=2&&i%7===0))},
  {name:"sixtyfour-mixed",args:["ps","-a"],specs:Array.from({length:64},(_,i)=>make(numbered("node",i),i,
    i%6===0?"exited":i%6===1?"created":"running",i%2,i%6>=2&&i%5===0))}
];
const headings=["CONTAINER ID","IMAGE","COMMAND","CREATED","STATUS","PORTS","NAMES"];
function inspect(raw,expected){
  assert.ok(raw.endsWith("\n")&&!raw.includes("\r"));
  const lines=raw.slice(0,-1).split("\n"),h=lines.shift(),starts=headings.map(x=>h.indexOf(x));
  assert.ok(starts.every((v,i)=>v>=0&&(i===0||v>starts[i-1])));
  const cells=line=>starts.map((v,i)=>line.slice(v,starts[i+1]??line.length).trimEnd());
  assert.deepEqual(cells(h),headings);
  const matrix=lines.map(cells),byId=new Map(expected.map(x=>[x.id.slice(0,12),x]));
  assert.equal(matrix.length,expected.length);assert.equal(new Set(matrix.map(r=>r[0])).size,matrix.length);
  for(const r of matrix){
    const x=byId.get(r[0]);assert.ok(x);assert.equal(r[6],x.name);assert.equal(r[1],images[x.image]);
    assert.ok(r[2].startsWith('"')&&r[2].endsWith('"')&&r[3].endsWith(" ago"));
    if(x.state==="created")assert.equal(r[4],"Created");
    else if(x.state==="running")assert.ok(r[4].startsWith("Up "));
    else assert.ok(r[4].startsWith("Exited ("+x.exit+") "));
    if(x.port&&x.state==="running")assert.match(r[5],/^127\.0\.0\.1:\d+->8080\/tcp$/);
    else if(!x.port)assert.equal(r[5],"");
  }
  return [headings,...matrix].map(r=>r.join("\t")).join("\n")+"\n";
}
function create(spec){
  assert.match(spec.name,/^[a-z][a-z0-9-]{0,48}$/);
  const args=["create","--name",spec.name,"--label","hugr-lean.holdout="+(process.env.GITHUB_RUN_ID??"local")];
  if(spec.port)args.push("--publish","127.0.0.1::8080/tcp");else args.push("--network","none");
  args.push(images[spec.image],...spec.cmd);
  const id=dockerText(args).trim();assert.match(id,/^[a-f0-9]{64}$/);owned.push({...spec,id});
}
function cleanup(){
  if(owned.length){docker(["rm","--force",...owned.map(x=>x.id)]);owned.length=0;}
}
function start(){
  const a=owned.filter(x=>x.state!=="created");
  if(a.length)docker(["start",...a.map(x=>x.id)]);
  for(const x of a.filter(x=>x.state==="exited"))assert.equal(dockerText(["wait",x.id]).trim(),String(x.exit));
}
function receipt(){
  return {schema:"hugr-lean/docker-bound-v31-installed-recovery-holdout/1",source:process.env.GITHUB_SHA??null,
    frozenTypedCandidate:"b659d2d38f26b3d99d8ca8902f6d361b69c56032",researchOnly:true,
    registeredRecoveryCommand:true,nativeActivation:false,providerCalls:0,floorPct:70,finished,
    strictHold:true,archivedExact:archive.filter(r=>r.exact).length,archivedAdmissions:archive.filter(r=>r.admitted).length,
    holdoutAdmissions:rows.filter(r=>r.admitted).length,holdoutCount:rows.length,
    allHoldoutPass:finished&&rows.length===plans.length&&rows.every(r=>r.admitted),
    controls,archive,rows,dockerVersion,images:imageIds,
    limitations:["Actual installed recovery of supplied candidate views; preparation is internal and not a native capture route",
      "Fresh six workloads captured on one Linux CI daemon; no model utility proof",
      "Below-floor workloads remain failures of coverage with byte-exact native fallback",
      "No portable qualification or merge authority"]};
}
const save=()=>writeFileSync(join(out,"receipt.json"),JSON.stringify(receipt(),null,2)+"\n");
save();
try{
  let example,legacyChecked=false;
  for(const [i,x] of old.rows.entries()){
    const s=source.rows[i],raw=read(join(root,"cases",String(i).padStart(2,"0"),"native.stdout"));
    assert.equal(x.caseIndex,i);assert.equal(s.caseIndex,i);assert.equal(x.rawHash,s.rawHash);
    assert.equal(sha(raw),x.rawHash);assert.equal(count(raw),x.nativeTokens);
    const command=s.cohort==="retained"?(s.name.includes("running-8")?"docker ps":"docker ps -a"):captures.rows.find(r=>r.name===s.name).command;
    const o=obs(command,raw),r=await prepareBoundDocker(o,count,directory);
    assert.equal(r.admitted,x.admitted);assert.equal(sha(r.selected),x.selectedHash);assert.equal(count(r.selected),x.selectedTokens);
    if(r.admitted){
      assert.ok(r.viewTokens*10<=r.originalTokens*3);await validateRecovery(r.selected,raw);
      if(s.cohort!=="retained")assert.equal(decodeBoundDocker(r.selected).tsv,read(join(root,"cases",String(i).padStart(2,"0"),"native.tsv")));
      example??={view:r.selected,raw};
    }else assert.equal(r.selected,raw);
    if(!legacyChecked){
      const v1=selectStructuralDocument(o,count);
      if(v1){recover(v1.text,{expected:raw,otherHome:emptyHome});legacyChecked=true;}
    }
    archive.push({caseIndex:i,name:x.name,label:x.label,admitted:r.admitted,exact:true,selectedHash:sha(r.selected),
      nativeTokens:x.nativeTokens,selectedTokens:count(r.selected)});
  }
  assert.ok(example&&legacyChecked);controls.portableV1WithoutLocalRecord=true;
  recover(example.view,{missing:true,otherHome:emptyHome});controls.missingNamespaceRefused=true;
  recover(Buffer.concat([Buffer.from(example.view),Buffer.from([0xff])]),{missing:true});controls.invalidUtf8Refused=true;
  recover("x".repeat(131073),{missing:true});controls.oversizedRefused=true;
  recover(example.view,{missing:true,args:["recover","structural","extra"]});controls.extraArgumentsRefused=true;
  // Expiry is verified through the actual default installed CLI namespace.
  const expiryHome=join(privateRoot,"expiry");
  mkdirSync(expiryHome,{mode:0o700});
  const expired=new RawStore({directory:join(expiryHome,".cache","hugr-lean","structural-docker"),viewBound:true,ttlMs:2000});
  await expired.putViewBound(example.view,example.raw);
  recover(example.view,{expected:example.raw,otherHome:expiryHome});
  await new Promise(r=>setTimeout(r,2100));
  recover(example.view,{missing:true,otherHome:expiryHome});controls.expiredRecordRefused=true;
  save();

  assert.equal(dockerText(["ps","-aq"]).trim(),"","refuse a nonempty daemon");
  dockerVersion=dockerText(["version","--format","{{.Server.Version}}"]).trim();
  for(const image of images){
    docker(["pull",image]);imageIds[image]=dockerText(["image","inspect",image,"--format","{{.Id}}"]).trim();
    assert.match(imageIds[image],/^sha256:[a-f0-9]{64}$/);
  }
  writeFileSync(join(out,"plan.json"),JSON.stringify(plans,null,2)+"\n");
  for(const plan of plans){
    assert.equal(dockerText(["ps","-aq"]).trim(),"");
    try{
      for(const s of plan.specs)create(s);start();
      const expected=owned.filter(x=>plan.args.length>1||x.state==="running");
      const captured=docker(plan.args);assert.equal(captured.stderr.length,0);
      const raw=utf8(captured.stdout),tsv=inspect(raw,expected),command="docker "+plan.args.join(" ");
      const folder=join(out,plan.name);mkdirSync(folder,{mode:0o700});
      writeFileSync(join(folder,"native.stdout"),captured.stdout);writeFileSync(join(folder,"native.tsv"),tsv);
      writeFileSync(join(folder,"expected.json"),JSON.stringify(expected,null,2)+"\n");
      const o=obs(command,raw),t=performance.now(),candidate=selectBoundDocker(o,count);
      const warmMs=Math.round((performance.now()-t)*100)/100;
      const r=await prepareBoundDocker(o,count,directory);assert.deepEqual(r,candidate);
      let readback=false;
      if(r.admitted){
        assert.equal(decodeBoundDocker(r.selected)?.tsv,tsv);
        assert.ok(r.viewTokens*10<=r.originalTokens*3&&bytes(r.selected)<bytes(raw));
        await validateRecovery(r.selected,raw);readback=true;
      }else assert.equal(r.selected,raw);
      if(rows.length===0){
        for(const [name,change] of [
          ["holdoutTruncated",{completeness:"truncated"}],["holdoutFailure",{termination:{kind:"exited",code:1}}],
          ["holdoutUnsupported",{command:"docker ps --format json"}],["holdoutForeign",{output:raw+"unknown trailer\n"}]
        ]){
          const input={...o,...change},no=await prepareBoundDocker(input,count,directory);
          assert.equal(no.admitted,false);assert.equal(no.selected,input.output);controls[name]=true;
        }
      }
      writeFileSync(join(folder,"selected.stdout"),r.selected);
      const n=count(raw),tokens=count(r.selected);
      const row={name:plan.name,command,containers:expected.length,admitted:r.admitted,reason:r.reason,
        kind:r.admitted?r.kind:null,nativeTokens:n,candidateTokens:r.viewTokens??null,
        candidateReductionPct:r.viewTokens===undefined?null:100*(1-r.viewTokens/n),
        selectedTokens:tokens,selectedReductionPct:100*(1-tokens/n),exact:true,readback,
        nativeSha256:sha(raw),selectedSha256:sha(r.selected),warmMs};
      rows.push(row);save();console.log(JSON.stringify(row));
    }finally{cleanup();}
  }
  assert.equal(dockerText(["ps","-aq"]).trim(),"");
  for(const image of images)assert.equal(dockerText(["image","inspect",image,"--format","{{.Id}}"]).trim(),imageIds[image]);
  assert.equal(rows.length,6);assert.equal(Object.keys(controls).length,10);
  finished=true;save();console.log(JSON.stringify(receipt()));
}finally{try{cleanup()}finally{rmSync(privateRoot,{recursive:true,force:true});save();}}
