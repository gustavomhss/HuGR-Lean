// Deterministic offline qualification of the exact matched payloads and
// the installed recovery adapter. No live mode, network, or secret access.
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { pathToFileURL } from "node:url";
import { createRequire } from "node:module";
import { SOURCE, ARTIFACT_SHA, prepare, sha, encode, read, body, inspectNative } from "./structural-docker-format-v37-model-plan-pilot.mjs";

const [mode,input,distArg,out]=process.argv.slice(2);
if(mode==="prepare"){assert.ok(input&&distArg&&!out);prepare(input,distArg);}
else if(mode==="fixture"){
  assert.ok(input&&distArg&&out);
  const dist=resolve(distArg),cli=join(dist,"cli/index.js");
  const load=p=>import(pathToFileURL(join(dist,p)).href);
  const {RawStore}=await load("raw/index.js");
  const {readDockerOperationalView,verifyDockerOperationalView}=await load("profiles/structural/docker-operational-read.js");
  const {decodeBoundDocker}=await load("profiles/structural/docker-bound-decode.js");
  const enc=createRequire(import.meta.url)(join(dist,"cli/structural-tokenizer-assets/tokenizer.cjs")).open();
  const count=s=>enc.encode(s,[],[]).length;
  const data=read(join(input,"plan.json")),digest=read(join(input,"plan.sha256")).trim();
  assert.equal(sha(data),digest);
  const plan=JSON.parse(data);
  assert.equal(plan.source,SOURCE);assert.equal(plan.sourceArtifactSHA256,ARTIFACT_SHA);
  assert.equal(plan.pairs.length,8);assert.equal(plan.slots.length,16);
  assert.equal(plan.initialRequests,16);assert.equal(plan.maxExternalRequests,24);assert.equal(plan.maxRecoveryRoundsPerCompactArm,1);
  mkdirSync(out,{mode:0o700});
  const temp=mkdtempSync(join(tmpdir(),"lean-utility-replay-"));
  const records=new Map(),controls={},results=[];
  const privateDir=home=>join(home,".cache","hugr-lean","raw");
  function invoke(home,args,stdin){
    const result=spawnSync(process.execPath,[cli,...args],{env:{PATH:process.env.PATH,HOME:home,USERPROFILE:home,LC_ALL:"C",TZ:"UTC"},
      input:stdin===undefined?undefined:Buffer.from(stdin),timeout:15000,maxBuffer:1024*1024});
    assert.ifError(result.error);assert.notEqual(result.status,null);return result;
  }
  function exact(home,args,expected,stdin){
    const r=invoke(home,args,stdin);assert.equal(r.status,0,r.stderr.toString());assert.equal(r.stderr.length,0);
    assert.deepEqual(r.stdout,Buffer.from(expected));return r.stdout.toString("utf8");
  }
  function refuse(home,args,stdin){
    const r=invoke(home,args,stdin);assert.notEqual(r.status,0);assert.equal(r.stdout.length,0);assert.ok(r.stderr.length>0);
  }
  function rehydrateFixture(home,id,raw,expired=false){
    // Test-only restoration of a recorded synthetic snapshot's original
    // locator. There is no production import path or extension of real TTL.
    const directory=privateDir(home);mkdirSync(directory,{recursive:true,mode:0o700});
    assert.match(id,/^[a-f0-9]{32}$/);
    const createdAt=Date.now()-(expired?2000:0),expiresAt=createdAt+(expired?1000:3600000);
    writeFileSync(join(directory,id+".json"),JSON.stringify({format:"hugr-lean/raw/2",id,createdAt,expiresAt,text:raw}),
      {mode:0o600,flag:"wx"});
  }
  function retrieval(record,arm,args){
    assert.equal(arm,"compact","native observation must not retrieve");
    assert.ok(args&&typeof args==="object"&&!Array.isArray(args));
    assert.deepEqual(Object.keys(args).sort(),["id","lines","operation","view"]);
    assert.ok(typeof args.id==="string"&&typeof args.view==="string"&&Array.isArray(args.lines));
    assert.ok(args.lines.length<=4&&new Set(args.lines).size===args.lines.length&&
      args.lines.every(n=>Number.isSafeInteger(n)&&n>=1&&n<=record.rowCount+1));
    if(record.kind==="strict"){
      assert.equal(args.operation,"structural");assert.equal(args.id,"");assert.deepEqual(args.lines,[]);assert.equal(args.view,record.view);
      return {raw:exact(record.home,["recover","structural"],record.raw,args.view)};
    }
    assert.equal(args.operation,"recall");assert.equal(args.id,record.id);assert.equal(args.view,"");
    if(!args.lines.length)return {raw:exact(record.home,["recall",record.id],record.raw)};
    return {lines:args.lines.map(n=>({line:n,text:exact(record.home,["recall",record.id,"--lines",String(n)],record.raw.split("\n")[n-1])}))};
  }
  function strictGrade(answer,truth){
    // JSON objects are compared with exact key sets and value types.
    // This fixture grader receives objects, not arbitrary provider JSON;
    // the future live runner must also reject duplicate JSON keys.
    try{assert.deepStrictEqual(answer,truth);return true;}catch{return false;}
  }
  try{
    for(const s of plan.records){
      assert.match(s.key,/^(?:a\d{2}|new-\d+|holdout-\d+)$/);
      assert.ok(!records.has(s.key));
      const raw=read(join(input,"cases",s.key,"native.stdout")),view=read(join(input,"cases",s.key,"compact.stdout"));
      assert.equal(sha(raw),s.rawHash);assert.equal(sha(view),s.viewHash);
      assert.equal(count(raw),s.nativeTokens);assert.equal(count(view),s.viewTokens);
      const original=inspectNative(raw);
      assert.equal(original.rows.length,s.rowCount);
      const home=join(temp,s.key);mkdirSync(home,{mode:0o700});
      const record={...s,raw,view,home,original};records.set(s.key,record);
      if(s.kind==="strict"){
        assert.equal(decodeBoundDocker(view)?.raw,raw);
        const store=new RawStore({directory:join(home,".cache","hugr-lean","structural-docker"),viewBound:true,maxBytes:8*1024*1024});
        await store.putViewBound(view,raw);assert.equal(await store.getViewBound(view),raw);
        exact(home,["recover","structural"],raw,view);
      }else{
        const parsed=readDockerOperationalView(view);assert.ok(parsed&&parsed.tier===s.kind&&parsed.id===s.id);
        const obs={source:"shell",command:parsed.command,output:raw,termination:{kind:"exited",code:0},completeness:"complete",presentation:"unknown"};
        assert.ok(verifyDockerOperationalView(view,obs,s.id));
        rehydrateFixture(home,s.id,raw);
        exact(home,["recall",s.id],raw);
      }
    }
    for(const [i,pair] of plan.pairs.entries()){
      const r=records.get(pair.key);assert.ok(r);
      const slots=plan.slots.slice(i*2,i*2+2);
      assert.deepEqual(slots.map(s=>s.arm),i%2===0?["native","compact"]:["compact","native"]);
      for(const s of slots){
        assert.equal(s.pair,pair.id);assert.equal(s.key,pair.key);
        assert.equal(s.id,pair.id+"-"+s.arm);assert.equal(sha(pair.question),pair.questionHash);
        const observation=s.arm==="native"?r.raw:r.view;
        const request=read(join(input,"requests",s.id+".json"));
        assert.equal(sha(request),s.requestSHA256);assert.equal(sha(observation),s.observationSHA256);
        assert.equal(count(observation),s.localObservationTokens);
        assert.deepEqual(JSON.parse(request),body(pair.question,observation));
        const initial=JSON.parse(request),messages=initial.messages.slice();
        let recovered=false,reply,callArgs,followup;
        if(s.arm==="compact"&&pair.mode==="details"&&r.kind!=="strict"){
          callArgs={operation:"recall",id:r.id,lines:pair.fixtureLines,view:""};
          reply=retrieval(r,s.arm,callArgs);recovered=true;
          for(const name of Object.keys(pair.truth.lookup)){
            const found=reply.lines.find(x=>x.line>1&&r.original.parse(x.text.replace(/\r$/,""))[6]===name);
            assert.ok(found);assert.deepEqual(r.original.parse(found.text.replace(/\r$/,"")),pair.truth.lookup[name]);
          }
        }else if(s.arm==="compact"&&pair.mode==="details"&&r.key==="holdout-5"){
          // Exercise the actual strict recovery round as well as direct
          // fixture answers. The model may choose either in a later trial.
          callArgs={operation:"structural",id:"",lines:[],view:r.view};
          reply=retrieval(r,s.arm,callArgs);assert.equal(reply.raw,r.raw);recovered=true;
        }
        if(recovered){
          messages.push({role:"assistant",content:null,tool_calls:[{id:"fixture-call-"+s.id,type:"function",
            function:{name:"read_original",arguments:JSON.stringify(callArgs)}}]});
          messages.push({role:"tool",tool_call_id:"fixture-call-"+s.id,content:JSON.stringify(reply)});
          followup={...initial,messages,tool_choice:"none"};
          writeFileSync(join(out,s.id+".followup.json"),encode(followup));
        }
        // This is deliberately the independently computed answer fixture;
        // no generated answer or provider token usage is claimed.
        const answer=JSON.parse(JSON.stringify(pair.truth));
        assert.ok(strictGrade(answer,pair.truth));
        assert.ok(!strictGrade({...answer,missing:"unknown"},pair.truth));
        assert.ok(!strictGrade({...answer,total:true},pair.truth));
        assert.ok(!strictGrade({...answer,extra:1},pair.truth));
        const transcript=[...messages,{role:"assistant",content:JSON.stringify(answer)}];
        writeFileSync(join(out,s.id+".transcript.json"),encode(transcript));
        results.push({id:s.id,pair:pair.id,arm:s.arm,kind:r.kind,mode:pair.mode,
          correctFixture:true,actualLocalRecovery:recovered,initialPayloadTokens:count(JSON.stringify(initial)),
          continuationPayloadTokens:followup?count(JSON.stringify(followup)):0,
          fixtureTranscriptTokens:count(JSON.stringify(transcript)),providerUsage:null});
      }
    }
    const r=[...records.values()].find(x=>x.kind==="roster");
    const good={operation:"recall",id:r.id,lines:[1,2],view:""};
    assert.equal(retrieval(r,"compact",good).lines.length,2);
    assert.throws(()=>retrieval(r,"native",good));controls.nativeRecallRefused=true;
    assert.throws(()=>retrieval(r,"compact",{...good,id:"f".repeat(32)}));controls.foreignLocatorRefused=true;
    assert.throws(()=>retrieval(r,"compact",{...good,lines:[0]}));controls.invalidLineRefused=true;
    assert.throws(()=>retrieval(r,"compact",{...good,lines:[1,1]}));controls.duplicateLineRefused=true;
    assert.throws(()=>retrieval(r,"compact",{...good,command:"other"}));controls.extraArgumentRefused=true;
    const strict=[...records.values()].find(x=>x.kind==="strict");
    assert.throws(()=>retrieval(strict,"compact",{operation:"structural",id:"",lines:[],view:strict.view.slice(0,-1)}));
    controls.changedStructuralViewRefused=true;
    const missing=join(temp,"missing");mkdirSync(missing,{mode:0o700});refuse(missing,["recall",r.id]);
    controls.missingNamespaceRefused=true;
    const expired=join(temp,"expired");mkdirSync(expired,{mode:0o700});rehydrateFixture(expired,r.id,r.raw,true);
    refuse(expired,["recall",r.id]);controls.expiredFixtureRefused=true;
    const full=retrieval(r,"compact",{...good,lines:[]});assert.equal(full.raw,r.raw);controls.fullRecallExact=true;
    assert.equal(results.length,16);
    assert.equal(results.filter(x=>x.actualLocalRecovery).length,5);
    assert.ok(results.filter(x=>x.mode==="visible").every(x=>!x.actualLocalRecovery));
    assert.equal(Object.keys(controls).length,9);
    const receipt={schema:"hugr-lean/typed-hybrid-utility-offline-fixture/1",planSHA256:digest,
      source:SOURCE,externalRequests:0,modelUtilityProved:false,providerUsage:null,liveExecutionEnabled:false,
      slots:16,matchedPairs:8,actualLocalRecoveryRounds:5,controls,results,
      limitations:["Fixture answers are not live model answers",
        "Archived random IDs restored only in private replay fixtures; no production import path",
        "Local serialized payload token counts are not provider accounting",
        "Exact digest approval, independent review and current route verification required before a separate live run"]};
    writeFileSync(join(out,"receipt.json"),encode(receipt));
    console.log(JSON.stringify({...receipt,results:undefined}));
  }finally{rmSync(temp,{recursive:true,force:true});}
}else throw Error("only prepare or fixture modes are supported; external execution is not implemented");
