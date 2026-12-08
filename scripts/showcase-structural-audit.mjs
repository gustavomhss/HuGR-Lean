import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import { readFileSync,writeFileSync,mkdirSync } from "node:fs";
import { join,resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { corpus,headers } from "./showcase-structural-corpus.mjs";
import { decodeDocker,decodeTurbo } from "./showcase-structural-decoder.mjs";

const [rootArg,consumerArg,depRoot,out] = process.argv.slice(2);
assert.ok(rootArg&&consumerArg&&depRoot&&out);
const root=resolve(rootArg),consumer=resolve(consumerArg);
const source="54681f88d23f7b9041d68251c3075917d15bb2ce";
const archiveSha="5f39ac38ca2a93dade86ac327ae0b540c038b9c27ee7aca18808f7dbb0e3a919";
const sha=x=>createHash("sha256").update(x).digest("hex");
assert.equal(sha(readFileSync(join(consumer,"archive/hugr-lean-0.7.0.tgz"))),archiveSha);
const require=createRequire(join(resolve(depRoot),"package.json"));
const {get_encoding}=require("@dqbd/tiktoken");
const lock=JSON.parse(readFileSync(join(depRoot,"package-lock.json"),"utf8"));
assert.equal(lock.packages["node_modules/@dqbd/tiktoken"].version,"1.0.22");
assert.equal(lock.packages["node_modules/@dqbd/tiktoken"].integrity,"sha512-RYhO8xeHkMNX5Ixqf4M1Ve3siCYJY/dI0yLnlX4M4oIEDOvjMIQ+E+3OUpAaZcWTaMtQJzGcDAghYfllpx3i/w==");
const enc=get_encoding("o200k_base");
const size=s=>enc.encode(s,[],[]).length;
const cli=join(consumer,"node_modules/.bin/hugr-lean");
function filter(command,native,code=0,complete=true){
  const args=["filter","--command",command,"--exit-code",String(code),...(complete?["--complete"]:[])];
  const r=spawnSync(cli,args,{input:native,encoding:"utf8",maxBuffer:8*1024*1024,timeout:30000});
  assert.equal(r.status,0,r.stderr);assert.equal(r.stderr,"");
  return r.stdout;
}
function prefix(values){
  let p=values[0];
  for(const v of values)while(!v.startsWith(p))p=p.slice(0,-1);
  return p;
}
function suffix(values){
  return [...prefix(values.map(v=>[...v].reverse().join("")))].reverse().join("");
}
function options(values){
  if(values.every(v=>v===values[0]))return [{literal:values},{all:values[0]}];
  const result=[];
  const pre=prefix(values),post=suffix(values);
  for(const [p,q] of [["",""],[pre,""],["",post],[pre,post]]){
    if(p.length+q.length>Math.min(...values.map(v=>v.length)))continue;
    const cells=values.map(v=>v.slice(p.length,v.length-q.length));
    result.push({pre:p,post:q,literal:cells});
    const unique=[...new Set(cells)];
    if(unique.length>=2&&unique.length<=26&&unique.length<cells.length)
      result.push({pre:p,post:q,dict:unique,literal:cells.map(v=>String.fromCharCode(97+unique.indexOf(v)))});
  }
  return result;
}
function renderDocker(rows,eol,choices){
  const result=["Docker TSV "+(eol==="\r\n"?"CRLF":"LF")];
  for(const [tag,prop] of [["All rows","all"],["Prefix","pre"],["Suffix","post"]]){
    const v=choices.flatMap((c,i)=>c[prop]!==undefined&&(prop==="all"||c[prop]!=="")?[headers[i]+"="+c[prop]]:[]);
    if(v.length)result.push([tag,...v].join("\t"));
  }
  for(const [i,c] of choices.entries())if(c.dict)result.push(["Map",headers[i],...c.dict.map((v,j)=>String.fromCharCode(97+j)+"="+v)].join("\t"));
  const active=choices.map((c,i)=>c.all===undefined?i:-1).filter(i=>i>=0);
  result.push(["Columns",...active.map(i=>headers[i])].join("\t"));
  for(let i=0;i<rows.length;i++)result.push(active.map(j=>choices[j].literal[i]).join("\t"));
  return result.join("\n")+"\n";
}
function docker(raw,legacy){
  const eol=legacy.includes("\r\n")?"\r\n":"\n";
  assert.ok(legacy.endsWith(eol));
  const [head,...rows]=legacy.slice(0,-eol.length).split(eol).map(row=>row.split("\t"));
  assert.deepEqual(head,headers);assert.ok(rows.every(r=>r.length===7));
  const opts=headers.map((_,i)=>{const values=rows.map(r=>r[i]);return i===0?[{literal:values}]:options(values);});
  // Offline token-oracle upper bound only. All definitions and syntax are
  // charged; the search cannot become production logic without a fixed policy.
  let choices=opts.map(a=>a[0]);
  let best=renderDocker(rows,eol,choices),bestCost=size(best);
  for(let pass=0;pass<3;pass++){
    let changed=false;
    for(let i=0;i<opts.length;i++){
      let picked=choices[i],pickedCost=bestCost,pickedView=best;
      for(const c of opts[i]){
        const trial=[...choices];trial[i]=c;
        const view=renderDocker(rows,eol,trial),cost=size(view);
        if(cost<pickedCost){picked=c;pickedCost=cost;pickedView=view;}
      }
      if(picked!==choices[i]){choices[i]=picked;bestCost=pickedCost;best=pickedView;changed=true;}
    }
    if(!changed)break;
  }
  const proof=decodeDocker(best);
  assert.equal(proof.raw,raw);assert.equal(proof.tsv,legacy);
  assert.throws(()=>decodeDocker(best.replace("Columns\t","Unknown\t")));
  return {view:best,proof:"exact original native bytes and all seven fields",decoderControl:true};
}
function repeats(s,frag){return s.split(frag).length-1;}
function turbo(legacy){
  assert.ok(!/@[1-9][0-9]*;/.test(legacy),"reference collision");
  const patterns=new Set();
  for(const line of legacy.split("\n")){
    if(line.trim().length>=10&&line.length<=512)patterns.add(line);
  }
  for(const m of legacy.matchAll(/@?[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+:(?:build|lint|codegen)/g))patterns.add(m[0]);
  for(const m of legacy.matchAll(/@[A-Za-z0-9_.-]+\//g))patterns.add(m[0]);
  for(const value of ["cache miss, executing ","cache hit, replaying logs ","/repo/packages/","/project/packages/","generated.ts:42","ℹ [ESM] ","✔ Build complete in ","::group::","::endgroup::","no-unused-vars"])patterns.add(value);
  const candidates=[...patterns].filter(p=>p.length>=5&&repeats(legacy,p)>=2)
    .sort((a,b)=>(repeats(legacy,b)-1)*b.length-(repeats(legacy,a)-1)*a.length||a.localeCompare(b)).slice(0,96);
  const render=(body,defs)=>"Turbo refs (replace @n; with the listed exact strings)\n"+
    defs.map(([ref,value])=>ref+"="+JSON.stringify(value)).join("\n")+"\n---\n"+body;
  let body=legacy,defs=[],best=legacy,bestCost=size(legacy);
  // Substitutions apply only to literal body segments, never to definitions or
  // to a previously inserted reference. Long repeats cannot hide distinct text.
  const substitute=(input,fragment,ref)=>input.split(/(@[1-9][0-9]*;)/g)
    .map(s=>/^@[1-9][0-9]*;$/.test(s)?s:s.split(fragment).join(ref)).join("");
  for(let step=0;step<24;step++){
    let pick;
    const ref="@"+(defs.length+1)+";";
    for(const fragment of candidates){
      if(defs.some(([,s])=>s===fragment))continue;
      const trialBody=substitute(body,fragment,ref);
      if(trialBody===body||repeats(trialBody,ref)<2)continue;
      const trialDefs=[...defs,[ref,fragment]],view=render(trialBody,trialDefs),cost=size(view);
      if(cost<bestCost&&(!pick||cost<pick.cost))pick={fragment,body:trialBody,defs:trialDefs,view,cost};
    }
    if(!pick)break;
    ({body,defs,view:best,cost:bestCost}=pick);
  }
  if(defs.length){
    assert.equal(decodeTurbo(best),legacy);
    assert.throws(()=>decodeTurbo(best.replace("@1;=","@999;=")));
  } else assert.equal(best,legacy);
  return {view:best,proof:"exact prior admitted Turbo view; no additional omissions; not native-byte recovery",decoderControl:defs.length>0};
}
function metrics(item,legacy,proposal,proof){
  const n=size(item.native),l=size(legacy),p=size(proposal);
  const pct=100*(1-p/n);
  return {name:item.name,family:item.family,kind:item.kind,nativeTokens:n,legacyTokens:l,structuralTokens:p,
    legacyReductionPct:100*(1-l/n),structuralReductionPct:pct,
    incrementalReductionPct:100*(1-p/l),floor40Passed:pct>=40,target70Reached:pct>=70,
    nativeBytes:Buffer.byteLength(item.native),legacyBytes:Buffer.byteLength(legacy),structuralBytes:Buffer.byteLength(proposal),
    nativeSha256:sha(item.native),legacySha256:sha(legacy),structuralSha256:sha(proposal),proof};
}
mkdirSync(out,{recursive:false});
const reports=[];
try {
  const frozen=corpus(root);
  assert.equal(frozen.length,14);
  // 47970317843 exposed our invalid synthetic duration "1 hour ago".
  // Preserve every original input; append only the explicitly declared valid
  // counterpart. Original mismatched cases must remain byte-exact refusals.
  const invalidNames=new Set(["docker-controlled-mixed-8","docker-controlled-mixed-12-crlf"]);
  const amended=[];
  for(const item of frozen.filter(x=>invalidNames.has(x.name))){
    const eol=item.native.includes("\r\n")?"\r\n":"\n";
    const rows=item.expected.slice(0,-eol.length).split(eol).map(line=>line.split("\t"));
    assert.deepEqual(rows[0],headers);
    assert.ok(rows.slice(1).some(row=>row[3]==="1 hour ago"));
    for(const row of rows.slice(1))if(row[3]==="1 hour ago")row[3]="About an hour ago";
    const widths=headers.map((_,i)=>Math.max(10,...rows.map(row=>row[i].length+3)));
    const native=rows.map(row=>row.map((v,i)=>i===6?v:v.padEnd(widths[i])).join("")).join(eol)+eol;
    amended.push({...item,name:item.name+"-valid-duration",kind:"controlled-amended",native,
      expected:rows.map(row=>row.join("\t")).join(eol)+eol});
  }
  assert.equal(amended.length,2);
  const all=[...frozen,...amended];
  assert.equal(all.length,16);
  for(const item of all){
    const legacy=filter(item.command,item.native);
    assert.equal(filter(item.command,item.native,1),item.native,"failed producer passthrough");
    assert.equal(filter(item.command,item.native,0,false),item.native,"unknown completeness passthrough");
    if(invalidNames.has(item.name)){
      assert.equal(legacy,item.native,item.name+" invalid synthetic duration must decline");
      reports.push({...metrics(item,legacy,legacy,"original frozen invalid duration; exact native refusal"),admissionControl:true});
      writeFileSync(join(out,item.name+".native.txt"),item.native);
      continue;
    }
    if(item.expected!==undefined)assert.equal(legacy,item.expected,item.name+" baseline");
    if(legacy===item.native){
      reports.push(metrics(item,legacy,legacy,"baseline declined; exact native passthrough, not compression acceptance"));
      writeFileSync(join(out,item.name+".native.txt"),item.native);
      continue;
    }
    const result=item.family==="docker"?docker(item.native,legacy):turbo(legacy);
    const selected=size(result.view)<size(legacy)?result.view:legacy;
    const proof=selected===legacy?"prior admitted view retained; structural prototype not beneficial":result.proof;
    reports.push({...metrics(item,legacy,selected,proof),structuralViewUsed:selected!==legacy,decoderControl:result.decoderControl});
    // Keep the entire output, including definition costs; no model requests.
    // All inputs in this corpus are public retained fixtures or synthetic.
    writeFileSync(join(out,item.name+".native.txt"),item.native);
    writeFileSync(join(out,item.name+".legacy.txt"),legacy);
    writeFileSync(join(out,item.name+".structural.txt"),selected);
  }
  const summary={schema:"hugr-lean/structural-compression-research/1",candidate:source,archiveSha256:archiveSha,
    corpus:"14 frozen inputs plus 2 explicit duration amendments; original invalid controls retained; no hidden exclusions",tokenizer:"o200k_base",
    selection:"offline token-oracle upper bound, not production policy",metric:"full tool-output tokens including all definitions",
    floor:40,target:[70,90],results:reports,performancePass:reports.filter(r=>!r.admissionControl).every(r=>r.floor40Passed),modelRequests:0,productionActivation:false};
  writeFileSync(join(out,"receipt.json"),JSON.stringify(summary,null,2)+"\n");
  console.log(JSON.stringify(summary));
} finally {enc.free();}
