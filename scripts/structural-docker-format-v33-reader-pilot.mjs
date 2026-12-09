// Independent exact reader of the fixed component-pattern grammar.
// No encoder import or evaluation of arbitrary expressions.
import assert from "node:assert/strict";
const HEAD=["CONTAINER ID","IMAGE","COMMAND","CREATED","STATUS","PORTS","NAMES"];
const notes={
  cycle:"[] cycle",runs:"N* repeats",block:"Nx: repeat each N times",range:".. inclusive",digits:"# digits",
  dict:"=values;0-9,a-z indexes",ports:"@rows (1-based); rest empty; /step",
  seconds:"0s=Less than a second",exit:"{code}=Exit code"
};
const alpha="0123456789abcdefghijklmnopqrstuvwxyz";
const safe=s=>typeof s==="string"&&s.length<=2048&&/^[\x20-\x7e]*$/.test(s)&&!/[|;{}\[\]~*]/.test(s)&&!/^\d+x:/.test(s)&&!s.startsWith("#")&&!s.startsWith("=");
const literal=s=>{assert.ok(safe(s));return s;};
const integer=s=>{assert.match(s,/^(0|[1-9]\d{0,8})$/);return Number(s);};
function selector(s,n){
  const out=[];
  for(const part of s.split(",")){
    const m=/^([1-9]\d*)(?:\.\.([1-9]\d*)(?:\/([1-9]\d*))?)?$/.exec(part);assert.ok(m);
    const a=integer(m[1]),b=integer(m[2]??m[1]),step=integer(m[3]??"1");
    assert.ok(a<=b&&b<=n&&step>0&&(b-a)%step===0);
    for(let i=a;i<=b;i+=step){assert.ok(!out.length||i>out.at(-1));out.push(i);}
  }
  assert.ok(out.length>0&&out.length<n);return out;
}
function sequence(s,n,used){
  used.add("cycle");
  let xs;
  const block=/^([1-9]\d*)x:(.*)$/.exec(s);
  if(block){
    used.add("block");
    const k=integer(block[1]),items=block[2].split("|").map(literal);
    assert.ok(k>=2&&k<=64&&items.length>=2&&items.length*k<=n);
    xs=items.flatMap(v=>Array(k).fill(v));
  }else if(s.startsWith("#")){
    used.add("digits");assert.match(s,/^#[0-9]+$/);xs=[...s.slice(1)];
  }else if(s.startsWith("=")){
    used.add("dict");const split=s.slice(1).split(";");assert.equal(split.length,2);
    const dict=split[0].split("|").map(literal);assert.ok(dict.length<=36&&new Set(dict).size===dict.length);
    xs=[...split[1]].map(c=>{const i=alpha.indexOf(c);assert.ok(i>=0&&i<dict.length);return dict[i];});
  }else{
    const range=/^(\d{1,9})\.\.(\d{1,9})$/.exec(s);
    if(range){
      used.add("range");const a=Number(range[1]),b=Number(range[2]),step=b>=a?1:-1;
      const size=Math.abs(a-b)+1;assert.ok(size<=n);
      const w=[range[1],range[2]].some(v=>v.length>1&&v.startsWith("0"))?range[1].length:0;
      xs=Array.from({length:size},(_,i)=>String(a+i*step).padStart(w,"0"));
      assert.equal(xs[0],range[1]);assert.equal(xs.at(-1),range[2]);
    }else{
      xs=[];
      for(const part of s.split("|")){
        const run=/^([1-9]\d*)\*(.*)$/.exec(part),k=run?integer(run[1]):1;
        if(run){assert.ok(k>=2);used.add("runs");}
        assert.ok(k<=n-xs.length);
        const v=literal(run?run[2]:part);
        for(let i=0;i<k;i++)xs.push(v);
      }
    }
  }
  assert.ok(xs.length>0&&xs.length<=n&&xs.every(safe));
  return Array.from({length:n},(_,i)=>xs[i%xs.length]);
}
function expand(s,n,used){
  assert.ok(Number.isSafeInteger(n)&&n>0&&n<=256&&s.length<=131072);
  const out=Array(n).fill("");let at=0,parts=0;
  while(at<s.length){
    const start=s.indexOf("[",at);
    if(start<0){const tail=literal(s.slice(at));for(let i=0;i<n;i++)out[i]+=tail;break;}
    const pre=literal(s.slice(at,start)),end=s.indexOf("]",start+1);
    assert.ok(end>start&&!s.slice(start+1,end).includes("[")&&++parts<=24);
    const values=sequence(s.slice(start+1,end),n,used);
    for(let i=0;i<n;i++){out[i]+=pre+values[i];assert.ok(out[i].length<=2048);}
    at=end+1;
  }
  assert.ok(out.every(safe));return out;
}
function duration(s){
  const n=integer(s);return n===0?"Less than a second":s+(n===1?" second":" seconds");
}
export function decodePatterns33(view){
  assert.ok(typeof view==="string"&&view.endsWith("\n")&&!view.includes("\r")&&Buffer.byteLength(view)<=131072);
  const ls=view.slice(0,-1).split("\n"),h=/^(CRLF )?Docker patterns 33 \(ID order\)$/.exec(ls.shift());assert.ok(h);
  assert.equal(ls.pop(),"hugr-lean recover structural<v");
  const footer=/^IDs=([a-f0-9]{12}(?:(?: |,)[a-f0-9]{12})*)$/.exec(ls.pop());assert.ok(footer);
  assert.ok(!footer[1].includes(" ")||!footer[1].includes(","));
  const ids=footer[1].split(/[ ,]/),n=ids.length;assert.ok(n<=256&&new Set(ids).size===n);
  const label=/^(Image|Cmd \(Exited\)|Cmd \(non-Exited\)|Cmd|Created\(s ago\)|Created|Status|State|Up\/Exited\(s\)|Exit code|Ports(?:@[0-9,./]+)?|Names)=(.*)$/;
  const guide=ls[0]&&!ls[0].startsWith("Shared ")&&!ls[0].startsWith("Columns ")&&!label.test(ls[0])?ls.shift():"";
  const encoded=new Map(),used=new Set(),wanted=new Set();
  const register=(k,v)=>{assert.ok(label.test(k+"=")&&!encoded.has(k));encoded.set(k,v);};
  if(ls[0]?.startsWith("Columns ")){
    const keys=ls.shift().slice(8).split("|"),values=ls.shift().split("\t");
    assert.ok(keys.length>=6&&keys.length===values.length&&ls.length===0);
    keys.forEach((k,i)=>register(k,values[i]));
  }else if(ls[0]?.startsWith("Shared ")){
    const keys=ls.shift().slice(7).split("|"),values=ls.shift().split("|");
    assert.ok(keys.length>=2&&keys.length===values.length);
    keys.forEach((k,i)=>register(k,values[i]));
  }
  for(const line of ls){const m=label.exec(line);assert.ok(m);register(m[1],m[2]);}
  const get=(k,size)=>{
    if(!size){assert.ok(!encoded.has(k));return [];}
    assert.ok(encoded.has(k));wanted.add(k);return expand(encoded.get(k),size,used);
  };
  const image=get("Image",n),names=get("Names",n);
  const portLabels=[...encoded.keys()].filter(k=>k==="Ports"||k.startsWith("Ports@"));assert.equal(portLabels.length,1);
  const pl=portLabels[0],ports=Array(n).fill("");
  if(pl==="Ports")get(pl,n).forEach((v,i)=>ports[i]=v);
  else{
    used.add("ports");const is=selector(pl.slice(6),n),v=get(pl,is.length);assert.ok(v.every(Boolean));
    is.forEach((p,i)=>ports[p-1]=v[i]);
  }
  let created,status,cmd;
  if(encoded.has("Created(s ago)")){
    used.add("seconds");
    created=get("Created(s ago)",n).map(v=>duration(v)+" ago");
    const states=get("State",n);assert.ok(states.every(s=>["Up","Created","Exited"].includes(s)));
    const active=states.filter(s=>s!=="Created").length,exited=states.filter(s=>s==="Exited").length;
    const ages=get("Up/Exited(s)",active),codes=get("Exit code",exited);
    assert.ok(codes.every(v=>/^-?(?:0|[1-9]\d*)$/.test(v)));
    let ai=0,ei=0;
    status=states.map(s=>s==="Created"?s:s==="Up"?"Up "+duration(ages[ai++]):"Exited ("+codes[ei++]+") "+duration(ages[ai++])+" ago");
    assert.equal(ai,active);assert.equal(ei,exited);
    if(encoded.has("Cmd (Exited)")){
      used.add("exit");wanted.add("Cmd (Exited)");assert.ok(exited>0&&exited<n);
      const t=encoded.get("Cmd (Exited)");assert.equal(t,'"sh -c \'exit {code}\'"');
      const rest=get("Cmd (non-Exited)",n-exited);let i=0,j=0;
      cmd=states.map(s=>s==="Exited"?t.replace("{code}",codes[j++]):rest[i++]);assert.equal(i,rest.length);assert.equal(j,codes.length);
    }else cmd=get("Cmd",n);
  }else{
    created=get("Created",n);status=get("Status",n);cmd=get("Cmd",n);
  }
  assert.equal(wanted.size,encoded.size);
  assert.equal(guide,Object.entries(notes).filter(([k])=>used.has(k)).map(([,v])=>v).join("; "));
  const rows=ids.map((id,i)=>[id,image[i],cmd[i],created[i],status[i],ports[i],names[i]]);
  assert.ok(rows.every(r=>r.length===7&&r.every(safe)&&r[6]));
  assert.equal(new Set(names).size,n);
  const all=[HEAD,...rows],eol=h[1]?"\r\n":"\n",widths=HEAD.map((_,i)=>Math.max(10,...all.map(r=>r[i].length+3)));
  const total=all.reduce((s,r)=>s+widths.slice(0,6).reduce((a,b)=>a+b,0)+r[6].length+eol.length,0);assert.ok(total<=131072);
  return {raw:all.map(r=>r.map((v,i)=>i===6?v:v.padEnd(widths[i])).join("")).join(eol)+eol,
    tsv:all.map(r=>r.join("\t")).join(eol)+eol};
}
