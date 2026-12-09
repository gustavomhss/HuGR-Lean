// Fresh native Docker holdout; V19 is frozen. Offline codec evaluation,
// not installed native process admission. Disposable CI daemon only.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {createRequire} from "node:module";
import {mkdirSync,writeFileSync,mkdtempSync,rmSync} from "node:fs";
import {join} from "node:path";
import {tmpdir} from "node:os";
import {spawnSync} from "node:child_process";
import {performance} from "node:perf_hooks";
import {RawStore} from "../dist/raw/index.js";
import {propose} from "./structural-docker-format-v19-encoder-pilot.mjs";
import {decode} from "./structural-docker-format-v19-reader-pilot.mjs";

const [out]=process.argv.slice(2);assert.ok(out);
mkdirSync(out,{mode:0o700});
const env={...process.env,DOCKER_HOST:"unix:///var/run/docker.sock",LC_ALL:"C",TZ:"UTC"};
delete env.DOCKER_CONTEXT;
const hash=s=>createHash("sha256").update(s).digest("hex");
const enc=createRequire(import.meta.url)("../dist/cli/structural-tokenizer-assets/tokenizer.cjs").open();
const count=s=>enc.encode(s,[],[]).length,bytes=s=>Buffer.byteLength(s,"utf8");
const images=["busybox:1.37.0","alpine:3.22"];
const owned=[],rows=[],controls=[],imageIds={};
let version="",finished=false;
const privateDir=mkdtempSync(join(tmpdir(),"lean-fresh-docker-"));
const store=new RawStore({directory:privateDir,viewBound:true,maxBytes:8*1024*1024});
const utf8=b=>new TextDecoder("utf-8",{fatal:true,ignoreBOM:true}).decode(b);
function run(args){
  const r=spawnSync("docker",args,{env,timeout:120000,maxBuffer:4*1024*1024});
  assert.ifError(r.error);
  assert.equal(r.status,0,args[0]+": "+r.stderr.toString("utf8").slice(-2000));
  return r;
}
const dockerText=args=>utf8(run(args).stdout);
function receipt(){
  return {schema:"hugr-lean/docker-v20-fresh-native-holdout/1",source:process.env.GITHUB_SHA??null,
    frozenCodec:"28ca587507cfa8b01ba7424b6efdea3669b85f4e",researchOnly:true,providerCalls:0,
    capture:"fresh native Docker stdout, offline codec evaluation",dockerVersion:version,images:imageIds,
    floorPct:70,finished,rows,controls,localPassed:rows.filter(r=>r.pass).length,
    representativeCount:rows.length,allLocalPass:finished&&rows.length===6&&rows.every(r=>r.pass),
    limitations:["One Linux CI daemon; six fixed new workload shapes",
      "No model semantic or installed native activation proof",
      "No proposal or below-floor proposal is a failed workload, not excluded coverage",
      "Portable admission remains separate"]};
}
function save(){writeFileSync(join(out,"receipt.json"),JSON.stringify(receipt(),null,2)+"\n")}
function create(spec){
  assert.ok(/^[a-z][a-z0-9-]{0,48}$/.test(spec.name));
  const args=["create","--name",spec.name,"--label","hugr-lean.holdout="+(process.env.GITHUB_RUN_ID??"local")];
  if(spec.port)args.push("--publish","127.0.0.1::8080/tcp");
  else args.push("--network","none");
  args.push(images[spec.image],...spec.command);
  const id=dockerText(args).trim();assert.match(id,/^[a-f0-9]{64}$/);
  owned.push({...spec,id});
}
function cleanup(){
  if(!owned.length)return;
  run(["rm","--force",...owned.map(x=>x.id)]);owned.length=0;
}
function startSpecs(){
  const start=owned.filter(x=>x.state!=="created");
  if(start.length)run(["start",...start.map(x=>x.id)]);
  for(const x of start.filter(x=>x.state==="exited"))
    assert.equal(dockerText(["wait",x.id]).trim(),String(x.exit));
}
function spec(name,i,state="running",image=0,port=false){
  return {name,state,image,port,command:state==="exited"?["sh","-c","exit "+i%5]:["sleep",String(600+(i%3)*60)],
    exit:state==="exited"?i%5:null};
}
// This workload plan is fixed before any capture. No artificial name padding,
// fabricated IDs or repetitions added to the native token denominator.
const plans=[
  {name:"short-running-8",command:["ps"],specs:Array.from({length:8},(_,i)=>({...spec("api-"+String(i+1).padStart(2,"0"),i),command:["sleep","600"]}))},
  {name:"irregular-running-8",command:["ps"],specs:["api","cache","worker-blue","worker-green","ingest","billing","scheduler","gateway"].map((n,i)=>spec(n,i,"running",i%2,i%3===0))},
  {name:"mixed-jobs-16",command:["ps","-a"],specs:Array.from({length:16},(_,i)=>spec("job-"+String(i).padStart(2,"0"),i,i<6?"exited":i<11?"created":"running",i%2,i>=11&&i%2===1))},
  {name:"short-replicas-32",command:["ps","--all"],specs:Array.from({length:32},(_,i)=>({...spec("replica-"+String(i).padStart(2,"0"),i,"created"),command:["sleep","600"]}))},
  {name:"mixed-replicas-64",command:["ps","-a"],specs:Array.from({length:64},(_,i)=>spec("service-"+String(i).padStart(3,"0"),i,i%5===0?"exited":i%5===1?"created":"running",i%2,i%5>=2&&i%7===0))},
  {name:"irregular-services-24",command:["ps","--all"],specs:Array.from({length:24},(_,i)=>spec(
    ["api","cache","worker","metrics","queue","indexer"][i%6]+"-"+["blue","green","canary","stable"][Math.floor(i/6)],i,
    i%4===0?"exited":i%4===1?"created":"running",i%2,i%4>=2&&i%3===0))}
];
const headers=["CONTAINER ID","IMAGE","COMMAND","CREATED","STATUS","PORTS","NAMES"];
function inspectNative(raw,expected){
  assert.ok(raw.endsWith("\n")&&!raw.includes("\r"));
  const lines=raw.slice(0,-1).split("\n");
  const heading=lines.shift(),starts=headers.map(h=>heading.indexOf(h));
  assert.ok(starts.every((v,i)=>v>=0&&(i===0||v>starts[i-1])));
  const split=line=>starts.map((v,i)=>line.slice(v,starts[i+1]??line.length).trimEnd());
  assert.deepEqual(split(heading),headers);
  const table=lines.map(split),byId=new Map(expected.map(x=>[x.id.slice(0,12),x]));
  assert.equal(table.length,expected.length);
  assert.equal(new Set(table.map(r=>r[0])).size,table.length);
  for(const r of table){
    const x=byId.get(r[0]);assert.ok(x,"unexpected native row");
    assert.equal(r[6],x.name);assert.equal(r[1],images[x.image]);
    assert.ok(r[2].startsWith('"')&&r[2].endsWith('"')&&r[3].endsWith(" ago"));
    if(x.state==="created")assert.equal(r[4],"Created");
    else if(x.state==="running")assert.ok(r[4].startsWith("Up "));
    else assert.ok(r[4].startsWith("Exited ("+x.exit+") "));
    if(x.port&&x.state==="running")assert.match(r[5],/127\.0\.0\.1:\d+->8080\/tcp/);
    else if(!x.port)assert.equal(r[5],"");
  }
  return {table,tsv:[headers,...table].map(r=>r.join("\t")).join("\n")+"\n"};
}
function evaluate(raw,command,truth){
  const viable=[],rejected=[];
  let proposals;
  const started=performance.now();
  try{
    proposals=propose(raw,command);
    assert.deepEqual(propose(raw,command),proposals,"nondeterministic encoding");
  }catch(e){
    return {viable,rejected:[{kind:"encoder",reason:e instanceof Error?e.message:String(e)}],
      evaluationMs:Math.round((performance.now()-started)*100)/100};
  }
  for(const p of proposals){
    try{
      const actual=decode(p.view);
      assert.equal(actual.raw,raw);
      if(truth)assert.equal(actual.tsv,truth.tsv);
      assert.equal(actual.tsv,p.tsv);
      viable.push({kind:p.kind,view:p.view,tokens:count(p.view),bytes:bytes(p.view)});
    }catch(e){rejected.push({kind:p.kind,reason:e instanceof Error?e.message:String(e)})}
  }
  viable.sort((a,b)=>a.tokens-b.tokens||a.bytes-b.bytes||a.kind.localeCompare(b.kind));
  return {viable,rejected,evaluationMs:Math.round((performance.now()-started)*100)/100};
}
save();
try{
  assert.equal(dockerText(["ps","-aq"]).trim(),"","refuse nonempty daemon");
  version=dockerText(["version","--format","{{.Server.Version}}"]).trim();
  for(const image of images){
    run(["pull",image]);
    imageIds[image]=dockerText(["image","inspect",image,"--format","{{.Id}}"]).trim();
    assert.match(imageIds[image],/^sha256:[a-f0-9]{64}$/);
  }
  writeFileSync(join(out,"plan.json"),JSON.stringify(plans,null,2)+"\n");
  for(const plan of plans){
    assert.equal(dockerText(["ps","-aq"]).trim(),"");
    const command="docker "+plan.command.join(" ");
    try{
      for(const x of plan.specs)create(x);
      startSpecs();
      const expected=owned.filter(x=>plan.command.length>1||x.state==="running");
      const captured=run(plan.command);
      assert.equal(captured.stderr.length,0);
      const raw=utf8(captured.stdout),truth=inspectNative(raw,expected);
      const folder=join(out,plan.name);mkdirSync(folder,{mode:0o700});
      writeFileSync(join(folder,"native.stdout"),captured.stdout);
      writeFileSync(join(folder,"native.tsv"),truth.tsv);
      // Save only the controlled workload metadata, not host inspect output.
      writeFileSync(join(folder,"expected.json"),JSON.stringify(expected,null,2)+"\n");
      const {viable,rejected,evaluationMs}=evaluate(raw,command,truth),best=viable[0];
      for(const v of viable)writeFileSync(join(folder,"proposal-"+v.kind+".txt"),v.view);
      const n=count(raw),budget=Math.floor(n*3/10);
      const pass=!!best&&best.tokens*10<=n*3&&best.bytes<bytes(raw);
      const selected=pass?best.view:raw;
      let readback=false;
      if(pass){
        assert.equal(await store.putViewBound(best.view,raw),hash(best.view));
        assert.equal(await new RawStore({directory:privateDir,viewBound:true,maxBytes:8*1024*1024}).getViewBound(best.view),raw);
        readback=true;
      }
      writeFileSync(join(folder,"selected.stdout"),selected);
      const row={name:plan.name,command,containers:truth.table.length,nativeTokens:n,budget,
        bestCandidateTokens:best?.tokens??null,bestCandidateKind:best?.kind??null,
        bestCandidateReductionPct:best?100*(1-best.tokens/n):null,
        selectedTokens:count(selected),selectedReductionPct:100*(1-count(selected)/n),
        nativeBytes:bytes(raw),nativeSha256:hash(raw),selectedSha256:hash(selected),
        exactCandidate:!!best,selectedExact:pass?decode(selected).raw===raw:selected===raw,
        boundReadback:readback,pass:pass&&readback,evaluationMs,
        candidates:viable.map(({kind,tokens,bytes})=>({kind,tokens,bytes})),rejected,
        disposition:pass?"bound_candidate":"native_fallback_floor_or_grammar"};
      rows.push(row);save();console.log(JSON.stringify(row));
      if(controls.length===0){
        for(const [name,invalid,cmd] of [
          ["truncated",raw.slice(0,-1),command],
          ["unsupported-format",raw,"docker ps --format json"],
          ["duplicate-id",raw+raw.slice(raw.indexOf("\n")+1).split("\n")[0]+"\n",command],
          ["foreign-trailer",raw+"unrecognized trailing text\n",command]
        ]){
          const proof=evaluate(invalid,cmd,null);
          const refused=proof.viable.length===0;
          controls.push({name,refused,exactCandidates:proof.viable.length});
          assert.ok(refused,"unsupported control must not have an exact compact proposal");
        }
      }
    }finally{cleanup()}
  }
  assert.equal(dockerText(["ps","-aq"]).trim(),"");
  for(const image of images)assert.equal(dockerText(["image","inspect",image,"--format","{{.Id}}"]).trim(),imageIds[image]);
  assert.equal(rows.length,plans.length);assert.equal(controls.length,4);
  finished=true;save();console.log(JSON.stringify(receipt()));
}finally{try{cleanup()}finally{rmSync(privateDir,{recursive:true,force:true});save()}}
