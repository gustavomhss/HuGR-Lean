// Research-only alternate Docker representation. No change to installed routes.
// The independent v1 inverse must reconstruct every original byte. Full proposed
// document framing (including recovery instruction and digest) is counted.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { dockerPsProfile } from "../dist/profiles/docker-ps.js";
import { renderReduction } from "../dist/core/structured-render.js";
import { encodeStructuralDocker } from "../dist/profiles/structural/docker-encode.js";
import { decodeStructuralDocker } from "../dist/profiles/structural/docker-decode.js";
import { selectStructuralDocument } from "../dist/profiles/structural/document.js";
const [root, out] = process.argv.slice(2);
assert.ok(root && out);
const require = createRequire(import.meta.url);
const enc = require("../dist/cli/structural-tokenizer-assets/tokenizer.cjs").open();
const count = s => enc.encode(s, [], []).length;
const hash = s => createHash("sha256").update(s).digest("base64url");
const oldGuide = "ID=CONTAINER ID; i=row index from 0; {sN}=Data column N; {a*i+b%M:W}=affine, then optional modulo, then zero-pad; @start/step or @list selects rows.";
const recover = "Recover: hugr-lean recover structural < view.txt";
function indices(s, n) {
  if (!s) return Array.from({length:n}, (_,i)=>i);
  if (s.includes("/")) {
    const [a,b]=s.split("/").map(Number);
    return Array.from({length:n}, (_,i)=>i).filter(i=>i>=a && (i-a)%b===0);
  }
  if (s.includes("-")) {
    const [a,b]=s.split("-").map(Number);
    return Array.from({length:b-a+1},(_,i)=>a+i);
  }
  return s.split(",").map(Number);
}
function parseLine(line) {
  const m=/^([A-Z]+)(?:@([^=]+))?=(.*)$/.exec(line);
  assert.ok(m);
  return {field:m[1], selector:m[2]??"", template:m[3]};
}
function compactSelector(s,n) {
  if (!s) return "";
  const ix=indices(s,n);
  if(ix.length>1 && ix.every((x,i)=>x===ix[0]+i)) return ix[0]+"-"+ix.at(-1);
  return s;
}
function guide(lines) {
  const text=lines.map(x=>x.template).join("\n");
  const terms=["ID=CONTAINER ID"];
  if(lines.some(x=>x.selector)) terms.push("@a-b=inclusive rows; @a/b=start/step");
  if(/\{s\d+\}/.test(text)) terms.push("{sN}=Data col N");
  if(/\{[^}]*i[^}]*\}/.test(text)) {
    terms.push("i=0-based row; affine"+(text.includes("%")?" then modulo":"")+
      (/\{[^}]*:\d+\}/.test(text)?" then :width zero-pad":""));
  } else if(lines.some(x=>x.selector)) terms.push("rows 0-based");
  return terms.join("; ")+".";
}
function stateFromBare(bare) {
  const lines=bare.slice(0,-1).split("\n");
  const m=/^Docker (\d+) rows (LF|CRLF)$/.exec(lines.shift());
  assert.ok(m); assert.equal(lines.shift(),oldGuide);
  const at=lines.findIndex(x=>x==="Data"||x.startsWith("Data\t"));
  assert.ok(at>=0);
  return {n:Number(m[1]),eol:m[2],lines:lines.slice(0,at).map(parseLine),
    data:lines.slice(at+1).map(x=>x.split("\t"))};
}
function render(s, raw) {
  const used=[...new Set(s.lines.flatMap(l=>[...l.template.matchAll(/\{s(\d+)\}/g)].map(m=>Number(m[1])-1)))].sort((a,b)=>a-b);
  const lines=s.lines.map(l=>({...l,selector:compactSelector(l.selector,s.n),
    template:l.template.replace(/\{s(\d+)\}/g,(_,x)=>"{s"+(used.indexOf(Number(x)-1)+1)+"}")}));
  const data=used.length?s.data.map(r=>used.map(i=>r[i]).join("\t")):[];
  return ["Docker v2 "+s.n+" "+s.eol+" sha256="+hash(raw),recover,guide(lines),
    ...lines.map(l=>l.field+(l.selector?"@"+l.selector:"")+"="+l.template),
    ["Data",...used.map((_,i)=>"s"+(i+1))].join("\t"),...data].join("\n")+"\n";
}
function inverse(document) {
  assert.ok(document.endsWith("\n")&&Buffer.byteLength(document)<=131072);
  const lines=document.slice(0,-1).split("\n");
  const h=/^Docker v2 ([1-9]\d*) (LF|CRLF) sha256=([A-Za-z0-9_-]{43})$/.exec(lines.shift());
  assert.ok(h); const n=Number(h[1]); assert.ok(n<=256);
  assert.equal(lines.shift(),recover); const g=lines.shift();
  const at=lines.findIndex(x=>x==="Data"||x.startsWith("Data\t"));
  assert.ok(at>=0);
  const assignments=lines.slice(0,at).map(parseLine);
  assert.equal(g,guide(assignments));
  const old=assignments.map(l=>{
    const s=l.selector;
    let sel=s;
    if(s.includes("-")){
      assert.match(s,/^\d+-\d+$/);
      const [a,b]=s.split("-").map(Number);
      assert.ok(a<=b&&b<n);
      sel=Array.from({length:b-a+1},(_,i)=>a+i).join(",");
    }
    return l.field+(sel?"@"+sel:"")+"="+l.template;
  });
  const decoded=decodeStructuralDocker(["Docker "+n+" rows "+h[2],oldGuide,...old,...lines.slice(at)].join("\n")+"\n");
  assert.equal(hash(decoded.raw),h[3]); return decoded;
}
function formulas(vs,ix) {
  if(!vs.every(v=>/^\d{1,12}$/.test(v))) return [];
  const nums=vs.map(Number), result=new Set();
  for(const w of new Set([0,vs[0].length])){
    if(w&&vs.some(v=>v.length!==w))continue;
    const add=(a,b,m)=>{
      if(!Number.isSafeInteger(a)||!Number.isSafeInteger(b))return;
      if(!ix.every((x,k)=>{const y=a*x+b;return Number.isSafeInteger(y)&&y>=0&&String(m?y%m:y).padStart(w,"0")===vs[k]}))return;
      result.add("{"+(a===1?"":a+"*")+"i"+(b?b>0?"+"+b:String(b):"")+(m?"%"+m:"")+(w?":"+w:"")+"}");
    };
    if(ix.length>1){const a=(nums.at(-1)-nums[0])/(ix.at(-1)-ix[0]);add(a,nums[0]-a*ix[0],0);}
    for(const a of [-2,-1,1,2])for(let m=2;m<=64;m++){
      let b=nums[0]-a*ix[0]; const min=Math.min(...ix.map(i=>a*i+b));
      if(min<0)b+=Math.ceil(-min/m)*m;
      add(a,b,m);
    }
  }
  return [...result].sort((a,b)=>count(a)-count(b)||a.length-b.length).slice(0,4);
}
function improve(bare,raw,tsv) {
  let s=stateFromBare(bare);
  let best=render(s,raw), bestCost=count(best);
  assert.equal(inverse(best).raw,raw);
  const compactOnlyTokens=bestCost;
  for(let pass=0;pass<3;pass++){
    let changed=false;
    for(let i=0;i<s.lines.length;i++){
      const l=s.lines[i],ix=indices(l.selector,s.n);
      for(const ref of new Set([...l.template.matchAll(/\{s(\d+)\}/g)].map(m=>m[0]))){
        const col=Number(ref.slice(2,-1))-1;
        const vs=ix.map(j=>s.data[j][col]);
        const replacements=formulas(vs,ix);
        if(vs.every(v=>v===vs[0]))replacements.push(vs[0]);
        for(let k=0;k<(s.data[0]?.length??0);k++)
          if(k!==col&&ix.every((j,a)=>s.data[j][k]===vs[a]))replacements.push("{s"+(k+1)+"}");
        for(const value of replacements){
          const lines=s.lines.map((x,j)=>j===i?{...x,template:x.template.replaceAll(ref,value)}:x);
          const next={...s,lines};
          const doc=render(next,raw),cost=count(doc);
          if(cost>bestCost||(cost===bestCost&&doc.length>=best.length))continue;
          const decoded=inverse(doc);
          assert.equal(decoded.raw,raw);assert.equal(decoded.tsv,tsv);
          s=next;best=doc;bestCost=cost;changed=true;
        }
      }
    }
    if(!changed)break;
  }
  assert.equal(inverse(best).raw,raw);assert.equal(inverse(best).tsv,tsv);
  assert.throws(()=>inverse(best.replace(/sha256=([A-Za-z0-9_-])/,(_,c)=>"sha256="+(c==="A"?"B":"A"))));
  assert.throws(()=>inverse(best.slice(0,-1)));
  assert.throws(()=>inverse(best.replace("Docker v2","Docker v3")));
  return {doc:best,compactOnlyTokens};
}
const rows=[];
for(const label of readdirSync(root).sort()){
  for(const file of readdirSync(join(root,label)).filter(n=>/^docker-real-(?!control)[a-z0-9-]+\.native\.stdout$/.test(n)).sort()){
    const path=join(root,label,file), raw=readFileSync(path,"utf8");
    const recorded=readFileSync(path.replace(".native.stdout",".visible"),"utf8");
    const command=file.includes("running-8")?"docker ps":file.includes("replicas-64")?"docker ps --all":"docker ps -a";
    const o={source:"shell",command,output:raw,termination:{kind:"exited",code:0},completeness:"complete",presentation:"unknown"};
    const reduction=dockerPsProfile.reduce(raw,o);
    assert.ok(reduction);
    const tsv=renderReduction(raw,reduction), bare=encodeStructuralDocker(raw,tsv);
    const old=selectStructuralDocument(o,count), nativeTokens=count(raw), recordedTokens=count(recorded);
    if(!bare){rows.push({label,file,nativeTokens,recordedTokens,reason:"no-v1-body",v2Tokens:null});continue}
    const {doc,compactOnlyTokens}=improve(bare,raw,tsv);
    const v2Tokens=count(doc);
    const row={label,file,nativeTokens,recordedTokens,currentV1Tokens:old?count(old.text):null,
      bareV1Tokens:count(bare),compactOnlyTokens,v2Tokens,v2ReductionPct:100*(1-v2Tokens/nativeTokens),
      exactInverse:true,beatsRecorded:v2Tokens<recordedTokens,
      structuralFloor:v2Tokens*5<=nativeTokens*3&&Buffer.byteLength(doc)<Buffer.byteLength(raw),
      target70:v2Tokens*10<=nativeTokens*3,bytes:Buffer.byteLength(doc)};
    rows.push(row);
    writeFileSync(join(root,label,file.replace(".native.stdout",".v2-pilot.txt")),doc);
  }
}
assert.ok(rows.length>=16);
writeFileSync(out,JSON.stringify({schema:"hugr-lean/docker-format-pilot/1",researchOnly:true,
  recovery:"independent v1 inverse via v2 translation; proposed CLI framing counted, not installed",
  providerCalls:0,rows},null,2)+"\n");
console.log(JSON.stringify(rows));
