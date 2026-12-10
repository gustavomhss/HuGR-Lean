// Qualification of the typed candidate and actual installed recovery.
// No model requests and no automatic native capture switch.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {createRequire} from "node:module";
import {readFileSync,writeFileSync,mkdirSync,mkdtempSync,rmSync} from "node:fs";
import {join,resolve} from "node:path";
import {tmpdir} from "node:os";
import {pathToFileURL} from "node:url";
import {spawnSync} from "node:child_process";
import {performance} from "node:perf_hooks";
import {captureHybridHoldout} from "./structural-docker-format-v36-fresh-capture-pilot.mjs";
const [root,dist,out]=process.argv.slice(2);assert.ok(root&&dist&&out);
const load=p=>import(pathToFileURL(resolve(dist,p)).href);
const {prepareHybridDocker}=await load("cli/structural-hybrid-docker.js");
const {prepareBoundDocker,defaultBoundDockerDirectory}=await load("cli/structural-bound-docker.js");
const {decodeBoundDocker}=await load("profiles/structural/docker-bound-decode.js");
const {readDockerOperationalView,verifyDockerOperationalView}=await load("profiles/structural/docker-operational-read.js");
const {buildDockerOperationalBodies,attachDockerRecall}=await load("profiles/structural/docker-operational-encode.js");
const {dockerPsProfile}=await load("profiles/docker-ps.js");
const {renderReduction}=await load("core/structured-render.js");
const {RawStore,defaultRawDirectory}=await load("raw/index.js");
const enc=createRequire(import.meta.url)(resolve(dist,"cli/structural-tokenizer-assets/tokenizer.cjs")).open();
const count=s=>enc.encode(s,[],[]).length,sha=s=>createHash("sha256").update(s,"utf8").digest("hex");
const read=p=>new TextDecoder("utf-8",{fatal:true,ignoreBOM:true}).decode(readFileSync(p)),bytes=s=>Buffer.byteLength(s,"utf8");
const HEAD=["CONTAINER ID","IMAGE","COMMAND","CREATED","STATUS","PORTS","NAMES"];
const obs=(command,output)=>({source:"shell",command,output,termination:{kind:"exited",code:0},completeness:"complete",presentation:"unknown"});
function verify(raw,command){
  const reduction=dockerPsProfile.reduce(raw,obs(command,raw));
  if(!reduction)return undefined;
  const tsv=renderReduction(raw,reduction),eol=raw.endsWith("\r\n")?"\r\n":"\n";
  const lines=raw.slice(0,-eol.length).split(eol),h=lines.shift(),starts=HEAD.map(v=>h.indexOf(v));
  assert.ok(starts.every((v,i)=>v>=0&&(i===0||v>starts[i-1])));
  const parse=line=>starts.map((v,i)=>line.slice(v,starts[i+1]??line.length).trimEnd());
  assert.deepEqual(parse(h),HEAD);
  const rows=lines.map(parse);
  assert.equal([HEAD,...rows].map(r=>r.join("\t")).join(eol)+eol,tsv);
  assert.ok(rows.length>0&&rows.length<=256&&new Set(rows.map(r=>r[0])).size===rows.length&&new Set(rows.map(r=>r[6])).size===rows.length);
  return {rows,tsv,eol,parse};
}
function state(s){
  if(s.startsWith("Up ")){
    for(const q of ["Paused","healthy","unhealthy","health: starting"])if(s.endsWith(" ("+q+")"))return "Up ("+q+")";
    return "Up";
  }
  if(s.startsWith("Exited (")||s.startsWith("Restarting ("))return s.slice(0,s.indexOf(")")+1);
  assert.ok(["Created","Dead","Removal In Progress"].includes(s));return s;
}
const stateCounts=rows=>{const a=rows.map(r=>state(r[4]));return Object.fromEntries([...new Set(a)].sort().map(s=>[s,a.filter(x=>x===s).length]));};
const prior=JSON.parse(read(join(root,"v35-receipt.json")));
assert.equal(prior.finished,true);assert.equal(prior.rows.length,43);
assert.equal(prior.cohorts.retained.allAttemptAdmissions,35);assert.equal(prior.cohorts.fresh.allAttemptAdmissions,3);
mkdirSync(out,{mode:0o700});
const temp=mkdtempSync(join(tmpdir(),"lean-hybrid-qualification-")),home=join(temp,"home");
mkdirSync(home,{mode:0o700});
const saved={HOME:process.env.HOME,USERPROFILE:process.env.USERPROFILE};
process.env.HOME=home;process.env.USERPROFILE=home;
assert.equal(defaultRawDirectory(),join(home,".cache","hugr-lean","raw"));
const cli=resolve(dist,"cli/index.js"),rows=[],controls={},utility=[],locatorStudy=[];
const env={PATH:process.env.PATH,HOME:home,USERPROFILE:home,LC_ALL:"C",TZ:"UTC"};
function run(args,input,otherHome=home){
  const r=spawnSync(process.execPath,[cli,...args],{env:{...env,HOME:otherHome,USERPROFILE:otherHome},input,
    timeout:15000,maxBuffer:1024*1024});
  assert.ifError(r.error);assert.notEqual(r.status,null);return r;
}
function exact(args,expected,input,otherHome=home){
  const r=run(args,input,otherHome);
  assert.equal(r.status,0,r.stderr.toString());assert.equal(r.stderr.length,0);
  assert.deepEqual(r.stdout,Buffer.from(expected));return r.stdout.toString("utf8");
}
function refuse(args,input,otherHome=home){
  const r=run(args,input,otherHome);assert.notEqual(r.status,0);assert.equal(r.stdout.length,0);assert.ok(r.stderr.length>0);
}
const commandsV20={"short-running-8":"docker ps","irregular-running-8":"docker ps","mixed-jobs-16":"docker ps -a","short-replicas-32":"docker ps --all","mixed-replicas-64":"docker ps -a","irregular-services-24":"docker ps --all"};
const commandsV31={"six-created":"docker ps -a","twelve-running":"docker ps","eighteen-batch":"docker ps --all","thirtysix-replicas":"docker ps -a","fortyeight-services":"docker ps --all","sixtyfour-mixed":"docker ps -a"};
const commandsV34={"single-db":"docker ps -a","three-live":"docker ps","nine-irregular":"docker ps --all","twenty-batch":"docker ps -a","forty-service-matrix":"docker ps --all","seventytwo-mixed":"docker ps -a"};
const metric=(base,transcript)=>{const n=count(JSON.stringify(base)),m=count(JSON.stringify(transcript));return {nativeTokens:n,selectedTokens:m,reductionPct:100*(1-m/n),pass:m*10<=n*3};};
const msg=(role,content)=>({role,content});
function tasks(truth,raw){
  const a=truth.rows,i=0,j=a.length-1,k=a.findIndex(r=>r[5]),p=k<0?j:k;
  const q=(name,question,row,field,answer)=>({name,question,row,field,answer});
  return [
    q("state-counts","Count containers by operational state, ignoring elapsed time.",null,"counts",stateCounts(a)),
    q("names","List every container name in original order.",null,"Names",a.map(r=>r[6])),
    q("state","What is the operational state (including health, pause or exit code) of "+a[j][6]+"?",j,"State(no times)",state(a[j][4])),
    q("image","What exact image does "+a[i][6]+" use?",i,"Image",a[i][1]),
    q("ports","What are the exact port mappings for "+a[p][6]+"?",p,"Ports",a[p][5]),
    q("id","What is the exact native container ID for "+a[i][6]+"?",i,"ID",a[i][0]),
    q("command","What is the exact displayed command for "+a[j][6]+"?",j,"Command",a[j][2]),
    q("created","What is the exact displayed created value for "+a[j][6]+"?",j,"Created",a[j][3]),
    q("status","What is the exact native status string for "+a[j][6]+"?",j,"Status",a[j][4]),
    q("row-details","Return all seven original fields of "+a[j][6]+".",j,"details",Object.fromEntries(HEAD.map((h,k)=>[h,a[j][k]]))),
    q("whole-report","Return the original report byte for byte.",null,"raw",raw),
    q("absent-name","What ID does container lean-absent-never-created have in this report?",null,"absent",null)
  ];
}
const fields={ID:0,Image:1,Command:2,Created:3,Status:4,Ports:5,Names:6};
function partialAnswer(v,t){
  const f=v.fields;
  if(t.field==="counts"){
    const a=f.get("State(no times)");return {ok:true,answer:Object.fromEntries([...new Set(a)].sort().map(s=>[s,a.filter(x=>x===s).length]))};
  }
  if(t.field==="Names")return {ok:true,answer:f.get("Names")};
  if(t.field==="absent"){
    assert.ok(!f.get("Names").includes("lean-absent-never-created"));return {ok:true,answer:null};
  }
  if(f.has(t.field))return {ok:true,answer:f.get(t.field)[t.row]};
  return {ok:false};
}
let firstPartial;
async function evaluate(c){
  const {raw,command,truth,folder}=c,n=count(raw),o=obs(command,raw),samples=[];
  const t=performance.now();
  // A single frozen implementation, independent real attempts. Never select
  // the cheapest sample. All admitted outputs must meet the same exact gate.
  for(let i=0;i<3;i++){
    const begin=performance.now(),r=await prepareHybridDocker(o,count),ms=Math.round((performance.now()-begin)*100)/100;
    const m=count(r.selected);
    let parsed;
    if(r.admitted){
      assert.ok(truth&&r.originalTokens===n&&r.selectedTokens===m&&m*10<=n*3&&bytes(r.selected)<bytes(raw));
      if(r.kind==="strict"){
        assert.equal(decodeBoundDocker(r.selected)?.raw,raw);assert.equal(decodeBoundDocker(r.selected)?.tsv,truth.tsv);
        exact(["recover","structural"],raw,Buffer.from(r.selected));
      }else{
        parsed=readDockerOperationalView(r.selected);assert.ok(parsed&&parsed.tier===r.kind);
        assert.equal(verifyDockerOperationalView(r.selected,o,parsed.id),true);
        const f=parsed.fields;
        assert.deepEqual(f.get("Names"),truth.rows.map(r=>r[6]));
        assert.deepEqual(f.get("State(no times)"),truth.rows.map(r=>state(r[4])));
        if(r.kind==="operations"){
          assert.deepEqual(f.get("Image"),truth.rows.map(r=>r[1]));assert.deepEqual(f.get("Ports"),truth.rows.map(r=>r[5]));
        }else assert.ok(!f.has("Image")&&!f.has("Ports"));
        exact(["recall",parsed.id],raw);
        // Check every native row, with the real installed line-range CLI.
        // The first attempt supplies the deterministic full-task receipts.
        const indices=i===0?truth.rows.map((_,j)=>j):[0,truth.rows.length-1];
        for(const j of new Set(indices)){
          const line=raw.split("\n")[j+1],got=exact(["recall",parsed.id,"--lines",String(j+2)],line);
          assert.deepEqual(truth.parse(got.endsWith("\r")?got.slice(0,-1):got),truth.rows[j]);
        }
        firstPartial??={view:r.selected,id:parsed.id,raw};
      }
    }else assert.equal(r.selected,raw);
    writeFileSync(join(folder,"sample-"+i+".stdout"),r.selected);
    samples.push({kind:r.kind,admitted:r.admitted,reason:r.reason,tokens:m,reductionPct:100*(1-m/n),ms,
      selectedHash:sha(r.selected),...(parsed?{id:parsed.id}:{})});
  }
  // Preserve the deterministic full-field typed candidate where it passed.
  // This is a separate check; no claim that research-only V33 is installed.
  const typed=await prepareBoundDocker(o,count,defaultBoundDockerDirectory());
  if(typed.admitted)assert.ok(samples.every(s=>s.kind==="strict"&&s.selectedHash===sha(typed.selected)));
  if(c.previousStrictKind==="typed")assert.ok(typed.admitted,"previous typed admission regressed");
  const first=samples[0],selected=read(join(folder,"sample-0.stdout")),measurements=[],transcripts=[];
  const partial=first.kind==="operations"||first.kind==="roster"?readDockerOperationalView(selected):undefined;
  if(truth){
    const recalled=new Map();
    for(const task of tasks(truth,raw)){
      let answer=task.answer,reply,args;
      if(partial){
        const visible=partialAnswer(partial,task);
        if(visible.ok)answer=visible.answer;
        else if(task.field==="raw"){
          args=["recall",partial.id];reply=exact(args,raw);answer=reply;
        }else{
          const line=task.row+2;args=["recall",partial.id,"--lines",String(line)];
          if(!recalled.has(line)){
            const got=exact(args,raw.split("\n")[line-1]),cells=truth.parse(got.endsWith("\r")?got.slice(0,-1):got);
            assert.deepEqual(cells,truth.rows[task.row]);recalled.set(line,{got,cells});
          }
          const r=recalled.get(line);reply=r.got;
          answer=task.field==="details"?Object.fromEntries(HEAD.map((h,k)=>[h,r.cells[k]])):r.cells[fields[task.field]];
        }
      }
      assert.deepEqual(answer,task.answer);
      const base=[msg("tool",raw),msg("user",task.question),msg("assistant",task.answer)];
      const candidate=[msg("tool",selected),msg("user",task.question),
        ...(args?[msg("assistant_tool_call",{name:"shell",arguments:{command:"hugr-lean "+args.join(" ")}}),msg("tool_result",reply)]:[]),
        msg("assistant",answer)];
      measurements.push({name:task.name,...metric(base,candidate),recalled:!!args});
      transcripts.push({name:task.name,native:base,candidate});
      utility.push({case:c.key,cohort:c.cohort,kind:first.kind,question:task.question,expected:task.answer,
        rawHash:sha(raw),viewHash:sha(selected),source:"deterministic installed qualification; not live model utility"});
    }
  }
  writeFileSync(join(folder,"transcripts.json"),JSON.stringify(transcripts));
  const result={key:c.key,name:c.name,cohort:c.cohort,rowCount:truth?.rows.length??0,nativeTokens:n,rawHash:sha(raw),
    previousHybridPass:c.previousHybridPass??null,previousStrictKind:c.previousStrictKind??null,
    allAttemptsPass:samples.every(s=>s.admitted),allAttemptsNative:samples.every(s=>s.kind==="native"),
    typedAdmitted:typed.admitted,samples,tasks:measurements,exact:true,durationMs:Math.round((performance.now()-t)*100)/100};
  rows.push(result);console.log(JSON.stringify({case:c.key,name:c.name,cohort:c.cohort,nativeTokens:n,samples,typedAdmitted:typed.admitted}));
}
function summary(){
  return Object.fromEntries(["retained","fresh"].map(cohort=>{
    const a=rows.filter(r=>r.cohort===cohort),taskRows=a.flatMap(r=>r.tasks);
    return [cohort,{count:a.length,allAttemptAdmissions:a.filter(r=>r.allAttemptsPass).length,
      nativeFallbacks:a.filter(r=>r.allAttemptsNative).length,
      firstKinds:Object.fromEntries(["strict","operations","roster","native"].map(k=>[k,a.filter(r=>r.samples[0].kind===k).length])),
      initialReductionPct:100*(1-a.reduce((n,r)=>n+r.samples[0].tokens,0)/a.reduce((n,r)=>n+r.nativeTokens,0)),
      taskCount:taskRows.length,taskFloorPassed:taskRows.filter(t=>t.pass).length,
      taskExtraRecall:taskRows.filter(t=>t.recalled).length,taskMoreExpensive:taskRows.filter(t=>t.reductionPct<0).length,
      taskReductionPct:100*(1-taskRows.reduce((n,t)=>n+t.selectedTokens,0)/taskRows.reduce((n,t)=>n+t.nativeTokens,0))}];
  }));
}
try{
  for(const x of prior.rows){
    const folder=join(root,"cases",x.key),raw=read(join(folder,"native.stdout"));
    assert.equal(sha(raw),x.rawHash);assert.equal(count(raw),x.nativeTokens);
    const v35Commands={"empty":"docker ps","two-services":"docker ps -a","seven-health":"docker ps","seventeen-jobs":"docker ps --all","fortyone-services":"docker ps -a","eighty-mixed":"docker ps --all"};
    const command=v35Commands[x.name]??commandsV34[x.name]??commandsV31[x.name]??commandsV20[x.name]??(x.name.includes("running-8")?"docker ps":"docker ps -a");
    const truth=verify(raw,command);assert.ok(truth||x.name==="empty");
    await evaluate({key:x.key,name:x.name,cohort:"retained",raw,command,truth,folder,previousHybridPass:x.allAttemptsPass,previousStrictKind:x.typedAdmitted?"typed":null});
    if(truth&&!x.typedAdmitted){
      const bodies=buildDockerOperationalBodies(obs(command,raw),count);
      if(bodies){
        // Deterministic independent locator stress, not selection of a
        // cheaper persisted locator. All formats see the identical IDs.
        const ids=Array.from({length:256},(_,i)=>sha("locator-study-v1:"+i).slice(0,32));
        const roster=bodies.filter(b=>b.tier==="roster");
        const results=ids.map(id=>{
          const candidates=roster.map(b=>attachDockerRecall(b.body,id));
          assert.ok(candidates.every(v=>verifyDockerOperationalView(v,obs(command,raw),id)));
          const ns=candidates.map(count);
          return {old:ns[0],best:Math.min(...ns)};
        });
        const limit=Math.floor(x.nativeTokens*0.3);
        locatorStudy.push({name:x.name,key:x.key,samples:results.length,limit,
          previousPasses:results.filter(s=>s.old<=limit).length,newPasses:results.filter(s=>s.best<=limit).length,
          previousWorst:Math.max(...results.map(s=>s.old)),newWorst:Math.max(...results.map(s=>s.best))});
        assert.ok(results.every(s=>s.best<=s.old));
      }
    }
  }
  assert.equal(rows.length,43);assert.ok(firstPartial);
  const health=locatorStudy.find(r=>r.name==="seven-health");assert.ok(health);
  writeFileSync(join(out,"locator-study.json"),JSON.stringify(locatorStudy,null,2)+"\n");
  console.log("LOCATOR STUDY",JSON.stringify(locatorStudy));
  const wrong=join(temp,"wrong");mkdirSync(wrong,{mode:0o700});
  refuse(["recall",firstPartial.id],undefined,wrong);controls.wrongHomeRefused=true;
  refuse(["recall",firstPartial.id,"--lines","4-2"]);controls.invalidRangeRefused=true;
  refuse(["recall","f".repeat(32)]);controls.missingRefused=true;
  const expiry=join(temp,"expiry");mkdirSync(expiry,{mode:0o700});
  const expired=new RawStore({directory:join(expiry,".cache","hugr-lean","raw"),ttlMs:50});
  const id=await expired.put("expires\n");await new Promise(r=>setTimeout(r,100));
  refuse(["recall",id],undefined,expiry);controls.expiryRefused=true;
  const fresh=await captureHybridHoldout(join(out,"fresh"),verify);
  for(const [i,c] of fresh.captures.entries())await evaluate({...c,key:"holdout-"+i,cohort:"fresh"});
  assert.equal(rows.length,49);
  assert.ok(rows.every(r=>r.exact&&r.samples.length===3&&r.samples.every(s=>s.admitted?s.tokens*10<=r.nativeTokens*3:s.selectedHash===r.rawHash)));
  const result={schema:"hugr-lean/docker-typed-hybrid-row-qualification/1",finished:true,changedNativeRoute:false,providerCalls:0,
    modelUtilityProved:false,cohorts:summary(),controls,rows,locatorStudy,dockerVersion:fresh.dockerVersion,imageIds:fresh.imageIds,
    utilityPlan:{tasks:utility.length,actualModelCalls:0,negativeAbsence:true,taskQuestionsFrozen:true},
    limitations:["All V35 inputs are retained data; six new fixed native captures are holdout",
      "Internal typed composition, not dispatched by native capture or filter",
      "Typed full-field preference does not promote research-only V33 dialects",
      "Actual installed recovery and deterministic oracle tasks, not actual model utility or provider usage",
      "Every actual compact output clears 70%; small or failed proposals return native; no universal guarantee"]};
  writeFileSync(join(out,"receipt.json"),JSON.stringify(result,null,2)+"\n");
  writeFileSync(join(out,"matched-utility-plan.json"),JSON.stringify(utility,null,2)+"\n");
  console.log(JSON.stringify({...result,rows:undefined}));
}finally{
  for(const key of ["HOME","USERPROFILE"]){const v=saved[key];if(v===undefined)delete process.env[key];else process.env[key]=v;}
  rmSync(temp,{recursive:true,force:true});
}
