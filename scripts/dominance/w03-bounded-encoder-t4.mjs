// Bounded optional T4 planning; original grammar and candidate ordering unchanged.
import {expandTable4} from "./w03-table-codec-t4.mjs";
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
function collect(defs,budget){
  const counts=new Map();
  const add=v=>{
    budget.text(v);
    if(v.length<12||v.length>2048)return;
    if(!counts.has(v)&&counts.size>=MAX_CANDIDATES)return;
    counts.set(v,(counts.get(v)??0)+1);
  };
  for(const {value:s} of defs){
    if(s.length>65536)continue;
    budget.text(s);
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
function makePlan(value,fragments,tc,budget){
  budget.text(value);
  const spans=[];
  for(const f of fragments){
    let at=0,n=0;
    const raw=JSON.stringify(f.value),weight=tc(raw)-tc("+"+f.id)-1;
    if(weight<=0)continue;
    while(n++<256){budget.charge(value.length-at+f.value.length+1);const i=value.indexOf(f.value,at);if(i<0)break;spans.push({start:i,end:i+f.value.length,id:f.id,weight});at=i+f.value.length;}
  }
  if(!spans.length)return;
  budget.charge(spans.length*16);
  spans.sort((a,b)=>a.end-b.end||a.start-b.start||a.id-b.id);
  const gains=[0],choices=[],prev=[];
  for(let i=0;i<spans.length;i++){
    budget.charge(16);let lo=0,hi=i;while(lo<hi){const mid=(lo+hi)>>>1;if(spans[mid].end<=spans[i].start)lo=mid+1;else hi=mid;}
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
  const encoded="S["+budget.joined(pieces,",")+"]";
  return tc(encoded)<tc(JSON.stringify(value))&&bytes(encoded)<bytes(JSON.stringify(value))?{encoded,used}:undefined;
}
export function encodeBoundedT4(inner,budget){
  try{
    budget.text(inner);budget.charge(bytes(inner)*2);
    const p=parseT3(inner);if(!p||!p.defs.length)return;
    const cache=new Map(),tc=s=>{budget.charge(s.length+1);if(cache.has(s))return cache.get(s);const n=budget.count(s);if(cache.size<50000&&s.length<4096)cache.set(s,n);return n;};
    const ranks=[...collect(p.defs,budget)].filter(([,n])=>n>=2).map(([v,n])=>{
      const raw=JSON.stringify(v),t=tc(raw);
      return {value:v,raw,gain:n*(t-tc("+1"))-tc("+1 = "+raw+"\n")};
    }).filter(x=>x.gain>=4).sort((a,b)=>b.gain-a.gain||b.value.length-a.value.length||(a.value<b.value?-1:1));
    let fragments=ranks.slice(0,MAX_FRAGMENTS).map((x,i)=>({...x,id:i+1}));
    let result;
    for(let pass=0;pass<4&&fragments.length;pass++){
      const plans=new Map(),uses=new Map();
      for(const d of p.defs){
        const plan=makePlan(d.value,fragments,tc,budget);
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
      result=budget.joined(lines,"\n");break;
    }
    if(!result||bytes(result)>=bytes(inner)||tc(result)>=tc(inner)||bytes(result)>LIMIT)return;
    budget.charge(bytes(inner)*2+bytes(result)*2);
    return expandTable4(result)===inner?result:undefined;
  }catch{return undefined;}
}
