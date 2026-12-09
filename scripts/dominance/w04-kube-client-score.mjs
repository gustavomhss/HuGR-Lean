// Measurement transport for the frozen W04 candidate. No product changes.
import assert from "node:assert/strict";
import { mkdirSync,readFileSync,writeFileSync } from "node:fs";
import { join,resolve } from "node:path";
import { TextDecoder } from "node:util";
const profiles=[["similar",24],["varied",19]];
const versions={
  "v1.32.2":"4f6a959dcc5b702135f8354cc7109b542a2933c46b808b248a214c1f69f817ea",
  "v1.37.0":"6129359f4e1f3848a5572ccb0b26cf28b8ca08cef38c95a765b2f64a2c961a2f",
};
const utf8=new TextDecoder("utf-8",{fatal:true,ignoreBOM:true});
function readExact(path){
  const b=readFileSync(path),s=utf8.decode(b);
  assert.ok(Buffer.from(s).equals(b),"non-exact UTF-8");
  return s;
}
export function emitFixtures({output,families,fixture,sha}){
  const out=resolve(output);mkdirSync(out,{recursive:true});
  const entries=[];
  for(const kind of Object.keys(families))for(const [scenario,count] of profiles){
    const id=kind+"-"+scenario,source=fixture(kind,scenario,count),file=id+".json";
    writeFileSync(join(out,file),source);
    entries.push({id,kind,apiVersion:families[kind],scenario,count,file,sha256:sha(source)});
  }
  writeFileSync(join(out,"fixtures.json"),JSON.stringify({schema:"hugr-lean/dominance/w04-client-fixtures/1",entries},null,2)+"\n");
}
export function scoreCaptures({output,captureDir,fixtureDir,families,candidate,oracle,tokens,bytes,sha,decodeKubectlJsonV2}){
  const input=resolve(captureDir),fixtures=resolve(fixtureDir),out=resolve(output);
  mkdirSync(out,{recursive:true});
  const manifest=JSON.parse(readExact(join(fixtures,"fixtures.json")));
  const capture=JSON.parse(readExact(join(input,"captures.json")));
  assert.equal(manifest.schema,"hugr-lean/dominance/w04-client-fixtures/1");
  assert.equal(capture.schema,"hugr-lean/dominance/w04-client-captures/1");
  assert.equal(manifest.entries.length,8);
  assert.equal(capture.cases.length,16);
  const results=[];let failures=0;
  for(const [version,hash] of Object.entries(versions))for(const kind of Object.keys(families))for(const [scenario,count] of profiles){
    const id=kind+"-"+scenario,base={version,kind,scenario,count};
    try{
      const fixturesForCase=manifest.entries.filter(x=>x.id===id);
      assert.equal(fixturesForCase.length,1);
      const f=fixturesForCase[0];
      const records=capture.cases.filter(x=>x.version===version&&x.id===id);
      assert.equal(records.length,1);
      const c=records[0];
      assert.equal(c.state,"CAPTURED",c.error||"capture failed");
      assert.equal(c.kind,kind);assert.equal(c.clientSha256,hash);assert.equal(c.invocations,1);
      assert.equal(c.exit,0);assert.equal(c.resourceGets,1);
      const expected=readExact(join(fixtures,f.file));assert.equal(sha(expected),f.sha256);
      const original=readExact(join(input,c.stdout)),stderr=readExact(join(input,c.stderr));
      assert.equal(stderr,"");assert.equal(sha(original),c.stdoutSha256);assert.equal(sha(stderr),c.stderrSha256);
      const value=JSON.parse(original);
      assert.equal(value.kind,"List");assert.equal(value.apiVersion,"v1");
      assert.equal(value.items.length,count);assert.deepEqual(value.items,JSON.parse(expected).items);
      const n=tokens(original),start=process.hrtime.bigint(),view=candidate(original,kind);
      const elapsedMs=Number(process.hrtime.bigint()-start)/1e6;
      const measured={...base,nativeTokens:n,nativeBytes:bytes(original),originalSha256:sha(original),elapsedMs};
      if(view===undefined){
        results.push({...measured,state:"PASSTHROUGH",effectiveTokens:n,effectiveBytes:bytes(original)});continue;
      }
      oracle(original,kind,view);
      const restored=decodeKubectlJsonV2(view);assert.equal(restored,original);
      const k=tokens(view),b=bytes(view),reduced=k<n&&b<bytes(original);
      results.push({...measured,state:reduced?"REDUCED":"NOT_SMALLER",candidateTokens:k,candidateBytes:b,
        effectiveTokens:reduced?k:n,effectiveBytes:reduced?b:bytes(original),
        viewSha256:sha(view),reconstructedSha256:sha(restored),indexOracle:"PASS"});
    }catch(e){failures++;results.push({...base,state:"ERROR",error:String(e)});}
  }
  const summary=[];
  for(const version of ["all",...Object.keys(versions)])for(const kind of ["all",...Object.keys(families)]){
    const planned=results.filter(r=>(version==="all"||r.version===version)&&(kind==="all"||r.kind===kind));
    const measured=planned.filter(r=>Number.isInteger(r.effectiveTokens));
    const before=measured.reduce((s,r)=>s+r.nativeTokens,0),after=measured.reduce((s,r)=>s+r.effectiveTokens,0);
    summary.push({version,kind,planned:planned.length,cases:measured.length,before,after,reductionPercent:before?100*(1-after/before):null});
  }
  const report={schema:"hugr-lean/dominance/w04-real-client/1",scope:"real client against controlled loopback API, not real cluster or installed Lean route",
    head:process.env.GITHUB_SHA||null,representationOrigin:"ca0fef789de0817f0be0df0a5686f6313db291db",
    tokenizer:"@dqbd/tiktoken@1.0.22/o200k_base",failures,results,summary};
  writeFileSync(join(out,"w04-client-scores.json"),JSON.stringify(report,null,2)+"\n");
  const md=["# W04 controlled real-client resource capture","",
    "| Client | Family | Measured | Original | Effective | Reduction |","| --- | --- | ---: | ---: | ---: | ---: |",
    ...summary.map(r=>"| "+r.version+" | "+r.kind+" | "+r.cases+"/"+r.planned+" | "+r.before+" | "+r.after+" | "+(r.reductionPercent===null?"n/a":r.reductionPercent.toFixed(2)+"%")+" |"),
    "","Capture/reconstruction errors: "+failures+"; intended observations: 16."].join("\n")+"\n";
  writeFileSync(join(out,"w04-client-scores.md"),md);console.log(md);
  if(process.env.GITHUB_STEP_SUMMARY)writeFileSync(process.env.GITHUB_STEP_SUMMARY,md,{flag:"a"});
  if(failures||results.length!==16)process.exitCode=1;
}
