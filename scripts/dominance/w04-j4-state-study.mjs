// Development replay of direct exact state tables. No producer invocation.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {createRequire} from "node:module";
import {mkdirSync,readFileSync,writeFileSync} from "node:fs";
import {join,resolve} from "node:path";
import {decodeStateJ3} from "./w04-j3-state-codec.mjs";
import {encodeStateJ4} from "./w04-j4-state-encoder.mjs";
const [initialArg,holdoutArg,j2Arg,outArg,depsArg]=process.argv.slice(2);
if(!initialArg||!holdoutArg||!j2Arg||!outArg||!depsArg)throw Error("usage: <initial> <holdout> <J2> <output> <tokenizer>");
const output=resolve(outArg),require=createRequire(join(resolve(depsArg),"package.json"));
const encoding=require("@dqbd/tiktoken").get_encoding("o200k_base");
const tokens=s=>encoding.encode(s,[],[]).length,bytes=s=>Buffer.byteLength(s,"utf8");
const sha=b=>createHash("sha256").update(b).digest("hex");
const exact=b=>{const s=new TextDecoder("utf-8",{fatal:true,ignoreBOM:true}).decode(b);assert.ok(Buffer.from(s).equals(b));return s;};
const json=(dir,name)=>JSON.parse(readFileSync(join(dir,name),"utf8"));
function index(source,row,truth,dataset){
  const doc=JSON.parse(source),addresses=[],modules=[];
  function walk(node,depth=0){
    assert.ok(depth<=32);
    if(depth)modules.push(node.address);
    for(const r of node.resources??[]){
      assert.equal(r.type,"terraform_data");assert.equal(r.mode,"managed");
      addresses.push(r.address);
      if(dataset==="holdout"){
        const wanted=truth.before[r.address];assert.ok(wanted);
        assert.deepEqual(r.values.input,wanted.input);
        assert.deepEqual(r.values.output,wanted.input);
        assert.deepEqual(r.values.triggers_replace,wanted.triggers_replace);
      }
      assert.ok(typeof r.values.id==="string"&&r.values.id.length>0);
    }
    for(const child of node.child_modules??[])walk(child,depth+1);
  }
  walk(doc.values.root_module);
  assert.equal(new Set(addresses).size,addresses.length);
  assert.deepEqual([...addresses].sort(),row.oracle.addresses);
  assert.equal(doc.format_version,row.oracle.formatVersion);
  assert.deepEqual([...addresses].sort(),(Array.isArray(truth.before)?[...truth.before]:Object.keys(truth.before)).sort());
  if(dataset==="holdout")assert.deepEqual(modules,row.oracle.modules);
  return {addresses,formatVersion:doc.format_version};
}
function heading(source,row,idx,mode){
  const lead="# Exact local IaC report: "+row.engine+" state; original "+bytes(source)+" bytes; SHA-256 "+sha(source)+"\n";
  const original="# Exact body preserves the complete native JSON including original order, values and layout.\n";
  return lead+(mode==="full"?"# Index (original fields): "+JSON.stringify(idx)+"\n":
    "# Index: "+JSON.stringify({resources:idx.addresses.length,formatVersion:idx.formatVersion})+
    ". Exact addresses are the address fields in values.root_module.resources and recursive child_modules.resources, in original traversal order; B rules reconstruct addresses from original prefix/type/name/index fields.\n")+original;
}
const results=[];let errors=0,control;
try{
  mkdirSync(join(output,"views"),{recursive:true});
  const old=json(resolve(j2Arg),"j2-report.json");
  assert.equal(old.candidate,"a895b928b767980b1286a3eb9e2a3b1c120288ef");assert.equal(old.errors,0);assert.equal(old.results.length,20);
  for(const [dataset,dir,scoreFile,head,expected] of [
    ["initial",resolve(initialArg),"iac-report.json","a34ad9a987c8427c78140515294fd497243f081a",6],
    ["holdout",resolve(holdoutArg),"holdout-report.json","90660a154a403fe446cbcff66c5572351e3c1a9b",4]
  ]){
    const cap=join(dir,"iac-captures"),scores=join(dir,"iac-results"),manifest=json(cap,"captures.json"),prior=json(scores,scoreFile);
    assert.equal(manifest.candidate,head);assert.equal(prior.candidate,head);assert.equal(manifest.failures.length,0);assert.equal(prior.errors,0);
    const rows=manifest.cases.filter(r=>r.operation==="state");
    assert.equal(rows.length,expected);
    for(const row of rows){
      const base={dataset,id:row.id,engine:row.engine,scenario:row.scenario,eligible:row.eligible};
      try{
        const raw=readFileSync(join(cap,row.stdout)),err=readFileSync(join(cap,row.stderr));
        assert.equal(row.exit,0);assert.equal(row.invocations,1);assert.equal(sha(raw),row.stdoutSha);
        assert.equal(sha(err),row.stderrSha);assert.equal(err.length,0);
        const source=exact(raw),n=tokens(source),truth=json(cap,row.engine+"-"+row.scenario+"-expected.json");
        const idx=index(source,row,truth,dataset);
        const j1=prior.results.find(x=>x.id===row.id&&x.arm==="J1"),
          j2=old.results.find(x=>x.dataset===dataset&&x.id===row.id);
        assert.ok(j1&&j2);assert.equal(j1.nativeTokens,n);assert.equal(j2.nativeTokens,n);
        assert.equal(j1.originalSha,sha(raw));assert.equal(j2.originalSha,sha(raw));
        const start=performance.now(),body=encodeStateJ4(source,tokens),elapsedMs=performance.now()-start;
        const meta={...base,nativeTokens:n,j1Tokens:j1.effectiveTokens,j2Tokens:j2.effectiveTokens,originalSha:sha(raw),elapsedMs};
        if(body===undefined){for(const mode of ["full","compact"])results.push({...meta,mode,state:"NATIVE",effectiveTokens:n});continue;}
        const restored=decodeStateJ3(body);assert.equal(restored,source);assert.ok(Buffer.from(restored).equals(raw));
        assert.deepEqual(index(restored,row,truth,dataset),idx);
        for(const mode of ["full","compact"]){
          const view=heading(source,row,idx,mode)+body,c=tokens(view),reduced=c<n&&bytes(view)<raw.length;
          if(reduced)writeFileSync(join(output,"views",dataset+"-"+row.id+"-"+mode+".view"),view);
          results.push({...meta,mode,state:reduced?"REDUCED":"NOT_SMALLER",candidateTokens:c,effectiveTokens:reduced?c:n,
            viewSha:sha(view),recoveredSha:sha(restored),addressRules:(body.match(/\["B","address"/gu)??[]).length,
            equalityRules:(body.match(/\["E",/gu)??[]).length});
        }
        if(!control&&body.includes('["B","address"')&&body.includes('["E",'))control={body,source};
      }catch(error){errors++;for(const mode of ["full","compact"])results.push({...base,mode,state:"ERROR",error:String(error)});}
    }
  }
  assert.equal(results.length,20);
  assert.ok(control,"no real view with both derivation rules");
  const {body,source}=control;
  assert.equal(decodeStateJ3(body),source);
  const mutations=[
    ["digest",body.replace(/[a-f0-9]{64}/u,"0".repeat(64))],
    ["truncated",body.slice(0,-1)],
    ["extra",body+"extra\n"],
    ["bad-address-ordinal",body.replace(/(\["B","address","(?:[^"\\]|\\.)*",)\d+/u,"$19999")],
    ["bad-equality-ordinal",body.replace(/(\["E","(?:[^"\\]|\\.)*",)\d+\]/u,"$19999]")]
  ];
  const controls=[];
  for(const [name,view] of mutations){
    assert.notEqual(view,body,name);assert.equal(decodeStateJ3(view),undefined,name);controls.push(name);
  }
  // A different lexical number, unequal output, and a noncanonical address
  // must remain explicit. Generate actual lexical source, not JS-normalized JSON.
  const rows=Array.from({length:24},(_,i)=>{
    const key="entry-"+i;
    const address="module.fleet.terraform_data.row["+JSON.stringify(key)+"]";
    const payload={active:true,owner:"same local owner",rank:i,labels:["local","verified"]};
    return {address,mode:"managed",type:"terraform_data",name:"row",index:key,provider_name:"terraform.io/builtin/terraform",
      values:{id:"identity-"+i,input:payload,output:{...payload,rank:i+(i===17?1:0)},numberA:1,numberB:1},
      sensitive_values:{input:{},output:{}}};
  });
  let synthetic=JSON.stringify({format_version:"1.0",values:{root_module:{resources:rows}}})+"\n";
  synthetic=synthetic.replace('"numberA":1,"numberB":1','"numberA":1.0,"numberB":1');
  synthetic=synthetic.replace('"module.fleet.terraform_data.row[\\"entry-0\\"]"','"module.fleet.terraform_data.row[\\"entry-000\\"]"');
  assert.ok(synthetic.includes('"numberA":1.0'));assert.ok(synthetic.includes("entry-000"));
  const test=encodeStateJ4(synthetic,tokens);
  assert.ok(test);assert.equal(decodeStateJ3(test),synthetic);
  controls.push("unequal-fields-and-address-and-number-lexemes");
  assert.equal(decodeStateJ3(test.replace(/[a-f0-9]{64}/u,"0".repeat(64))),undefined);
  controls.push("synthetic-digest");
  const summary=[];
  for(const mode of ["full","compact"])for(const dataset of ["initial","holdout"])for(const engine of ["all","terraform","tofu"])for(const scenario of ["all","indexed","nested"])for(const scope of ["eligible","global"]){
    const group=results.filter(x=>x.mode===mode&&x.dataset===dataset&&(engine==="all"||x.engine===engine)&&(scenario==="all"||x.scenario===scenario)&&(scope==="global"||x.eligible));
    if(!group.length)continue;
    const ok=group.filter(x=>Number.isInteger(x.effectiveTokens)),sum=k=>ok.reduce((a,x)=>a+x[k],0),
      n=sum("nativeTokens"),c=sum("effectiveTokens"),j1=sum("j1Tokens"),j2=sum("j2Tokens");
    summary.push({mode,dataset,engine,scenario,scope,planned:group.length,measured:ok.length,before:n,j1,j2,after:c,reduction:n?100*(1-c/n):null});
  }
  const report={schema:"hugr-lean/dominance/w04-iac-j4-state/1",candidate:process.env.GITHUB_SHA,scope:"development replay only",errors,controls,results,summary};
  writeFileSync(join(output,"j4-report.json"),JSON.stringify(report,null,2)+"\n");
  const md=["# W04 J4 state re-planning","",
    "| Index | Dataset | Engine | Scenario | Scope | Cases | Native | J1 | J2 | J4 | Reduction |",
    "|---|---|---|---|---|---:|---:|---:|---:|---:|---:|",
    ...summary.filter(x=>x.scenario==="all"||x.engine==="all"&&x.scope==="eligible").map(x=>"| "+x.mode+" | "+x.dataset+" | "+x.engine+" | "+x.scenario+" | "+x.scope+" | "+x.measured+"/"+x.planned+" | "+x.before+" | "+x.j1+" | "+x.j2+" | "+x.after+" | "+(x.reduction?.toFixed(2)??"n/a")+"% |"),
    "","Errors: "+errors+"; state captures: 10; arm observations: "+results.length+"; controls: "+controls.length,
    ...results.filter(x=>x.state==="ERROR").map(x=>x.id+" "+x.mode+": "+x.error),""].join("\n");
  console.log(md);if(process.env.GITHUB_STEP_SUMMARY)writeFileSync(process.env.GITHUB_STEP_SUMMARY,md,{flag:"a"});
  if(errors||results.length!==20)process.exitCode=1;
}finally{encoding.free();}
