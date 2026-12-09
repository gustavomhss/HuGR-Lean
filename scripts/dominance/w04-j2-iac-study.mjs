// J2 development replay of immutable J1 state and saved plan views.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {createRequire} from "node:module";
import {readFileSync,writeFileSync,mkdirSync} from "node:fs";
import {join,resolve} from "node:path";
import {decodeKubectlJsonV2} from "../../src/profiles/kubectl-pods-json-v2-codec.ts";
import {encodeJ2,expandJ2} from "./w04-j2-iac-codec.mjs";
const [initialArg,holdoutArg,outArg,depsArg]=process.argv.slice(2);
if(!initialArg||!holdoutArg||!outArg||!depsArg)throw Error("usage: <initial> <holdout> <output> <tokenizer>");
const out=resolve(outArg),require=createRequire(join(resolve(depsArg),"package.json")),enc=require("@dqbd/tiktoken").get_encoding("o200k_base");
const tokens=s=>enc.encode(s,[],[]).length,sha=b=>createHash("sha256").update(b).digest("hex");
const exact=b=>{const s=new TextDecoder("utf-8",{fatal:true,ignoreBOM:true}).decode(b);assert.ok(Buffer.from(s).equals(b));return s;};
const json=(d,n)=>JSON.parse(readFileSync(join(d,n),"utf8"));
const results=[];let errors=0,control;
try{
  mkdirSync(join(out,"views"),{recursive:true});
  for(const [dataset,dir,scoreFile,head,expectedCount] of [
    ["initial",resolve(initialArg),"iac-report.json","a34ad9a987c8427c78140515294fd497243f081a",12],
    ["holdout",resolve(holdoutArg),"holdout-report.json","90660a154a403fe446cbcff66c5572351e3c1a9b",8]
  ]){
    const cap=join(dir,"iac-captures"),scores=join(dir,"iac-results"),m=json(cap,"captures.json"),r=json(scores,scoreFile);
    assert.equal(m.candidate,head);assert.equal(r.candidate,head);assert.equal(m.failures.length,0);assert.equal(r.errors,0);
    const cases=m.cases.filter(x=>["state","plan"].includes(x.operation));
    assert.equal(cases.length,expectedCount);
    for(const row of cases){
      const base={dataset,id:row.id,engine:row.engine,scenario:row.scenario,operation:row.operation,eligible:row.eligible};
      try{
        const raw=readFileSync(join(cap,row.stdout)),stderr=readFileSync(join(cap,row.stderr));
        assert.equal(row.exit,0);assert.equal(row.invocations,1);assert.equal(sha(raw),row.stdoutSha);
        assert.equal(sha(stderr),row.stderrSha);assert.equal(stderr.length,0);
        const source=exact(raw),n=tokens(source);
        const old=r.results.find(x=>x.id===row.id&&x.arm==="J1");
        assert.ok(old);assert.equal(old.nativeTokens,n);assert.equal(old.originalSha,sha(raw));
        const receipt={...base,nativeTokens:n,j1Tokens:old.effectiveTokens,originalSha:sha(raw)};
        if(old.state!=="REDUCED"){
          assert.equal(old.effectiveTokens,n);results.push({...receipt,state:"NATIVE",effectiveTokens:n});continue;
        }
        const filename=row.id+(dataset==="initial"?"-J1":"")+".view",inner=exact(readFileSync(join(scores,"views",filename)));
        assert.equal(sha(inner),old.viewSha);assert.equal(tokens(inner),old.effectiveTokens);
        assert.equal(decodeKubectlJsonV2(inner),source);
        const start=performance.now(),candidate=encodeJ2(inner,tokens),elapsedMs=performance.now()-start;
        if(candidate===undefined){results.push({...receipt,state:"J1_FALLBACK",effectiveTokens:old.effectiveTokens,elapsedMs});continue;}
        const restored=expandJ2(candidate);assert.equal(restored,inner);
        const decoded=decodeKubectlJsonV2(restored);assert.equal(decoded,source);
        assert.ok(Buffer.from(decoded).equals(raw));
        const c=tokens(candidate);assert.ok(c<old.effectiveTokens&&Buffer.byteLength(candidate)<Buffer.byteLength(inner));
        writeFileSync(join(out,"views",dataset+"-"+row.id+".view"),candidate);
        if(!control&&candidate.includes("\n%")&&candidate.includes("\n^"))control={candidate,inner,source};
        results.push({...receipt,state:"REDUCED",effectiveTokens:c,viewSha:sha(candidate),recoveredSha:sha(decoded),elapsedMs});
      }catch(error){errors++;results.push({...base,state:"ERROR",error:String(error)});}
    }
  }
  assert.equal(results.length,20);
  assert.ok(control,"no dual schema/prefix control");
  const {candidate,inner,source}=control;
  assert.equal(expandJ2(candidate),inner);
  assert.equal(decodeKubectlJsonV2(expandJ2(candidate)),source);
  for(const v of [candidate.replace(/[a-f0-9]{64}/u,"0".repeat(64)),candidate.slice(0,-1),candidate+"extra\n",
    candidate.replace(/%[1-9][0-9]*\[/u,"%999999["),
    candidate.replace(/\^[1-9][0-9]*"/u,'^999999"')]){
    assert.notEqual(v,candidate);assert.equal(expandJ2(v),undefined);
  }
  const summary=[];
  for(const dataset of ["initial","holdout"])for(const engine of ["all","terraform","tofu"])for(const operation of ["all","state","plan"])for(const scenario of ["all","indexed","nested"])for(const scope of ["eligible","global"]){
    const group=results.filter(x=>x.dataset===dataset&&(engine==="all"||x.engine===engine)&&(operation==="all"||x.operation===operation)&&(scenario==="all"||x.scenario===scenario)&&(scope==="global"||x.eligible));
    if(!group.length)continue;
    const ok=group.filter(x=>Number.isInteger(x.effectiveTokens)),sum=k=>ok.reduce((a,x)=>a+x[k],0),n=sum("nativeTokens"),j=sum("j1Tokens"),c=sum("effectiveTokens");
    summary.push({dataset,engine,operation,scenario,scope,planned:group.length,measured:ok.length,before:n,j1:j,after:c,
      baselineReduction:n?100*(1-j/n):null,reduction:n?100*(1-c/n):null});
  }
  const report={schema:"hugr-lean/dominance/w04-iac-j2/1",candidate:process.env.GITHUB_SHA,scope:"development replay only",errors,controls:5,results,summary};
  writeFileSync(join(out,"j2-report.json"),JSON.stringify(report,null,2)+"\n");
  const md=["# W04 J2 exact J1 factoring","","| Dataset | Engine | Operation | Scenario | Scope | Cases | Native | J1 | J2 | Reduction |",
    "|---|---|---|---|---|---:|---:|---:|---:|---:|",
    ...summary.filter(x=>x.scenario==="all"||x.engine==="all"&&x.scope==="eligible").map(x=>"| "+x.dataset+" | "+x.engine+" | "+x.operation+" | "+x.scenario+" | "+x.scope+" | "+x.measured+"/"+x.planned+" | "+x.before+" | "+x.j1+" | "+x.after+" | "+(x.reduction?.toFixed(2)??"n/a")+"% |"),
    "","Errors: "+errors+"; observations: "+results.length+"; explicit controls: 5.",
    ...results.filter(x=>x.state==="ERROR").map(x=>x.id+": "+x.error),""].join("\n");
  console.log(md);if(process.env.GITHUB_STEP_SUMMARY)writeFileSync(process.env.GITHUB_STEP_SUMMARY,md,{flag:"a"});
  if(errors||results.length!==20)process.exitCode=1;
}finally{enc.free();}
