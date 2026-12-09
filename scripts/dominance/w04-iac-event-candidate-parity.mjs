// Archive parity for the consolidated, built, unregistered codec.
// Uses original bytes and frozen receipts; never executes a producer.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {createRequire} from "node:module";
import {readFileSync,writeFileSync,mkdirSync} from "node:fs";
import {join,resolve} from "node:path";
import {proposeIacPlanEvents,decodeIacPlanEvents} from "../../dist/profiles/iac-plan-events.js";
const args=process.argv.slice(2).map(x=>resolve(x));
if(args.length!==8)throw Error("usage: <initial> <second> <third> <e2 replay> <lifecycle> <e3 holdout> <results> <tokenizer>");
const [initial,second,third,replay,lifecycle,holdout,out,deps]=args;
const require=createRequire(join(deps,"package.json")),enc=require("@dqbd/tiktoken").get_encoding("o200k_base");
const tokens=s=>enc.encode(s,[],[]).length,sha=b=>createHash("sha256").update(b).digest("hex");
const exact=b=>{const s=new TextDecoder("utf-8",{fatal:true,ignoreBOM:true}).decode(b);assert.ok(Buffer.from(s).equals(b));return s;};
const json=(dir,path)=>JSON.parse(readFileSync(join(dir,path),"utf8"));
const receipts=[
  {dir:replay,file:"e2-report.json",head:"c700b18d8f48f38ea9d08677586afceb9c88c573",count:18,roots:{initial,second,third}},
  {dir:lifecycle,file:"iac-results/e2-holdout-report.json",head:"fd341b9b5f9f722638bb462ab2f12865db8f6a4e",count:6,root:lifecycle},
  {dir:holdout,file:"iac-results/e3-holdout-report.json",head:"165b260ceb64ab8d0c5ef69ad17a962614616259",count:8,root:holdout}
];
const manifests=new Map();
function manifest(root){
  if(!manifests.has(root)){
    const m=json(root,"iac-captures/captures.json");assert.equal(m.failures.length,0);manifests.set(root,m);
  }
  return manifests.get(root);
}
const results=[];let errors=0;
try{
  mkdirSync(out,{recursive:true});
  for(const item of receipts){
    const old=json(item.dir,item.file);assert.equal(old.candidate,item.head);assert.equal(old.errors,0);assert.equal(old.results.length,item.count);
    for(const row of old.results){
      const dataset=item.roots?row.dataset:item.root===lifecycle?"lifecycle":"independent";
      const root=item.roots?item.roots[dataset]:item.root;
      const base={dataset,id:row.id,engine:row.engine,scenario:row.scenario,eligible:row.eligible};
      try{
        assert.ok(root);
        const m=manifest(root),matches=m.cases.filter(c=>c.id===row.id);assert.equal(matches.length,1);
        const c=matches[0];assert.equal(c.invocations,1);assert.equal(c.exit,row.exit);
        const raw=readFileSync(join(root,"iac-captures",c.stdout)),err=readFileSync(join(root,"iac-captures",c.stderr));
        assert.equal(raw.length,c.stdoutBytes);assert.equal(err.length,c.stderrBytes);
        assert.equal(sha(raw),c.stdoutSha);assert.equal(sha(err),c.stderrSha);
        assert.equal(row.originalSha,c.stdoutSha);assert.equal(row.stderrSha,c.stderrSha);
        const source=exact(raw),n=tokens(source),e=tokens(exact(err));
        assert.equal(n,row.nativeTokens);assert.equal(e,row.stderrTokens);
        const prior=item.roots?row.e2Tokens:row.effectiveTokens;
        assert.ok(Number.isInteger(prior));
        const t0=performance.now(),p=proposeIacPlanEvents(source,tokens),elapsedMs=performance.now()-t0;
        if(row.state!=="REDUCED"){
          assert.equal(p,undefined,"previous native disposition changed");
          assert.equal(prior,n);
          results.push({...base,state:"NATIVE",nativeTokens:n,effectiveTokens:n,stderrTokens:e,originalSha:sha(raw),elapsedMs});
          continue;
        }
        assert.equal(c.exit,0);assert.equal(err.length,0);assert.ok(p,"prior accepted view refused");
        const path=item.roots?"views/"+dataset+"-"+row.id+".view":"iac-results/views/"+row.id+".view";
        const oldView=readFileSync(join(item.dir,path));
        assert.equal(sha(oldView),row.viewSha);
        assert.ok(Buffer.from(p.text).equals(oldView),"serialized view changed");
        assert.equal(p.version,row.format);assert.equal(p.originalTokens,n);assert.equal(p.viewTokens,prior);
        assert.equal(p.originalSha256,sha(raw));
        const restored=decodeIacPlanEvents(p.text);
        assert.equal(restored,source);assert.ok(Buffer.from(restored).equals(raw));
        assert.equal(sha(restored),row.recoveredSha);
        assert.equal(decodeIacPlanEvents(p.text.replace(/[a-f0-9]{64}/u,"0".repeat(64))),undefined);
        results.push({...base,state:"REDUCED",version:p.version,nativeTokens:n,effectiveTokens:p.viewTokens,
          stderrTokens:e,originalSha:sha(raw),viewSha:sha(p.text),recoveredSha:sha(restored),elapsedMs});
      }catch(error){errors++;results.push({...base,state:"ERROR",error:String(error)});}
    }
  }
  const summary={total:results.length,reduced:results.filter(x=>x.state==="REDUCED").length,
    native:results.filter(x=>x.state==="NATIVE").length,errors,versions:Object.fromEntries(["E1","E2","E3"].map(v=>[v,results.filter(x=>x.version===v).length]))};
  const report={schema:"hugr-lean/dominance/w04-iac-event-candidate/1",candidate:process.env.GITHUB_SHA,scope:"built pure candidate archive parity, no installed route",summary,results};
  writeFileSync(join(out,"candidate-report.json"),JSON.stringify(report,null,2)+"\n");
  console.log(JSON.stringify(summary));for(const r of results.filter(x=>x.state==="ERROR"))console.log(r.dataset,r.id,r.error);
  if(process.env.GITHUB_STEP_SUMMARY)writeFileSync(process.env.GITHUB_STEP_SUMMARY,
    "# Consolidated IaC event candidate\n\n"+Object.entries(summary).map(([k,v])=>"- "+k+": "+JSON.stringify(v)).join("\n")+"\n",{flag:"a"});
  if(errors||summary.total!==32||summary.reduced!==18||summary.native!==14)process.exitCode=1;
}finally{enc.free();}
