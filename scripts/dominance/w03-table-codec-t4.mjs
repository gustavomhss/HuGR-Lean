// T4: exact readable factoring inside T3 dictionary definitions only.
import {decodeTable3} from "./w03-table-codec-t3.mjs";
const LIMIT=1024*1024, MAX_FRAGMENTS=96, MAX_CANDIDATES=24000;
const note="# +N=literal fragment; S[parts] in @ definitions concatenates exact strings. Definitions precede use.";
const bytes=s=>Buffer.byteLength(s);
const canonical=s=>{try{const v=JSON.parse(s);return typeof v==="string"&&JSON.stringify(v)===s?v:undefined;}catch{return undefined;}};
const stringPattern=/"(?:[^"\\\r\n]|\\[^\r\n])*"/uy;
function parseT3(view){
  if(typeof view!=="string"||bytes(view)>LIMIT||!view.endsWith("\n"))return;
  const lines=view.split("\n");
  if(!lines[0].startsWith("# Exact table JSON v2 "))return;
  const end=lines.indexOf("# Body");
  if(end<5||end+3!==lines.length)return;
  const defs=[];
  for(let i=5;i<end;i++){
    const m=/^@([1-9][0-9]*) = (.+)$/u.exec(lines[i]);
    if(m){const v=canonical(m[2]);if(v!==undefined&&v.length>=24)defs.push({line:i,id:Number(m[1]),value:v,raw:m[2]});}
  }
  return {lines,end,defs};
}
function collect(defs){
  const counts=new Map();
  const add=v=>{
    if(v.length<12||v.length>2048)return;
    if(!counts.has(v)&&counts.size>=MAX_CANDIDATES)return;
    counts.set(v,(counts.get(v)??0)+1);
  };
  for(const {value:s} of defs){
    if(s.length>65536)continue;
    for(const m of s.matchAll(/(?:file:\/\/)?\/(?:[A-Za-z0-9_.@-]+\/){2,20}[A-Za-z0-9_.@-]*/gu)){
      const v=m[0];add(v);
      for(let i=12;i<v.length;i++)if(v[i]==="/")add(v.slice(0,i+1));
    }
    const lines=s.match(/[^\n]*\n|[^\n]+$/gu)??[];
    for(const line of lines)add(line);
    // Exact lexical spans rather than source-language assumptions.
    const lex=[...s.matchAll(/[\p{L}\p{N}_]+|[^\p{L}\p{N}_\s]+|\s+/gu)].slice(0,4096);
    for(let i=0;i<lex.length;i++){
      for(const width of [3,5,8,12,18]){
        if(i+width>lex.length)continue;
        const last=lex[i+width-1],v=s.slice(lex[i].index,last.index+last[0].length);
        add(v);
      }
    }
  }
  return counts;
}
function makePlan(value,fragments,tc){
  const spans=[];
  for(const f of fragments){
    let at=0,n=0;
    const raw=JSON.stringify(f.value),weight=tc(raw)-tc("+"+f.id)-1;
    if(weight<=0)continue;
    while(n++<256){const i=value.indexOf(f.value,at);if(i<0)break;spans.push({start:i,end:i+f.value.length,id:f.id,weight});at=i+f.value.length;}
  }
  if(!spans.length)return;
  spans.sort((a,b)=>a.end-b.end||a.start-b.start||a.id-b.id);
  const gains=[0],choices=[],prev=[];
  for(let i=0;i<spans.length;i++){
    let lo=0,hi=i;while(lo<hi){const mid=(lo+hi)>>>1;if(spans[mid].end<=spans[i].start)lo=mid+1;else hi=mid;}
    const score=gains[lo]+spans[i].weight;
    prev[i]=lo;choices[i]=score>gains[i];gains.push(Math.max(gains[i],score));
  }
  const selected=[];
  for(let i=spans.length;i>0;){if(choices[i-1]){selected.push(spans[i-1]);i=prev[i-1];}else i--;}
  selected.reverse();
  const pieces=[],used=[];let cursor=0;
  for(const sp of selected){
    if(sp.start>cursor)pieces.push(JSON.stringify(value.slice(cursor,sp.start)));
    pieces.push("+"+sp.id);used.push(sp.id);cursor=sp.end;
  }
  if(cursor<value.length)pieces.push(JSON.stringify(value.slice(cursor)));
  const encoded="S["+pieces.join(",")+"]";
  return tc(encoded)<tc(JSON.stringify(value))&&bytes(encoded)<bytes(JSON.stringify(value))?{encoded,used}:undefined;
}
export function encodeTable4(inner,tokenCount){
  try{
    const p=parseT3(inner);if(!p||!p.defs.length)return;
    const cache=new Map(),tc=s=>{if(cache.has(s))return cache.get(s);const n=tokenCount(s);if(cache.size<50000&&s.length<4096)cache.set(s,n);return n;};
    const ranks=[...collect(p.defs)].filter(([,n])=>n>=2).map(([v,n])=>{
      const raw=JSON.stringify(v),t=tc(raw);
      return {value:v,raw,gain:n*(t-tc("+1"))-tc("+1 = "+raw+"\n")};
    }).filter(x=>x.gain>=4).sort((a,b)=>b.gain-a.gain||b.value.length-a.value.length||(a.value<b.value?-1:1));
    let fragments=ranks.slice(0,MAX_FRAGMENTS).map((x,i)=>({...x,id:i+1}));
    let result;
    for(let pass=0;pass<4&&fragments.length;pass++){
      const plans=new Map(),uses=new Map();
      for(const d of p.defs){
        const plan=makePlan(d.value,fragments,tc);
        if(plan){plans.set(d.line,plan);for(const id of plan.used)uses.set(id,(uses.get(id)??0)+1);}
      }
      const profitable=fragments.filter(f=>{
        const n=uses.get(f.id)??0;
        return n>0&&n*(tc(f.raw)-tc("+"+f.id)-1)>tc("+"+f.id+" = "+f.raw+"\n");
      });
      if(profitable.length!==fragments.length){fragments=profitable.map((f,i)=>({...f,id:i+1}));continue;}
      const defs=fragments.map(f=>"+"+f.id+" = "+f.raw);
      const lines=p.lines.map((line,i)=>plans.has(i)?"@"+p.defs.find(d=>d.line===i).id+" = "+plans.get(i).encoded:line);
      lines[0]=lines[0].replace("# Exact table JSON v2 ","# Exact table JSON v3 ");
      lines.splice(5,0,note,...defs);
      result=lines.join("\n");break;
    }
    if(!result||bytes(result)>=bytes(inner)||tc(result)>=tc(inner)||bytes(result)>LIMIT)return;
    return expandTable4(result)===inner?result:undefined;
  }catch{return undefined;}
}
export function expandTable4(view){
  try{
    if(typeof view!=="string"||bytes(view)>LIMIT||!view.endsWith("\n"))return;
    const lines=view.split("\n");
    if(!lines[0].startsWith("# Exact table JSON v3 ")||lines[5]!==note)return;
    const defs=new Map();let i=6;
    for(;i<lines.length&&lines[i].startsWith("+");i++){
      const m=/^\+([1-9][0-9]*) = (.+)$/u.exec(lines[i]);
      if(!m||Number(m[1])!==defs.size+1||defs.size>=MAX_FRAGMENTS)return;
      const v=canonical(m[2]);if(v===undefined||v.length<12||v.length>2048)return;
      defs.set(Number(m[1]),v);
    }
    if(!defs.size)return;
    const out=lines.slice(0,5);out[0]=out[0].replace("# Exact table JSON v3 ","# Exact table JSON v2 ");
    let total=bytes(out.join("\n"))+1,steps=0,transformed=0,used=new Set();
    function push(line){const n=bytes(line)+1;if(n>LIMIT-total)throw Error("expanded size");total+=n;out.push(line);}
    function expand(s){
      if(!s.startsWith("S[")||!s.endsWith("]"))throw Error("expression");
      let pos=2,size=0;const parts=[];
      while(pos<s.length-1){
        if(++steps>25000)throw Error("step limit");
        let v;
        if(s[pos]==="+"){
          const m=/^\+([1-9][0-9]*)/u.exec(s.slice(pos));
          if(!m||!defs.has(Number(m[1])))throw Error("unknown fragment");
          const id=Number(m[1]);v=defs.get(id);used.add(id);pos+=m[0].length;
        }else{
          stringPattern.lastIndex=pos;const m=stringPattern.exec(s);
          if(!m)throw Error("string");v=canonical(m[0]);if(v===undefined)throw Error("noncanonical");
          pos=stringPattern.lastIndex;
        }
        size+=bytes(v);if(size>LIMIT-total)throw Error("fragment expansion");
        parts.push(v);
        if(pos===s.length-1)break;
        if(s[pos++]!==","||pos===s.length-1)throw Error("delimiter");
      }
      if(pos!==s.length-1||!parts.length)throw Error("truncation");
      const raw=JSON.stringify(parts.join(""));
      if(bytes(raw)>LIMIT-total)throw Error("literal bound");
      return raw;
    }
    for(;i<lines.length&&lines[i]!=="# Body";i++){
      const m=/^@([1-9][0-9]*) = (S\[.*\])$/u.exec(lines[i]);
      if(m){push("@"+m[1]+" = "+expand(m[2]));transformed++;}
      else {if(lines[i].startsWith("+"))return;push(lines[i]);}
    }
    if(lines[i]!=="# Body"||i+3!==lines.length||!transformed||used.size!==defs.size)return;
    for(;i<lines.length;i++)push(lines[i]);
    return out.join("\n");
  }catch{return undefined;}
}
export function decodeTable4(view){
  const expanded=expandTable4(view);
  return expanded===undefined?undefined:decodeTable3(expanded);
}
