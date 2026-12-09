// Replay only the six frozen native event streams. No runner reruns.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {createRequire} from "node:module";
import {readFileSync,writeFileSync,mkdirSync} from "node:fs";
import {join,resolve} from "node:path";
import {encodeEvents,decodeEvents} from "./w04-iac-event-codec.mjs";
const [archiveArg,outArg,depsArg]=process.argv.slice(2);
if(!archiveArg||!outArg||!depsArg)throw Error("usage: <archive> <output> <tokenizer>");
const archive=resolve(archiveArg),out=resolve(outArg),captures=join(archive,"iac-captures"),scores=join(archive,"iac-results");
const require=createRequire(join(resolve(depsArg),"package.json")),encoding=require("@dqbd/tiktoken").get_encoding("o200k_base");
const tokens=s=>encoding.encode(s,[],[]).length,sha=b=>createHash("sha256").update(b).digest("hex");
const json=(d,n)=>JSON.parse(readFileSync(join(d,n),"utf8"));
const results=[];let errors=0,control;
try{
  const manifest=json(captures,"captures.json"),prior=json(scores,"iac-report.json");
  assert.equal(manifest.candidate,"a34ad9a987c8427c78140515294fd497243f081a");
  assert.equal(prior.candidate,manifest.candidate);assert.equal(prior.errors,0);assert.equal(manifest.failures.length,0);
  mkdirSync(join(out,"views"),{recursive:true});
  for(const row of manifest.cases.filter(x=>x.operation==="events")){
    const base={id:row.id,engine:row.engine,scenario:row.scenario,eligible:row.eligible};
    try{
      const raw=readFileSync(join(captures,row.stdout)),stderr=readFileSync(join(captures,row.stderr));
      assert.equal(sha(raw),row.stdoutSha);assert.equal(sha(stderr),row.stderrSha);assert.equal(stderr.length,0);
      assert.equal(row.exit,0);assert.equal(row.invocations,1);
      const source=new TextDecoder("utf-8",{fatal:true,ignoreBOM:true}).decode(raw);
      assert.ok(Buffer.from(source).equals(raw));
      const truth=json(captures,row.engine+"-"+row.scenario+"-expected.json");
      const records=source.trimEnd().split("\n").map(s=>JSON.parse(s));
      const changes=records.filter(r=>r.type==="planned_change");
      const actual={};
      for(const r of changes){const addr=r.change.resource.addr;assert.ok(!Object.hasOwn(actual,addr));actual[addr]=r.change.action;}
      const expected=Object.fromEntries(Object.entries(truth.actions).filter(([,a])=>a[0]!=="no-op").map(([addr,a])=>[addr,a.length===2?"replace":a[0]]));
      assert.deepEqual(actual,expected);
      assert.deepEqual(records.at(-1).changes,row.oracle.changes);
      const n=tokens(source),j=prior.results.find(x=>x.id===row.id&&x.arm==="J1"),t=prior.results.find(x=>x.id===row.id&&x.arm==="T3");
      assert.ok(j&&t);assert.equal(j.nativeTokens,n);assert.equal(t.nativeTokens,n);
      assert.equal(j.originalSha,sha(raw));assert.equal(t.originalSha,sha(raw));
      const start=performance.now(),view=encodeEvents(source),elapsedMs=performance.now()-start;
      const receipt={...base,nativeTokens:n,j1Tokens:j.effectiveTokens,t3Tokens:t.effectiveTokens,originalSha:sha(raw),elapsedMs};
      if(view===undefined){results.push({...receipt,state:"PASSTHROUGH",effectiveTokens:n});continue;}
      const recovered=decodeEvents(view);assert.equal(recovered,source);assert.ok(Buffer.from(recovered).equals(raw));
      const c=tokens(view),reduced=c<n&&Buffer.byteLength(view)<raw.length;
      if(reduced){
        writeFileSync(join(out,"views",row.id+".view"),view);
        if(!control)control={source,view};
      }
      results.push({...receipt,state:reduced?"REDUCED":"NOT_SMALLER",candidateTokens:c,effectiveTokens:reduced?c:n,
        viewSha:sha(view),recoveredSha:sha(recovered),typedRows:view.split("\n").filter(l=>l.startsWith("P ")).length});
    }catch(error){errors++;results.push({...base,state:"ERROR",error:String(error)});}
  }
  assert.equal(results.length,6);
  assert.ok(control);
  const {source,view}=control;
  assert.equal(decodeEvents(view.replace(/[a-f0-9]{64}/u,"0".repeat(64))),undefined);
  assert.equal(decodeEvents(view.slice(0,-1)),undefined);
  assert.equal(decodeEvents(view+"extra\n"),undefined);
  assert.equal(decodeEvents(view.replace(/^P \[\d+,/mu,"P [9999,")),undefined);
  const lines=source.slice(0,-1).split("\n");
  const first=lines.findIndex(x=>JSON.parse(x).type==="planned_change");
  assert.ok(first>=0);
  const changed=[...lines];changed[first]=changed[first].replace(',"type":"planned_change"',',"extra":"literal proof","type":"planned_change"');
  assert.notEqual(changed[first],lines[first]);
  const withUnknown=changed.join("\n")+"\n",unknownView=encodeEvents(withUnknown);
  assert.ok(unknownView);assert.equal(decodeEvents(unknownView),withUnknown);assert.ok(unknownView.includes("L "+changed[first]));
  const withDiagnostic=[...lines.slice(0,-1),'{"type":"diagnostic","@level":"warn","message":"native warning"}',lines.at(-1)].join("\n")+"\n";
  assert.equal(encodeEvents(withDiagnostic),undefined);
  assert.equal(encodeEvents(source.replace('{"@level"','{ "@level"')),undefined);
  const summary=[];
  for(const engine of ["all","terraform","tofu"])for(const scope of ["eligible","global"]){
    const rows=results.filter(x=>(engine==="all"||x.engine===engine)&&(scope==="global"||x.eligible));
    const ok=rows.filter(x=>Number.isInteger(x.effectiveTokens));
    const sum=k=>ok.reduce((a,x)=>a+x[k],0),n=sum("nativeTokens"),j=sum("j1Tokens"),t=sum("t3Tokens"),c=sum("effectiveTokens");
    summary.push({engine,scope,planned:rows.length,measured:ok.length,before:n,j1:j,t3:t,after:c,reduction:n?100*(1-c/n):null});
  }
  const report={schema:"hugr-lean/dominance/w04-iac-events/1",scope:"development replay, no native route",
    candidate:process.env.GITHUB_SHA,sourceArtifact:16243473369,errors,controls:7,results,summary};
  writeFileSync(join(out,"event-report.json"),JSON.stringify(report,null,2)+"\n");
  const md=["# W04 E1 plan event replay","","| Engine | Scope | Cases | Native | J1 | T3 | E1 | Reduction |","|---|---|---:|---:|---:|---:|---:|---:|",
    ...summary.map(x=>"| "+x.engine+" | "+x.scope+" | "+x.measured+"/"+x.planned+" | "+x.before+" | "+x.j1+" | "+x.t3+" | "+x.after+" | "+(x.reduction?.toFixed(2)??"n/a")+"% |"),
    "","Errors: "+errors+"; cases: "+results.length+"; explicit controls: 7.",
    ...results.filter(r=>r.state==="ERROR").map(x=>x.id+": "+x.error),""].join("\n");
  console.log(md);if(process.env.GITHUB_STEP_SUMMARY)writeFileSync(process.env.GITHUB_STEP_SUMMARY,md,{flag:"a"});
  if(errors||results.length!==6)process.exitCode=1;
}finally{encoding.free();}
