// Research-only reversible factoring of the finite exact JSON v2 view grammar.
import {createHash} from "node:crypto";
const LIMIT=1024*1024,MAX_NODES=50000,MAX_DEFS=512,MAX_WORK=64*LIMIT;
const bytes=s=>Buffer.byteLength(s,"utf8"),sha=s=>createHash("sha256").update(s).digest("hex");
const magic="# IaC exact J1 view J2 ";
const legend="# %N[values]: schema N in field order (V=next value,C=exact expression,E=equal earlier field). ^N\"suffix\": exact prefix+suffix. @ and ! retain original J1 meaning. Expand rows and prefixes, then recover with J1.";
const string=/"(?:[^"\\\r\n]|\\[^ \r\n])*"/uy;
const scalar=/(?:true|false|null|-?(?:0|[1-9][0-9]*)(?:\.[0-9]+)?(?:[eE][+-]?[0-9]+)?|@[1-9][0-9]*)/uy;
function budget(){
  let work=0,nodes=0;
  return {charge(n){if(!Number.isSafeInteger(n)||n<0||n>MAX_WORK-work)throw Error("work");work+=n;},
    node(depth){if(depth>64||++nodes>MAX_NODES)throw Error("nodes");},
    join(parts,separator=""){let n=Math.max(0,parts.length-1)*bytes(separator);for(const s of parts){n+=bytes(s);if(n>LIMIT)throw Error("bytes");}this.charge(n+parts.length);return parts.join(separator);}};
}
function canonical(raw){try{const v=JSON.parse(raw);return JSON.stringify(v)===raw?v:undefined;}catch{return undefined;}}
function parseExpr(s,b){
  let pos=0;
  const readString=()=>{string.lastIndex=pos;const m=string.exec(s);if(!m)throw Error("string");pos=string.lastIndex;if(typeof JSON.parse(m[0])!=="string")throw Error("string type");return m[0];};
  function read(depth){
    b.node(depth);const start=pos,c=s[pos];let n;
    if(c==="{"){
      pos++;const fields=[],keys=new Set();
      if(s[pos]!=="}")while(true){
        const key=readString(),k=JSON.parse(key);if(keys.has(k))throw Error("duplicate");keys.add(k);
        if(s[pos++]!==":")throw Error("colon");fields.push({key,value:read(depth+1)});
        if(s[pos]!==",")break;pos++;
      }
      if(s[pos++]!=="}")throw Error("object");n={kind:"object",fields};
    }else if(c==="["){
      pos++;const items=[];
      if(s[pos]!=="]")while(true){items.push(read(depth+1));if(s[pos]!==",")break;pos++;}
      if(s[pos++]!=="]")throw Error("array");n={kind:"array",items};
    }else if(c==='"'){const raw=readString();n={kind:"literal",value:canonical(raw)};}
    else{scalar.lastIndex=pos;const m=scalar.exec(s);if(!m)throw Error("scalar");pos=scalar.lastIndex;n={kind:"literal"};}
    n.raw=s.slice(start,pos);b.charge(n.raw.length+1);return n;
  }
  const root=read(0);if(pos!==s.length)throw Error("trailing expression");return root;
}
function readView(view,b){
  if(typeof view!=="string"||view.length>LIMIT||bytes(view)>LIMIT||!view.endsWith("\n"))throw Error("input");
  b.charge(bytes(view));const lines=view.slice(0,-1).split("\n");
  const at=lines.findIndex(l=>l.startsWith("# Exact JSON v2 "));
  if(at<0||lines.filter(l=>l.startsWith("# Exact JSON v2 ")).length!==1)throw Error("J1 header");
  const body=lines.indexOf("# Body",at);
  if(body<0||body!==lines.length-2)throw Error("J1 body");
  const entries=[];
  function expr(line,prefix){
    const raw=line.slice(prefix.length);
    const delta=/^@[1-9][0-9]* ~ (?:![1-9][0-9]* )?/u.exec(raw)?.[0]??"";
    return {prefix:prefix+delta,root:parseExpr(raw.slice(delta.length),b)};
  }
  for(let i=0;i<lines.length;i++){
    const line=lines[i],p=i<at&&line.startsWith("# Index (original fields): ")?"# Index (original fields): ":
      i===body+1?"":i>at&&i<body?/^@[1-9][0-9]* = /u.exec(line)?.[0]:undefined;
    entries.push(p===undefined?{literal:line}:expr(line,p));
  }
  return entries;
}
function prefixes(v){
  if(typeof v!=="string"||v.length<12||v.length>4096)return [];
  const a=[];for(let i=0;i<v.length&&a.length<24;i++)if(".[/:- ".includes(v[i])&&i>=9&&i<v.length-2)a.push(v.slice(0,i+1));
  return a;
}
export function encodeJ2(view,count){
  try{
    const b=budget(),entries=readView(view,b),groups=new Map(),prefCounts=new Map();
    const tcCache=new Map();
    function tc(s){b.charge(s.length+1);if(tcCache.has(s))return tcCache.get(s);const n=count(s);if(!Number.isSafeInteger(n)||n<0||n>bytes(s))throw Error("token count");if(tcCache.size<20000&&s.length<4096)tcCache.set(s,n);return n;}
    function visit(n){
      if(n.kind==="object"){
        if(n.fields.length>=2&&n.fields.length<=128&&n.fields.every(f=>typeof canonical(f.key)==="string")){
          const k=JSON.stringify(n.fields.map(f=>f.key));const list=groups.get(k)??[];list.push(n);groups.set(k,list);
        }
        for(const f of n.fields)visit(f.value);
      }else if(n.kind==="array")for(const x of n.items)visit(x);
      else for(const p of prefixes(n.value)){b.charge(p.length);const row=prefCounts.get(p)??[];row.push(n);prefCounts.set(p,row);}
    }
    for(const e of entries)if(e.root)visit(e.root);
    const schemas=[],byNode=new Map(),defs=[];
    for(const list of groups.values()){
      if(list.length<3||schemas.length>=MAX_DEFS)continue;
      const fields=list[0].fields;
      b.charge(fields.length*list.length*2);
      const rules=fields.map((f,i)=>{
        const value=f.value.raw,name=JSON.parse(f.key);
        if(value.length<=512&&list.every(n=>n.fields[i].value.raw===value))return ["C",name,value];
        for(let j=0;j<i;j++)if(list.every(n=>n.fields[i].value.raw===n.fields[j].value.raw))return ["E",name,j];
        return ["V",name];
      });
      const id=schemas.length+1,def="%"+id+" = "+JSON.stringify(rules),vs=rules.flatMap((r,i)=>r[0]==="V"?[i]:[]);
      let gain=-tc(def+"\n");
      for(const n of list)gain+=tc(n.raw)-tc("%"+id+"["+vs.map(i=>n.fields[i].value.raw).join(",")+"]");
      if(gain<4)continue;
      schemas.push({id,rules,vs,def});for(const n of list)byNode.set(n,schemas.at(-1));
    }
    const candidates=[...prefCounts].filter(([,ns])=>ns.length>=3).map(([p,ns])=>{
      let gain=-tc("^1 = "+JSON.stringify(p)+"\n");
      for(const n of ns)gain+=tc(n.raw)-tc("^1"+JSON.stringify(n.value.slice(p.length)));
      return {p,ns,gain};
    }).filter(x=>x.gain>=4).sort((a,b)=>b.gain-a.gain||b.p.length-a.p.length||(a.p<b.p?-1:1)).slice(0,MAX_DEFS);
    const prefByNode=new Map();
    for(const c of candidates){
      const id=defs.length+1;defs.push({id,def:"^"+id+" = "+JSON.stringify(c.p)});
      for(const n of c.ns){const list=prefByNode.get(n)??[];list.push({id,p:c.p});prefByNode.set(n,list);}
    }
    const best=options=>options.reduce((a,x)=>tc(x)<tc(a)?x:a);
    function emit(n){
      let choices;
      if(n.kind==="array")return "["+b.join(n.items.map(emit),",")+"]";
      if(n.kind==="object"){
        const vals=n.fields.map(f=>emit(f.value));
        choices=["{"+b.join(n.fields.map((f,i)=>f.key+":"+vals[i]),",")+"}"];
        const sc=byNode.get(n);
        if(sc)choices.push("%"+sc.id+"["+b.join(sc.vs.map(i=>vals[i]),",")+"]");
      }else choices=[n.raw,...(prefByNode.get(n)??[]).map(p=>"^"+p.id+JSON.stringify(n.value.slice(p.p.length)))];
      return best(choices);
    }
    const lines=entries.map(e=>e.root?e.prefix+emit(e.root):e.literal);
    // Scan references outside quoted strings only. Unused definitions cost nothing.
    const usedSchema=new Set(),usedPrefix=new Set();
    for(const line of lines){
      let q=false,esc=false;
      for(let i=0;i<line.length;i++){
        const c=line[i];
        if(q){if(esc)esc=false;else if(c==="\\")esc=true;else if(c==='"')q=false;continue;}
        if(c==='"'){q=true;continue;}
        if(c==="%"||c==="^"){
          const m=/^[1-9][0-9]*/u.exec(line.slice(i+1));if(m){(c==="%"?usedSchema:usedPrefix).add(Number(m[0]));i+=m[0].length;}
        }
      }
    }
    const result=b.join([magic+bytes(view)+" "+sha(view),legend,
      ...schemas.filter(x=>usedSchema.has(x.id)).map(x=>x.def),...defs.filter(x=>usedPrefix.has(x.id)).map(x=>x.def),
      "# J1",...lines,""],"\n");
    if(bytes(result)>=bytes(view)||tc(result)>=tc(view)||expandJ2(result)!==view)return;
    return result;
  }catch{return undefined;}
}
export function expandJ2(view){
  try{
    if(typeof view!=="string"||view.length>LIMIT||bytes(view)>LIMIT||!view.endsWith("\n"))return;
    const b=budget(),lines=view.slice(0,-1).split("\n"),h=/^# IaC exact J1 view J2 ([1-9][0-9]*) ([a-f0-9]{64})$/u.exec(lines[0]);
    if(!h||lines[1]!==legend||Number(h[1])>LIMIT)return;
    const schemas=new Map(),prefixes=new Map();let at=2;
    for(;at<lines.length&&lines[at]!=="# J1";at++){
      const m=/^([%^])([1-9][0-9]*) = (.+)$/u.exec(lines[at]);if(!m)return;
      const id=Number(m[2]);if(id>MAX_DEFS)return;
      const x=JSON.parse(m[3]);
      if(m[1]==="^"){if(prefixes.has(id)||typeof x!=="string"||x.length>4096)return;prefixes.set(id,x);}
      else{
        if(schemas.has(id)||!Array.isArray(x)||x.length<2||x.length>128)return;
        const names=new Set();
        for(let k=0;k<x.length;k++){
          const r=x[k];if(!Array.isArray(r)||typeof r[1]!=="string"||names.has(r[1]))return;names.add(r[1]);
          if(r[0]==="V"){if(r.length!==2)return;}
          else if(r[0]==="C"){if(r.length!==3||typeof r[2]!=="string"||r[2].length>512)return;parseExpr(r[2],b);}
          else if(r[0]==="E"){if(r.length!==3||!Number.isInteger(r[2])||r[2]<0||r[2]>=k)return;}
          else return;
        }
        schemas.set(id,x);
      }
    }
    if(lines[at]!=="# J1")return;
    const rest=lines.slice(at+1),start=rest.findIndex(l=>l.startsWith("# Exact JSON v2 ")),end=rest.indexOf("# Body",start);
    if(start<0||end!==rest.length-2)return;
    function expand(s){
      let pos=0;
      const readString=()=>{string.lastIndex=pos;const m=string.exec(s);if(!m)throw Error("string");pos=string.lastIndex;if(typeof JSON.parse(m[0])!=="string")throw Error("string");return m[0];};
      const readId=()=>{const m=/^[1-9][0-9]*/u.exec(s.slice(pos));if(!m||m[0].length>4)throw Error("id");pos+=m[0].length;return Number(m[0]);};
      function seq(depth){
        if(s[pos++]!=="[")throw Error("array");const a=[];let n=0;
        if(s[pos]!=="]")while(true){const x=read(depth+1);n+=bytes(x);if(n>LIMIT)throw Error("sequence");a.push(x);if(s[pos]!==",")break;pos++;}
        if(s[pos++]!=="]")throw Error("array end");return a;
      }
      function read(depth){
        b.node(depth);const c=s[pos];
        if(c==="%"){
          pos++;const sc=schemas.get(readId());if(!sc)throw Error("schema");
          const vals=seq(depth),out=[];let j=0,n=2;
          for(const r of sc){
            const v=r[0]==="V"?vals[j++]:r[0]==="C"?r[2]:out[r[2]].value;
            if(typeof v!=="string")throw Error("column");n+=bytes(v)+bytes(JSON.stringify(r[1]))+2;if(n>LIMIT)throw Error("schema expansion");
            out.push({key:JSON.stringify(r[1]),value:v});
          }
          if(j!==vals.length)throw Error("columns");
          return "{"+b.join(out.map(f=>f.key+":"+f.value),",")+"}";
        }
        if(c==="^"){
          pos++;const p=prefixes.get(readId());if(p===undefined)throw Error("prefix");
          const suffix=JSON.parse(readString());b.charge(bytes(p)+bytes(suffix));return JSON.stringify(p+suffix);
        }
        if(c==="[")return "["+b.join(seq(depth),",")+"]";
        if(c==="{"){
          pos++;const fields=[],keys=new Set();let total=0;
          if(s[pos]!=="}")while(true){
            const key=readString(),name=JSON.parse(key);if(keys.has(name))throw Error("duplicate");keys.add(name);
            if(s[pos++]!==":")throw Error("colon");
            const v=read(depth+1);total+=bytes(key)+bytes(v)+2;if(total>LIMIT)throw Error("object");
            fields.push(key+":"+v);if(s[pos]!==",")break;pos++;
          }
          if(s[pos++]!=="}")throw Error("object end");return "{"+b.join(fields,",")+"}";
        }
        if(c==='"')return readString();
        scalar.lastIndex=pos;const m=scalar.exec(s);if(!m)throw Error("scalar");pos=scalar.lastIndex;return m[0];
      }
      const value=read(0);if(pos!==s.length)throw Error("trailing");return value;
    }
    const restored=[];let size=0;
    for(let i=0;i<rest.length;i++){
      const line=rest[i],p=i<start&&line.startsWith("# Index (original fields): ")?"# Index (original fields): ":
        i===end+1?"":i>start&&i<end?/^@[1-9][0-9]* = /u.exec(line)?.[0]:undefined;
      let raw=line;
      if(p!==undefined){
        const expr=line.slice(p.length),delta=/^@[1-9][0-9]* ~ (?:![1-9][0-9]* )?/u.exec(expr)?.[0]??"";
        raw=p+delta+expand(expr.slice(delta.length));
      }
      size+=bytes(raw)+1;if(size>Number(h[1]))return;restored.push(raw);
    }
    const original=b.join([...restored,""],"\n");
    return bytes(original)===Number(h[1])&&sha(original)===h[2]?original:undefined;
  }catch{return undefined;}
}
