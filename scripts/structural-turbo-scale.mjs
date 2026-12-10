// Actual pinned Turborepo runs a disposable 32-package workspace. Measure
// exact native stdout replay separately from a second real shell invocation.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync, readFileSync, rmSync } from "node:fs";
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import { resolve, join, dirname } from "node:path";
import { tmpdir } from "node:os";
const [dist, tokenRoot, destination] = process.argv.slice(2);
assert.ok(dist&&tokenRoot&&destination);
const out=resolve(destination);mkdirSync(out);
const cli=resolve(dist,"cli/index.js"),shell=resolve(dist,"cli/shell.js");
const work=mkdtempSync(join(tmpdir(),"lean-real-turbo-"));
const req=createRequire(join(resolve(tokenRoot),"package.json"));
const enc=req("@dqbd/tiktoken").get_encoding("o200k_base");
const count=b=>enc.encode(new TextDecoder("utf-8",{fatal:true,ignoreBOM:true}).decode(b),[],[]).length;
const sha=b=>createHash("sha256").update(b).digest("hex");
const write=(p,x)=>writeFileSync(p,JSON.stringify(x,null,2)+"\n");
function run(file,args,options={}){
  const r=spawnSync(file,args,{cwd:work,timeout:120000,maxBuffer:8*1024*1024,...options});
  assert.ifError(r.error);return r;
}
const rows=[];
const save=()=>write(join(out,"receipt.json"),{schema:"hugr-lean/structural-turbo-scale/1",source:process.env.GITHUB_SHA,
  producer:"turbo@2.9.6",scope:"real Turborepo and controlled 32-package tasks; exact native replay; independent live invocation",modelRequests:0,rows});
try {
  const npmVersion=run("npm",["--version"]).stdout.toString().trim();
  write(join(work,"package.json"),{name:"lean-real-turbo",version:"1.0.0",private:true,packageManager:"npm@"+npmVersion,
    workspaces:["packages/*"],devDependencies:{turbo:"2.9.6"}});
  write(join(work,"turbo.json"),{$schema:"https://turbo.build/schema.json",tasks:{build:{cache:false,outputs:["dist/**"]}}});
  const packages=[];
  for(let i=0;i<32;i++){
    const name="@lean/service-"+String(i).padStart(2,"0"),dir=join(work,"packages","service-"+i);
    packages.push(name);mkdirSync(dir,{recursive:true});
    write(join(dir,"package.json"),{name,version:"1.0.0",private:true,scripts:{build:"node build.cjs"}});
    writeFileSync(join(dir,"build.cjs"),'const fs=require("node:fs"), name=require("./package.json").name;\n'+
      'fs.mkdirSync("dist",{recursive:true});\n'+
      'for(let i=0;i<20;i++){const file="dist/file-"+String(i).padStart(2,"0")+".js",body="module.exports="+JSON.stringify({name,i})+";\\n";fs.writeFileSync(file,body);console.log("artifact "+file+" bytes="+Buffer.byteLength(body));}\n'+
      'console.log("WARNING controlled generated report for "+name);console.log("Build complete for "+name);\n');
  }
  const install=run("npm",["install","--ignore-scripts","--no-audit","--no-fund"]);
  assert.equal(install.status,0,install.stderr.toString());
  const lock=JSON.parse(readFileSync(join(work,"package-lock.json"),"utf8"));
  assert.equal(lock.packages["node_modules/turbo"].version,"2.9.6");
  write(join(out,"package-lock.json"),lock);
  const turbo=join(work,"node_modules/.bin/turbo");
  const env={...process.env,PATH:[dirname(turbo),dirname(process.execPath),"/usr/bin","/bin"].join(":"),
    CI:"true",GITHUB_ACTIONS:"true",NO_COLOR:"1",TURBO_TELEMETRY_DISABLED:"1",HUGR_LEAN_REAL_SHELL:"/bin/bash"};
  delete env.NODE_OPTIONS;delete env.TURBO_TOKEN;delete env.TURBO_TEAM;
  const version=run(turbo,["--version"],{env});assert.equal(version.status,0);assert.equal(version.stdout.toString().trim(),"2.9.6");
  function verifyTasks(raw){
    const text=raw.toString("utf8");
    for(const name of packages)assert.ok(text.includes("WARNING controlled generated report for "+name),name+" warning absent");
    assert.match(text,/32 successful,\s*32 total/);
  }
  for(const [name,args] of [["turbo-real-default",["build"]],["turbo-real-grouped",["build","--log-order=grouped","--log-prefix=task"]]]){
    const command=["turbo",...args].join(" ");
    const native=run(turbo,args,{env});assert.equal(native.status,0,native.stderr.toString());
    writeFileSync(join(out,name+".native"),native.stdout);writeFileSync(join(out,name+".stderr"),native.stderr);
    verifyTasks(native.stdout);
    const result=run(process.execPath,[cli,"filter","--command",command,"--complete","--exit-code","0"],{env,input:native.stdout});
    assert.equal(result.status,0,result.stderr.toString());assert.equal(result.stderr.length,0);
    writeFileSync(join(out,name+".visible"),result.stdout);
    const admitted=result.stdout.toString("utf8").startsWith("HuGR-Lean structural v1 ");
    const before=count(native.stdout),after=count(result.stdout);
    if(admitted){
      const inverse=run(process.execPath,[cli,"recover","structural"],{env,input:result.stdout});
      assert.equal(inverse.status,0,inverse.stderr.toString());assert.deepEqual(inverse.stdout,native.stdout);
      assert.ok(after*5<=before*3);
    }else verifyTasks(result.stdout);
    rows.push({name,command,boundary:"exact real stdout replay",nativeSha256:sha(native.stdout),visibleSha256:sha(result.stdout),
      nativeTokens:before,visibleTokens:after,reductionPct:100*(1-after/before),structuralAdmitted:admitted,
      exactRecovery:admitted,nativeBytes:native.stdout.length,visibleBytes:result.stdout.length});save();
    const live=run(process.execPath,[shell,"-c",command],{env});
    assert.equal(live.status,0,live.stderr.toString());
    writeFileSync(join(out,name+".live"),live.stdout);writeFileSync(join(out,name+".live.stderr"),live.stderr);
    const liveAdmitted=live.stdout.toString("utf8").startsWith("HuGR-Lean structural v1 ");
    let reconstructed=live.stdout;
    if(liveAdmitted){
      const r=run(process.execPath,[cli,"recover","structural"],{env,input:live.stdout});
      assert.equal(r.status,0,r.stderr.toString());reconstructed=r.stdout;
      writeFileSync(join(out,name+".live.recovered"),reconstructed);
    }
    verifyTasks(reconstructed);
    rows.push({name:name+"-live",command,boundary:"independent live managed shell invocation; semantic facts, not same-invocation independent byte oracle",
      structuralAdmitted:liveAdmitted,visibleSha256:sha(live.stdout),visibleTokens:count(live.stdout),
      recoveredTokens:liveAdmitted?count(reconstructed):null,taskWarningsVerified:32});save();
  }
  console.log(JSON.stringify(rows));
}finally{enc.free();rmSync(work,{recursive:true,force:true});}
