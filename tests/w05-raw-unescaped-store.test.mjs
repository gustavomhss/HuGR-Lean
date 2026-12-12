// Untimed storage feasibility controls. Every store is disposable; source and
// compiled production files are read only. This is not a crash/native qualification.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import fs from "node:fs/promises";
import {syncBuiltinESMExports} from "node:module";
import {tmpdir} from "node:os";
import {basename,join,relative} from "node:path";
import {test} from "node:test";
import {loadUnescapedStores} from "../scripts/dominance/w05-raw-unescaped-store.mjs";
import {encodeUnescapedRecord,decodeUnescapedRecord} from "../scripts/dominance/w05-raw-unescaped-codec.mjs";

const EPOCH=1700000000000,TTL=604800000,ID="1".repeat(32),FORMAT2="hugr-lean/raw/2";
const sha=bytes=>createHash("sha256").update(bytes).digest("hex");
const sourcePaths=[new URL("../src/raw/index.ts",import.meta.url),new URL("../dist/raw/index.js",import.meta.url),
  new URL("../scripts/dominance/w05-raw-unescaped-codec.mjs",import.meta.url)];
const sourcesBefore=await Promise.all(sourcePaths.map(path=>fs.readFile(path)));
const {baseline:Baseline,candidate:Candidate,proof,modules}=await loadUnescapedStores();
async function fixture(t){
  const parent=await fs.realpath(await fs.mkdtemp(join(tmpdir(),"hugr-raw-unescaped-store-")));
  t.after(()=>fs.rm(parent,{recursive:true,force:true}));return {parent,directory:join(parent,"raw")};
}
async function snapshot(root){
  const rows=[];
  async function walk(directory){
    for(const name of (await fs.readdir(directory)).sort()){
      const path=join(directory,name),stat=await fs.lstat(path),key=relative(root,path);
      if(stat.isDirectory()){rows.push({path:key,kind:"directory",mode:stat.mode&0o777});await walk(path);}
      else if(stat.isSymbolicLink())rows.push({path:key,kind:"symlink",target:await fs.readlink(path)});
      else{assert.ok(stat.isFile());rows.push({path:key,kind:"file",mode:stat.mode&0o777,bytes:(await fs.readFile(path)).toString("hex")});}
    }
  }
  await walk(root);return rows;
}
function hook(t,name,implementation){
  const original=fs[name],mock=t.mock.method(fs,name,implementation(original));let active=true;
  syncBuiltinESMExports();
  const restore=()=>{if(active){active=false;mock.mock.restore();syncBuiltinESMExports();}};
  t.after(restore);return restore;
}
function recordFault(t,path,{read,closeFailure}={}){
  let reads=0,closes=0;
  const restore=hook(t,"open",original=>async(...args)=>{
    const handle=await original(...args);if(String(args[0])!==path)return handle;
    return new Proxy(handle,{get(target,key){
      if(key==="readFile")return async(...options)=>{reads++;return read?read(target):target.readFile(...options);};
      if(key==="close")return async()=>{closes++;await target.close();if(closeFailure)throw closeFailure;};
      const value=Reflect.get(target,key,target);return typeof value==="function"?value.bind(target):value;
    }});
  });
  return {restore,reads:()=>reads,closes:()=>closes};
}
async function captureError(action){try{await action();}catch(error){return error;}assert.fail("expected rejection");}
const legacy=(id,text,createdAt=EPOCH,expiresAt=EPOCH+TTL)=>Buffer.from(JSON.stringify({format:FORMAT2,id,createdAt,expiresAt,text}));
const framed=(text,id=ID,createdAt=EPOCH,expiresAt=EPOCH+TTL)=>encodeUnescapedRecord({id,createdAt,expiresAt,text});

