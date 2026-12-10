// R5 development replay. No producer invocation and no per-case historical selection.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {createRequire} from "node:module";
import {readFileSync,writeFileSync,mkdirSync} from "node:fs";
import {join,resolve} from "node:path";
import {decodeRowsR3} from "./w05-r3-sql-rows-codec.mjs";
import {encodeRowsR5,decodeRowsR5,inspectLiteralPressureR5} from "./w05-r5-sql-rows-codec.mjs";
const args=process.argv.slice(2).map(x=>resolve(x));
if(args.length!==7)throw Error("usage: <initial> <first holdout> <R3 replay> <third> <fourth> <output> <tokenizer>");
const [initial,holdout,replay,third,fourth,out,deps]=args;
const require=createRequire(join(deps,"package.json")),enc=require("@dqbd/tiktoken").get_encoding("o200k_base");
const tokens=s=>enc.encode(s,[],[]).length,sha=b=>createHash("sha256").update(b).digest("hex"),bytes=s=>Buffer.byteLength(s);
const exact=b=>{const s=new TextDecoder("utf-8",{fatal:true,ignoreBOM:true}).decode(b);assert.ok(Buffer.from(s).equals(b));return s;};
const json=(d,n)=>JSON.parse(readFileSync(join(d,n),"utf8"));
const results=[];let errors=0;
try{
  mkdirSync(join(out,"views"),{recursive:true});
  const frozen=json(replay,"r3-report.json"),independent=json(fourth,"sql-results/r3-holdout-report.json");
  assert.equal(frozen.candidate,"83a66f163a8968edacc7898fac749b55d0ecd062");
  assert.equal(independent.candidate,"831b6ba1984714a69e4b1e9396de2e3199d55d7d");
  assert.equal(frozen.errors,0);assert.deepEqual(independent.errors,[]);
  assert.equal(frozen.results.length,76);assert.equal(independent.results.length,64);
  const datasets=[
    ["initial",initial,"cd1d0b8579b40b532ffa743a1b3c4f4ee33e829b",20],
    ["holdout",holdout,"a4bccd913a545ea9e61973b4c4dda9a68c6dd0dd",28],
    ["third",third,"a2cea3eb13f1199b133b170900b12a351001ab70",28],
    ["fourth",fourth,"831b6ba1984714a69e4b1e9396de2e3199d55d7d",32]
  ];
  for(const [dataset,root,head,expected] of datasets){
    const cap=join(root,"sql-captures"),m=json(cap,"captures.json");
    assert.equal(m.candidate,head);assert.equal(m.cases.length,expected);assert.equal(m.failures.length,0);
    for(const row of m.cases){
      const base={dataset,id:row.id,engine:row.engine,format:row.format,scenario:row.scenario,eligible:row.eligible};
      try{
        const raw=readFileSync(join(cap,row.stdout)),err=readFileSync(join(cap,row.stderr));
        assert.equal(raw.length,row.stdoutBytes);assert.equal(err.length,row.stderrBytes);
        assert.equal(sha(raw),row.stdoutSha);assert.equal(sha(err),row.stderrSha);assert.equal(row.invocations,1);
        const source=exact(raw),n=tokens(source),e=tokens(exact(err));
        const old=dataset==="fourth"?independent.results.find(r=>r.id===row.id&&r.arm==="R3"):
          frozen.results.find(r=>r.dataset===dataset&&r.id===row.id);
        assert.ok(old);assert.equal(old.originalSha,sha(raw));assert.equal(old.stderrSha,sha(err));
        assert.equal(old.nativeTokens,n);assert.equal(old.stderrTokens,e);assert.equal(old.exit,row.exit);
        const literalPressure=row.eligible&&row.exit===0?inspectLiteralPressureR5(source,row.format,tokens):[];
        const receipt={...base,literalPressure,exit:row.exit,nativeTokens:n,stderrTokens:e,sourceBytes:raw.length,
          originalSha:sha(raw),stderrSha:sha(err),r3Tokens:old.effectiveTokens};
        if(old.state==="REDUCED"){
          const path=dataset==="fourth"?join(root,"sql-results","views",row.id+"-R3.view"):join(replay,"views",dataset+"-"+row.id+".view");
          const oldView=exact(readFileSync(path));assert.equal(sha(oldView),old.viewSha);assert.equal(tokens(oldView),old.effectiveTokens);
          assert.equal(decodeRowsR3(oldView),source);
        }else assert.equal(old.effectiveTokens,n);
        if(row.exit!==0){
          assert.equal(row.state,"NATIVE_CONTROL");assert.ok(err.length>0);
          results.push({...receipt,state:"NATIVE_CONTROL",effectiveTokens:n});continue;
        }
        assert.equal(row.state,"CAPTURED");assert.equal(err.length,0);
        const t0=performance.now(),view=encodeRowsR5(source,row.format,tokens),elapsedMs=performance.now()-t0;
        if(!row.eligible)assert.equal(view,undefined,"control disposition changed");
        if(view===undefined){results.push({...receipt,state:"NATIVE",effectiveTokens:n,elapsedMs});continue;}
        const recovered=decodeRowsR5(view);assert.equal(recovered,source);assert.ok(Buffer.from(recovered).equals(raw));
        const c=tokens(view);assert.ok(c<n&&bytes(view)<raw.length);
        writeFileSync(join(out,"views",dataset+"-"+row.id+".view"),view);
        const lines=view.slice(0,-1).split("\n"),meta=JSON.parse(lines[2]);
        results.push({...receipt,state:"REDUCED",effectiveTokens:c,viewSha:sha(view),recoveredSha:sha(recovered),elapsedMs,
          order:meta.order,modes:lines.slice(3).map(l=>JSON.parse(l)[0])});
      }catch(error){errors++;results.push({...base,state:"ERROR",error:String(error)});}
    }
  }
  assert.equal(results.length,108);
  const controls=[],check=(name,fn)=>{fn();controls.push(name);};
  const sample="["+Array.from({length:96},(_,i)=>{
    const h=sha("reverse-projection-independent/"+i),category=i%7,rank=(i*53)%97;
    return '{"short":'+JSON.stringify("slice/"+h.slice(13,47))+
      ',"display":'+JSON.stringify("long category display label "+category)+',"source":'+JSON.stringify(h)+
      ',"code":'+JSON.stringify("category-"+category)+',"amount":'+String(9007199254740993n+BigInt(rank)*1000000000000n)+'}';
  }).join(",\n")+"]\n";
  const view=encodeRowsR5(sample,"json",tokens);
  assert.ok(view);assert.equal(decodeRowsR5(view),sample);
  const lines=view.slice(0,-1).split("\n"),meta=JSON.parse(lines[2]),modes=lines.slice(3).map(x=>JSON.parse(x)[0]);
  check("reverse-projection",()=>{
    const at=meta.order.indexOf(0),src=meta.order.indexOf(2);
    assert.ok(src<at,"source must be emitted before earlier-projected target");
    assert.equal(modes[at],"B");
  });
  check("categorical-relation",()=>assert.ok(modes.includes("Y")));
  check("integer-stride",()=>assert.equal(modes[meta.order.indexOf(4)],"A"));
  const mutate=(name,fn)=>check(name,()=>{
    const copy=[...lines];fn(copy);
    const modified=copy.join("\n")+"\n";assert.notEqual(modified,view);assert.equal(decodeRowsR5(modified),undefined);
  });
  mutate("duplicate-permutation",copy=>{const m=JSON.parse(copy[2]);m.order[1]=m.order[0];copy[2]=JSON.stringify(m);});
  mutate("missing-permutation",copy=>{const m=JSON.parse(copy[2]);delete m.order;copy[2]=JSON.stringify(m);});
  mutate("out-of-range-permutation",copy=>{const m=JSON.parse(copy[2]);m.order[0]=m.order.length;copy[2]=JSON.stringify(m);});
  mutate("forward-reference",copy=>{
    const at=copy.findIndex(l=>l.startsWith('["B",'));
    copy[at]=copy[at].replace(/^(\["B",)\d+,/u,(_,p)=>p+(at-3)+",");
  });
  mutate("categorical-forward-reference",copy=>{
    const at=copy.findIndex(l=>l.startsWith('["Y",'));
    copy[at]=copy[at].replace(/^(\["Y",)\d+,/u,(_,p)=>p+(at-3)+",");
  });
  mutate("invalid-stride",copy=>{
    const at=copy.findIndex(l=>l.startsWith('["A",'));
    copy[at]=copy[at].replace(/^(\["A",-?\d+,)\d+,/u,(_,p)=>p+"0,");
  });
  mutate("digest",copy=>{copy[0]=copy[0].replace(/[a-f0-9]{64}/u,"0".repeat(64));});
  check("truncated",()=>assert.equal(decodeRowsR5(view.slice(0,-1)),undefined));
  check("extra",()=>assert.equal(decodeRowsR5(view+"extra\n"),undefined));
  check("invalid-counter",()=>assert.equal(encodeRowsR5(sample,"json",()=>NaN),undefined));
  check("duplicate-key",()=>assert.equal(encodeRowsR5(sample.replace(',"display":',',"short":"duplicate","display":'),"json",tokens),undefined));
  check("csv-precision-and-quoted-newline",()=>{
    const csv="num,note,category\r\n"+Array.from({length:80},(_,i)=>
      String((9007199254740999n+BigInt(i*13))*BigInt(i%2?-1:1))+','+
      (i%2?'"two\r\nlines, ""quoted"""':"")+',common\r\n').join("");
    const v=encodeRowsR5(csv,"csv",tokens);assert.ok(v);assert.equal(decodeRowsR5(v),csv);
  });
  check("sparse dictionary with unique exceptions and mutation",()=>{
    const csv="code\n"+Array.from({length:300},(_,i)=>i%4===0?sha("unique exception "+i)+"\n":"frequent value with long label "+(i%9)+"\n").join("");
    const v=encodeRowsR5(csv,"csv",tokens);assert.ok(v);assert.equal(decodeRowsR5(v),csv);
    const copy=v.slice(0,-1).split("\n"),expr=JSON.parse(copy[3]);
    assert.equal(expr[0],"H");
    expr[2]="z"+expr[2].slice(1);copy[3]=JSON.stringify(expr);
    assert.equal(decodeRowsR5(copy.join("\n")+"\n"),undefined);
  });
  check("sparse prefix with independent exceptions and mutation",()=>{
    const prefix="common inventory inspection reference/";
    const sample="["+Array.from({length:140},(_,i)=>JSON.stringify({note:i%4===0?null:prefix+sha("unique suffix "+i)})).join(",\n")+"]\n";
    const v=encodeRowsR5(sample,"json",tokens);assert.ok(v);assert.equal(decodeRowsR5(v),sample);
    const copy=v.slice(0,-1).split("\n"),expr=JSON.parse(copy[3]);
    assert.equal(expr[0],"F");
    expr[2]=expr[2].slice(1);copy[3]=JSON.stringify(expr);
    assert.equal(decodeRowsR5(copy.join("\n")+"\n"),undefined);
  });
  const summary=[];
  for(const dataset of ["all","initial","holdout","third","fourth"])for(const engine of ["all","sqlite3","duckdb"])for(const format of ["all","json","csv"])
  for(const scenario of ["all","repeated","varied","grouped","mixed","high-cardinality","batches","mixed-links","independent","categorical","linked","stride"])
  for(const scope of ["eligible","global"]){
    const group=results.filter(x=>(dataset==="all"||x.dataset===dataset)&&(engine==="all"||x.engine===engine)&&
      (format==="all"||x.format===format)&&(scenario==="all"||x.scenario===scenario)&&(scope==="global"||x.eligible));
    if(!group.length)continue;
    const ok=group.filter(x=>Number.isInteger(x.effectiveTokens)),sum=k=>ok.reduce((a,x)=>a+x[k],0),
      n=sum("nativeTokens"),a=sum("r3Tokens"),b=sum("effectiveTokens"),e=sum("stderrTokens");
    summary.push({dataset,engine,format,scenario,scope,planned:group.length,measured:ok.length,before:n,r3:a,after:b,stderr:e,
      r3Reduction:n?100*(1-a/n):null,reduction:n?100*(1-b/n):null,combinedReduction:n+e?100*(1-(b+e)/(n+e)):null,disposition:ok.length!==group.length?"INCOMPLETE":scope==="global"?"INFORMATIONAL":n===0?"NO_TOKENS":100*(1-b/n)<40?"FAIL_FLOOR":100*(1-b/n)<70?"MINIMUM_ONLY":"TARGET"});
  }
  const report={schema:"hugr-lean/dominance/w05-sql-rows-r5/1",candidate:process.env.GITHUB_SHA,
    scope:"development replay, no installed route",errors,controls,results,summary};
  writeFileSync(join(out,"r5-report.json"),JSON.stringify(report,null,2)+"\n");
  const pressure=[];
  for(const scenario of [...new Set(results.filter(r=>r.eligible).map(r=>r.scenario))]){
    const group=results.filter(r=>r.eligible&&r.scenario===scenario&&r.state!=="ERROR");
    const native=group.reduce((s,r)=>s+r.nativeTokens,0),literal=group.reduce((s,r)=>s+(r.literalPressure??[]).reduce((a,c)=>a+c.literalArrayTokens,0),0);
    pressure.push({scenario,observations:group.length,nativeTokens:native,highCardinalityLiteralArrayTokens:literal,ratio:native?100*literal/native:null});
  }
  writeFileSync(join(out,"literal-pressure.json"),JSON.stringify({scope:"diagnostic proxy; not a lower bound",pressure},null,2)+"\n");
  const md=["# W05 R5 sparse exact dictionary and prefix replay","","| Dataset | Engine | Format | Scenario | Scope | Cases | Native | R3 | R5 | Reduction |",
    "|---|---|---|---|---|---:|---:|---:|---:|---:|",
    ...summary.filter(x=>x.engine==="all"&&(x.scenario==="all"||x.scope==="eligible")).map(x=>"| "+x.dataset+" | "+x.engine+" | "+x.format+" | "+x.scenario+" | "+x.scope+" | "+x.measured+"/"+x.planned+" | "+x.before+" | "+x.r3+" | "+x.after+" | "+(x.reduction?.toFixed(2)??"n/a")+"% |"),
    "","Literal payload pressure (diagnostic proxy, not a token lower bound):",...pressure.map(x=>x.scenario+": "+x.highCardinalityLiteralArrayTokens+"/"+x.nativeTokens+" tokens ("+(x.ratio?.toFixed(2)??"n/a")+"%)"),"","Errors: "+errors+"; observations: "+results.length+"; controls: "+controls.length,
    ...results.filter(x=>x.state==="ERROR").map(x=>x.dataset+" "+x.id+": "+x.error),""].join("\n");
  console.log(md);if(process.env.GITHUB_STEP_SUMMARY)writeFileSync(process.env.GITHUB_STEP_SUMMARY,md,{flag:"a"});
  if(errors||results.length!==108)process.exitCode=1;
}finally{enc.free();}
