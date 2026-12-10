// Independent V19 reader. Does not import the encoder, older pilots or
// their readers. Parse the complete document and reconstruct native padding.
import assert from "node:assert/strict";
const MAX=131072,header=["CONTAINER ID","IMAGE","COMMAND","CREATED","STATUS","PORTS","NAMES"];
const idsPattern=/^[a-f0-9]{12}(?: [a-f0-9]{12})*$/;
const safe=s=>typeof s==="string"&&/^[\x20-\x7e]*$/.test(s)&&!/[|;{}\[\]]/.test(s);
const call="hugr-lean recover structural<v";
const labels={"Image":1,"Cmd":2,"Age(s)":3,"Created":3,"Status":4,"Ports":5};
const bytes=s=>Buffer.byteLength(s,"utf8");
function number(s){assert.match(s,/^(0|[1-9]\d{0,8})$/);return Number(s)}
function sec(s,age){
  number(s);assert.notEqual(s,"0");
  const unit=s==="1"?" second":" seconds";
  return age?s+unit+" ago":"Up "+s+unit;
}
function value(label,s){
  if(label==="Age(s)")return sec(s,true);
  if(label==="Status"){
    const m=/^Up (\d+)s$/.exec(s);
    if(m)return sec(m[1],false);
  }
  return s;
}
function range(s,n){
  assert.ok(Number.isInteger(n)&&n>0&&n<=256);
  const m=/^([A-Za-z0-9][A-Za-z0-9_./-]*)\[(\d{1,9})(?:\.\.|-)(\d{1,9})\]$/.exec(s);assert.ok(m);
  const a=Number(m[2]),b=Number(m[3]),step=b>=a?1:-1;
  assert.equal(Math.abs(a-b)+1,n);
  const width=[m[2],m[3]].some(x=>x.length>1&&x.startsWith("0"))?m[2].length:0;
  const names=Array.from({length:n},(_,i)=>m[1]+String(a+i*step).padStart(width,"0"));
  assert.equal(names[0],m[1]+m[2]);assert.equal(names.at(-1),m[1]+m[3]);return {names,a,b};
}
function ids(s){assert.match(s,idsPattern);const a=s.split(" ");assert.ok(a.length<=256);return a}
function restore(rows,nameRange,eol){
  assert.ok(rows.length>0&&rows.length<=256);
  const names=range(nameRange,rows.length).names;
  rows.forEach((r,i)=>r[6]=names[i]);
  assert.ok(rows.every(r=>r.length===7&&r.every(safe)&&/^[a-f0-9]{12}$/.test(r[0])));
  assert.equal(new Set(rows.map(r=>r[0])).size,rows.length);
  const all=[header,...rows];
  const widths=header.map((_,i)=>Math.max(10,...all.map(r=>r[i].length+3)));
  const total=all.reduce((sum,r)=>sum+widths.slice(0,6).reduce((a,b)=>a+b,0)+r[6].length+eol.length,0);
  assert.ok(total<=MAX);
  return {raw:all.map(r=>r.map((v,i)=>i===6?v:v.padEnd(widths[i])).join("")).join(eol)+eol,
    tsv:all.map(r=>r.join("\t")).join(eol)+eol,rows};
}
function running(ls,eol){
  assert.equal(ls.shift(),"Image|Cmd|Age|Name/ID;Ports=");
  const shared=ls.shift().split("|");assert.equal(shared.length,4);
  const age=/^([1-9]\d*)s$/.exec(shared[2]);assert.ok(age);
  const created=sec(age[1],true),rows=[];
  const add=(group,up)=>{for(const id of ids(group)){assert.ok(rows.length<256);rows.push([id,shared[0],shared[1],created,sec(up,false),"",""])}};
  if(ls[0]==="Up s"){
    ls.shift();assert.ok(ls.length>=2);
    for(const l of ls){const m=/^(\d+):(.*)$/.exec(l);assert.ok(m);add(m[2],m[1])}
  }else{
    assert.equal(ls.length,1);const m=/^Up(\d+)s:(.*)$/.exec(ls[0]);assert.ok(m);add(m[2],m[1]);
  }
  return restore(rows,shared[3],eol);
}
function grouped(ls,eol){
  const sharedLabels=ls.shift().split("|"),sharedValues=ls.shift().split("|");
  assert.equal(sharedLabels.length,sharedValues.length);assert.equal(sharedLabels.pop(),"Names(ID order)");
  const names=sharedValues.pop(),varied=ls.shift().split("|");
  assert.equal(varied.pop(),"IDs");
  const cols=[...sharedLabels,...varied].map(l=>labels[l]);
  assert.ok(cols.every(Boolean)&&cols.length===5&&new Set(cols).size===5);
  const shared={};
  sharedLabels.forEach((l,i)=>shared[labels[l]]=value(l,sharedValues[i]));
  const rows=[];
  for(const line of ls){
    const cells=line.split("|");assert.equal(cells.length,varied.length+1);
    const group=ids(cells.pop()),v={...shared};
    varied.forEach((l,i)=>v[labels[l]]=value(l,cells[i]));
    for(const id of group){assert.ok(rows.length<256);rows.push([id,...[1,2,3,4,5].map(i=>v[i]),""])}
  }
  return restore(rows,names,eol);
}
function expandTemplate(s,r){
  if(!/[{}]/.test(s))return s;
  const m=/^([^{}]*)\{r(?:%([1-9]\d*))?\}([^{}]*)$/.exec(s);assert.ok(m);
  let v=r;
  if(m[2]){const mod=number(m[2]);assert.ok(mod>=2&&mod<=64);v%=mod}
  return m[1]+String(v)+m[3];
}
function ordered(ls,eol){
  const name=/^Names\(r, ID order\)=(.*)$/.exec(ls.shift());assert.ok(name);
  const last=/^IDs=(.*)$/.exec(ls.pop());assert.ok(last);const allIds=ids(last[1]),n=allIds.length;
  const expanded=range(name[1],n);assert.equal(expanded.a,n-1);assert.equal(expanded.b,0);
  const rows=allIds.map(id=>[id,undefined,undefined,undefined,undefined,undefined,""]);
  const notes=ls[0]&&!/^(Image|Cmd|Age\(s\)|Created|Status|Ports)=/.test(ls[0])?ls.shift():"";
  assert.equal(ls.length,5);
  let hasRuns=false,hasMod=false;
  const seen=new Set();
  for(const line of ls){
    const m=/^(Image|Cmd|Age\(s\)|Created|Status|Ports)=(.*)$/.exec(line);assert.ok(m);
    const col=labels[m[1]];assert.ok(!seen.has(col));seen.add(col);
    const parts=m[2].split("|");
    const segments=parts.length===1?[{count:n,template:parts[0]}]:parts.map(part=>{
      const run=/^([1-9]\d*)\*(.*)$/.exec(part);assert.ok(run);hasRuns=true;
      const count=number(run[1]);assert.ok(count<=n);return {count,template:run[2]};
    });
    let at=0;
    for(const seg of segments){
      if(seg.template.includes("{r%"))hasMod=true;
      assert.ok(at+seg.count<=n);
      for(let k=0;k<seg.count;k++,at++)rows[at][col]=value(m[1],expandTemplate(seg.template,n-1-at));
    }
    assert.equal(at,n);
  }
  assert.equal(seen.size,5);
  const expected=[...(hasRuns?["N* repeats"]:[]),...(hasMod?["% modulo"]:[])].join("; ");
  assert.equal(notes,expected);
  return restore(rows,name[1],eol);
}
export function decode(view){
  assert.ok(typeof view==="string"&&view.endsWith("\n")&&bytes(view)<=MAX&&!view.includes("\r"));
  const ls=view.slice(0,-1).split("\n");
  assert.equal(ls.pop(),call);
  let eol="\n";
  if(ls[0].startsWith("CRLF ")){eol="\r\n";ls[0]=ls[0].slice(5)}
  if(ls[0].startsWith("Docker9G ")||ls[0].startsWith("Docker9R ")){
    const kind=ls[0].slice(0,8);
    ls[0]=ls[0].slice(9);
    if(ls[0].startsWith("CRLF ")){eol="\r\n";ls[0]=ls[0].slice(5)}
    return kind==="Docker9G"?grouped(ls,eol):ordered(ls,eol);
  }
  return running(ls,eol);
}
