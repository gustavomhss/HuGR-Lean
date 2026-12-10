import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { spawn } from "node:child_process";
import { mkdtemp, readFile, readdir, rm, lstat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test, type TestContext } from "node:test";
import { RawStore } from "../src/raw/index.js";

const view = "Image|Cmd|Age(s)|Names/IDs;no ports\nbusybox|sleep 600|5|name-[7-0]\n";
const raw = "original\r\n🔥\n";
const key = createHash("sha256").update(view).digest("hex");
const source = new URL("../src/raw/index.ts", import.meta.url).href;
async function fixture(t: TestContext, options: { ttlMs?: number; maxBytes?: number } = {}) {
  const directory = await mkdtemp(join(tmpdir(), "lean-view-bound-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  return { directory, namespace: join(directory, "view-bound-v1"),
    store: new RawStore({ directory, viewBound: true, ...options }) };
}

test("bound mode is explicit, isolated and leaves legacy APIs unchanged", async t => {
  assert.throws(() => new RawStore({ viewBound: true }), /explicit directory/);
  const { directory, namespace, store } = await fixture(t);
  assert.throws(() => new RawStore({ directory, viewBound: true, evict: true }), /forbids eviction/);
  const legacy = new RawStore({ directory });
  const id = await legacy.put("legacy");
  assert.match(id, /^[a-f0-9]{32}$/);
  await assert.rejects(legacy.putViewBound(view, raw), /explicit viewBound/);
  await assert.rejects(store.put(raw), /putViewBound/);
  assert.equal(await store.putViewBound(view, raw), key);
  await assert.rejects(store.get(key), /getViewBound/);
  assert.equal(await new RawStore({ directory, viewBound: true }).getViewBound(view), raw);
  assert.equal(await store.getViewBound(view+"changed"), undefined);
  assert.equal(await legacy.get(id), "legacy");
  assert.deepEqual((await readdir(namespace)).sort(), [key+".json"]);
  assert.equal((await store.list()).length, 1);
  await store.purge();
  assert.equal(await store.getViewBound(view), undefined);
  assert.equal(await legacy.get(id), "legacy");
});

test("exact duplicates reuse one record without renewal; conflicting content never overwrites", async t => {
  const { store, namespace } = await fixture(t, { ttlMs: 100 });
  let now = 1_700_000_000_000;
  t.mock.method(Date, "now", () => now);
  await store.putViewBound(view, raw);
  const path = join(namespace,key+".json"), before = await readFile(path);
  now+=50;
  assert.equal(await store.putViewBound(view,raw),key);
  assert.deepEqual(await readFile(path),before);
  await assert.rejects(store.putViewBound(view,"conflicting"), /conflict/);
  assert.deepEqual(await readFile(path),before);
  assert.equal(await store.getViewBound(view),raw);
  now+=50;
  assert.equal(await store.getViewBound(view),undefined);
  assert.equal((await store.list()).length,0);
});

test("bound validation and capacity refuse without losing retained records", async t => {
  const { store, directory, namespace } = await fixture(t);
  await store.putViewBound(view,raw);
  const path=join(namespace,key+".json"), before=await readFile(path);
  await assert.rejects(store.putViewBound("\ud800",raw),/UTF-8/);
  await assert.rejects(store.putViewBound(view,"x".repeat(131073)),/UTF-8/);
  const limited=new RawStore({directory,viewBound:true,maxBytes:before.length});
  await assert.rejects(limited.putViewBound(view+"new",raw),/full|exceeds maxBytes/);
  assert.equal(await limited.getViewBound(view),raw);
  assert.deepEqual(await readFile(path),before);
  const disk=JSON.parse(before.toString("utf8"));
  const envelope=JSON.parse(disk.text);envelope.raw="changed";disk.text=JSON.stringify(envelope);
  await writeFile(path,JSON.stringify(disk),{mode:0o600});
  await assert.rejects(store.getViewBound(view),/digest mismatch/);
});

function writer(t: TestContext, directory: string, code: string) {
  const child=spawn(process.execPath,["--import","tsx","--input-type=module","--eval",code,directory],
    {stdio:["ignore","pipe","pipe"]});
  let stdout="",stderr="",ready=false;
  let accept!:()=>void, reject!:(error:Error)=>void;
  const started=new Promise<void>((resolve,refuse)=>{accept=resolve;reject=refuse});
  // Some workers intentionally have no ready event.
  void started.catch(()=>{});
  const timer=setTimeout(()=>reject(Error("worker readiness timeout: "+stderr)),10000);
  child.stdout.on("data",b=>{stdout+=b;if(!ready&&stdout.startsWith("ready\n")){ready=true;clearTimeout(timer);accept()}});
  child.stderr.on("data",b=>stderr+=b);
  child.on("error",reject);
  const done=new Promise<{code:number|null;stdout:string;stderr:string}>(resolve=>child.on("close",code=>{
    clearTimeout(timer);if(!ready)reject(Error("worker exited before readiness: "+stderr));
    resolve({code,stdout,stderr});
  }));
  t.after(async()=>{clearTimeout(timer);if(child.exitCode===null&&child.signalCode===null){child.kill("SIGKILL");await done}});
  return {child,started,done};
}

test("separate concurrent publishers reuse a single keyed record", {skip:process.platform!=="linux"}, async t=>{
  const {directory,namespace,store}=await fixture(t);
  const code=[
    "import { RawStore } from "+JSON.stringify(source)+";",
    "const s=new RawStore({directory:process.argv[1],viewBound:true});",
    "console.log(await s.putViewBound("+JSON.stringify(view)+","+JSON.stringify(raw)+"));"
  ].join("\n");
  const workers=[writer(t,directory,code),writer(t,directory,code)];
  for(const w of workers){
    const r=await w.done;assert.equal(r.code,0,r.stderr);assert.equal(r.stdout.trim(),key);
  }
  assert.deepEqual(await readdir(namespace),[key+".json"]);
  assert.equal(await store.getViewBound(view),raw);
});

for(const published of [false,true])test("bound writer crash "+(published?"after":"before")+" atomic publication preserves the keyed target",
  {skip:process.platform!=="linux"},async t=>{
    const {directory,namespace,store}=await fixture(t);
    await store.putViewBound("prior", "preserved");
    const code=[
      'import fs from "node:fs/promises";',
      "import { RawStore } from "+JSON.stringify(source)+";",
      "const link=fs.link; fs.link=async(a,b)=>{",
      ...(published?["await link(a,b);"]:[]),
      'console.log("ready"); await new Promise(()=>setInterval(()=>{},1000));};',
      "await new RawStore({directory:process.argv[1],viewBound:true}).putViewBound("+JSON.stringify(view)+","+JSON.stringify(raw)+");"
    ].join("\n");
    const w=writer(t,directory,code);await w.started;
    const lock=join(namespace,".lock"),owner=JSON.parse(await readFile(join(lock,"owner.json"),"utf8"));
    assert.equal(owner.pid,w.child.pid);assert.match(owner.id,/^[a-f0-9]{32}$/);assert.equal(owner.target,key);
    assert.equal(owner.format,"hugr-lean/raw-view-lock/1");
    assert.equal((await lstat(join(lock,owner.id+".tmp"))).nlink,published?2:1);
    assert.ok(w.child.kill("SIGKILL"));await w.done;
    assert.throws(()=>process.kill(owner.pid,0),{code:"ESRCH"});
    // Trigger the existing dead-owner recovery, using separate random
    // temporary identity and the persisted full target digest.
    assert.equal(await store.getViewBound(view),published?raw:undefined);
    assert.equal(await store.getViewBound("prior"),"preserved");
    if(published)assert.equal((await lstat(join(namespace,key+".json"))).nlink,1);
    assert.equal((await readdir(namespace)).includes(".lock"),false);
    assert.equal(await store.putViewBound(view,raw),key);
    assert.equal(await store.getViewBound(view),raw);
  });

test("explicit direct digest lookup verifies exact stored record and preserves view-based retrieval", async t=>{
  const {directory,namespace,store}=await fixture(t);
  const legacy=new RawStore({directory});
  await assert.rejects(legacy.getViewBoundRecord(key),/explicit viewBound/);
  for(const bad of ["",key.slice(1),key+"\n",key.toUpperCase(),"../"+key,"g".repeat(64)])
    await assert.rejects(store.getViewBoundRecord(bad),/Invalid bound record digest/);
  assert.equal(await store.getViewBoundRecord(key),undefined);
  assert.equal(await store.putViewBound(view,raw),key);
  const otherView=view+"other",otherRaw=raw+"second";
  const otherKey=await store.putViewBound(otherView,otherRaw);
  assert.notEqual(otherKey,key);
  const reader=new RawStore({directory,viewBound:true});
  assert.deepEqual(await reader.getViewBoundRecord(key),{view,raw});
  assert.deepEqual(await reader.getViewBoundRecord(otherKey),{view:otherView,raw:otherRaw});
  assert.equal(await reader.getViewBound(view),raw);
  assert.equal(await reader.getViewBound(view+"wrong"),undefined);
  assert.equal(await new RawStore({directory:join(directory,"unrelated"),viewBound:true}).getViewBoundRecord(key),undefined);
  const original=await readFile(join(namespace,key+".json"));
  const corrupt=JSON.parse(original.toString("utf8"));
  const envelope=JSON.parse(corrupt.text);envelope.view=otherView;corrupt.text=JSON.stringify(envelope);
  await writeFile(join(namespace,key+".json"),JSON.stringify(corrupt),{mode:0o600});
  await assert.rejects(reader.getViewBoundRecord(key),/digest mismatch/);
  await writeFile(join(namespace,key+".json"),original,{mode:0o600});
  assert.deepEqual(await reader.getViewBoundRecord(key),{view,raw});
});

test("direct digest reader does not extend TTL or return expired data",async t=>{
  const {directory,store}=await fixture(t,{ttlMs:100});
  let now=1_700_000_000_000;
  t.mock.method(Date,"now",()=>now);
  await store.putViewBound(view,raw);
  now+=50;
  assert.deepEqual(await new RawStore({directory,viewBound:true,ttlMs:100}).getViewBoundRecord(key),{view,raw});
  now+=50;
  assert.equal(await store.getViewBoundRecord(key),undefined);
  assert.equal(await store.getViewBound(view),undefined);
  assert.equal((await store.list()).length,0);
});
