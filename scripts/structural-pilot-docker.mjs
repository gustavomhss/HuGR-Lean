// Experimental bounded structural pilot; selection uses UTF-8 size, never a tokenizer oracle.
import assert from 'node:assert/strict';
import {boundFields, commonPrefix, createWorkBudget, EncoderWorkLimit} from './structural-work-budget.mjs';
import {decodeCompactDocker} from './showcase-compact-docker-decoder.mjs';
const size=s=>Buffer.byteLength(s,'utf8');
const headers=["CONTAINER ID","IMAGE","COMMAND","CREATED","STATUS","PORTS","NAMES"],fields=["ID",...headers.slice(1)];
const guide="ID=CONTAINER ID; i=row index from 0; {sN}=Data column N; {a*i+b%M:W}=affine, then optional modulo, then zero-pad; @start/step or @list selects rows.";
const prefix=commonPrefix;
const suffix=vs=>[...prefix(vs.map(v=>[...v].reverse().join("")))].reverse().join("");
function formula(vs,ids,work){
  if(!vs.every(v=>/^[0-9]{1,12}$/.test(v)&&Number(v)<=1e12))return;
  work.charge(256*vs.length*12);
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
function slot(vs,ids,n,work){
  work.charge(n+vs.reduce((sum,v)=>sum+v.length,0));
  const values=Array(n).fill("");
  ids.forEach((i,k)=>{values[i]=vs[k];});
  return {values};
}
function part(vs,ids,n,work){
  work.charge(vs.reduce((sum,v)=>sum+v.length+1,0));
  if(vs.every(v=>v===vs[0]))return vs[0];
  const f=formula(vs,ids,work);
  return f?{expr:f}:slot(vs,ids,n,work);
}
function selector(ids,n){
  if(ids.length===n)return "";
  const step=ids.length>1?ids[1]-ids[0]:n;
  const all=Array.from({length:n},(_,i)=>i).filter(i=>i>=ids[0]&&(i-ids[0])%step===0);
  const seq=all.length===ids.length&&all.every((i,k)=>i===ids[k])?ids[0]+"/"+step:null;
  const list=ids.join(",");
  return "@"+(seq&&size(seq)<size(list)?seq:list);
}
function render(models,n,eol,work){
  // Meter repeated whole-model traversal and sparse row-slot construction.
  const shapeSize=JSON.stringify(models).length;
  work.charge(shapeSize*4+n*models.reduce((sum,m)=>sum+m.groups.reduce((a,g)=>a+g.parts.length,0),0));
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
function patterns(vs,ids,n,work){
  boundFields(vs,work);
  if(vs.every(v=>v===vs[0]))return [[vs[0]]];
  const out=[[slot(vs,ids,n,work)],[part(vs,ids,n,work)]];
  const p=prefix(vs),q=suffix(vs);
  for(const [a,b] of [[p,""],["",q],[p,q]]){
    if(!a&&!b||a.length+b.length>Math.min(...vs.map(v=>v.length)))continue;
    const inner=vs.map(v=>v.slice(a.length,v.length-b.length));
    out.push([a,part(inner,ids,n,work),b].filter(x=>x!==""));
  }
  const splits=vs.map(v=>v.split(/([0-9]+)/));
  if(splits.every(r=>r.length===splits[0].length&&r.every((x,i)=>i%2===1||x===splits[0][i]))){
    const p=splits[0].map((_,i)=>part(splits.map(r=>r[i]),ids,n,work)).filter(x=>x!=="");
    if(p.length)out.push(p);
  }
  return out;
}
function options(field,vs,n,eol,work){
  const all=vs.map((_,i)=>i);
  const models=patterns(vs,all,n,work).map(parts=>({field,groups:[{ids:all,parts}]}));
  for(const keyOf of [v=>v,v=>JSON.stringify(v.split(/([0-9]+)/).filter((_,i)=>i%2===0))]){
    const groups=new Map();
    vs.forEach((v,i)=>{const k=keyOf(v);if(!groups.has(k))groups.set(k,[]);groups.get(k).push(i);});
    if(groups.size<2||groups.size>8||groups.size>=vs.length)continue;
    const choices=[];
    for(const ids of groups.values()){
      const ps=patterns(ids.map(i=>vs[i]),ids,n,work);
      const best=ps.reduce((a,b)=>size(render([{field,groups:[{ids,parts:b}]}],n,eol,work))<
        size(render([{field,groups:[{ids,parts:a}]}],n,eol,work))?b:a);
      choices.push({ids,parts:best});
    }
    models.push({field,groups:choices});
  }
  return models;
}
export function propose(raw,tsv){
  const work=createWorkBudget();
  const ending=tsv.includes("\r\n")?"\r\n":"\n",eol=ending==="\r\n"?"CRLF":"LF";
  const [head,...rows]=tsv.slice(0,-ending.length).split(ending).map(r=>r.split("\t"));
  assert.deepEqual(head,headers);
  if(rows.some(r=>r.some(v=>/[{}]/.test(v))))return;
  const opts=fields.map((f,i)=>options(f,rows.map(r=>r[i]),rows.length,eol,work));
  let models=opts.map(x=>x[0]),view=render(models,rows.length,eol,work),best=size(view);
  for(let pass=0;pass<3;pass++){
    let changed=false;
    for(let i=0;i<opts.length;i++){
      let winner=models[i],nextView=view,nextCost=best;
      for(const m of opts[i]){
        const next=[...models];next[i]=m;
        const v=render(next,rows.length,eol,work),c=size(v);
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

export function pilotDocker(raw,tsv){
   if(typeof raw!=="string"||typeof tsv!=="string"||size(raw)>131072||size(tsv)>131072)return;
   if(!/^[\x20-\x7e\t\r\n]*$/.test(tsv)||!tsv.endsWith("\n"))return;
   const lines=tsv.slice(0,tsv.endsWith("\r\n")?-2:-1).split(/\r?\n/);
   if(lines.length<2||lines.length>257||lines.some(x=>x.length>2048||x.split("\t").length!==7))return;
   try{const view=propose(raw,tsv);if(view&&size(view)<size(raw))return view;}catch(e){if(e instanceof assert.AssertionError||e instanceof EncoderWorkLimit)return;throw e;}
 }