test("loader preserves exact compiled baseline and reversibly limits the candidate changes",async()=>{
  assert.equal(sha(modules.baseline),proof.originalCompiledSha256);
  assert.equal(sha(modules.candidate),proof.generatedModuleSha256);
  assert.equal(proof.normalizedOriginalSha256,proof.originalCompiledSha256);
  assert.equal(proof.normalizationExact,true);assert.equal(proof.substitutions.length,4);
  assert.equal(proof.originalCompiledSha256,"dc9a7ee348ac96c7d7e8b748a5b622f5f507568840e55df082c5599659299b5b");
  assert.deepEqual(await Promise.all(sourcePaths.map(path=>fs.readFile(path))),sourcesBefore);
});

test("both original constructors and invalid calls perform no storage I/O",async t=>{
  const {directory}=await fixture(t);
  for(const Store of [Baseline,Candidate]){
    const store=new Store({directory});await assert.rejects(store.putVerified(3),/raw text must be a string/u);
    await assert.rejects(store.get("../escape"),/Invalid raw identifier/u);
    await assert.rejects(fs.lstat(directory),{code:"ENOENT"});
  }
});

test("mixed raw/2, raw/3, BOM, NUL, Unicode and lone surrogates recover exactly through fresh stores",async t=>{
  const {directory}=await fixture(t);t.mock.method(Date,"now",()=>EPOCH);
  const old=await new Baseline({directory}).put("legacy\r\n🔥"),oldPath=join(directory,old+".json"),oldBytes=await fs.readFile(oldPath);
  const expected=new Map([[old,"legacy\r\n🔥"]]);
  for(const text of ["","\ufeff\0\r\npaired🔥","high\ud800","low\udfff"]){
    const id=await new Candidate({directory}).putVerified(text);expected.set(id,text);
    const bytes=await fs.readFile(join(directory,id+".json")),decoded=decodeUnescapedRecord(bytes,id);
    assert.equal(decoded.text,text);assert.equal(decoded.format,text.includes("\ud800")||text.includes("\udfff")?FORMAT2:"hugr-lean/raw/3");
    assert.equal(await new Candidate({directory}).get(id),text);
    const stat=await fs.lstat(join(directory,id+".json"));assert.equal(stat.nlink,1);
    if(process.platform!=="win32")assert.equal(stat.mode&0o777,0o600);
  }
  const before=await snapshot(directory),entries=await new Candidate({directory}).list();
  assert.deepEqual(entries.map(row=>row.id),[...expected.keys()].sort((a,b)=>a.localeCompare(b)));
  for(const row of entries){assert.equal(row.bytes,(await fs.stat(join(directory,row.id+".json"))).size);assert.equal(await new Candidate({directory}).get(row.id),expected.get(row.id));}
  assert.deepEqual(await fs.readFile(oldPath),oldBytes);assert.deepEqual(await snapshot(directory),before);
  const newId=[...expected.keys()][1];
  const error=await captureError(()=>new Baseline({directory}).get(newId));assert.ok(error instanceof SyntaxError||error instanceof TypeError);
  assert.equal(await new Baseline({directory}).get(old),expected.get(old));
});

test("each fresh instance actually reads every stored file again",async t=>{
  const {directory}=await fixture(t),ids=[];
  ids.push(await new Baseline({directory}).put("legacy"));
  for(const text of ["new one","new two","fallback\ud800"])ids.push(await new Candidate({directory}).putVerified(text));
  const reads=new Map();
  const restore=hook(t,"open",original=>async(...args)=>{
    const handle=await original(...args),path=String(args[0]);
    if(!ids.some(id=>path===join(directory,id+".json")))return handle;
    return new Proxy(handle,{get(target,key){
      if(key==="readFile")return async()=>{reads.set(path,(reads.get(path)??0)+1);return target.readFile();};
      const value=Reflect.get(target,key,target);return typeof value==="function"?value.bind(target):value;
    }});
  });
  for(let pass=0;pass<2;pass++)assert.equal((await new Candidate({directory}).list()).length,ids.length);
  for(const id of ids)assert.equal(reads.get(join(directory,id+".json")),2);
  restore();
});

