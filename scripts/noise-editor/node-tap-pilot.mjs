import assert from "node:assert/strict";
import {spawnSync} from "node:child_process";
import {mkdir,writeFile,readFile} from "node:fs/promises";
import {join,resolve} from "node:path";
import {createHash} from "node:crypto";
import {projectTap,summarizeTap} from "./node-tap.mjs";
import {RawStore} from "../../dist/raw/index.js";
import {filter,recoveryLine} from "../../dist/core/index.js";

const out=resolve(process.argv[2]);
await mkdir(out,{recursive:false});
const sha=x=>createHash("sha256").update(x).digest("hex");
const common="import {test} from 'node:test';\nimport assert from 'node:assert/strict';\n";
const fixture=(n,failures=[])=>common+"for(let i=1;i<="+n+";i++) test('billing calculation '+i,()=>{const actual=i*3;assert.equal(actual, ["+failures.join(",")+"].includes(i)?actual+1:actual, 'invoice calculation '+i)});\n";
const cases=[
  {name:"large-mixed",source:fixture(1000,[200,500,800]),exit:1,passes:997,fails:3,omit:997},
  {name:"large-success",source:fixture(1000),exit:0,passes:1000,fails:0,omit:1000},
  {name:"all-failed",source:fixture(3,[1,2,3]),exit:1,passes:0,fails:3,omit:0},
  {name:"diagnostic-and-skip",source:fixture(100)+
    "test('diagnostic case',()=>console.log('keep this diagnostic café 雪'));\n"+
    "test('skipped case',{skip:'waiting for fixture'},()=>{});\n"+
    "test('todo case',{todo:'not implemented'},()=>{});\n",exit:0,passes:101,fails:0,omit:null},
  {name:"nested",source:common+"test('parent',async t=>{await t.test('child',()=>{});});\n",exit:0,omit:0},
  {name:"warning-comment",source:fixture(100)+"process.emitWarning('keep this warning');\n",exit:0,omit:null},
  {name:"stderr",source:fixture(100),preload:"process.stderr.write('parent stderr diagnostic\\n');\n",exit:0,omit:0},
  {name:"tiny",source:fixture(1),exit:0,omit:null},
];
const report={node:process.version,scope:"Fresh synthetic suites executed by native Node TAP reporter. Research projection only. No runtime changes; bytes, not model token usage.",cases:[],controls:[]};
const store=new RawStore({directory:join(out,"raw")});
let mixed;
for(const c of cases){
  const file=join(out,c.name+".test.mjs");
  await writeFile(file,c.source);
  const preload=join(out,c.name+".preload.cjs");
  if(c.preload) await writeFile(preload,c.preload);
  const args=[...(c.preload?["--require",preload]:[]),"--test","--test-reporter=tap",file];
  const env={...process.env,NODE_OPTIONS:"",NODE_NO_WARNINGS:"0",FORCE_COLOR:"0"};
  const p=spawnSync(process.execPath,args,{env,encoding:"buffer",timeout:60000,maxBuffer:16*1024*1024});
  // Retain actual producer outputs even if the expected exit or capture check fails.
  if(p.stdout) await writeFile(join(out,c.name+".original.txt"),p.stdout);
  if(p.stderr) await writeFile(join(out,c.name+".stderr.txt"),p.stderr);
  await writeFile(join(out,c.name+".capture.json"),JSON.stringify({argv:args,status:p.status,signal:p.signal,error:p.error?.message??null},null,2)+"\n");
  assert.ifError(p.error);assert.equal(p.signal,null);assert.equal(p.status,c.exit,c.name);
  const stdout=new TextDecoder("utf8",{fatal:true}).decode(p.stdout),stderr=new TextDecoder("utf8",{fatal:true}).decode(p.stderr);
  const meta={exitCode:p.status,complete:true,stderr};
  const command="node "+(c.preload?"--require "+c.name+".preload.cjs ":"")+"--test --test-reporter=tap "+c.name+".test.mjs";
  const baseline=filter({source:"shell",command,output:stdout,termination:{kind:"exited",code:p.status},completeness:"complete",presentation:"unknown"});
  const baselineText="replacement" in baseline?baseline.replacement:stdout;
  if(c.exit!==0) assert.equal(baselineText,stdout);
  const view=await summarizeTap(stdout,meta,store,recoveryLine);
  await writeFile(join(out,c.name+".baseline.txt"),baselineText);
  await writeFile(join(out,c.name+".candidate.txt"),view.text);
  if(c.omit!==null) assert.equal(view.omitted,c.omit,c.name);
  if(c.passes!==undefined){
    assert.match(stdout,new RegExp("^# pass "+c.passes+"$","m"));
    assert.match(stdout,new RegExp("^# fail "+c.fails+"$","m"));
  }
  if(view.id){
    const recovered=await store.get(view.id);
    assert.equal(recovered,stdout);
    assert(Buffer.from(recovered).equals(p.stdout));
    const record=JSON.parse(await readFile(join(out,"raw",view.id+".json"),"utf8"));
    assert.equal(record.text,stdout);
    assert(Buffer.byteLength(view.text)<p.stdout.length);
    // Independent deletion-only check: each removed block must be a complete routine pass.
    const pattern=/^# Subtest: ([^\n]+)\nok ([1-9]\d*) - \1\n  ---\n  duration_ms: [0-9.eE+-]+\n  type: 'test'\n  \.\.\.\n$/;
    for(const block of view.removedBlocks) assert.match(block,pattern);
    let expected=stdout;
    for(const block of view.removedBlocks){assert(expected.includes(block));expected=expected.replace(block,"");}
    const prefix="Node test summary (not a TAP stream)\nRoutine passing tests omitted: "+view.omitted+"\n";
    assert.equal(view.text,prefix+expected.slice("TAP version 13\n".length)+recoveryLine(view.id)+"\n");
    const failures=stdout.match(/^not ok [^\n]+$/gm)??[];
    for(const failure of failures) assert(view.text.includes(failure));
  }else assert.equal(view.text,stdout);
  if(c.name==="large-mixed"){
    assert.equal(view.counts.fail,3);assert.equal(view.counts.pass,997);
    for(const i of [200,500,800])assert(view.text.includes("invoice calculation "+i));
    mixed={stdout,meta};
  }
  if(c.name==="diagnostic-and-skip"){
    for(const marker of ["keep this diagnostic café 雪","waiting for fixture","not implemented"])assert(view.text.includes(marker));
  }
  if(c.name==="warning-comment") {
    assert(stdout.includes("keep this warning"),"Node reports child warnings inside TAP");
    assert(view.text.includes("keep this warning"));
    assert(view.omitted>0);
  }
  if(c.name==="stderr")assert(stderr.includes("parent stderr diagnostic"));
  const row={name:c.name,argv:args,exit:p.status,originalBytes:p.stdout.length,stderrBytes:p.stderr.length,
    baselineBytes:Buffer.byteLength(baselineText),baselineStatus:baseline.status,baselineReason:baseline.reason,
    candidateBytes:Buffer.byteLength(view.text),omitted:view.omitted,reason:view.reason,
    recoveryExact:view.id?true:null,rawId:view.id??null,originalSHA256:sha(p.stdout),candidateSHA256:sha(view.text)};
  report.cases.push(row);console.log(JSON.stringify(row));
}
assert(mixed);
const {stdout,meta}=mixed;
const mutations=[
  ["truncated",stdout.slice(0,-1),meta],
  ["incomplete",stdout,{...meta,complete:false}],
  ["wrong-exit",stdout,{...meta,exitCode:0}],
  ["wrong-count",stdout.replace("# pass 997\n","# pass 998\n"),meta],
  ["wrong-order",stdout.replace("ok 1 - ","ok 2 - "),meta],
  ["unknown-root",stdout.replace("TAP version 13\n","TAP version 13\nunrecognized output\n"),meta],
  ["stderr",stdout,{...meta,stderr:"diagnostic\n"}],
  ["unknown-type",stdout.replace("  type: 'test'","  type: 'suite'"),meta],
];
for(const [name,text,m] of mutations){
  assert.equal(projectTap(text,m),undefined,name);
  const refusal=await summarizeTap(text,m,store,recoveryLine);
  assert.equal(refusal.text,text,name);report.controls.push({name,pass:true});
}
for(const [name,fake] of [
  ["storage-error",{put:async()=>{throw Error("storage unavailable")}}],
  ["readback-mismatch",{put:async()=>"0".repeat(32),get:async()=>"different"}],
]){
  const refusal=await summarizeTap(stdout,meta,fake,recoveryLine);
  assert.equal(refusal.text,stdout);report.controls.push({name,pass:true});
}
await writeFile(join(out,"report.json"),JSON.stringify(report,null,2)+"\n");
console.log("PASS",report.cases.length,"native cases;",report.controls.length,"refusal/storage controls");
