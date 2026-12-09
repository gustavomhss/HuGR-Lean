// Fixed information levels, measured against the exact same 100 archived
// tasks. No query-conditioned view selection, provider calls or promotion.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {createRequire} from "node:module";
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from "node:fs";
import {join} from "node:path";
import {tmpdir} from "node:os";
import {spawnSync} from "node:child_process";
import {fileURLToPath} from "node:url";
import {RawStore} from "../dist/raw/index.js";
import {decode} from "./structural-docker-format-v19-reader-pilot.mjs";
import {decodeGeneral} from "./structural-docker-format-v21-reader-pilot.mjs";
import {decodeFactored} from "./structural-docker-format-v22-reader-pilot.mjs";
import {decodeCorrelated} from "./structural-docker-format-v23-reader-pilot.mjs";
import {decodeVectors} from "./structural-docker-format-v24-reader-pilot.mjs";
import {decodeScoped} from "./structural-docker-format-v25-reader-pilot.mjs";
import {decodeAllFormula} from "./structural-docker-format-v26-reader-pilot.mjs";

const [root,out]=process.argv.slice(2);assert.ok(root&&out);
const enc=createRequire(import.meta.url)("../dist/cli/structural-tokenizer-assets/tokenizer.cjs").open();
const count=s=>enc.encode(s,[],[]).length;
const hash=s=>createHash("sha256").update(s,"utf8").digest("hex");
const digest=s=>createHash("sha256").update(s,"utf8").digest("base64url");
const read=p=>new TextDecoder("utf-8",{fatal:true,ignoreBOM:true}).decode(readFileSync(p));
const json=p=>JSON.parse(read(p));
const wire=messages=>JSON.stringify(messages);
const msg=(role,content)=>({role,content});
const fields=["id","image","command","created","status","ports","name"];
const header=["CONTAINER ID","IMAGE","COMMAND","CREATED","STATUS","PORTS","NAMES"];
const states=["Up","Exited","Created","Other"];
const taskNames=["state-counts","one-id","row-details","whole-report"];
const recoveryScript=fileURLToPath(new URL("./structural-docker-format-v28-pilot.mjs",import.meta.url));
function reader(kind){
  const k=kind.replace(/^(?:v2[2345]-)+/,"");
  if(k.startsWith("v19-"))return decode;
  if(k.startsWith("dictionary"))return decodeGeneral;
  if(k.startsWith("factored"))return decodeFactored;
  if(k.startsWith("correlated"))return decodeCorrelated;
  if(k.startsWith("vectors"))return decodeVectors;
  if(k.startsWith("scoped"))return decodeScoped;
  if(k.startsWith("formula"))return decodeAllFormula;
  throw Error("unknown immutable strict dialect: "+kind);
}
function table(tsv){
  const eol=tsv.endsWith("\r\n")?"\r\n":"\n";
  assert.ok(tsv.endsWith(eol));
  const lines=tsv.slice(0,-eol.length).split(eol).map(s=>s.split("\t"));
  assert.deepEqual(lines.shift(),header);
  assert.ok(lines.length>0&&lines.length<=256);
  assert.ok(lines.every(r=>r.length===fields.length&&/^[a-f0-9]{12}$/.test(r[0])&&r.every(v=>/^[\x20-\x7e]*$/.test(v))));
  const rows=lines.map(r=>Object.fromEntries(fields.map((k,i)=>[k,r[i]])));
  assert.equal(new Set(rows.map(r=>r.id)).size,rows.length);
  assert.equal(new Set(rows.map(r=>r.name)).size,rows.length);
  return rows;
}
function state(s){return s==="Created"?"Created":s.startsWith("Up ")?"Up":s.startsWith("Exited (")?"Exited":"Other"}
function tally(rows){
  return Object.fromEntries([["total",rows.length],...states.map(s=>[s,rows.filter(r=>state(r.status)===s).length])]);
}
function tasks(rows,raw){
  return [
    {name:"state-counts",question:"How many containers are in each state, and how many total?",answer:tally(rows),select:null},
    {name:"one-id",question:"What is the exact container ID for "+rows[0].name+"?",answer:rows[0].id,select:{kind:"row",name:rows[0].name,fields:["id"]}},
    {name:"row-details",question:"Give the exact image, command, status, created value, ports and ID for "+rows.at(-1).name+".",
      answer:Object.fromEntries(["image","command","status","created","ports","id"].map(k=>[k,rows.at(-1)[k]])),
      select:{kind:"row",name:rows.at(-1).name,fields:["image","command","status","created","ports","id"]}},
    {name:"whole-report",question:"Return the original report exactly, including padding and line endings.",answer:raw,select:{kind:"native"}}
  ];
}
// Complete literal names and IDs. JSON strings prevent delimiter collisions.
// The same view is used for all four tasks, even if its initial token budget
// is too large. This is not the strict full-field representation.
function inventory(command,key,rows){
  const c=tally(rows);
  return command+" (partial): total="+c.total+"; "+states.map(s=>s+"="+c[s]).join("; ")+"\n"+
    "Snapshot "+key+"; other exact fields: docker_snapshot(key,select).\n"+
    "Name | ID (original order)\n"+
    rows.map(r=>JSON.stringify(r.name)+" | "+r.id).join("\n")+"\n";
}
function parseInventory(view){
  assert.ok(typeof view==="string"&&view.endsWith("\n")&&Buffer.byteLength(view)<=131072);
  const lines=view.slice(0,-1).split("\n"),h=/^(docker ps(?: -a| --all)?) \(partial\): total=([1-9]\d{0,2}); Up=(0|[1-9]\d{0,2}); Exited=(0|[1-9]\d{0,2}); Created=(0|[1-9]\d{0,2}); Other=(0|[1-9]\d{0,2})$/.exec(lines.shift());
  assert.ok(h);const loc=/^Snapshot ([A-Za-z0-9_-]{43}); other exact fields: docker_snapshot\(key,select\)\.$/.exec(lines.shift());assert.ok(loc);
  const k=Buffer.from(loc[1],"base64url");assert.equal(k.length,32);assert.equal(k.toString("base64url"),loc[1]);
  assert.equal(lines.shift(),"Name | ID (original order)");
  const counts=Object.fromEntries([["total",Number(h[2])],...states.map((s,i)=>[s,Number(h[i+3])])]);
  assert.ok(counts.total<=256&&states.reduce((n,s)=>n+counts[s],0)===counts.total);
  assert.equal(lines.length,counts.total);
  const records=lines.map(line=>{
    const m=/^("(?:[^"\\]|\\.)*") \| ([a-f0-9]{12})$/.exec(line);assert.ok(m);
    const name=JSON.parse(m[1]);assert.ok(typeof name==="string"&&name.length&&/^[\x20-\x7e]+$/.test(name));
    assert.equal(JSON.stringify(name),m[1]);
    return {name,id:m[2]};
  });
  assert.equal(new Set(records.map(r=>r.name)).size,records.length);
  assert.equal(new Set(records.map(r=>r.id)).size,records.length);
  return {command:h[1],key:loc[1],counts,records};
}
function retrieve(directory,key,select){
  const req={key,select};
  const r=spawnSync(process.execPath,[recoveryScript,"recover",directory],
    {input:JSON.stringify(req),encoding:"utf8",maxBuffer:1024*1024,timeout:20000});
  assert.ifError(r.error);assert.equal(r.status,0,r.stderr);assert.equal(r.stderr,"");
  const result=JSON.parse(r.stdout);
  assert.equal(r.stdout,JSON.stringify(result)+"\n");assert.deepEqual(Object.keys(result),["result"]);
  return result.result;
}
function measurement(n,transcript){
  const tokens=count(transcript);
  return {tokens,reductionPct:100*(1-tokens/n),pass:tokens*10<=n*3};
}
const strict=json(join(root,"v26-receipt.json")),prior=json(join(root,"v28-receipt.json"));
assert.equal(strict.schema,"hugr-lean/docker-v26-formula-columns/1");
assert.equal(prior.schema,"hugr-lean/docker-v28-direct-locator-task-research/1");
assert.equal(prior.strictPassed,21);assert.equal(prior.strictHold,true);assert.equal(prior.exactTaskAnswers,100);
assert.equal(strict.rows.length,25);assert.equal(prior.rows.length,25);assert.equal(strict.allLocalPass,false);
const directory=mkdtempSync(join(tmpdir(),"lean-inventory-research-")),store=new RawStore({directory,viewBound:true,maxBytes:8*1024*1024});
const results=[],controls={};
try{
  for(const [i,x] of strict.rows.entries()){
    const old=prior.rows[i],folder=join(root,"cases",String(i).padStart(2,"0"));
    assert.equal(x.caseIndex,i);assert.equal(old.caseIndex,i);assert.equal(x.rawHash,old.rawHash);
    const raw=read(join(folder,"native.stdout")),strictView=read(join(folder,"strict-winner.txt")),canonical=read(join(folder,"v27-projection.txt")),v28View=read(join(folder,"v28-projection.txt"));
    assert.equal(hash(raw),x.rawHash);assert.equal(hash(strictView),x.winnerHash);
    assert.equal(count(raw),x.nativeTokens);assert.equal(count(strictView),x.bestTokens);
    assert.equal(count(v28View),old.projectionTokens);
    const decoded=reader(x.bestKind)(strictView);assert.equal(decoded.raw,raw);
    if(x.cohort!=="retained")assert.equal(decoded.tsv,read(join(folder,"native.tsv")));
    const rows=table(decoded.tsv),truth=tally(rows),key=digest(canonical);
    const command=canonical.split("\n")[0].split(" snapshot ")[0];
    assert.ok(["docker ps","docker ps -a","docker ps --all"].includes(command));
    assert.equal(canonical.split("\n")[0],command+" snapshot "+digest(raw));
    assert.equal(await store.putViewBound(canonical,raw),hash(canonical));
    assert.equal(retrieve(directory,key,{kind:"native"}),raw);
    const view=inventory(command,key,rows),parsed=parseInventory(view);
    assert.equal(parsed.key,key);assert.equal(parsed.command,command);assert.deepEqual(parsed.counts,truth);
    assert.deepEqual(parsed.records,rows.map(({name,id})=>({name,id})));
    writeFileSync(join(folder,"inventory.txt"),view);
    const measured=[];
    for(const task of tasks(rows,raw)){
      const nativeWire=read(join(folder,task.name+".v28-native.json")),previousWire=read(join(folder,task.name+".v28-projection.json"));
      const baseline=[msg("tool",raw),msg("user",task.question),msg("assistant",task.answer)];
      assert.equal(nativeWire,wire(baseline));
      const n=count(nativeWire),before=old.tasks.find(t=>t.name===task.name);assert.ok(before);
      assert.equal(n,before.nativeTranscriptTokens);assert.equal(count(previousWire),before.projectionTranscriptTokens);
      const previous=JSON.parse(previousWire);
      assert.equal(previous[0].role,"system");assert.deepEqual(previous[1],msg("tool",v28View));
      assert.deepEqual(previous[2],msg("user",task.question));assert.deepEqual(previous.at(-1),msg("assistant",task.answer));
      let response;
      if(task.select){
        response=retrieve(directory,key,task.select);
        assert.deepEqual(previous.find(m=>m.role==="assistant_tool_call"),msg("assistant_tool_call",{name:"docker_snapshot",arguments:{key,select:task.select}}));
        assert.deepEqual(previous.find(m=>m.role==="tool_result"),msg("tool_result",{result:response}));
        assert.deepEqual(task.name==="one-id"?response.id:response,task.answer);
      }else assert.equal(previous.length,4);
      const needsLookup=task.name==="row-details"||task.name==="whole-report";
      const inventoryAnswer=task.name==="state-counts"?parsed.counts:task.name==="one-id"?parsed.records.find(r=>r.name===task.select.name)?.id:response;
      assert.deepEqual(inventoryAnswer,task.answer);
      const indexTranscript=[previous[0],msg("tool",view),msg("user",task.question),
        ...(needsLookup?[msg("assistant_tool_call",{name:"docker_snapshot",arguments:{key,select:task.select}}),msg("tool_result",{result:response})]:[]),
        msg("assistant",inventoryAnswer)];
      // Full-view oracle uses the independent strict decoder above.
      // No claim a model will reconstruct this view without extra calls.
      const fullTranscript=[msg("tool",strictView),msg("user",task.question),msg("assistant",task.answer)];
      const chosenStrictTranscript=x.pass?fullTranscript:baseline;
      // Counterfactual diagnostic: retain the question, final answer and
      // identical three-message framing but replace tool contents by "".
      // Not a working representation or a universal tokenizer lower bound.
      const emptyTranscript=[msg("tool",""),msg("user",task.question),msg("assistant",task.answer)];
      const arms={projection:measurement(n,previousWire),inventory:measurement(n,wire(indexTranscript)),
        fullFieldOracle:measurement(n,wire(fullTranscript)),strictAdmissionOracle:measurement(n,wire(chosenStrictTranscript)),
        emptyInputControl:measurement(n,wire(emptyTranscript))};
      for(const [arm,messages] of Object.entries({inventory:indexTranscript,fullFieldOracle:fullTranscript,
          strictAdmissionOracle:chosenStrictTranscript,emptyInputControl:emptyTranscript})){
        assert.equal(JSON.stringify(messages.at(-1).content),JSON.stringify(task.answer));
        writeFileSync(join(folder,task.name+"."+arm+".json"),wire(messages));
      }
      measured.push({task:task.name,nativeTranscriptTokens:n,inventoryLookup:needsLookup,arms});
    }
    if(i===0){
      assert.throws(()=>parseInventory(view.slice(0,-1)));controls.truncatedInventoryRefused=true;
      const lines=view.slice(0,-1).split("\n");
      const duplicate=[...lines];duplicate[4]=duplicate[3];assert.throws(()=>parseInventory(duplicate.join("\n")+"\n"));controls.duplicateIdentityRefused=true;
      const bad=[...lines];bad[3]=bad[3].replace(/ [a-f0-9]{12}$/," invalid");
      assert.throws(()=>parseInventory(bad.join("\n")+"\n"));controls.invalidIdRefused=true;
      const changed=[...lines];changed[0]=changed[0].replace(/total=\d+/,"total=999");
      assert.throws(()=>parseInventory(changed.join("\n")+"\n"));controls.inconsistentCountsRefused=true;
    }
    const result={caseIndex:i,label:x.label,name:x.name,cohort:x.cohort,rawHash:x.rawHash,
      strictPass:x.pass,nativeTokens:x.nativeTokens,initialTokens:{projection:count(v28View),inventory:count(view),
        fullFieldOracle:count(strictView),strictAdmissionOracle:x.pass?count(strictView):count(raw)},
      exactInventory:true,exactFullRecovery:true,tasks:measured};
    results.push(result);console.log(JSON.stringify(result));
  }
  const modes=["projection","inventory","fullFieldOracle","strictAdmissionOracle","emptyInputControl"];
  const summary=Object.fromEntries(modes.map(mode=>[mode,{
    initialFloorPassed:mode==="emptyInputControl"?null:results.filter(r=>r.initialTokens[mode]*10<=r.nativeTokens*3).length,
    taskFloorCounts:Object.fromEntries(taskNames.map(k=>[k,results.filter(r=>r.tasks.find(t=>t.task===k).arms[mode].pass).length])),
    allFourTasksFloorPassed:results.filter(r=>r.tasks.every(t=>t.arms[mode].pass)).length,
    exactTaskCount:mode==="emptyInputControl"?null:100
  }]));
  assert.equal(results.length,25);assert.equal(results.filter(r=>r.strictPass).length,21);
  assert.deepEqual(summary.projection.taskFloorCounts,prior.taskFloorCounts);
  assert.equal(Object.keys(controls).length,4);assert.ok(Object.values(controls).every(Boolean));
  const result={schema:"hugr-lean/docker-v29-fixed-information-level-research/1",
    researchOnly:true,providerCalls:0,strictContractChanged:false,strictHold:true,strictPassed:21,strictCount:25,
    sameTaskAndAnswerAcrossArms:true,taskConditionedSelection:false,controls,summary,rows:results,
    limitations:["Fixed views generated before any question; no per-task winning view selection",
      "100 deterministic oracle tasks per working arm, not a live model benchmark",
      "Inventory is a recovery-backed partial view, not independently full-field reversible",
      "Full-field oracle assumes perfect independent decoding without model calls",
      "Empty-input control is a counterfactual serialized transcript, not a usable view or universal lower bound",
      "Serialized transcript token cost is not provider billing or total multi-turn reprocessing",
      "Retained development corpus; no fresh holdout, installed CLI or production activation"]};
  writeFileSync(out,JSON.stringify(result,null,2)+"\n");console.log(JSON.stringify(result));
}finally{rmSync(directory,{recursive:true,force:true})}