test("full scan rejects late payload corruption before expiry cleanup, purge or eviction",async t=>{
  const {directory}=await fixture(t);let now=EPOCH;t.mock.method(Date,"now",()=>now);
  await new Baseline({directory,ttlMs:1000}).put("old valid evidence");
  await new Candidate({directory,ttlMs:10}).putVerified("expired evidence");
  const bad=await new Candidate({directory,ttlMs:1000}).putVerified("a".repeat(16384)),path=join(directory,bad+".json");
  const bytes=await fs.readFile(path);bytes[bytes.length-1]=0xff;await fs.writeFile(path,bytes);
  now+=10;const before=await snapshot(directory),total=(await Promise.all((await fs.readdir(directory)).map(name=>fs.stat(join(directory,name))))).reduce((n,s)=>n+s.size,0);
  for(const action of [store=>store.list(),store=>store.purge(),store=>store.putVerified("replacement".repeat(100))]){
    await assert.rejects(action(new Candidate({directory,maxBytes:total,ttlMs:1000,evict:true})),{name:"TypeError",message:"Invalid raw/3 payload UTF-8"});
    assert.deepEqual(await snapshot(directory),before);
  }
});

for(const text of ["original 🔥","original\ud800"])test("verified mismatch preserves old eviction victim: "+JSON.stringify(text),async t=>{
  const {directory}=await fixture(t),old=await new Candidate({directory}).putVerified(text),oldPath=join(directory,old+".json"),oldBytes=await fs.readFile(oldPath);
  const changed=text.includes("\ud800")?text.replace("\ud800","\udc00"):text.replace("original","changed!");let target="",saved;
  hook(t,"link",original=>async(...args)=>{
    await original(...args);target=String(args[1]);const id=basename(target,".json"),record=decodeUnescapedRecord(await fs.readFile(target),id);
    saved=encodeUnescapedRecord({...record,text:changed});assert.equal(saved.length,oldBytes.length);await fs.writeFile(target,saved);
  });
  await assert.rejects(new Candidate({directory,evict:true,maxBytes:oldBytes.length}).putVerified(text),/Raw verification mismatch/u);
  assert.ok(target);assert.deepEqual(await fs.readFile(oldPath),oldBytes);assert.deepEqual(await fs.readFile(target),saved);
  assert.deepEqual((await fs.readdir(directory)).sort(),[oldPath,target].map(path=>basename(path)).sort());
});

test("successful verified replacement reads the new file before deleting the old record",async t=>{
  const {directory}=await fixture(t),text="same-sized text",old=await new Candidate({directory}).putVerified(text),oldPath=join(directory,old+".json"),oldBytes=await fs.readFile(oldPath);
  let target="",readback=0;
  hook(t,"link",original=>async(...args)=>{await original(...args);target=String(args[1]);});
  hook(t,"open",original=>async(...args)=>{
    const handle=await original(...args);if(String(args[0])!==target)return handle;
    return new Proxy(handle,{get(value,key){
      if(key==="readFile")return async()=>{readback++;assert.deepEqual(await fs.readFile(oldPath),oldBytes);return value.readFile();};
      const member=Reflect.get(value,key,value);return typeof member==="function"?member.bind(value):member;
    }});
  });
  const id=await new Candidate({directory,evict:true,maxBytes:oldBytes.length}).putVerified(text);
  assert.equal(readback,1);assert.equal(target,join(directory,id+".json"));await assert.rejects(fs.stat(oldPath),{code:"ENOENT"});
  assert.equal(decodeUnescapedRecord(await fs.readFile(target),id).text,text);
});

for(const operation of ["get","list","putVerified"])test(operation+" preserves original read/close error identities and every file",async t=>{
  const {directory}=await fixture(t),text="actual disk record",id=await new Candidate({directory}).putVerified(text),path=join(directory,id+".json"),before=await snapshot(directory);
  const readError=new Error("injected read failure"),closeError=new Error("injected close failure");
  const fault=recordFault(t,path,{read:async()=>{throw readError;},closeFailure:closeError}),store=new Candidate({directory});
  const action=()=>operation==="get"?store.get(id):operation==="list"?store.list():store.putVerified("new");
  await assert.rejects(action(),error=>{assert.ok(error instanceof AggregateError);assert.equal(error.message,"Raw read and close failed");assert.deepEqual(error.errors,[readError,closeError]);return true;});
  assert.equal(fault.reads(),1);assert.equal(fault.closes(),1);assert.deepEqual(await snapshot(directory),before);
  fault.restore();assert.equal(await new Candidate({directory}).get(id),text);
});

