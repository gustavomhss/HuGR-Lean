// Research-only exact lexical factoring of a frozen readable report representation.
// The original inner codecs and product sources are not modified.
import {createHash} from "node:crypto";
const limit=1024*1024,maxDefs=1024,maxAtoms=25000,maxCandidates=24000;
const digest=s=>createHash("sha256").update(s).digest("hex");
const bytes=s=>Buffer.byteLength(s);
const instruction="# ^N denotes the exact JSON literal in definition N. ~s[...] concatenates string pieces (literal strings or ^N string references) into one JSON string.";
const strPattern=/"(?:[^"\\\r\n]|\\[^\r\n])*"/uy;
const arrPattern=/\["(?:[^"\\\r\n]|\\[^\r\n])*"(?:,"(?:[^"\\\r\n]|\\[^\r\n])*")+\]/uy;
const canonical=raw=>{
  try{const value=JSON.parse(raw);return typeof value==="string"&&JSON.stringify(value)===raw?value:undefined;}
  catch{return undefined;}
};
function arrayLiteral(raw){
  try{const a=JSON.parse(raw);return Array.isArray(a)&&a.length>=2&&a.every(x=>typeof x==="string")&&JSON.stringify(a)===raw;}
  catch{return false;}
}
function ranges(inner){
  const lines=inner.split("\n"),out=[];
  let body=false,offset=0;
  for(const line of lines){
    if(body){if(line)out.push([offset,offset+line.length]);body=false;}
    else if(line==="# Body")body=true;
    else {const m=/^@[1-9][0-9]* = /u.exec(line);if(m)out.push([offset+m[0].length,offset+line.length]);}
    offset+=line.length+1;
  }
  return out;
}
function scan(inner,regions,arrays){
  const result=[];
  for(const [start,end] of regions){
    for(let i=start;i<end;){
      const c=inner[i];
      if(arrays&&c==="["){
        arrPattern.lastIndex=i;const m=arrPattern.exec(inner);
        if(m&&arrPattern.lastIndex<=end&&arrayLiteral(m[0])){
          result.push({start:i,end:arrPattern.lastIndex,raw:m[0],type:"array"});
          i=arrPattern.lastIndex;continue;
        }
      }
      if(c==='"'){
        strPattern.lastIndex=i;const m=strPattern.exec(inner);
        if(!m||strPattern.lastIndex>end)throw Error("unrecognized string frame");
        const value=canonical(m[0]);
        if(value!==undefined)result.push({start:i,end:strPattern.lastIndex,raw:m[0],value,type:"string"});
        i=strPattern.lastIndex;
      }else i++;
      if(result.length>maxAtoms)throw Error("atom limit");
    }
  }
  return result;
}
function rewrite(source,spans){
  const sorted=[...spans].sort((a,b)=>a.start-b.start);
  let cursor=0;const chunks=[];
  for(const s of sorted){if(s.start<cursor)throw Error("overlapping replacement");chunks.push(source.slice(cursor,s.start),s.replacement);cursor=s.end;}
  chunks.push(source.slice(cursor));return chunks.join("");
}
function fragments(value){
  if(value.length<12||value.length>65536)return [];
  const out=new Set();
  const add=s=>{if(s.length>=12&&s.length<=8192&&s.length<value.length&&out.size<96)out.add(s);};
  if(value.includes("\n"))for(const line of value.match(/[^\n]*\n|[^\n]+$/gu)??[]){add(line);add(line.endsWith("\n")?line.slice(0,-1):line);}
  // Exact slash-terminated path prefixes, including repeated prefixes inside stack lines.
  for(const m of value.matchAll(/(?:file:\/\/)?\/(?:[A-Za-z0-9_.@-]+\/){2,20}/gu)){
    const p=m[0];let n=0;
    for(let i=0;i<p.length;i++)if(p[i]==="/"&&i>=12&&++n<=16)add(p.slice(0,i+1));
    add(p);
  }
  // Repeated readable word runs at either end, never approximate name equivalence.
  if(!value.includes("\n")&&value.length<=512){
    const spaces=[...value.matchAll(/[\s]+/gu)];
    for(const m of spaces.slice(0,8))add(value.slice(0,m.index+m[0].length));
    for(const m of spaces.slice(-6))add(value.slice(m.index));
  }
  return [...out];
}
function ranked(values,tokenCount,nextId,existing){
  const rows=[];
  for(const [raw,n] of values){
    if(n<2||existing.has(raw)||raw.length<6)continue;
    const size=tokenCount(raw);
    if(size<4)continue;
    const ref="^"+nextId, cost=tokenCount(ref);
    const gain=n*(size-cost)-tokenCount(ref+" = "+raw+"\n");
    if(gain>=4)rows.push({raw,n,gain});
  }
  return rows.sort((a,b)=>b.gain-a.gain||b.raw.length-a.raw.length||(a.raw<b.raw?-1:a.raw>b.raw?1:0));
}
export function encodeLexical(inner,arm,tokenCount){
  if(!["L1","L2"].includes(arm)||typeof inner!=="string"||bytes(inner)>limit||!inner.endsWith("\n"))return;
  try{
    const defs=[],ids=new Map(),uses=new Map();
    const use=id=>uses.set(id,(uses.get(id)||0)+1);
    const add=raw=>{
      if(ids.has(raw))return ids.get(raw);
      if(defs.length>=maxDefs)return;
      const id=defs.length+1;defs.push(raw);ids.set(raw,id);return id;
    };
    function countValues(atoms){
      const counts=new Map();
      for(const a of atoms)if(a.raw.length>=6){
        counts.set(a.raw,(counts.get(a.raw)||0)+1);
        if(counts.size>maxCandidates)throw Error("candidate limit");
      }
      return counts;
    }
    function admit(counts){
      for(const {raw,n} of ranked(counts,tokenCount,defs.length+1,ids)){
        if(defs.length>=maxDefs)break;
        const ref="^"+(defs.length+1),s=tokenCount(raw);
        if(n*(s-tokenCount(ref))-tokenCount(ref+" = "+raw+"\n")>=4)add(raw);
      }
    }
    let transformed=inner;
    const arrays=scan(transformed,ranges(transformed),true).filter(a=>a.type==="array");
    admit(countValues(arrays));
    transformed=rewrite(transformed,arrays.flatMap(a=>{
      const id=ids.get(a.raw);
      if(id===undefined)return [];
      use(id);return [{...a,replacement:"^"+id}];
    }));
    const strings=scan(transformed,ranges(transformed),false);
    admit(countValues(strings));
    const remaining=strings.filter(a=>!ids.has(a.raw));
    if(arm==="L2"){
      const counts=new Map();
      for(const a of remaining)for(const f of fragments(a.value)){
        const raw=JSON.stringify(f);
        counts.set(raw,(counts.get(raw)||0)+1);
        if(counts.size>maxCandidates)throw Error("fragment candidate limit");
      }
      admit(counts);
    }
    const replacements=[];
    for(const a of strings){
      const whole=ids.get(a.raw);
      if(whole!==undefined){use(whole);replacements.push({...a,replacement:"^"+whole});continue;}
      if(arm!=="L2")continue;
      const spans=[];
      for(const f of fragments(a.value)){
        const id=ids.get(JSON.stringify(f));if(id===undefined)continue;
        let from=0,n=0;
        while(n++<128){const i=a.value.indexOf(f,from);if(i<0)break;spans.push({start:i,end:i+f.length,id});from=i+f.length;}
      }
      spans.sort((x,y)=>x.start-y.start||(y.end-y.start)-(x.end-x.start)||x.id-y.id);
      let cursor=0;const pieces=[],refs=[];
      for(const s of spans){
        if(s.start<cursor)continue;
        if(s.start>cursor)pieces.push(JSON.stringify(a.value.slice(cursor,s.start)));
        pieces.push("^"+s.id);refs.push(s.id);cursor=s.end;
      }
      if(!refs.length)continue;
      if(cursor<a.value.length)pieces.push(JSON.stringify(a.value.slice(cursor)));
      const replacement="~s["+pieces.join(",")+"]";
      if(tokenCount(replacement)>=tokenCount(a.raw)||bytes(replacement)>=bytes(a.raw))continue;
      for(const id of refs)use(id);
      replacements.push({...a,replacement});
    }
    transformed=rewrite(transformed,replacements);
    if(!uses.size)return;
    const selected=defs.flatMap((raw,i)=>uses.has(i+1)?["^"+(i+1)+" = "+raw]:[]);
    const result="# Exact lexical view v1 "+arm+" "+bytes(inner)+" "+digest(inner)+"\n"+instruction+"\n"+
      selected.join("\n")+"\n# Inner\n"+transformed;
    if(bytes(result)>=bytes(inner)||tokenCount(result)>=tokenCount(inner)||bytes(result)>limit)return;
    return decodeLexical(result)===inner?result:undefined;
  }catch{return undefined;}
}

