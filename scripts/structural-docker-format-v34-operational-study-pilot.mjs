// Single architectural study: exact controls versus fixed partial views,
// real existing installed recall, all costs, archived + fresh cohorts.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {createRequire} from "node:module";
import {readFileSync,writeFileSync,mkdirSync,mkdtempSync,rmSync} from "node:fs";
import {join,resolve} from "node:path";
import {tmpdir} from "node:os";
import {pathToFileURL} from "node:url";
import {spawnSync} from "node:child_process";
import {performance} from "node:perf_hooks";
import {buildBody,attach,tiers} from "./structural-docker-format-v34-operational-view-pilot.mjs";
import {readView} from "./structural-docker-format-v34-operational-reader-pilot.mjs";
import {captureFresh} from "./structural-docker-format-v34-fresh-capture-pilot.mjs";
import {decodePatterns} from "./structural-docker-format-v32-reader-pilot.mjs";
import {decodePatterns33} from "./structural-docker-format-v33-reader-pilot.mjs";
import {proposePatterns33} from "./structural-docker-format-v33-encoder-pilot.mjs";
const [root,dist,out]=process.argv.slice(2);assert.ok(root&&dist&&out);
const load=p=>import(pathToFileURL(resolve(dist,p)).href);
const {RawStore}=await load("raw/index.js");
const {dockerPsProfile}=await load("profiles/docker-ps.js");
const {renderReduction}=await load("core/structured-render.js");
const {selectBoundDocker}=await load("profiles/structural/docker-bound-admission.js");
const {decodeBoundDocker}=await load("profiles/structural/docker-bound-decode.js");
const enc=createRequire(import.meta.url)(resolve(dist,"cli/structural-tokenizer-assets/tokenizer.cjs")).open();
const count=s=>enc.encode(s,[],[]).length,sha=s=>createHash("sha256").update(s,"utf8").digest("hex");
const read=p=>new TextDecoder("utf-8",{fatal:true,ignoreBOM:true}).decode(readFileSync(p)),bytes=s=>Buffer.byteLength(s,"utf8");
const HEAD=["CONTAINER ID","IMAGE","COMMAND","CREATED","STATUS","PORTS","NAMES"];
const obs=(command,output)=>({source:"shell",command,output,termination:{kind:"exited",code:0},completeness:"complete",presentation:"unknown"});
function verify(raw,command){
  const reduction=dockerPsProfile.reduce(raw,obs(command,raw));assert.ok(reduction,"native profile refusal");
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
// Independent state oracle, ignoring only elapsed time in State.
function semanticState(s){
  if(s.startsWith("Up ")){
    for(const q of ["Paused","healthy","unhealthy","health: starting"])if(s.endsWith(" ("+q+")"))return "Up ("+q+")";
    return "Up";
  }
  if(s.startsWith("Exited (")||s.startsWith("Restarting ("))return s.slice(0,s.indexOf(")")+1);
  assert.ok(["Created","Dead","Removal In Progress"].includes(s));return s;
}
const fields={Names:6,Image:1,Command:2,Created:3,Status:4,Ports:5};
function validate(view,command,tier,id,truth){
  const parsed=readView(view);
  assert.equal(parsed.command,command);assert.equal(parsed.tier,tier);assert.equal(parsed.id,id);assert.equal(parsed.n,truth.rows.length);
  for(const [k,v] of parsed.fields)assert.deepEqual(v,truth.rows.map(r=>k==="State(no times)"?semanticState(r[4]):r[fields[k]]));
  return parsed;
}
const receipt=JSON.parse(read(join(root,"v33-receipt.json")));
assert.equal(receipt.cases,31);assert.equal(receipt.exact,31);assert.equal(receipt.archivedPassed,21);assert.equal(receipt.v31DevelopmentPassed,2);
const commandsV20={"short-running-8":"docker ps","irregular-running-8":"docker ps","mixed-jobs-16":"docker ps -a","short-replicas-32":"docker ps --all","mixed-replicas-64":"docker ps -a","irregular-services-24":"docker ps --all"};
const commandsV31={"six-created":"docker ps -a","twelve-running":"docker ps","eighteen-batch":"docker ps --all","thirtysix-replicas":"docker ps -a","fortyeight-services":"docker ps --all","sixtyfour-mixed":"docker ps -a"};
mkdirSync(out,{mode:0o700});
const privateRoot=mkdtempSync(join(tmpdir(),"lean-operational-study-")),home=join(privateRoot,"home"),otherHome=join(privateRoot,"other");
mkdirSync(home,{mode:0o700});mkdirSync(otherHome,{mode:0o700});
const directory=join(home,".cache","hugr-lean","raw"),store=new RawStore({directory,maxBytes:8*1024*1024}),cli=resolve(dist,"cli/index.js");
const env={PATH:process.env.PATH,HOME:home,LC_ALL:"C",TZ:"UTC"};
function recall(id,line,options={}){
  const args=["recall",id,...(line===undefined?[]:["--lines",String(line)])];
  const r=spawnSync(process.execPath,[cli,...args],{env:{...env,...options},timeout:15000,maxBuffer:1024*1024});
  assert.ifError(r.error);assert.notEqual(r.status,null);return r;
}
function actual(id,line,expected){
  const r=recall(id,line);assert.equal(r.status,0,r.stderr.toString());assert.equal(r.stderr.length,0);assert.deepEqual(r.stdout,Buffer.from(expected));
  return r.stdout.toString("utf8");
}
const commandFor=(id,line)=>"hugr-lean recall "+id+(line===undefined?"":" --lines "+line);
const counts=a=>Object.fromEntries([...new Set(a)].sort().map(v=>[v,a.filter(x=>x===v).length]));
const details=r=>Object.fromEntries(HEAD.map((k,i)=>[k,r[i]]));
const wire=messages=>JSON.stringify(messages),msg=(role,content)=>({role,content});
const metric=(n,messages)=>{const tokens=count(wire(messages));return {tokens,reductionPct:100*(1-tokens/n),pass:tokens*10<=n*3};};
function tasks(rows,raw){
  const first=0,last=rows.length-1,port=rows.findIndex(r=>r[5]),p=port<0?last:port;
  const q=(name,question,row,field,answer)=>({name,question,row,field,answer});
  return [
    q("state-counts","Count containers by operational state, ignoring elapsed time.",null,"counts",counts(rows.map(r=>semanticState(r[4])))),
    q("names","List every container name in original order.",null,"Names",rows.map(r=>r[6])),
    q("state","What is the operational state (including health, pause or exit code) of "+rows[last][6]+"?",last,"State(no times)",semanticState(rows[last][4])),
    q("image","What exact image does "+rows[first][6]+" use?",first,"Image",rows[first][1]),
    q("ports","What are the exact port mappings for "+rows[p][6]+"?",p,"Ports",rows[p][5]),
    q("id","What is the exact native container ID for "+rows[first][6]+"?",first,"ID",rows[first][0]),
    q("command","What is the exact displayed command for "+rows[last][6]+"?",last,"Command",rows[last][2]),
    q("created","What is the exact displayed created value for "+rows[last][6]+"?",last,"Created",rows[last][3]),
    q("status","What is the exact native status string for "+rows[last][6]+"?",last,"Status",rows[last][4]),
    q("row-details","Return all seven original fields of "+rows[last][6]+".",last,"details",details(rows[last])),
    q("whole-report","Return the original report byte for byte.",null,"raw",raw)
  ];
}
function visible(parsed,task){
  const f=parsed.fields,states=f.get("State(no times)")??f.get("Status")?.map(semanticState);
  if(task.field==="counts")return {ok:true,answer:counts(states)};
  if(task.field==="Names")return {ok:true,answer:f.get("Names")};
  if(task.field==="State(no times)")return {ok:true,answer:states[task.row]};
  if(f.has(task.field))return {ok:true,answer:f.get(task.field)[task.row]};
  return {ok:false};
}
function strictFresh(raw,command,truth){
  const a=selectBoundDocker(obs(command,raw),count),n=count(raw);
  let selected=a.admitted?a.selected:raw,kind=a.admitted?"typed":"native";
  // Same frozen V33 research grammar, no new syntax optimization.
  const proposals=proposePatterns33(truth.rows,truth.eol,count);
  for(const p of proposals){
    let r;try{r=decodePatterns33(p.view);}catch{continue;}
    if(r.raw===raw&&r.tsv===truth.tsv&&count(p.view)*10<=n*3&&bytes(p.view)<bytes(raw)&&count(p.view)<count(selected)){
      selected=p.view;kind="v33";
    }
  }
  return {selected,kind,admitted:kind!=="native"};
}
const rows=[],controls={};
const summaryArms=["strict","no-id","operations","roster","hybrid"];
const report=(finished=false,extra={})=>{
  const cohorts={};
  for(const cohort of ["archived","fresh"]){
    const a=rows.filter(r=>r.cohort===cohort);
    cohorts[cohort]={count:a.length,arms:Object.fromEntries(summaryArms.map(k=>{
      const x=a.map(r=>r.arms[k]);
      const allTasks=a.flatMap(r=>r.tasks.map(t=>t.arms[k]));
      return [k,{initialFloorPassed:x.filter(v=>v.pass).length,
        taskFloorPassed:allTasks.filter(v=>v.pass).length,taskCount:allTasks.length,
        tasksWithExtraRecall:allTasks.filter(v=>v.recalled).length,
        tasksMoreExpensive:allTasks.filter(v=>v.reductionPct<0).length,
        taskFloorByType:Object.fromEntries((a[0]?.tasks??[]).map(t=>[t.name,a.filter(r=>r.tasks.find(y=>y.name===t.name).arms[k].pass).length]))}];
    }))};
  }
  const result={schema:"hugr-lean/docker-operational-architecture-study/1",researchOnly:true,strictHold:true,
    changedNativeRoute:false,providerCalls:0,modelUtilityProved:false,finished,cohorts,controls,rows,...extra,
    limitations:["Partial semantic views omit named fields explicitly; no full-field inverse claimed",
      "Existing private raw/recall path; exact readback verified, not tamper-evident against valid record rewriting",
      "Three independent real random locators per workload, all charged, no best-locator selection",
      "Same fixed tiers before questions; hybrid favors strict, then richest passing tier; not task-conditioned",
      "Deterministic oracle tasks and serialized transcript costs, not measured provider billing or live model accuracy",
      "No production semantic contract change, merge or release authority"]};
  writeFileSync(join(out,"receipt.json"),JSON.stringify(result,null,2)+"\n");return result;
};
async function evaluate(c){
  const {raw,command,truth,folder,strict}=c,n=count(raw);
  const started=performance.now(),ids=[];
  for(let i=0;i<3;i++){
    const id=await store.put(raw);assert.match(id,/^[a-f0-9]{32}$/);assert.ok(!ids.includes(id));ids.push(id);
    assert.equal(await store.get(id),raw);
    actual(id,undefined,raw);
  }
  const views={},parsed={},arms={};
  const strictTokens=count(strict.selected);
  assert.ok(strict.admitted?strictTokens*10<=n*3:strict.selected===raw);
  arms.strict={tokens:strictTokens,pass:strict.admitted,reductionPct:100*(1-strictTokens/n),kind:strict.kind};
  for(const tier of tiers){
    const body=buildBody(truth.tsv,command,tier,count),samples=ids.map(id=>attach(body,id));
    for(let i=0;i<ids.length;i++)validate(samples[i],command,tier,ids[i],truth);
    assert.equal(body,buildBody(truth.tsv,command,tier,count));
    views[tier]=samples[0];parsed[tier]=readView(samples[0]);
    const tokens=samples.map(count),worst=Math.max(...tokens);
    arms[tier]={tokens:tokens[0],sampleTokens:tokens,worstTokens:worst,
      pass:samples.every((s,i)=>tokens[i]*10<=n*3&&bytes(s)<bytes(raw)),
      reductionPct:100*(1-tokens[0]/n),worstReductionPct:100*(1-worst/n)};
    for(let i=0;i<samples.length;i++)writeFileSync(join(folder,tier+"-"+i+".view"),samples[i]);
  }
  // One predeclared policy. Never look at the question or answer.
  const chosen=strict.admitted?"strict":tiers.find(t=>arms[t].pass)??"native";
  const output=chosen==="strict"?strict.selected:chosen==="native"?raw:views[chosen];
  arms.hybrid={tokens:count(output),pass:chosen!=="native",kind:chosen,reductionPct:100*(1-count(output)/n)};
  assert.ok(chosen==="native"?output===raw:count(output)*10<=n*3);
  const recalledRows=new Map(),measurements=[],transcripts=[];
  const full=actual(ids[0],undefined,raw);
  for(const t of tasks(truth.rows,raw)){
    const base=[msg("tool",raw),msg("user",t.question),msg("assistant",t.answer)],denom=count(wire(base));
    const scores={},messages={native:base};
    const strictTranscript=[msg("tool",strict.selected),msg("user",t.question),msg("assistant",t.answer)];
    scores.strict={...metric(denom,strictTranscript),recalled:false};messages.strict=strictTranscript;
    for(const tier of tiers){
      const v=visible(parsed[tier],t);let answer,reply,line;
      if(v.ok)answer=v.answer;
      else if(t.field==="raw"){reply=full;answer=full;}
      else{
        assert.ok(t.row!==null);line=t.row+2;
        if(!recalledRows.has(line)){
          const original=raw.split("\n")[line-1];assert.ok(original!==undefined);
          const got=actual(ids[0],line,original),cells=truth.parse(got.endsWith("\r")?got.slice(0,-1):got);
          assert.deepEqual(cells,truth.rows[t.row]);recalledRows.set(line,{got,cells});
        }
        const r=recalledRows.get(line);reply=r.got;
        answer=t.field==="ID"?r.cells[0]:t.field==="details"?details(r.cells):r.cells[fields[t.field]];
      }
      assert.deepEqual(answer,t.answer,"oracle disagreement "+tier+" "+t.name);
      const transcript=[msg("tool",views[tier]),msg("user",t.question),
        ...(v.ok?[]:[msg("assistant_tool_call",{name:"shell",arguments:{command:commandFor(ids[0],line)}}),msg("tool_result",reply)]),
        msg("assistant",answer)];
      scores[tier]={...metric(denom,transcript),recalled:!v.ok};messages[tier]=transcript;
    }
    scores.hybrid=chosen==="native"?{tokens:denom,reductionPct:0,pass:false,recalled:false}:scores[chosen];
    messages.hybrid=chosen==="native"?base:messages[chosen];
    measurements.push({name:t.name,nativeTokens:denom,arms:scores});
    transcripts.push({name:t.name,messages});
  }
  writeFileSync(join(folder,"transcripts.json"),JSON.stringify(transcripts));
  writeFileSync(join(folder,"strict.stdout"),strict.selected);
  writeFileSync(join(folder,"hypothetical.stdout"),output);
  const result={key:c.key,cohort:c.cohort,name:c.name,rows:truth.rows.length,nativeTokens:n,rawHash:sha(raw),
    strictExact:true,allRawReadbacks:true,allVisibleFactsExact:true,arms,tasks:measurements,
    durationMs:Math.round((performance.now()-started)*100)/100};
  rows.push(result);console.log(JSON.stringify({case:c.key,name:c.name,cohort:c.cohort,nativeTokens:n,arms}));
  report();
  return {id:ids[0],view:views.roster};
}
function recoverRefused(id,line,options={}){
  const r=recall(id,line,options);assert.notEqual(r.status,0);assert.equal(r.stdout.length,0);assert.ok(r.stderr.length>0);
}
try{
  let first;
  for(const x of receipt.rows){
    const folder=join(root,"cases",x.key),raw=read(join(folder,"native.stdout")),selected=read(join(folder,"baseline.stdout"));
    assert.equal(sha(raw),x.rawHash);assert.equal(sha(selected),x.selectedHash);assert.equal(count(raw),x.nativeTokens);assert.equal(count(selected),x.selectedTokens);
    const command=commandsV31[x.name]??commandsV20[x.name]??(x.name.includes("running-8")?"docker ps":"docker ps -a");
    const truth=verify(raw,command),decoder=x.selectedKind==="typed"?decodeBoundDocker:x.selectedKind==="v33"?decodePatterns33:x.selectedKind==="v32"?decodePatterns:undefined;
    if(x.admitted){assert.ok(decoder);const inverse=decoder(selected);assert.equal(inverse?.raw,raw);assert.equal(inverse?.tsv,truth.tsv);}
    else assert.equal(selected,raw);
    const result=await evaluate({key:x.key,name:x.name,cohort:"archived",raw,command,truth,folder,strict:{selected,kind:x.selectedKind,admitted:x.admitted}});
    first??=result;
  }
  assert.equal(rows.length,31);assert.equal(rows.filter(r=>r.arms.strict.pass).length,23);
  assert.ok(first);
  recoverRefused(first.id,undefined,{HOME:otherHome});controls.wrongHomeRefused=true;
  recoverRefused("f".repeat(32));controls.missingIdRefused=true;
  recoverRefused(first.id,"2-1");controls.invalidLineRangeRefused=true;
  const expiredHome=join(privateRoot,"expiry");mkdirSync(expiredHome,{mode:0o700});
  const expiry=new RawStore({directory:join(expiredHome,".cache","hugr-lean","raw"),ttlMs:50});
  const eid=await expiry.put("expired\n");await new Promise(r=>setTimeout(r,100));
  recoverRefused(eid,undefined,{HOME:expiredHome});controls.expiryRefused=true;
  assert.throws(()=>readView(first.view.slice(0,-1)));controls.truncatedViewRefused=true;
  const probe=["docker ps -a partial operations (4 rows; raw line=row+1)",
    'Names product(left-fast)=[["a","b"],"-",["x","y"]]',
    'State(no times) cycle=["Up (Paused)","Exited (7)"]',
    'Image="busybox:1.37.0"','Ports sparse(row;else empty)={"3":"127.0.0.1:12345->80/tcp"}',
    "[full output: hugr-lean recall "+first.id+"]"].join("\n")+"\n";
  const decoded=readView(probe);
  assert.deepEqual(decoded.fields.get("Names"),["a-x","b-x","a-y","b-y"]);
  assert.deepEqual(decoded.fields.get("State(no times)"),["Up (Paused)","Exited (7)","Up (Paused)","Exited (7)"]);
  assert.deepEqual(decoded.fields.get("Ports"),["","","127.0.0.1:12345->80/tcp",""]);controls.visibleAssociation=true;
  for(const bad of [probe.replace('"3":','"5":'),probe.replace('["a","b"]','["a","a"]'),probe.replace("4 rows","3 rows"),probe.replace("partial operations","partial roster")])assert.throws(()=>readView(bad));
  controls.invalidAssociationsRefused=true;
  report();
  // Holdout plan and encoders are already fixed. No fit/tune after replay.
  const fresh=captureFresh(join(out,"fresh"),verify);
  for(const [i,c] of fresh.captures.entries()){
    const strict=strictFresh(c.raw,c.command,c.truth);
    await evaluate({...c,key:"f"+String(i).padStart(2,"0"),cohort:"fresh",strict});
  }
  assert.equal(rows.length,37);assert.equal(rows.filter(r=>r.cohort==="fresh").length,6);
  assert.ok(rows.every(r=>r.strictExact&&r.allRawReadbacks&&r.allVisibleFactsExact&&r.tasks.length===11));
  assert.equal(Object.keys(controls).length,7);assert.ok(Object.values(controls).every(Boolean));
  const result=report(true,{dockerVersion:fresh.dockerVersion,imageIds:fresh.imageIds});
  console.log(JSON.stringify({...result,rows:undefined}));
}finally{rmSync(privateRoot,{recursive:true,force:true});}