test("codec failure and close failure both survive the real metadata-only scan",async t=>{
  const {directory}=await fixture(t),id=await new Candidate({directory}).putVerified("corrupt last byte"),path=join(directory,id+".json"),bytes=await fs.readFile(path);
  bytes[bytes.length-1]=0xff;await fs.writeFile(path,bytes);const before=await snapshot(directory),closeError=new Error("close after corrupt frame");
  const fault=recordFault(t,path,{closeFailure:closeError});
  await assert.rejects(new Candidate({directory}).list(),error=>{
    assert.ok(error instanceof AggregateError);assert.equal(error.errors.length,2);
    assert.equal(error.errors[0].message,"Invalid raw/3 payload UTF-8");assert.equal(error.errors[1],closeError);return true;
  });
  assert.equal(fault.reads(),1);assert.equal(fault.closes(),1);assert.deepEqual(await snapshot(directory),before);
});

test("mixed record expiry honors writer deadlines and a shorter reader TTL",async t=>{
  const {directory}=await fixture(t);let now=EPOCH;t.mock.method(Date,"now",()=>now);
  const old=await new Baseline({directory,ttlMs:100}).put("legacy short"),fresh=await new Candidate({directory,ttlMs:100}).putVerified("new short");
  const kept=await new Candidate({directory,ttlMs:1000}).putVerified("new retained"),keptPath=join(directory,kept+".json"),keptBytes=await fs.readFile(keptPath);
  now+=99;assert.equal((await new Candidate({directory,ttlMs:5000}).list()).length,3);
  now++;assert.deepEqual((await new Candidate({directory,ttlMs:5000}).list()).map(x=>x.id),[kept]);
  for(const id of [old,fresh])await assert.rejects(fs.stat(join(directory,id+".json")),{code:"ENOENT"});
  assert.deepEqual(await fs.readFile(keptPath),keptBytes);
  now=EPOCH+199;assert.equal(await new Candidate({directory,ttlMs:200}).get(kept),"new retained");
  now++;assert.equal(await new Candidate({directory,ttlMs:200}).get(kept),undefined);assert.deepEqual(await fs.readdir(directory),[]);
});

test("quota counts physical raw/2 and framed bytes, including all envelope overhead",async t=>{
  const {directory}=await fixture(t);t.mock.method(Date,"now",()=>EPOCH);
  const text='"\\\n'.repeat(100),legacyBytes=legacy(ID,text).length,newBytes=framed(text).length,cap=legacyBytes+newBytes;
  assert.ok(newBytes>Buffer.byteLength(text));assert.notEqual(newBytes,legacyBytes);
  await assert.rejects(new Candidate({directory,maxBytes:newBytes-1}).putVerified(text),/Raw record exceeds maxBytes/u);
  assert.deepEqual(await fs.readdir(directory),[]);
  const old=await new Baseline({directory,maxBytes:cap}).put(text),id=await new Candidate({directory,maxBytes:cap}).putVerified(text);
  assert.equal((await fs.stat(join(directory,old+".json"))).size,legacyBytes);assert.equal((await fs.stat(join(directory,id+".json"))).size,newBytes);
  assert.equal((await new Candidate({directory,maxBytes:cap}).list()).reduce((n,row)=>n+row.bytes,0),cap);
  const before=await snapshot(directory);await assert.rejects(new Candidate({directory,maxBytes:cap}).putVerified("another"),/Raw store is full/u);
  assert.deepEqual(await snapshot(directory),before);
  await assert.rejects(new Candidate({directory,maxBytes:newBytes-1}).get(id),/Raw record exceeds maxBytes/u);
});

