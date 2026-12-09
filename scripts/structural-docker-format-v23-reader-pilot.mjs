// Independent reader; no encoder or historical pilot imports.
import assert from "node:assert/strict";
const HEAD=["CONTAINER ID","IMAGE","COMMAND","CREATED","STATUS","PORTS","NAMES"];
const LABELS=["Image","Cmd","Created","Status","Ports","Names"];
const MAX=131072,NMAX=256;
const alphabet="0123456789abcdefghijklmnopqrstuvwxyz";
const safe=v=>typeof v==="string"&&/^[\x20-\x7e]*$/.test(v)&&!/[|;{}\[\]]/.test(v);
const bytes=s=>Buffer.byteLength(s,"utf8");
const literal=v=>{assert.ok(safe(v));return v};
function positive(v){assert.match(v,/^[1-9]\d{0,8}$/);return Number(v)}
function range(v,n){
  const m=/^([^\[\]{}|;]*)\[(\d{1,9})\.\.(\d{1,9})\]([^\[\]{}|;]*)$/.exec(v);assert.ok(m);
  const a=Number(m[2]),b=Number(m[3]),step=b>=a?1:-1;
  assert.equal(Math.abs(a-b)+1,n);
  const width=[m[2],m[3]].some(x=>x.length>1&&x.startsWith("0"))?m[2].length:0;
  const list=Array.from({length:n},(_,i)=>m[1]+String(a+i*step).padStart(width,"0")+m[4]);
  assert.equal(list[0],m[1]+m[2]+m[4]);assert.equal(list.at(-1),m[1]+m[3]+m[4]);return list.map(literal);
}
function expand(text,n,features,allowNumeric=true){
  const marker=/^([a-z]+):(.*)$/.exec(text);assert.ok(marker);
  const [,type,body]=marker;
  if(type==="all")return Array(n).fill(literal(body));
  if(type==="list"){const a=body.split("|").map(literal);assert.equal(a.length,n);return a}
  if(type==="cycle"){
    features.add("cycle");const a=body.split("|").map(literal);
    assert.ok(a.length>0&&a.length<n&&a.length<=32);return Array.from({length:n},(_,i)=>a[i%a.length]);
  }
  if(type==="runs"){
    features.add("runs");const a=[];
    for(const run of body.split("|")){
      const m=/^([1-9]\d*)\*(.*)$/.exec(run);assert.ok(m);const c=positive(m[1]);
      assert.ok(c<=n-a.length);for(let k=0;k<c;k++)a.push(literal(m[2]));
    }
    assert.equal(a.length,n);return a;
  }
  if(type==="dict"||type==="dictcycle"){
    features.add("dict");if(type==="dictcycle")features.add("cycle");
    const parts=body.split(";");assert.equal(parts.length,2);
    const values=parts[0].split("|").map(literal),codes=parts[1];
    assert.ok(values.length>0&&values.length<=36&&new Set(values).size===values.length);
    assert.ok(codes.length>0&&codes.length<=n);
    assert.ok(type==="dict"?codes.length===n:codes.length<n&&codes.length<=32);
    return Array.from({length:n},(_,i)=>{const k=alphabet.indexOf(codes[i%codes.length]);assert.ok(k>=0&&k<values.length);return values[k]});
  }
  if(type==="sparse"){
    features.add("sparse");
    const sep=body.indexOf(";");assert.ok(sep>=0);
    const base=literal(body.slice(0,sep)),a=Array(n).fill(base),seen=new Set();
    for(const entry of body.slice(sep+1).split("|")){
      const m=/^([0-9,-]+):(.*)$/.exec(entry);assert.ok(m);const v=literal(m[2]);assert.notEqual(v,base);
      for(const part of m[1].split(",")){
        const r=/^([1-9]\d*)(?:-([1-9]\d*))?$/.exec(part);assert.ok(r);
        const start=positive(r[1]),end=positive(r[2]??r[1]);assert.ok(start<=end&&end<=n);
        for(let i=start;i<=end;i++){assert.ok(!seen.has(i));seen.add(i);a[i-1]=v}
      }
    }
    assert.ok(seen.size>0);return a;
  }
  if(type==="at"){
    features.add("at");features.add("range");
    const p=body.split(";");assert.equal(p.length,2);
    const positions=p[0].split(",").map(positive);
    assert.ok(positions.length>=2&&positions.length<n&&positions.every((v,i)=>v<=n&&(i===0||v>positions[i-1])));
    const values=range(p[1],positions.length);assert.ok(values.every(v=>/^\d{1,9}$/.test(v)));
    const a=Array(n).fill("-");positions.forEach((v,i)=>a[v-1]=values[i]);return a;
  }
  if(type==="range"){features.add("range");return range(body,n)}
  if(type==="num"){
    assert.ok(allowNumeric);features.add("num");
    const m=/^([^{};]*)\{n\}([^{};]*);(.*)$/.exec(body);assert.ok(m);
    const values=expand(m[3],n,features,false);
    return values.map(v=>{
      if(v==="-")return "";
      assert.match(v,/^\d{1,12}$/);return literal(m[1]+v+m[2]);
    });
  }
  if(type==="shape"){
    assert.ok(allowNumeric);features.add("shape");
    const sep=body.indexOf(";");assert.ok(sep>=0);
    const templates=body.slice(0,sep).split("|");
    assert.ok(templates.length>=2&&templates.length<=8&&new Set(templates).size===templates.length);
    const tail=body.slice(sep+1).split("~");assert.equal(tail.length,2);
    const codes=tail[0];assert.equal(codes.length,n);
    const numbers=expand(tail[1],n,features,false);
    return numbers.map((v,i)=>{
      const k=alphabet.indexOf(codes[i]);assert.ok(k>=0&&k<templates.length);
      const t=templates[k],m=/^([^{}]*)\{n\}([^{}]*)$/.exec(t);
      if(!m){assert.equal(v,"-");return literal(t);}
      assert.match(v,/^\d{1,12}$/);return literal(m[1]+v+m[2]);
    });
  }
  if(type==="zip"){
    assert.ok(allowNumeric);features.add("zip");
    const m=/^([-_/]);(.*)$/.exec(body);assert.ok(m);
    const parts=m[2].split("~");assert.equal(parts.length,2);
    const a=expand(parts[0],n,features,false),b=expand(parts[1],n,features,false);
    return a.map((v,i)=>{assert.ok(v&&b[i]);return literal(v+m[1]+b[i]);});
  }
  throw Error("unrecognized column encoding");
}
const instructions={
  cycle:"cycle repeats",
  runs:"N* repeats",
  dict:"dict: 0-9,a-z indexes",
  sparse:"sparse default; rows:value (1-based)",
  range:"inclusive ranges",
  at:"at: 1-based rows; others -",
  num:"{n}=number; -=empty",
  shape:"shape: templates 0-9, codes~numbers; {n}=number, -=fixed",
  zip:"zip joins per row",
  exitref:"Cmd {exit}=Exited code; other commands in remaining ID order"
};
export function decodeCorrelated(view){
  assert.ok(typeof view==="string"&&view.endsWith("\n")&&bytes(view)<=MAX&&!view.includes("\r"));
  const ls=view.slice(0,-1).split("\n");assert.equal(ls.pop(),"hugr-lean recover structural<v");
  const header=/^(CRLF )?Docker3 \(ID order(; s=seconds, <1s=Less than a second|; Created seconds ago, Status seconds, <1=Less than a second)?\)$/.exec(ls.shift());assert.ok(header);
  const eol=header[1]?"\r\n":"\n";
  const idLine=/^IDs=([a-f0-9]{12}(?: [a-f0-9]{12})*)$/.exec(ls.pop());assert.ok(idLine);
  const ids=idLine[1].split(" "),n=ids.length;
  assert.ok(n>0&&n<=NMAX&&new Set(ids).size===n);
  const isData=s=>/^(?:Shared |(?:Image|Cmd|Created|Status|Ports|Names)=)/.test(s);
  const note=ls[0]&&!isData(ls[0])?ls.shift():"";
  const columns=new Map(),features=new Set();
  const set=(label,vs)=>{assert.ok(LABELS.includes(label)&&!columns.has(label)&&vs.length===n);columns.set(label,vs)};
  if(ls[0]?.startsWith("Shared ")){
    const labels=ls.shift().slice(7).split("|"),values=ls.shift().split("|");
    assert.equal(labels.length,values.length);assert.ok(labels.length>=2);
    labels.forEach((label,i)=>set(label,Array(n).fill(literal(values[i]))));
  }
  const reserved=/^(?:all|list|cycle|runs|dict|dictcycle|sparse|range|at|num|shape|zip|fromexit):/;
  let deferred;
  for(const line of ls){
    const m=/^(Image|Cmd|Created|Status|Ports|Names)=(.*)$/.exec(line);assert.ok(m);
    if(m[2].startsWith("fromexit:")){
      assert.equal(m[1],"Cmd");assert.equal(deferred,undefined);assert.ok(!columns.has("Cmd"));
      const relation=/^fromexit:"sh -c 'exit \{exit\}'"~(.+)$/.exec(m[2]);assert.ok(relation);deferred=relation[1];
    }else{
      assert.ok(m[1]!=="Cmd"||deferred===undefined);
      set(m[1],reserved.test(m[2])?expand(m[2],n,features):Array(n).fill(literal(m[2])));
    }
  }
  if(deferred!==undefined){
    const statuses=columns.get("Status");assert.ok(statuses&&statuses.length===n&&!columns.has("Cmd"));
    const codes=statuses.map(v=>/^Exited \((-?(?:0|[1-9]\d*))\) .+ ago$/.exec(v)?.[1]);
    const otherCount=codes.filter(v=>v===undefined).length;
    assert.ok(otherCount>0&&otherCount<n);
    features.add("exitref");
    const others=expand(deferred,otherCount,features);let at=0;
    set("Cmd",codes.map(v=>v===undefined?others[at++]:literal('"sh -c \'exit '+v+'\'"')));
    assert.equal(at,otherCount);
  }
  assert.equal(columns.size,LABELS.length);
  const expected=Object.entries(instructions).filter(([k])=>features.has(k)).map(([,v])=>v).join("; ");
  assert.equal(note,expected);
  const restoreDuration=v=>v.replace(/<1s(?= ago$|$| \()/,"Less than a second")
    .replace(/\b([1-9]\d*)s(?= ago$|$| \()/,(_,n)=>n+(n==="1"?" second":" seconds"));
  function duration(v){
    if(v==="<1")return "Less than a second";
    assert.match(v,/^[1-9]\d{0,8}$/);return v+(v==="1"?" second":" seconds");
  }
  function restoreUnits(label,v){
    if(label==="Created")return duration(v)+" ago";
    if(label!=="Status")return v;
    if(v==="Created")return v;
    const u=/^Up (<1|[1-9]\d{0,8})$/.exec(v);
    if(u)return "Up "+duration(u[1]);
    const x=/^Exited \((-?(?:0|[1-9]\d*))\) (<1|[1-9]\d{0,8}) ago$/.exec(v);
    assert.ok(x);return "Exited ("+x[1]+") "+duration(x[2])+" ago";
  }
  const rows=ids.map((id,i)=>[id,...LABELS.map(label=>{
    const v=columns.get(label)[i];
    if(header[2]?.startsWith("; Created seconds"))return restoreUnits(label,v);
    return header[2]&&(label==="Created"||label==="Status")?restoreDuration(v):v;
  })]);
  assert.ok(rows.every(r=>r.every(safe)));
  const all=[HEAD,...rows],widths=HEAD.map((_,i)=>Math.max(10,...all.map(r=>r[i].length+3)));
  const total=all.reduce((s,r)=>s+widths.slice(0,6).reduce((a,b)=>a+b,0)+r[6].length+eol.length,0);
  assert.ok(total<=MAX);
  return {raw:all.map(r=>r.map((v,i)=>i===6?v:v.padEnd(widths[i])).join("")).join(eol)+eol,
    tsv:all.map(r=>r.join("\t")).join(eol)+eol,rows};
}
