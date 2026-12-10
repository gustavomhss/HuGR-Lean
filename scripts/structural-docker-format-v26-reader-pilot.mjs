// Independent V24 decoder; validates a complete compact vector document.
import assert from "node:assert/strict";
const MAX=131072,HEAD=["CONTAINER ID","IMAGE","COMMAND","CREATED","STATUS","PORTS","NAMES"];
const alpha="0123456789abcdefghijklmnopqrstuvwxyz",fields=["Image","Cmd","Created","Status","Ports","Names"];
const notes={cycle:"cycle repeats",runs:"N* repeats",range:"inclusive ranges",
  dict:"dict 0-9,a-z indexes",map:"map default; 1-based rows:value; /step",
  at:"at rows; others -",num:"{n}=number; -=empty",join:"join per row",
  formula:"i=0-based field index; r=reverse index; % modulo; :W zero-pad",
  block:"block N repeats each value N times",
  ports:"Ports @rows; other rows empty (1-based; /step)",
  exit:"Cmd {code}=Exit code",seconds:"<1=Less than a second"};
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
  if(tag==="formula"){
    features.add("formula");
    const m=/^([^{}]*)\{([^{}]+)\}([^{}]*)$/.exec(s);assert.ok(m);
    const expr=m[2],a=/^(-?\d{1,10})([+-]\d{1,10})\*([ir])(?::([1-9]\d?))?$/.exec(expr);
    const b=/^(-?\d{1,10})([+-]\d{1,10})\*\(([ir])%([1-9]\d?)\)(?::([1-9]\d?))?$/.exec(expr);
    const c=/^(-?\d{1,10})([+-]\d{1,10})\*\(\(([ir])\+([1-9]\d?)\)%([1-9]\d?)\)(?::([1-9]\d?))?$/.exec(expr);
    const f=a??b??c;assert.ok(f);
    const base=Number(f[1]),step=Number(f[2]),dir=f[3];
    const phase=c?Number(c[4]):0,mod=c?Number(c[5]):b?Number(b[4]):0,w=Number(c?c[6]??0:b?b[5]??0:a[4]??0);
    assert.ok(Math.abs(base)<=1e9&&Math.abs(step)<=1e9&&step!==0&&w<=9);
    assert.ok(a?mod===0:mod>=2&&mod<=32&&phase<mod);
    return Array.from({length:n},(_,i)=>{
      const index=dir==="i"?i:n-1-i,v=base+step*(mod?(index+phase)%mod:index);
      assert.ok(Number.isSafeInteger(v)&&v>=0&&v<=999999999);
      return literal(m[1]+String(v).padStart(w,"0")+m[3]);
    });
  }
  if(tag.startsWith("block ")){
    features.add("block");
    const m=/^block ([1-9]\d?)$/.exec(tag);assert.ok(m);
    const size=Number(m[1]),values=s.split("|").map(literal);
    assert.ok(size>=2&&size<=32&&values.length*size===n);
    return Array.from({length:n},(_,i)=>values[Math.floor(i/size)]);
  }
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
    const vs=parts.map(p=>{const a=/^([a-z]*(?: [1-9]\d?)?)=(.*)$/.exec(p);assert.ok(a);return expand(a[1],a[2],n,features,true)});
    return vs[0].map((v,i)=>{assert.ok(v&&vs[1][i]);return literal(v+m[1]+vs[1][i])});
  }
  throw Error("Unknown vector encoding");
}
const labelPattern=/^(Image|Cmd \(non-Exited\)|Cmd \(Exited\)|Cmd|Created\(s ago\)|Created|Status|Elapsed\(s non-Created\)|State|Exit code \(Exited\)|Ports(?: @[0-9,./]+)?|Names)(?: (list|cycle|range|runs|dict|dictcycle|map|formula|block [1-9]\d?|num(?: (?:list|cycle|range|runs|dict|dictcycle|map|at|formula|block [1-9]\d?))?|join))?=(.*)$/;
function duration(s){
  if(s==="<1")return "Less than a second";
  integer(s);return s+(s==="1"?" second":" seconds");
}
export function decodeFormula(doc){
  assert.ok(typeof doc==="string"&&doc.endsWith("\n")&&Buffer.byteLength(doc)<=MAX&&!doc.includes("\r"));
  const ls=doc.slice(0,-1).split("\n"),h=/^(CRLF )?Docker formulas \(ID order\)$/.exec(ls.shift());assert.ok(h);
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
  const hasTime=encoded.has("Created(s ago)"),related=encoded.has("Cmd (non-Exited)");
  const ports=[...encoded.keys()].filter(v=>v==="Ports"||v.startsWith("Ports @"));
  assert.equal(ports.length,1);const portLabel=ports[0];
  const wanted=new Set(["Image","Names",portLabel]);
  const full=label=>{const x=encoded.get(label);assert.ok(x);wanted.add(label);return expand(x.tag,x.v,n,features)};
  cols.set("Image",full("Image"));cols.set("Names",full("Names"));
  if(portLabel==="Ports")cols.set("Ports",full("Ports"));
  else{
    features.add("ports");const is=selectors(portLabel.slice(7),n),x=encoded.get(portLabel);
    assert.ok(is.length<n);const selected=expand(x.tag,x.v,is.length,features);
    assert.ok(selected.every(Boolean));const a=Array(n).fill("");
    is.forEach((i,k)=>a[i-1]=selected[k]);cols.set("Ports",a);
  }
  if(!hasTime){
    assert.equal(related,false);cols.set("Created",full("Created"));cols.set("Status",full("Status"));
    cols.set("Cmd",full("Cmd"));
  }else{
    features.add("seconds");
    cols.set("Created",full("Created(s ago)").map(v=>duration(v)+" ago"));
    const states=full("State");assert.ok(states.every(s=>["Up","Created","Exited"].includes(s)));
    const active=states.filter(s=>s!=="Created").length,exited=states.filter(s=>s==="Exited").length;
    const subset=(label,count)=>{
      if(!count){assert.ok(!encoded.has(label));return []}
      const x=encoded.get(label);assert.ok(x);wanted.add(label);return expand(x.tag,x.v,count,features);
    };
    const ages=subset("Elapsed(s non-Created)",active),codes=subset("Exit code (Exited)",exited);
    assert.ok(codes.every(v=>/^-?(?:0|[1-9]\d*)$/.test(v)));
    let atAge=0,atExit=0;
    cols.set("Status",states.map(s=>{
      if(s==="Created")return s;
      const elapsed=duration(ages[atAge++]);
      return s==="Up"?"Up "+elapsed:"Exited ("+codes[atExit++]+") "+elapsed+" ago";
    }));
    assert.equal(atAge,active);assert.equal(atExit,exited);
    if(related){
      assert.ok(exited>0&&exited<n);features.add("exit");
      const template=encoded.get("Cmd (Exited)");assert.ok(template&&template.tag===""&&template.v==='"sh -c \'exit {code}\'"');
      wanted.add("Cmd (Exited)");
      const rest=subset("Cmd (non-Exited)",n-exited);let i=0,j=0;
      cols.set("Cmd",states.map(s=>s==="Exited"?template.v.replace("{code}",codes[j++]):rest[i++]));
      assert.equal(i,rest.length);assert.equal(j,codes.length);
    }else cols.set("Cmd",full("Cmd"));
  }
  assert.equal(encoded.size,wanted.size);assert.ok([...wanted].every(k=>encoded.has(k)));
  assert.equal(guide,Object.entries(notes).filter(([k])=>features.has(k)).map(([,v])=>v).join("; "));
  const rows=ids.map((id,i)=>[id,...fields.map(f=>cols.get(f)[i])]);assert.ok(rows.every(r=>r.every(safe)));
  const all=[HEAD,...rows],eol=h[1]?"\r\n":"\n",widths=HEAD.map((_,i)=>Math.max(10,...all.map(r=>r[i].length+3)));
  const total=all.reduce((s,r)=>s+widths.slice(0,6).reduce((a,b)=>a+b,0)+r[6].length+eol.length,0);assert.ok(total<=MAX);
  return {raw:all.map(r=>r.map((v,i)=>i===6?v:v.padEnd(widths[i])).join("")).join(eol)+eol,
    tsv:all.map(r=>r.join("\t")).join(eol)+eol,rows};
}