test("legacy acceptance and rejection messages match the original class on actual files",async t=>{
  const {directory}=await fixture(t);t.mock.method(Date,"now",()=>EPOCH);await fs.mkdir(directory,{mode:0o700});const path=join(directory,ID+".json");
  const valid=Buffer.from('\ufeff {"text":"first","id":"'+ID+'","format":"hugr-lean/raw/2","createdAt":1.7e12,"expiresAt":'+(EPOCH+TTL)+',"text":"\\uFEFF\\ud800"}\n');
  await fs.writeFile(path,valid,{mode:0o600});
  assert.equal(await new Baseline({directory}).get(ID),"\ufeff\ud800");assert.equal(await new Candidate({directory}).get(ID),"\ufeff\ud800");
  for(const bytes of [Buffer.from([0xff]),Buffer.from("{truncated"),Buffer.from("{}"),legacy("2".repeat(32),"wrong ID"),legacy(ID,"bad deadline",EPOCH,EPOCH)]){
    await fs.writeFile(path,bytes);const before=await snapshot(directory);
    for(const operation of ["get","list","purge","putVerified"]){
      const action=Store=>{const store=new Store({directory});return operation==="get"?store.get(ID):operation==="putVerified"?store.putVerified("new"):store[operation]();};
      const a=await captureError(()=>action(Baseline)),b=await captureError(()=>action(Candidate));
      assert.equal(b.constructor,a.constructor);assert.equal(b.message,a.message);assert.deepEqual(await snapshot(directory),before);
    }
  }
});

test("metadata-only reads retain descriptor stat.size when an injected read returns other complete bytes",async t=>{
  const {directory}=await fixture(t),id=await new Candidate({directory}).putVerified("disk"),path=join(directory,id+".json"),actual=await fs.readFile(path),record=decodeUnescapedRecord(actual,id);
  const different=encodeUnescapedRecord({...record,text:"different length".repeat(100)});assert.notEqual(different.length,actual.length);
  const fault=recordFault(t,path,{read:async()=>different}),rows=await new Candidate({directory}).list();
  assert.equal(rows[0].bytes,actual.length);assert.equal(fault.reads(),1);assert.equal(fault.closes(),1);assert.deepEqual(await fs.readFile(path),actual);
});

test("unsafe framed-file permissions reject before any payload read",{skip:process.platform==="win32"},async t=>{
  const {directory}=await fixture(t),id=await new Candidate({directory}).putVerified("private"),path=join(directory,id+".json");
  await fs.chmod(path,0o644);const before=await snapshot(directory),fault=recordFault(t,path);
  await assert.rejects(new Candidate({directory}).list(),/mode 0600/u);
  assert.equal(fault.reads(),0);assert.equal(fault.closes(),0);assert.deepEqual(await snapshot(directory),before);
});

test("unknown names still count toward capacity and remain untouched",async t=>{
  const {directory}=await fixture(t),store=new Candidate({directory});await store.putVerified("one");await store.putVerified("two");
  await fs.writeFile(join(directory,"notes"),Buffer.from([0xff]),{mode:0o600});await fs.mkdir(join(directory,"unrelated"),{mode:0o700});
  const before=await snapshot(directory),limited=new Candidate({directory});limited.scanLimit=5;
  assert.equal((await limited.list()).length,2);await assert.rejects(limited.putVerified("three"),/Raw record capacity is full/u);
  assert.deepEqual(await snapshot(directory),before);await limited.purge();
  assert.deepEqual((await fs.readdir(directory)).sort(),["notes","unrelated"]);
});

test("ambiguous lock owner is preserved by both classes",async t=>{
  const {directory}=await fixture(t);await fs.mkdir(join(directory,".lock"),{recursive:true,mode:0o700});
  await fs.writeFile(join(directory,".lock","owner.json"),"{ambiguous",{mode:0o600});const before=await snapshot(directory);
  for(const Store of [Baseline,Candidate]){
    const store=new Store({directory});store.lockMs=25;await assert.rejects(store.list(),/Raw store lock timeout/u);
    assert.deepEqual(await snapshot(directory),before);
  }
});

test("all storage controls leave source and compiled production bytes unchanged",async()=>{
  assert.deepEqual(await Promise.all(sourcePaths.map(path=>fs.readFile(path))),sourcesBefore);
});
