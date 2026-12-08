// Research only: run against the exact previous 16-case receipt and byte artifacts.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import { readFileSync,writeFileSync,mkdirSync } from "node:fs";
import { join,resolve } from "node:path";
import { decodeVectorView } from "./showcase-vector-decoder.mjs";
import { decodeDocker,decodeTurbo } from "./showcase-structural-decoder.mjs";

const [input,depRoot,out]=process.argv.slice(2);
assert.ok(input&&depRoot&&out);
const sha=x=>createHash("sha256").update(x).digest("hex");
const require=createRequire(join(resolve(depRoot),"package.json"));
const {get_encoding}=require("@dqbd/tiktoken");
const lock=JSON.parse(readFileSync(join(depRoot,"package-lock.json"),"utf8"));
assert.equal(lock.packages["node_modules/@dqbd/tiktoken"].version,"1.0.22");
assert.equal(lock.packages["node_modules/@dqbd/tiktoken"].integrity,"sha512-RYhO8xeHkMNX5Ixqf4M1Ve3siCYJY/dI0yLnlX4M4oIEDOvjMIQ+E+3OUpAaZcWTaMtQJzGcDAghYfllpx3i/w==");
const enc=get_encoding("o200k_base");
const size=s=>enc.encode(s,[],[]).length;
const cost=x=>size(JSON.stringify(x));
const columns=["CONTAINER ID","IMAGE","COMMAND","CREATED","STATUS","PORTS","NAMES"];
const guide='Row i: join parts; strings literal; ["v",...] values (numbers decimal); ["r",start,step,width?] decimal range; ["c",...] cycle; {"g":[[count,indices,pattern],...]} groups (0-based indices); ["@",id] vector alias.';
const read=(name)=>readFileSync(join(input,name),"utf8");
const receipt=JSON.parse(read("receipt.json"));
assert.equal(receipt.schema,"hugr-lean/structural-compression-research/1");
assert.equal(receipt.candidate,"54681f88d23f7b9041d68251c3075917d15bb2ce");
assert.equal(receipt.archiveSha256,"5f39ac38ca2a93dade86ac327ae0b540c038b9c27ee7aca18808f7dbb0e3a919");
assert.equal(receipt.results.length,16);
assert.equal(new Set(receipt.results.map(x=>x.name)).size,16);
assert.equal(receipt.performancePass,false);
function scalar(s){const n=Number(s);return Number.isSafeInteger(n)&&Math.abs(n)<=1e12&&String(n)===s?n:s;}
function pick(options){return options.reduce((a,b)=>cost(b)<cost(a)?b:a);}
function vector(values){
  const opts=[["v",...values.map(scalar)]];
  for(let p=1;p<Math.min(values.length,32);p++){
    if(values.every((v,i)=>v===values[i%p])){
      opts.push(["c",...values.slice(0,p).map(scalar)]);break;
    }
  }
  if(values.every(v=>/^[0-9]{1,16}$/.test(v)&&Number.isSafeInteger(Number(v))&&Number(v)<=1e12)){
    const start=Number(values[0]),step=values.length===1?0:Number(values[1])-start;
    for(const width of new Set([0,values[0].length])){
      if(values.every((s,i)=>s===String(start+i*step).padStart(width,"0")))
        opts.push(width?["r",start,step,width]:["r",start,step]);
    }
  }
  return pick(opts);
}
function prefix(values){
  let p=values[0];
  for(const v of values)while(!v.startsWith(p))p=p.slice(0,-1);
  return p;
}
function suffix(values){
  return [...prefix(values.map(v=>[...v].reverse().join("")))].reverse().join("");
}
const part=values=>values.every(v=>v===values[0])?values[0]:vector(values);
function shape(s){return JSON.stringify(s.split(/([0-9]+)/).filter((_,i)=>i%2===0));}
function pattern(values,allowGroups=true){
  if(values.every(v=>v===values[0]))return values[0];
  const opts=[[vector(values)]];
  const p=prefix(values),q=suffix(values);
  for(const [a,b] of [[p,""],["",q],[p,q]]){
    if(!a&&!b||a.length+b.length>Math.min(...values.map(s=>s.length)))continue;
    const inner=values.map(s=>s.slice(a.length,s.length-b.length));
    opts.push([...(a?[a]:[]),part(inner),...(b?[b]:[])]);
  }
  const splits=values.map(v=>v.split(/([0-9]+)/));
  if(splits.every(row=>row.length===splits[0].length&&row.every((x,i)=>i%2===1||x===splits[0][i]))){
    const parts=[];
    for(let i=0;i<splits[0].length;i++){
      const value=part(splits.map(row=>row[i]));
      if(value==="")continue;
      if(typeof value==="string"&&typeof parts.at(-1)==="string")parts[parts.length-1]+=value;
      else parts.push(value);
    }
    if(parts.length)opts.push(parts);
  }
  if(allowGroups){
    const groups=new Map();
    values.forEach((v,i)=>{const key=shape(v);if(!groups.has(key))groups.set(key,[]);groups.get(key).push(i);});
    if(groups.size>=2&&groups.size<=8&&groups.size<values.length){
      opts.push({g:[...groups.values()].map(ids=>[ids.length,vector(ids.map(String)),pattern(ids.map(i=>values[i]),false)])});
    }
  }
  return pick(opts);
}
function render(config,defs){
  const lines=[config.kind==="docker"?"Docker "+config.n+" rows "+config.eol:"Turbo "+config.n+" blocks",guide];
  for(const [id,v] of defs.entries())lines.push("@"+(id+1)+"="+JSON.stringify(v));
  if(config.kind==="docker")config.fields.forEach((p,i)=>lines.push(columns[i]+"="+JSON.stringify(p)));
  else{
    lines.push("Prefix="+JSON.stringify(config.prefix));
    for(const p of config.parts)lines.push("Part="+JSON.stringify(p));
    lines.push("Suffix="+JSON.stringify(config.suffix));
  }
  return lines.join("\n")+"\n";
}
function mapVectors(config,fn){
  function mapPattern(p){
    if(typeof p==="string")return p;
    if(Array.isArray(p))return p.map(v=>typeof v==="string"?v:fn(v));
    return {g:p.g.map(([n,idx,body])=>[n,fn(idx),mapPattern(body)])};
  }
  return config.kind==="docker"?{...config,fields:config.fields.map(mapPattern)}:
    {...config,parts:config.parts.map(mapPattern)};
}
function share(config){
  let defs=[],view=render(config,defs),best=size(view);
  for(let step=0;step<32;step++){
    const counts=new Map();
    mapVectors(config,v=>{if(v[0]!=="@"){const key=JSON.stringify(v);counts.set(key,(counts.get(key)??0)+1);}return v;});
    let winner;
    for(const [key,n] of counts){
      if(n<2||defs.some(v=>JSON.stringify(v)===key))continue;
      const nextDefs=[...defs,JSON.parse(key)];
      const trial=mapVectors(config,v=>JSON.stringify(v)===key?["@",nextDefs.length]:v);
      const next=render(trial,nextDefs),tokens=size(next);
      if(tokens<best&&(!winner||tokens<winner.tokens))winner={config:trial,defs:nextDefs,view:next,tokens};
    }
    if(!winner)break;
    ({config,defs,view,tokens:best}=winner);
  }
  return view;
}
function docker(raw,legacy){
  const ending=legacy.includes("\r\n")?"\r\n":"\n";
  assert.ok(legacy.endsWith(ending));
  const [head,...rows]=legacy.slice(0,-ending.length).split(ending).map(x=>x.split("\t"));
  assert.deepEqual(head,columns);assert.ok(rows.length>0&&rows.every(r=>r.length===7));
  const view=share({kind:"docker",n:rows.length,eol:ending==="\r\n"?"CRLF":"LF",
    fields:columns.map((_,i)=>pattern(rows.map(r=>r[i])))});
  const decoded=decodeVectorView(view);
  assert.equal(decoded.kind,"docker");assert.equal(decoded.raw,raw);assert.equal(decoded.tsv,legacy);
  assert.throws(()=>decodeVectorView(view.replace("\nCONTAINER ID=","\nMISSING ID=")));
  return view;
}
function turbo(raw){
  const lines=raw.match(/[^\n]*\n|[^\n]+$/g)??[];
  assert.equal(lines.join(""),raw);
  const start=lines.findIndex(line=>/^::group::[^\r\n]+\r?\n$/.test(line));
  if(start<0)return;
  const blocks=[];
  let i=start;
  while(i<lines.length&&/^::group::[^\r\n]+\r?\n$/.test(lines[i])){
    const begin=i++;
    while(i<lines.length&&!/^::endgroup::\r?\n$/.test(lines[i])){
      if(/^::group::/.test(lines[i]))return;
      i++;
    }
    if(i>=lines.length)return;
    blocks.push(lines.slice(begin,++i));
  }
  if(blocks.length<2||blocks.length>256||blocks.some(b=>b.length!==blocks[0].length)||blocks[0].length>1024)return;
  if(lines.slice(i).some(l=>/^::(?:group|endgroup)::/.test(l)))return;
  const parts=[];
  for(let k=0;k<blocks[0].length;k++){
    const p=pattern(blocks.map(b=>b[k]));
    if(typeof p==="string"&&typeof parts.at(-1)==="string")parts[parts.length-1]+=p;
    else parts.push(p);
  }
  const view=share({kind:"turbo",n:blocks.length,prefix:lines.slice(0,start).join(""),suffix:lines.slice(i).join(""),parts});
  const decoded=decodeVectorView(view);
  assert.equal(decoded.kind,"turbo");assert.equal(decoded.raw,raw);
  assert.throws(()=>decodeVectorView(view.replace("\nPrefix=","\nUnexpected=")));
  return view;
}
function expectHash(value,expected){assert.equal(sha(value),expected);}
function run(){
  mkdirSync(out,{recursive:false});
  const reports=[];
  for(const old of receipt.results){
    assert.match(old.name,/^[a-z0-9-]+$/);
    const raw=read(old.name+".native.txt");
    expectHash(raw,old.nativeSha256);assert.equal(size(raw),old.nativeTokens);
    if(old.admissionControl){
      assert.equal(old.structuralSha256,old.nativeSha256);
      reports.push({name:old.name,family:old.family,kind:old.kind,nativeTokens:old.nativeTokens,priorTokens:old.structuralTokens,selectedTokens:old.structuralTokens,reductionPct:0,admissionControl:true,selected:"native refusal unchanged"});
      writeFileSync(join(out,old.name+".native.txt"),raw);
      continue;
    }
    const legacy=read(old.name+".legacy.txt"),prior=read(old.name+".structural.txt");
    expectHash(legacy,old.legacySha256);expectHash(prior,old.structuralSha256);
    assert.equal(size(legacy),old.legacyTokens);assert.equal(size(prior),old.structuralTokens);
    if(old.structuralViewUsed&&old.family==="docker")assert.equal(decodeDocker(prior).raw,raw);
    if(old.structuralViewUsed&&old.family==="turbo")assert.equal(decodeTurbo(prior),legacy);
    const proposal=old.family==="docker"?docker(raw,legacy):turbo(raw);
    const proposalTokens=proposal===undefined?null:size(proposal);
    const used=proposalTokens!==null&&proposalTokens<old.structuralTokens;
    const selected=used?proposal:prior;
    const selectedTokens=size(selected);
    assert.ok(selectedTokens<=old.structuralTokens,"regression");
    const reductionPct=100*(1-selectedTokens/old.nativeTokens);
    reports.push({name:old.name,family:old.family,kind:old.kind,nativeTokens:old.nativeTokens,
      legacyTokens:old.legacyTokens,priorTokens:old.structuralTokens,proposalTokens,selectedTokens,
      priorReductionPct:old.structuralReductionPct,reductionPct,incrementalReductionPct:100*(1-selectedTokens/old.structuralTokens),
      floor40Passed:reductionPct>=40,target70Reached:reductionPct>=70,
      selected:used?"vector-native-exact":old.structuralViewUsed?"prior-structural":"prior-legacy",
      proposalProof:proposal===undefined?"not applicable":"independent decoder recovers all original native bytes",
      proposalSha256:proposal===undefined?null:sha(proposal),selectedSha256:sha(selected),nativeSha256:sha(raw)});
    writeFileSync(join(out,old.name+".native.txt"),raw);
    writeFileSync(join(out,old.name+".selected.txt"),selected);
    if(proposal!==undefined)writeFileSync(join(out,old.name+".vector.txt"),proposal);
  }
  const eligible=reports.filter(r=>!r.admissionControl);
  const summary={schema:"hugr-lean/vector-compression-research/2",baselineArtifact:16127653710,
    candidate:receipt.candidate,archiveSha256:receipt.archiveSha256,tokenizer:receipt.tokenizer,
    metric:"full model-visible tool-output tokens including all templates and instructions",
    selection:"offline token-oracle research; no runtime or model-utility claim",floor:40,target:[70,90],
    cases:reports,eligible:eligible.length,floorPass:eligible.filter(r=>r.floor40Passed).length,
    targetPass:eligible.filter(r=>r.target70Reached).length,performancePass:eligible.every(r=>r.floor40Passed),
    productionActivation:false,modelRequests:0};
  writeFileSync(join(out,"receipt.json"),JSON.stringify(summary,null,2)+"\n");
  console.log(JSON.stringify(summary));
}
try{run();}finally{enc.free();}