export function decodeSharedRunning(doc){
  assert.ok(typeof doc==="string"&&doc.endsWith("\n")&&Buffer.byteLength(doc)<=MAX&&!doc.includes("\r"));
  const ls=doc.slice(0,-1).split("\n"),h=/^(CRLF )?Docker running (.*); no ports; <1=Less than a second$/.exec(ls.shift());assert.ok(h);
  assert.equal(ls.pop(),"hugr-lean recover structural<v");
  const labels=h[2].split("|"),values=ls.shift().split("|");
  assert.equal(labels.length,values.length);assert.equal(labels[0],"Image");assert.equal(labels[1],"Cmd");assert.equal(labels.at(-1),"Names/IDs");
  assert.equal(new Set(labels).size,labels.length);
  assert.ok(labels.every(x=>["Image","Cmd","Created(s ago)","Up(s)","Names/IDs"].includes(x)));
  const common=new Map(labels.map((l,i)=>[l,values[i]]));
  const varying=ls.shift().split("|");assert.equal(varying.pop(),"IDs");
  assert.equal(new Set(varying).size,varying.length);
  for(const v of ["Created(s ago)","Up(s)"])assert.notEqual(common.has(v),varying.includes(v));
  assert.ok(varying.every(v=>["Created(s ago)","Up(s)"].includes(v)));
  const rows=[];
  for(const line of ls){
    const cells=line.split("|");assert.equal(cells.length,varying.length+1);
    const ids=cells.pop();assert.match(ids,/^[a-f0-9]{12}(?: [a-f0-9]{12})*$/);
    const v=new Map(common);varying.forEach((k,i)=>v.set(k,cells[i]));
    for(const id of ids.split(" ")){
      assert.ok(rows.length<256);rows.push([id,literal(v.get("Image")),literal(v.get("Cmd")),duration(v.get("Created(s ago)"))+" ago","Up "+duration(v.get("Up(s)")),"",""]);
    }
  }
  assert.ok(rows.length>0&&new Set(rows.map(r=>r[0])).size===rows.length);
  const names=range(common.get("Names/IDs"),rows.length);rows.forEach((r,i)=>r[6]=names[i]);
  const all=[HEAD,...rows],eol=h[1]?"\r\n":"\n",widths=HEAD.map((_,i)=>Math.max(10,...all.map(r=>r[i].length+3)));
  const total=all.reduce((s,r)=>s+widths.slice(0,6).reduce((a,b)=>a+b,0)+r[6].length+eol.length,0);assert.ok(total<=MAX);
  return {raw:all.map(r=>r.map((v,i)=>i===6?v:v.padEnd(widths[i])).join("")).join(eol)+eol,
    tsv:all.map(r=>r.join("\t")).join(eol)+eol,rows};
}
export function decodeAllFormula(doc){
  return /^(?:CRLF )?Docker running /.test(doc)?decodeSharedRunning(doc):decodeFormula(doc);
}
