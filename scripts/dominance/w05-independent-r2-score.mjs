// W05 research: score complete local CLI captures and exact R1 reconstruction.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {createRequire} from "node:module";
import {readFileSync,writeFileSync,mkdirSync} from "node:fs";
import {join,resolve} from "node:path";
import {encodeRows,decodeRows} from "./w05-sql-rows-codec.mjs";
import {encodeRowsR2,decodeRowsR2} from "./w05-r2-sql-rows-codec.mjs";
const [capArg,outArg,depsArg]=process.argv.slice(2);
if(!capArg||!outArg||!depsArg)throw Error("usage: <captures> <results> <tokenizer>");
const cap=resolve(capArg),out=resolve(outArg),require=createRequire(join(resolve(depsArg),"package.json"));
const enc=require("@dqbd/tiktoken").get_encoding("o200k_base");
const tokens=s=>enc.encode(s,[],[]).length,sha=b=>createHash("sha256").update(b).digest("hex"),bytes=s=>Buffer.byteLength(s,"utf8");
const exact=b=>{const s=new TextDecoder("utf-8",{fatal:true,ignoreBOM:true}).decode(b);assert.ok(Buffer.from(s).equals(b));return s;};
const allColumns=["meter_id","sector name","service status","currency","tariff","reading","charge, minor","observação de leitura","serial","reference","service_day","active",'document "ref"',"endpoint","unit","cycle"];
const projected=scenario=>scenario==="batches"?allColumns:scenario==="mixed-links"?['document "ref"',"sector name","meter_id","reference","serial","observação de leitura","charge, minor","tariff","service status","endpoint","service_day","cycle"]:['document "ref"',"serial","reference","charge, minor","observação de leitura","meter_id","endpoint"];
const engines=["sqlite3","duckdb"],formats=["json","csv"],scenarios=["batches","mixed-links","independent","tiny","empty","over-row-limit","invalid-column"];
const expectedRows={batches:320,"mixed-links":231,independent:144,tiny:3,empty:0,"over-row-limit":513};
const arms=[{name:"R1",encode:encodeRows,decode:decodeRows},{name:"R2",encode:encodeRowsR2,decode:decodeRowsR2}];
const results=[];let errors=0;
try{
  mkdirSync(join(out,"views"),{recursive:true});
  const m=JSON.parse(readFileSync(join(cap,"captures.json"),"utf8"));
  assert.equal(m.schema,"hugr-lean/dominance/w05-sql-r2-holdout-captures/1");assert.equal(m.candidate,process.env.GITHUB_SHA);
  assert.equal(m.recipes.length,2);
  for(const engine of engines)for(const format of formats)for(const scenario of scenarios)for(const arm of arms){
    const id=engine+"-"+format+"-"+scenario,eligible=["batches","mixed-links","independent"].includes(scenario);
    const base={id,engine,format,scenario,eligible,arm:arm.name};
    try{
      const found=m.cases.filter(x=>x.id===id);assert.equal(found.length,1,"missing or duplicate capture");
      const row=found[0];assert.equal(row.eligible,eligible);assert.equal(row.invocations,1);
      const raw=readFileSync(join(cap,row.stdout)),err=readFileSync(join(cap,row.stderr));
      assert.equal(raw.length,row.stdoutBytes);assert.equal(err.length,row.stderrBytes);
      assert.equal(sha(raw),row.stdoutSha);assert.equal(sha(err),row.stderrSha);
      const source=exact(raw),stderr=exact(err),n=tokens(source),e=tokens(stderr);
      const receipt={...base,exit:row.exit,nativeTokens:n,stderrTokens:e,sourceBytes:raw.length,originalSha:sha(raw),stderrSha:sha(err)};
      if(scenario==="invalid-column"){
        assert.ok(row.exit>0&&err.length>0);assert.equal(row.state,"NATIVE_CONTROL");
        // Completed successful stdout is the only admitted candidate input.
        results.push({...receipt,state:"NATIVE_CONTROL",effectiveTokens:n});continue;
      }
      assert.equal(row.exit,0);assert.equal(err.length,0);assert.equal(row.state,"CAPTURED");
      assert.equal(row.oracle.rows,expectedRows[scenario]);
      assert.deepEqual(row.oracle.columns,row.oracle.emptyOutput?[]:projected(scenario));
      const start=performance.now(),view=arm.encode(source,format,tokens),elapsedMs=performance.now()-start;
      if(!eligible)assert.equal(view,undefined,"tiny/empty control must remain native");
      if(view===undefined){results.push({...receipt,state:"NATIVE",effectiveTokens:n,elapsedMs});continue;}
      const recovered=arm.decode(view);assert.equal(recovered,source);assert.ok(Buffer.from(recovered).equals(raw));
      const c=tokens(view);assert.ok(c<n&&bytes(view)<raw.length);
      writeFileSync(join(out,"views",id+"-"+arm.name+".view"),view);
      results.push({...receipt,state:"REDUCED",effectiveTokens:c,viewSha:sha(view),recoveredSha:sha(recovered),elapsedMs,
        modes:view.slice(0,-1).split("\n").slice(3).map(l=>JSON.parse(l)[0])});
    }catch(error){errors++;results.push({...base,state:"ERROR",error:String(error)});}
  }
  const controls=[];
  const check=(name,fn)=>{fn();controls.push(name);};
  // Independent exact-lexeme and CSV quoting controls, not a scored workload.
  const js="["+Array.from({length:80},(_,i)=>'{"serial":'+String(9007199254740993n+BigInt(i))+',"kind":"same category","note":'+(i%2?'null':'"café 雪"')+'}').join(",\n")+"]\n";
  const cs="serial,note,category\r\n"+Array.from({length:80},(_,i)=>String(9007199254740993n+BigInt(i))+','+(i%2?'"two\r\nlines, ""quoted"""':"")+',same category\r\n').join("");
  const a=encodeRows(js,"json",tokens),b=encodeRows(cs,"csv",tokens);
  check("large-integer-json",()=>{assert.ok(a);assert.equal(decodeRows(a),js);assert.ok(a.includes('["Z",9007199254740993,1]'));});
  check("csv-crlf-and-quoted-newline",()=>{assert.ok(b);assert.equal(decodeRows(b),cs);});
  check("lexical-number",()=>{
    const source=js.replace('"serial":9007199254740993','"serial":9007199254740993.0');
    const v=encodeRows(source,"json",tokens);if(v!==undefined)assert.equal(decodeRows(v),source);
  });
  check("duplicate-key",()=>assert.equal(encodeRows(js.replace('"kind":"same category"','"kind":"same category","kind":"duplicate"'),"json",tokens),undefined));
  check("mixed-layout",()=>assert.equal(encodeRows(js.replace(',"kind"',', "kind"'),"json",tokens),undefined));
  check("csv-bad-quote",()=>assert.equal(encodeRows(cs.replace('same category\r\n','"unclosed\r\n'),"csv",tokens),undefined));
  check("csv-incomplete",()=>assert.equal(encodeRows(cs.slice(0,-2),"csv",tokens),undefined));
  check("csv-unequal-width",()=>assert.equal(encodeRows(cs.replace(',same category\r\n',',same category,extra\r\n'),"csv",tokens),undefined));
  check("digest",()=>assert.equal(decodeRows(a.replace(/[a-f0-9]{64}/u,"0".repeat(64))),undefined));
  check("truncated",()=>assert.equal(decodeRows(b.slice(0,-1)),undefined));
  check("extra-data",()=>assert.equal(decodeRows(a+"extra\n"),undefined));
  check("invalid-counter",()=>assert.equal(encodeRows(js,"json",()=>NaN),undefined));
  check("source-bound",()=>assert.equal(encodeRows(" ".repeat(1024*1024+1),"json",tokens),undefined));
  check("row-bound",()=>assert.equal(encodeRows("["+Array(513).fill('{"a":1}').join(",")+"]","json",tokens),undefined));
  // The original R1 controls above are retained. Independently exercise
  // the frozen R2 with exact precision, quoting, corrupt digest and bounds.
  const r2j=encodeRowsR2(js,"json",tokens),r2c=encodeRowsR2(cs,"csv",tokens);
  check("R2 large integer",()=>{assert.ok(r2j);assert.equal(decodeRowsR2(r2j),js);});
  check("R2 quoted newline",()=>{assert.ok(r2c);assert.equal(decodeRowsR2(r2c),cs);});
  check("R2 digest",()=>assert.equal(decodeRowsR2(r2j.replace(/[a-f0-9]{64}/u,"0".repeat(64))),undefined));
  check("R2 invalid counter",()=>assert.equal(encodeRowsR2(js,"json",()=>NaN),undefined));
  check("R2 row bound",()=>assert.equal(encodeRowsR2("["+Array(513).fill('{"a":1}').join(",")+"]","json",tokens),undefined));
  const summary=[];
  for(const arm of arms)for(const engine of ["all",...engines])for(const format of ["all",...formats])for(const scenario of ["all",...scenarios])for(const scope of ["eligible","global"]){
    const group=results.filter(x=>x.arm===arm.name&&(engine==="all"||x.engine===engine)&&(format==="all"||x.format===format)&&(scenario==="all"||x.scenario===scenario)&&(scope==="global"||x.eligible));
    if(!group.length)continue;
    const ok=group.filter(x=>Number.isInteger(x.effectiveTokens)),sum=k=>ok.reduce((a,x)=>a+x[k],0),n=sum("nativeTokens"),c=sum("effectiveTokens"),e=sum("stderrTokens");
    summary.push({arm:arm.name,engine,format,scenario,scope,planned:group.length,measured:ok.length,before:n,after:c,stderr:e,
      reduction:n?100*(1-c/n):null,combinedReduction:n+e?100*(1-(c+e)/(n+e)):null});
  }
  const report={schema:"hugr-lean/dominance/w05-sql-r2-holdout/1",scope:"independent controlled scalar-row holdout; frozen R1 and R2; no installed route",
    candidate:process.env.GITHUB_SHA,errors,captureFailures:m.failures,recipes:m.recipes,controls,results,summary};
  writeFileSync(join(out,"r2-holdout-report.json"),JSON.stringify(report,null,2)+"\n");
  const md=["# W05 SQLite/DuckDB independent R1/R2 holdout","",
    "| Arm | Engine | Format | Scenario | Scope | Cases | Native | Effective | Reduction | Combined |",
    "|---|---|---|---|---|---:|---:|---:|---:|---:|",
    ...summary.filter(x=>x.scenario==="all"||x.engine==="all"&&x.scope==="eligible").map(x=>"| "+x.arm+" | "+x.engine+" | "+x.format+" | "+x.scenario+" | "+x.scope+" | "+x.measured+"/"+x.planned+" | "+x.before+" | "+x.after+" | "+(x.reduction?.toFixed(2)??"n/a")+"% | "+(x.combinedReduction?.toFixed(2)??"n/a")+"% |"),
    "","Errors: "+errors+"; capture failures: "+m.failures.length+"; observations: "+results.length+"; controls: "+controls.length,
    ...results.filter(x=>x.state==="ERROR").map(x=>x.id+" "+x.arm+": "+x.error),""].join("\n");
  console.log(md);if(process.env.GITHUB_STEP_SUMMARY)writeFileSync(process.env.GITHUB_STEP_SUMMARY,md,{flag:"a"});
  if(errors||m.failures.length||m.cases.length!==28||results.length!==56)process.exitCode=1;
}finally{enc.free();}
