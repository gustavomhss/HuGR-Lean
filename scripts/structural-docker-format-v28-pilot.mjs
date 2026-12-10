// V28 research-only direct locator. Keep V27 canonical stored view unchanged.
// Not an independently reversible visible document or an installed tool.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {createRequire} from "node:module";
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from "node:fs";
import {join} from "node:path";
import {tmpdir} from "node:os";
import {spawnSync} from "node:child_process";
import {fileURLToPath} from "node:url";
import {RawStore} from "../dist/raw/index.js";
import {dockerPsProfile} from "../dist/profiles/docker-ps.js";
import {renderReduction} from "../dist/core/structured-render.js";

const self=fileURLToPath(import.meta.url),MAX=131072;
const HEAD=["CONTAINER ID","IMAGE","COMMAND","CREATED","STATUS","PORTS","NAMES"];
const FIELD=["id","image","command","created","status","ports","name"];
const commands=["docker ps","docker ps -a","docker ps --all"];
const digest=s=>createHash("sha256").update(s,"utf8").digest("base64url");
const hex=s=>createHash("sha256").update(s,"utf8").digest("hex");
const read=p=>new TextDecoder("utf-8",{fatal:true,ignoreBOM:true}).decode(readFileSync(p));
const bytes=s=>Buffer.byteLength(s,"utf8");
const state=s=>s==="Created"?"Created":s.startsWith("Up ")?"Up":s.startsWith("Exited (")?"Exited":"Other";
const states=["Up","Exited","Created","Other"];
const exactKeys=(x,keys)=>x!==null&&typeof x==="object"&&!Array.isArray(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
const store=(directory,ttlMs)=>new RawStore({directory,viewBound:true,maxBytes:8*1024*1024,...(ttlMs===undefined?{}:{ttlMs})});

// Existing production Docker recognizer is a prerequisite, independent
// table slicing below gives a second exact native/TSV check.
function rowsFrom(raw,command){
  assert.ok(commands.includes(command)&&typeof raw==="string"&&bytes(raw)<=MAX);
  const red=dockerPsProfile.reduce(raw,{source:"shell",command,output:raw,termination:{kind:"exited",code:0},completeness:"complete",presentation:"unknown"});
  assert.ok(red,"native Docker grammar refused");
  const tsv=renderReduction(raw,red),eol=raw.endsWith("\r\n")?"\r\n":"\n";
  const lines=raw.slice(0,-eol.length).split(eol),head=lines.shift(),starts=HEAD.map(h=>head.indexOf(h));
  assert.ok(starts.every((v,i)=>v>=0&&(i===0||v>starts[i-1])));
  const cells=line=>starts.map((v,i)=>line.slice(v,starts[i+1]??line.length).replace(/ +$/,""));
  assert.deepEqual(cells(head),HEAD);
  const a=lines.map(cells);
  assert.ok(a.length>0&&a.length<=256);
  assert.equal([HEAD,...a].map(r=>r.join("\t")).join(eol)+eol,tsv);
  assert.ok(a.every(r=>/^[a-f0-9]{12}$/.test(r[0])&&r.every(v=>/^[\x20-\x7e]*$/.test(v))));
  assert.equal(new Set(a.map(r=>r[0])).size,a.length);
  assert.equal(new Set(a.map(r=>r[6])).size,a.length,"ambiguous exact name field");
  return {rows:a.map(r=>Object.fromEntries(FIELD.map((k,i)=>[k,r[i]]))),tsv};
}
function counts(rows){
  return Object.fromEntries([["total",rows.length],...states.map(s=>[s,rows.filter(r=>state(r.status)===s).length])]);
}
const guide="Partial counts only. IDs, names and exact fields omitted; request exact saved data via docker_snapshot using this view.";
const header=/^(docker ps(?: -a| --all)?) snapshot ([A-Za-z0-9_-]{43})$/;
function project(raw,command,rows){
  const c=counts(rows);
  return command+" snapshot "+digest(raw)+"\n"+
    "total="+c.total+"; "+states.map(s=>s+"="+c[s]).join("; ")+"\n"+guide+"\n";
}
function parseView(view){
  assert.ok(typeof view==="string"&&bytes(view)<=MAX&&view.endsWith("\n"));
  const lines=view.slice(0,-1).split("\n");assert.equal(lines.length,3);
  const h=header.exec(lines[0]);assert.ok(h);assert.equal(lines[2],guide);
  const m=/^total=([1-9]\d{0,2}); Up=(0|[1-9]\d{0,2}); Exited=(0|[1-9]\d{0,2}); Created=(0|[1-9]\d{0,2}); Other=(0|[1-9]\d{0,2})$/.exec(lines[1]);assert.ok(m);
  const [total,...c]=m.slice(1).map(Number);
  assert.ok(total<=256&&c.reduce((a,b)=>a+b,0)===total);
  return {command:h[1],hash:h[2],counts:Object.fromEntries([["total",total],...states.map((s,i)=>[s,c[i]])])};
}
function locator(view){
  return digest(view);
}
function keyToHex(key){
  assert.ok(typeof key==="string"&&/^[A-Za-z0-9_-]{43}$/.test(key)&&key.length===43);
  const b=Buffer.from(key,"base64url");
  assert.equal(b.length,32);assert.equal(b.toString("base64url"),key,"noncanonical full digest");
  return b.toString("hex");
}
function display(view){
  const p=parseView(view),c=p.counts;
  return p.command+" (counts only): total="+c.total+"; "+states.map(s=>s+"="+c[s]).join("; ")+"\n"+
    "Snapshot "+locator(view)+"; exact omitted fields: docker_snapshot(key,select).\n";
}
function checkRequest(req){
  assert.ok(exactKeys(req,["key","select"]));keyToHex(req.key);
  const s=req.select;assert.ok(s&&typeof s==="object"&&!Array.isArray(s));
  if(s.kind==="native"){assert.ok(exactKeys(s,["kind"]));return}
  assert.ok(s.kind==="row"&&exactKeys(s,["kind","name","fields"]));
  assert.ok(typeof s.name==="string"&&s.name.length>0&&s.name.length<=2048&&/^[\x20-\x7e]+$/.test(s.name));
  assert.ok(Array.isArray(s.fields)&&s.fields.length>0&&s.fields.length<=FIELD.length&&new Set(s.fields).size===s.fields.length&&s.fields.every(k=>FIELD.includes(k)));
}
async function recover(directory,req,ttlMs){
  checkRequest(req);
  const record=await store(directory,ttlMs).getViewBoundRecord(keyToHex(req.key));
  assert.ok(record,"missing or expired bound snapshot");
  const {view:canonical,raw}=record,view=parseView(canonical);
  assert.equal(locator(canonical),req.key);
  assert.equal(digest(raw),view.hash,"snapshot digest mismatch");
  const {rows}=rowsFrom(raw,view.command);
  assert.equal(project(raw,view.command,rows),canonical,"projection does not match original");
  if(req.select.kind==="native")return raw;
  const matches=rows.filter(r=>r.name===req.select.name);
  assert.equal(matches.length,1,"unknown or ambiguous exact name");
  return Object.fromEntries(req.select.fields.map(k=>[k,matches[0][k]]));
}
async function publish(directory,raw,command){
  const {rows}=rowsFrom(raw,command),view=project(raw,command,rows);
  assert.deepEqual(parseView(view).counts,counts(rows));
  // Explicit isolated projection research, not a proof of visible inverse.
  // Require exact full raw readback AND recomputation of the complete view.
  assert.equal(await store(directory).putViewBound(view,raw),hex(view));
  const key=locator(view);
  assert.equal(keyToHex(key),hex(view));
  assert.equal(await recover(directory,{key,select:{kind:"native"}}),raw);
  return {canonical:view,key,visible:display(view)};
}
function call(directory,request,expectFailure=false,ttlMs){
  const r=spawnSync(process.execPath,[self,"recover",directory,...(ttlMs===undefined?[]:[String(ttlMs)])],
    {input:JSON.stringify(request),encoding:"utf8",maxBuffer:1024*1024,timeout:20000});
  assert.ifError(r.error);
  if(expectFailure){assert.ok(r.status!==0&&r.status!==null);assert.equal(r.stdout,"");return;}
  assert.equal(r.status,0,r.stderr);assert.equal(r.stderr,"");
  const response=JSON.parse(r.stdout);
  assert.ok(exactKeys(response,["result"]));
  assert.equal(r.stdout,JSON.stringify(response)+"\n");
  return response.result;
}
// Use one explicit compact transcript wire format for both arms. Include
// the full tool request (including the entire digest), response, question,
// final answer and role framing; no implied free retrieval or model tokens.
const wire=messages=>JSON.stringify(messages);
const msg=(role,content)=>({role,content});
const toolSchema={name:"docker_snapshot",description:"Read exact local snapshot by full key. Select native or row by exact name.",
  input:{key:"43-character snapshot key",select:{kind:"native | row",name:"required for row",fields:FIELD}}};
const promptTasks=(rows,raw)=>[
  {name:"state-counts",question:"How many containers are in each state, and how many total?",answer:counts(rows),select:null},
  {name:"one-id",question:"What is the exact container ID for "+rows[0].name+"?",answer:rows[0].id,
    select:{kind:"row",name:rows[0].name,fields:["id"]}},
  {name:"row-details",question:"Give the exact image, command, status, created value, ports and ID for "+rows.at(-1).name+".",
    answer:Object.fromEntries(["image","command","status","created","ports","id"].map(k=>[k,rows.at(-1)[k]])),
    select:{kind:"row",name:rows.at(-1).name,fields:["image","command","status","created","ports","id"]}},
  {name:"whole-report",question:"Return the original report exactly, including padding and line endings.",answer:raw,select:{kind:"native"}}
];
const [mode,root,arg]=process.argv.slice(2);
if(mode==="recover"){
  const input=readFileSync(0);assert.ok(input.length<=2*MAX);
  const req=JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(input));
  const result=await recover(root,req,arg===undefined?undefined:Number(arg));
  process.stdout.write(JSON.stringify({result})+"\n");
}else if(mode==="qualify"){
  const out=arg;assert.ok(root&&out);
  const enc=createRequire(import.meta.url)("../dist/cli/structural-tokenizer-assets/tokenizer.cjs").open(),count=s=>enc.encode(s,[],[]).length;
  const prior=JSON.parse(read(join(root,"v26-receipt.json")));
  const previous=JSON.parse(read(join(root,"v27-receipt.json")));
  const captures=JSON.parse(read(join(root,"v20-receipt.json")));
  assert.equal(prior.schema,"hugr-lean/docker-v26-formula-columns/1");
  assert.equal(prior.rows.length,25);assert.equal(prior.retainedPassed,19);assert.equal(prior.v20DevelopmentPassed,2);
  assert.equal(prior.allLocalPass,false);assert.equal(captures.rows.length,6);
  assert.equal(previous.schema,"hugr-lean/docker-v27-projection-task-research/1");
  assert.equal(previous.strictPassed,21);assert.equal(previous.exactTaskAnswers,100);
  assert.equal(previous.rows.length,25);
  const directory=mkdtempSync(join(tmpdir(),"lean-projection-research-")),rows=[],controls={};
  try{
    for(const [i,x] of prior.rows.entries()){
      const folder=join(root,"cases",String(i).padStart(2,"0")),raw=read(join(folder,"native.stdout"));
      const strict=read(join(folder,"strict-winner.txt"));
      const command=x.cohort==="retained"?(x.name.includes("running-8")?"docker ps":"docker ps -a"):captures.rows.find(r=>r.name===x.name).command;
      assert.equal(hex(raw),x.rawHash);assert.equal(count(raw),x.nativeTokens);
      assert.equal(hex(strict),x.winnerHash);assert.equal(count(strict),x.bestTokens);
      const truth=rowsFrom(raw,command);
      if(x.cohort!=="retained")assert.equal(truth.tsv,read(join(folder,"native.tsv")));
      const {canonical,key,visible:view}=await publish(directory,raw,command),pv=parseView(canonical);
      assert.equal(pv.hash,digest(raw));assert.deepEqual(pv.counts,counts(truth.rows));
      const old=previous.rows[i];assert.equal(old.caseIndex,i);assert.equal(old.rawHash,x.rawHash);
      assert.equal(read(join(folder,"v27-projection.txt")),canonical);
      assert.equal(count(canonical),old.projectionTokens);
      assert.equal(call(directory,{key,select:{kind:"native"}}),raw);
      const tasks=[];
      for(const task of promptTasks(truth.rows,raw)){
        const request=task.select?{key,select:task.select}:null;
        const response=request?call(directory,request):null;
        const actual=task.name==="state-counts"?pv.counts:task.name==="one-id"?response.id:response;
        assert.deepEqual(actual,task.answer);
        const answer=task.answer;
        const base=[msg("tool",raw),msg("user",task.question),msg("assistant",answer)];
        const projected=[msg("system",toolSchema),msg("tool",view),msg("user",task.question),
          ...(request?[msg("assistant_tool_call",{name:"docker_snapshot",arguments:request}),msg("tool_result",{result:response})]:[]),
          msg("assistant",answer)];
        const nativeWire=wire(base),projectedWire=wire(projected);
        const n=count(nativeWire),p=count(projectedWire);
        const baseline=old.tasks.find(t=>t.name===task.name);assert.ok(baseline&&baseline.exact);
        const oldNative=read(join(folder,task.name+".v27-native.json")),oldProjection=read(join(folder,task.name+".v27-projection.json"));
        assert.equal(nativeWire,oldNative);assert.equal(n,baseline.nativeTranscriptTokens);
        assert.equal(count(oldProjection),baseline.projectionTranscriptTokens);
        // Recheck the actual archived V27 transcript, including question,
        // answer and recovery reply, rather than comparing percentages.
        const oldMessages=JSON.parse(oldProjection);
        assert.deepEqual(oldMessages.at(-1),msg("assistant",answer));
        assert.ok(oldMessages.some(m=>m.role==="user"&&m.content===task.question));
        if(request)assert.ok(oldMessages.some(m=>m.role==="tool_result"&&JSON.stringify(m.content)===JSON.stringify({result:response})));
        const row={name:task.name,exact:true,nativeTranscriptTokens:n,projectionTranscriptTokens:p,
          previousProjectionTokens:baseline.projectionTranscriptTokens,locatorTokensSaved:baseline.projectionTranscriptTokens-p,
          transcriptReductionPct:100*(1-p/n),transcriptFloorPass:p*10<=n*3,
          toolSchemaTokens:count(wire([msg("system",toolSchema)])),
          requestTokens:request?count(JSON.stringify(request)):0,responseTokens:request?count(JSON.stringify({result:response})):0};
        writeFileSync(join(folder,task.name+".native-transcript.json"),nativeWire);
        writeFileSync(join(folder,task.name+".projection-transcript.json"),projectedWire);
        tasks.push(row);
      }
      const nativeTokens=count(raw),projectionTokens=count(view);
      const row={caseIndex:i,cohort:x.cohort,label:x.label,name:x.name,rawHash:x.rawHash,
        strict:{bestTokens:x.bestTokens,pass:x.pass,selectedTokens:x.selectedTokens},
        nativeTokens,projectionTokens,previousProjectionTokens:old.projectionTokens,
        initialOnlyReductionPct:100*(1-projectionTokens/nativeTokens),
        initialOnlyFloorPass:projectionTokens*10<=nativeTokens*3,exactFullCrossProcess:true,tasks};
      writeFileSync(join(folder,"projection.txt"),view);
      rows.push(row);console.log(JSON.stringify(row));
      if(i===0){
        const request={key,select:{kind:"native"}};
        const bad=(key[0]==="A"?"B":"A")+key.slice(1);
        assert.notEqual(bad,key);
        call(directory,{...request,key:bad},true);controls.unknownDigestRefused=true;
        call(directory,{...request,key:key.slice(0,-1)},true);controls.truncatedDigestRefused=true;
        call(directory,{...request,key:key+"\n"},true);controls.invalidDigestRefused=true;
        // The final base64url character contains four significant bits;
        // alternate encodings of identical bytes must not be accepted.
        const alphabet="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_",last=alphabet.indexOf(key.at(-1));
        assert.equal(last%4,0);
        const noncanonical=key.slice(0,-1)+alphabet[last+1];
        assert.deepEqual(Buffer.from(noncanonical,"base64url"),Buffer.from(key,"base64url"));
        call(directory,{...request,key:noncanonical},true);controls.noncanonicalDigestRefused=true;
        call(directory,{key,select:{kind:"row",name:"no-such-container",fields:["id"]}},true);controls.unknownNameRefused=true;
        call(directory,{key,select:{kind:"row",name:truth.rows[0].name,fields:["unknown"]}},true);controls.unknownFieldRefused=true;
        call(directory,{key,select:{kind:"row",name:truth.rows[0].name,fields:["id","id"]}},true);controls.duplicateFieldRefused=true;
        call(directory,{key,select:{kind:"other"}},true);controls.unknownSelectorRefused=true;
        call(join(directory,"missing"),request,true);controls.missingNamespaceRefused=true;
        const expired=join(directory,"expiry");const e=await publish(expired,raw,command);assert.equal(e.key,key);
        await new Promise(resolve=>setTimeout(resolve,20));
        call(expired,request,true,1);controls.expiredSnapshotRefused=true;
      }
    }
    assert.equal(rows.length,25);assert.ok(Object.values(controls).every(Boolean)&&Object.keys(controls).length===10);
    const result={schema:"hugr-lean/docker-v28-direct-locator-task-research/1",researchOnly:true,providerCalls:0,
      strictContractChanged:false,strictHold:true,strictPassed:rows.filter(r=>r.strict.pass).length,
      strictCount:25,projectionNotFullFieldInverse:true,initialOnlyFloorPassed:rows.filter(r=>r.initialOnlyFloorPass).length,
      exactTaskAnswers:rows.reduce((n,r)=>n+r.tasks.filter(t=>t.exact).length,0),
      previousTaskFloorCounts:previous.taskFloorCounts,
      previousInitialOnlyFloorPassed:previous.initialOnlyFloorPassed,
      allTasksComparedToArchivedV27:true,
      taskFloorCounts:Object.fromEntries(["state-counts","one-id","row-details","whole-report"].map(k=>[k,rows.filter(r=>r.tasks.find(t=>t.name===k).transcriptFloorPass).length])),
      controls,rows,limitations:["Explicit candidate projection; not an independently reversible visible document",
        "Same 25 retained development reports, no fresh holdout",
        "Deterministic scripted task answers, not model utility evidence",
        "Synthetic serialized transcript tokens include schema, framing, request/reply and answer; not a provider billing or multi-turn reprocessing measurement",
        "Direct full digest is an address, not authorization; only explicit private local namespace",
        "Direct locator validates stored record, not an independently modified display supplied by a caller",
        "No installed docker_snapshot tool or native activation; no change to strict 70% admission"]};
    assert.equal(result.strictPassed,21);assert.equal(result.exactTaskAnswers,100);
    writeFileSync(out,JSON.stringify(result,null,2)+"\n");console.log(JSON.stringify(result));
  }finally{rmSync(directory,{recursive:true,force:true})}
}else throw Error("unknown research command");
