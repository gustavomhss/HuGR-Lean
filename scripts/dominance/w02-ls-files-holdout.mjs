// Independent, frozen holdout for the existing P5 codec. No production imports.
import assert from "node:assert/strict";
import { mkdirSync,writeFileSync } from "node:fs";
import { join,resolve } from "node:path";

const pins=[
  ["datafusion","apache/datafusion","d97e368e5c5e33ef855a718db1dab3284c871732","*.rs"],
  ["kubernetes","kubernetes/kubernetes","3884014a41b3ce9c736bec6831b1b711229e4b75","*.go"],
  ["junit","junit-team/junit-framework","c77327041996475e26c0ef225c9598d8cfeabba9","*.java"],
  ["fastapi","fastapi/fastapi","23f37aecf66e23d027c0603f9f04b40a400b9f1b","*.py"],
];
export function runHoldout({sourcesArg,outputArg,run,tokens,utf8,parse,encode,decode,digest,prefix}){
  const results=[],facts=[];
  let failures=0;
  for(const [repo,name,sha,glob] of pins){
    const cwd=join(resolve(sourcesArg),repo);
    const cases=[
      ["plain","eligible",["ls-files"]],
      ["source","eligible",["ls-files","--",glob]],
      ["docs","eligible",["ls-files","--","*.md"]],
      ["empty","empty",["ls-files","--","__hugr_holdout_absent__"]],
      ["nul","control",["ls-files","-z"]],
      ["stage","control",["ls-files","--stage"]],
    ];
    let ready=false;
    try{
      const meta=argv=>{
        const r=run(cwd,argv);
        assert.ok(!r.error&&r.status===0&&!r.signal&&r.stderr.length===0);
        return utf8(r.stdout).trim();
      };
      const actual=meta(["rev-parse","HEAD"]);
      const git=meta(["--version"]);
      assert.equal(actual,sha);assert.equal(meta(["rev-parse","--abbrev-ref","HEAD"]),"HEAD");
      assert.equal(meta(["status","--porcelain=v1"]),"");
      facts.push({repo,name,sha,actual,git,clean:true,detached:true});
      ready=true;
    }catch(e){failures++;facts.push({repo,name,sha,error:String(e)});}
    for(const [id,scope,args] of cases){
      const receipt={repo,id,scope,sourceSha:sha,argv:[...prefix,...args]};
      if(!ready){results.push({...receipt,state:"NOT_RUN_SOURCE_GATE"});continue;}
      try{
        const r=run(cwd,args);
        assert.ok(!r.error&&r.status===0&&!r.signal&&r.stderr.length===0);
        const original=utf8(r.stdout),n=tokens(original),originalSha=digest(r.stdout);
        const originalFacts={...receipt,exit:r.status,stderrSha:digest(r.stderr),nativeTokens:n,originalSha};
        if(scope==="empty")assert.equal(original,"","empty control not empty");
        if(scope!=="eligible"){
          results.push({...originalFacts,state:"PASSTHROUGH_CONTROL",effectiveTokens:n,reconstructedSha:originalSha});
          continue;
        }
        const records=parse("files",original,new Set(),true);
        if(!records){
          results.push({...originalFacts,state:"PASSTHROUGH",effectiveTokens:n,reconstructedSha:originalSha});continue;
        }
        const view=encode("files","P5",records);
        const restored=Buffer.from(decode("files","P5",view));
        assert.ok(restored.equals(r.stdout),"inverse mismatch");
        const c=tokens(view);
        results.push({...originalFacts,state:c<n?"REDUCED":"NOT_SMALLER",effectiveTokens:Math.min(n,c),
          candidateTokens:c,viewSha:digest(view),reconstructedSha:digest(restored),
          rows:records.length,opaque:records.filter(r=>Object.hasOwn(r,"opaque")).length});
      }catch(e){failures++;results.push({...receipt,state:"ERROR",error:String(e)});}
    }
  }
  const summary=[];
  for(const repo of ["all",...pins.map(p=>p[0])])for(const scope of ["eligible","empty","control","global"]){
    const selected=results.filter(r=>(repo==="all"||r.repo===repo)&&(scope==="global"||r.scope===scope));
    const measured=selected.filter(r=>Number.isInteger(r.nativeTokens)&&Number.isInteger(r.effectiveTokens));
    const before=measured.reduce((a,r)=>a+r.nativeTokens,0),after=measured.reduce((a,r)=>a+r.effectiveTokens,0);
    summary.push({repo,scope,planned:selected.length,measured:measured.length,before,after,
      reductionPercent:before?100*(1-after/before):null});
  }
  const report={schema:"hugr-lean/dominance/ls-files-holdout/1",candidate:"P5",scope:"offline holdout; not native route qualification",
    candidateOrigin:"3a5a13d987d0085a2578253bf501c1a3c7d09bc5",tokenizer:"@dqbd/tiktoken@1.0.22/o200k_base",
    head:process.env.GITHUB_SHA||null,failures,facts,results,summary};
  const out=resolve(outputArg);mkdirSync(out,{recursive:true});
  writeFileSync(join(out,"w02-ls-files-holdout.json"),JSON.stringify(report,null,2)+"\n");
  const lines=["# P5 ls-files independent holdout","","| Repo | Scope | Measured | Original | Effective | Reduction |",
    "| --- | --- | ---: | ---: | ---: | ---: |",...summary.map(r=>"| "+r.repo+" | "+r.scope+" | "+r.measured+"/"+r.planned+" | "+r.before+" | "+r.after+" | "+(r.reductionPercent===null?"n/a":r.reductionPercent.toFixed(2)+"%")+" |"),
    "","Holdout errors: "+failures+"; intended observations: 24."];
  const md=lines.join("\n")+"\n";
  writeFileSync(join(out,"w02-ls-files-holdout.md"),md);
  console.log(md);
  if(process.env.GITHUB_STEP_SUMMARY)writeFileSync(process.env.GITHUB_STEP_SUMMARY,md,{flag:"a"});
  if(failures||results.length!==24)process.exitCode=1;
}
