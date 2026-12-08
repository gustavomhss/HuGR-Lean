import assert from "node:assert/strict";
import {readFileSync,writeFileSync,mkdirSync} from "node:fs";
import {createHash} from "node:crypto";
import {createRequire} from "node:module";
import {join,resolve} from "node:path";
import {decodeVectorView} from "./showcase-vector-decoder.mjs";
import {decodeCompactDocker} from "./showcase-compact-docker-decoder.mjs";
const [input,depRoot,out]=process.argv.slice(2);
assert.ok(input&&depRoot&&out);
const sha=x=>createHash("sha256").update(x).digest("hex");
const require=createRequire(join(resolve(depRoot),"package.json"));
const {get_encoding}=require("@dqbd/tiktoken");
const lock=JSON.parse(readFileSync(join(depRoot,"package-lock.json"),"utf8"));
assert.equal(lock.packages["node_modules/@dqbd/tiktoken"].version,"1.0.22");
assert.equal(lock.packages["node_modules/@dqbd/tiktoken"].integrity,"sha512-RYhO8xeHkMNX5Ixqf4M1Ve3siCYJY/dI0yLnlX4M4oIEDOvjMIQ+E+3OUpAaZcWTaMtQJzGcDAghYfllpx3i/w==");
const enc=get_encoding("o200k_base"),size=s=>enc.encode(s,[],[]).length;
const headers=["CONTAINER ID","IMAGE","COMMAND","CREATED","STATUS","PORTS","NAMES"],fields=["ID",...headers.slice(1)];
const guide="ID=CONTAINER ID; i=row index from 0; {sN}=Data column N; {a*i+b%M:W}=affine, then optional modulo, then zero-pad; @start/step or @list selects rows.";
const prefix=vs=>{let p=vs[0];for(const v of vs)while(!v.startsWith(p))p=p.slice(0,-1);return p;};
const suffix=vs=>[...prefix(vs.map(v=>[...v].reverse().join("")))].reverse().join("");
function formula(vs,ids){
  if(!vs.every(v=>/^[0-9]{1,12}$/.test(v)&&Number(v)<=1e12))return;
  const nums=vs.map(Number),opts=[];
  const add=(a,b,mod,w)=>{
    if(!Number.isSafeInteger(a)||!Number.isSafeInteger(b))return;
    if(!ids.every((i,k)=>{const x=a*i+b;return Number.isSafeInteger(x)&&x>=0&&String(mod?x%mod:x).padStart(w,"0")===vs[k];}))return;
    opts.push((a===1?"":a+"*")+"i"+(b?b>0?"+"+b:String(b):"")+(mod?"%"+mod:"")+(w?":"+w:""));
  };
  for(const w of new Set([0,vs[0].length])){
    const a=vs.length===1?0:(nums.at(-1)-nums[0])/(ids.at(-1)-ids[0]);
    add(a,nums[0]-a*ids[0],0,w);
    for(let mod=2;mod<=64;mod++)for(const b of [0,(nums[0]-ids[0]%mod+mod)%mod])add(1,b,mod,w);
  }
  return opts.sort((a,b)=>size("{"+a+"}")-size("{"+b+"}")||a.length-b.length)[0];
}
function slot(vs,ids,n){
  const values=Array(n).fill("");
  ids.forEach((i,k)=>{values[i]=vs[k];});
  return {values};
}
function part(vs,ids,n){
  if(vs.every(v=>v===vs[0]))return vs[0];
  const f=formula(vs,ids);
  return f?{expr:f}:slot(vs,ids,n);
}
function selector(ids,n){
  if(ids.length===n)return "";
  const step=ids.length>1?ids[1]-ids[0]:n;
  const all=Array.from({length:n},(_,i)=>i).filter(i=>i>=ids[0]&&(i-ids[0])%step===0);
  const seq=all.length===ids.length&&all.every((i,k)=>i===ids[k])?ids[0]+"/"+step:null;
  const list=ids.join(",");
  return "@"+(seq&&size(seq)<size(list)?seq:list);
}
function render(models,n,eol){
  const lines=["Docker "+n+" rows "+eol,guide],slots=[],keys=new Map();
  function atom(p){
    if(typeof p==="string")return p;
    if(p.expr)return "{"+p.expr+"}";
    const key=JSON.stringify(p.values);
    if(!keys.has(key)){slots.push(p.values);keys.set(key,slots.length);}
    return "{s"+keys.get(key)+"}";
  }
  for(const {field,groups} of models)
    for(const {ids,parts} of groups)lines.push(field+selector(ids,n)+"="+parts.map(atom).join(""));
  lines.push(["Data",...slots.map((_,i)=>"s"+(i+1))].join("\t"));
  if(slots.length)for(let i=0;i<n;i++)lines.push(slots.map(s=>s[i]).join("\t"));
  return lines.join("\n")+"\n";
}
function patterns(vs,ids,n){
  if(vs.every(v=>v===vs[0]))return [[vs[0]]];
  const out=[[slot(vs,ids,n)],[part(vs,ids,n)]];
  const p=prefix(vs),q=suffix(vs);
  for(const [a,b] of [[p,""],["",q],[p,q]]){
    if(!a&&!b||a.length+b.length>Math.min(...vs.map(v=>v.length)))continue;
    const inner=vs.map(v=>v.slice(a.length,v.length-b.length));
    out.push([a,part(inner,ids,n),b].filter(x=>x!==""));
  }
  const splits=vs.map(v=>v.split(/([0-9]+)/));
  if(splits.every(r=>r.length===splits[0].length&&r.every((x,i)=>i%2===1||x===splits[0][i]))){
    const p=splits[0].map((_,i)=>part(splits.map(r=>r[i]),ids,n)).filter(x=>x!=="");
    if(p.length)out.push(p);
  }
  return out;
}
function options(field,vs,n,eol){
  const all=vs.map((_,i)=>i);
  const models=patterns(vs,all,n).map(parts=>({field,groups:[{ids:all,parts}]}));
  for(const keyOf of [v=>v,v=>JSON.stringify(v.split(/([0-9]+)/).filter((_,i)=>i%2===0))]){
    const groups=new Map();
    vs.forEach((v,i)=>{const k=keyOf(v);if(!groups.has(k))groups.set(k,[]);groups.get(k).push(i);});
    if(groups.size<2||groups.size>8||groups.size>=vs.length)continue;
    const choices=[];
    for(const ids of groups.values()){
      const ps=patterns(ids.map(i=>vs[i]),ids,n);
      const best=ps.reduce((a,b)=>size(render([{field,groups:[{ids,parts:b}]}],n,eol))<
        size(render([{field,groups:[{ids,parts:a}]}],n,eol))?b:a);
      choices.push({ids,parts:best});
    }
    models.push({field,groups:choices});
  }
  return models;
}
function propose(raw,tsv){
  const ending=tsv.includes("\r\n")?"\r\n":"\n",eol=ending==="\r\n"?"CRLF":"LF";
  const [head,...rows]=tsv.slice(0,-ending.length).split(ending).map(r=>r.split("\t"));
  assert.deepEqual(head,headers);
  if(rows.some(r=>r.some(v=>/[{}]/.test(v))))return;
  const opts=fields.map((f,i)=>options(f,rows.map(r=>r[i]),rows.length,eol));
  let models=opts.map(x=>x[0]),view=render(models,rows.length,eol),best=size(view);
  for(let pass=0;pass<3;pass++){
    let changed=false;
    for(let i=0;i<opts.length;i++){
      let winner=models[i],nextView=view,nextCost=best;
      for(const m of opts[i]){
        const next=[...models];next[i]=m;
        const v=render(next,rows.length,eol),c=size(v);
        if(c<nextCost){winner=m;nextView=v;nextCost=c;}
      }
      if(winner!==models[i]){models[i]=winner;view=nextView;best=nextCost;changed=true;}
    }
    if(!changed)break;
  }
  const decoded=decodeCompactDocker(view);
  assert.equal(decoded.raw,raw);assert.equal(decoded.tsv,tsv);
  assert.throws(()=>decodeCompactDocker(view.replace(/\nID(?=[=@])/,"\nUNKNOWN")));
  return view;
}
function main(){
  const prior=JSON.parse(readFileSync(join(input,"receipt.json"),"utf8"));
  assert.equal(prior.schema,"hugr-lean/vector-compression-research/2");
  assert.equal(prior.baselineArtifact,16127653710);assert.equal(prior.cases.length,16);
  assert.equal(prior.candidate,"54681f88d23f7b9041d68251c3075917d15bb2ce");
  const reports=[];
  mkdirSync(out,{recursive:false});
  for(const row of prior.cases){
    assert.match(row.name,/^[a-z0-9-]+$/);
    const raw=readFileSync(join(input,row.name+".native.txt"),"utf8");
    assert.equal(size(raw),row.nativeTokens);
    if(row.admissionControl){reports.push(row);continue;}
    assert.equal(sha(raw),row.nativeSha256);
    const selected=readFileSync(join(input,row.name+".selected.txt"),"utf8");
    assert.equal(sha(selected),row.selectedSha256);assert.equal(size(selected),row.selectedTokens);
    let proposal;
    if(row.family==="docker"){
      const vector=readFileSync(join(input,row.name+".vector.txt"),"utf8");
      assert.equal(sha(vector),row.proposalSha256);
      const decoded=decodeVectorView(vector);
      assert.equal(decoded.raw,raw);
      proposal=propose(raw,decoded.tsv);
    }
    const tokens=proposal===undefined?null:size(proposal);
    const used=tokens!==null&&tokens<row.selectedTokens;
    const next=used?proposal:selected;
    const nextTokens=size(next),reduction=100*(1-nextTokens/row.nativeTokens);
    assert.ok(nextTokens<=row.selectedTokens);
    reports.push({...row,previousTokens:row.selectedTokens,compactTemplateTokens:tokens,
      selectedTokens:nextTokens,reductionPct:reduction,floor40Passed:reduction>=40,target70Reached:reduction>=70,
      selected:used?"compact-row-native-exact":row.selected,selectedSha256:sha(next),
      compactTemplateProof:proposal===undefined?"not applicable":"independent exact native reconstruction",
      compactTemplateSha256:proposal===undefined?null:sha(proposal)});
    writeFileSync(join(out,row.name+".selected.txt"),next);
    if(proposal!==undefined)writeFileSync(join(out,row.name+".compact.txt"),proposal);
  }
  const eligible=reports.filter(r=>!r.admissionControl);
  const summary={schema:"hugr-lean/compact-row-compression-research/3",previousArtifact:16127479257,
    candidate:prior.candidate,archiveSha256:prior.archiveSha256,tokenizer:prior.tokenizer,
    metric:"full tool-output tokens including instructions, exact byte reconstruction",
    selection:"offline oracle only",floor:40,target:[70,90],cases:reports,eligible:eligible.length,
    floorPass:eligible.filter(r=>r.floor40Passed).length,targetPass:eligible.filter(r=>r.target70Reached).length,
    performancePass:eligible.every(r=>r.floor40Passed),productionActivation:false,modelRequests:0};
  writeFileSync(join(out,"receipt.json"),JSON.stringify(summary,null,2)+"\n");console.log(JSON.stringify(summary));
}
try{main();}finally{enc.free();}