// Separate decoder: dictionary values are inert JSON literals. References are
// expanded only outside strings, in the original expression regions.
export function decodeLexical(view){
  try{
    if(typeof view!=="string"||bytes(view)>limit||!view.endsWith("\n"))return;
    const lines=view.split("\n");
    const h=/^# Exact lexical view v1 (L1|L2) ([1-9][0-9]*) ([0-9a-f]{64})$/u.exec(lines[0]);
    if(!h||Number(h[2])>limit||lines[1]!==instruction)return;
    const wanted=Number(h[2]),defs=new Map();
    let i=2,last=0;
    for(;i<lines.length&&lines[i]!=="# Inner";i++){
      const m=/^\^([1-9][0-9]*) = (.+)$/u.exec(lines[i]);
      if(!m||defs.size>=maxDefs)return;
      const id=Number(m[1]);
      if(!Number.isSafeInteger(id)||id<=last||id>maxDefs)return;
      if(canonical(m[2])===undefined&&!arrayLiteral(m[2]))return;
      defs.set(id,m[2]);last=id;
    }
    if(lines[i]!=="# Inner"||!defs.size)return;
    const encoded=lines.slice(i+1).join("\n"),regions=ranges(encoded),chunks=[];
    let size=0,steps=0,previous=0;
    function push(value){const n=bytes(value);if(n>wanted-size)throw Error("expanded bound");size+=n;chunks.push(value);}
    for(const [start,end] of regions){
      push(encoded.slice(previous,start));
      let p=start,rawStart=start;
      const reference=()=>{
        const m=/^\^([1-9][0-9]*)/u.exec(encoded.slice(p,end));
        if(!m||!defs.has(Number(m[1])))throw Error("unknown reference");
        p+=m[0].length;return defs.get(Number(m[1]));
      };
      const string=()=>{
        strPattern.lastIndex=p;const m=strPattern.exec(encoded);
        if(!m||strPattern.lastIndex>end)throw Error("invalid string");
        p=strPattern.lastIndex;return m[0];
      };
      while(p<end){
        if(++steps>limit*2)throw Error("step limit");
        if(encoded[p]==='"'){string();continue;}
        if(encoded[p]==="^"){
          push(encoded.slice(rawStart,p));push(reference());rawStart=p;continue;
        }
        if(encoded.startsWith("~s[",p)){
          if(h[1]!=="L2")throw Error("fragment in L1");
          push(encoded.slice(rawStart,p));p+=3;
          const parts=[];let length=0,n=0;
          while(true){
            if(++n>maxAtoms)throw Error("fragment count");
            const value=encoded[p]==="^"?reference():string();
            const decoded=canonical(value);
            if(decoded===undefined)throw Error("non-string fragment");
            length+=bytes(decoded);
            if(length>wanted-size)throw Error("fragment expansion limit");
            parts.push(decoded);
            if(encoded[p]==="]"){p++;break;}
            if(encoded[p++]!==",")throw Error("fragment delimiter");
          }
          push(JSON.stringify(parts.join("")));rawStart=p;continue;
        }
        p++;
      }
      push(encoded.slice(rawStart,end));previous=end;
    }
    push(encoded.slice(previous));
    const inner=chunks.join("");
    if(size!==wanted||digest(inner)!==h[3])return;
    return inner;
  }catch{return undefined;}
}
