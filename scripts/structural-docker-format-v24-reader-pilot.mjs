// Independent V24 decoder; validates a complete compact vector document.
import assert from "node:assert/strict";
const MAX=131072,HEAD=["CONTAINER ID","IMAGE","COMMAND","CREATED","STATUS","PORTS","NAMES"];
const alpha="0123456789abcdefghijklmnopqrstuvwxyz",fields=["Image","Cmd","Created","Status","Ports","Names"];
const notes={cycle:"cycle repeats",runs:"N* repeats",range:"inclusive ranges",
  dict:"dict indexes 0-9,a-z",map:"map: default; 1-based rows:value; /step",
  at:"at rows; others -",num:"{n}=number; -=empty",join:"join components per row",
  exit:"Cmd from Exit code; remaining commands in ID order",
  seconds:"<1 means Less than a second"};
const safe=s=>typeof s==="string"&&/^[\x20-\x7e]*$/.test(s)&&!/[|;{}\[\]~]/.test(s);
function literal(s){assert.ok(safe(s));return s}
function integer(s){assert.match(s,/^[1-9]\d{0,8}$/);return Number(s)}
function selectors(s,n){
  const ids=[];
  for(const p of s.split(",")){
    const m=/^([1-9]\d*)(?:\.\.([1-9]\d*)(?:\/([1-9]\d*))?)?$/.exec(p);assert.ok(m);
    const a=integer(m[1]),b=integer(m[2]??m[1]),d=integer(m[3]??"1");
    assert.ok(a<=b&&b<=n&&(b-a)%d===0);
    for(let i=a;i<=b;i+=d){assert.ok(!ids.includes(i));ids.push(i)}
  }
  assert.ok(ids.length&&ids.every((v,i)=>i===0||v>ids[i-1]));
  return ids;
}
function range(s,n){
  const m=/^([^\[\]{}|;~]*)\[(\d{1,9})\.\.(\d{1,9})\]([^\[\]{}|;~]*)$/.exec(s);assert.ok(m);
  const a=Number(m[2]),b=Number(m[3]),d=b>=a?1:-1;
  assert.equal(Math.abs(a-b)+1,n);
  const w=[m[2],m[3]].some(v=>v.startsWith("0")&&v.length>1)?m[2].length:0;
  const xs=Array.from({length:n},(_,i)=>m[1]+String(a+i*d).padStart(w,"0")+m[4]);
  assert.equal(xs[0],m[1]+m[2]+m[4]);assert.equal(xs.at(-1),m[1]+m[3]+m[4]);return xs.map(literal);
}
function expand(tag,s,n,features,nested=false){
  assert.ok(Number.isSafeInteger(n)&&n>0&&n<=256);
  if(tag==="")return Array(n).fill(literal(s));
  if(tag==="list"){const a=s.split("|").map(literal);assert.equal(a.length,n);return a}
  if(tag==="cycle"){features.add("cycle");const a=s.split("|").map(literal);assert.ok(a.length<n&&a.length<=64);return Array.from({length:n},(_,i)=>a[i%a.length])}
  if(tag==="range"){features.add("range");return range(s,n)}
  if(tag==="runs"){
    features.add("runs");const a=[];
    for(const p of s.split("|")){const m=/^([1-9]\d*)\*(.*)$/.exec(p);assert.ok(m);const k=integer(m[1]);assert.ok(k<=n-a.length);for(let i=0;i<k;i++)a.push(literal(m[2]))}
    assert.equal(a.length,n);return a;
  }
  if(tag==="dict"||tag==="dictcycle"){
    features.add("dict");if(tag==="dictcycle")features.add("cycle");
    const p=s.split(";");assert.equal(p.length,2);
    const d=p[0].split("|").map(literal),seq=p[1];
    assert.ok(d.length<=36&&new Set(d).size===d.length&&seq.length>0);
    assert.ok(tag==="dict"?seq.length===n:seq.length<n&&seq.length<=64);
    return Array.from({length:n},(_,i)=>{const k=alpha.indexOf(seq[i%seq.length]);assert.ok(k>=0&&k<d.length);return d[k]});
  }
  if(tag==="map"){
    features.add("map");const k=s.indexOf(";");assert.ok(k>=0);
    const base=literal(s.slice(0,k)),a=Array(n).fill(base),seen=new Set();
    for(const p of s.slice(k+1).split("|")){
      const m=/^([0-9,./]+):(.*)$/.exec(p);assert.ok(m);const v=literal(m[2]);assert.notEqual(v,base);
      for(const i of selectors(m[1],n)){assert.ok(!seen.has(i));seen.add(i);a[i-1]=v}
    }
    return a;
  }
  if(tag==="at"){
    assert.ok(nested);features.add("at");features.add("map");features.add("range");
    const p=s.split(";");assert.equal(p.length,2);const is=selectors(p[0],n);
    assert.ok(is.length>=2&&is.length<n);
    const ns=range(p[1],is.length),a=Array(n).fill("-");
    is.forEach((x,i)=>a[x-1]=ns[i]);return a;
  }
  if(tag==="num"||tag.startsWith("num ")){
    assert.ok(!nested);features.add("num");
    const m=/^([^{};]*)\{n\}([^{};]*);(.*)$/.exec(s);assert.ok(m);
    const ns=expand(tag.slice(3).trim(),m[3],n,features,true);
    return ns.map(v=>{if(v==="-")return "";assert.match(v,/^\d{1,12}$/);return literal(m[1]+v+m[2])});
  }
  if(tag==="join"){
    assert.ok(!nested);features.add("join");const m=/^([-_/]);(.*)$/.exec(s);assert.ok(m);
    const parts=m[2].split("~");assert.equal(parts.length,2);
    const vs=parts.map(p=>{const a=/^([a-z]*)=(.*)$/.exec(p);assert.ok(a);return expand(a[1],a[2],n,features,true)});
    return vs[0].map((v,i)=>{assert.ok(v&&vs[1][i]);return literal(v+m[1]+vs[1][i])});
  }
  throw Error("Unknown vector encoding");
}
const labelPattern=/^(Image|Cmd \(non-Exited\)|Cmd|Created\(s ago\)|Created|Status|State age\(s\)|State|Exit code|Ports|Names)(?: (list|cycle|range|runs|dict|dictcycle|map|num(?: (?:list|cycle|range|runs|dict|dictcycle|map|at))?|join))?=(.*)$/;
function duration(s){
  if(s==="<1")return "Less than a second";
  integer(s);return s+(s==="1"?" second":" seconds");
}
export function decodeVectors(doc){
  assert.ok(typeof doc==="string"&&doc.endsWith("\n")&&Buffer.byteLength(doc)<=MAX&&!doc.includes("\r"));
  const ls=doc.slice(0,-1).split("\n"),h=/^(CRLF )?Docker vectors \(ID order\)$/.exec(ls.shift());assert.ok(h);
  assert.equal(ls.pop(),"hugr-lean recover structural<v");
  const id=/^IDs=([a-f0-9]{12}(?: [a-f0-9]{12})*)$/.exec(ls.pop());assert.ok(id);
  const ids=id[1].split(" "),n=ids.length;assert.ok(n>0&&n<=256&&new Set(ids).size===n);
  const guide=ls[0]&&!ls[0].startsWith("Shared ")&&!labelPattern.test(ls[0])?ls.shift():"";
  const encoded=new Map(),features=new Set(),cols=new Map();
  function register(label,tag,v){assert.ok(!encoded.has(label));encoded.set(label,{tag,v})}
  if(ls[0]?.startsWith("Shared ")){
    const labs=ls.shift().slice(7).split("|"),vs=ls.shift().split("|");
    assert.ok(labs.length>=2);assert.equal(labs.length,vs.length);
    labs.forEach((l,i)=>{assert.ok(labelPattern.test(l+"="));register(l,"",vs[i])});
  }
  for(const line of ls){const m=labelPattern.exec(line);assert.ok(m);register(m[1],m[2]??"",m[3])}
  const hasTime=encoded.has("Created(s ago)");
  const related=encoded.has("Cmd (non-Exited)");
  const wanted=hasTime?["Image",related?"Cmd (non-Exited)":"Cmd","Created(s ago)","State","State age(s)","Exit code","Ports","Names"]:fields;
  assert.ok(encoded.size===wanted.length&&wanted.every(l=>encoded.has(l)));
  for(const label of wanted.filter(l=>l!=="Cmd (non-Exited)")){
    const x=encoded.get(label);cols.set(label,expand(x.tag,x.v,n,features));
  }
  if(hasTime){
    features.add("seconds");
    cols.set("Created",cols.get("Created(s ago)").map(v=>duration(v)+" ago"));
    const states=cols.get("State"),ages=cols.get("State age(s)"),codes=cols.get("Exit code");
    cols.set("Status",states.map((s,i)=>{
      if(s==="Created"){assert.equal(ages[i],"");assert.equal(codes[i],"");return s}
      if(s==="Up"){assert.equal(codes[i],"");return "Up "+duration(ages[i])}
      assert.equal(s,"Exited");assert.match(codes[i],/^-?(?:0|[1-9]\d*)$/);
      return "Exited ("+codes[i]+") "+duration(ages[i])+" ago";
    }));
    if(related){
      features.add("exit");const count=states.filter(s=>s!=="Exited").length;assert.ok(count>0&&count<n);
      const x=encoded.get("Cmd (non-Exited)"),other=expand(x.tag,x.v,count,features);let at=0;
      cols.set("Cmd",states.map((s,i)=>s==="Exited"?'"sh -c \'exit '+codes[i]+'\'"':other[at++]));
      assert.equal(at,count);
    }
  }
  assert.equal(guide,Object.entries(notes).filter(([k])=>features.has(k)).map(([,v])=>v).join("; "));
  const rows=ids.map((id,i)=>[id,...fields.map(f=>cols.get(f)[i])]);assert.ok(rows.every(r=>r.every(safe)));
  const all=[HEAD,...rows],eol=h[1]?"\r\n":"\n",widths=HEAD.map((_,i)=>Math.max(10,...all.map(r=>r[i].length+3)));
  const total=all.reduce((s,r)=>s+widths.slice(0,6).reduce((a,b)=>a+b,0)+r[6].length+eol.length,0);assert.ok(total<=MAX);
  return {raw:all.map(r=>r.map((v,i)=>i===6?v:v.padEnd(widths[i])).join("")).join(eol)+eol,
    tsv:all.map(r=>r.join("\t")).join(eol)+eol,rows};
}
