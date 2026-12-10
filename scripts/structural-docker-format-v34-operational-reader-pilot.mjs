// Independent visible-field parser. No encoder import. There is
// deliberately no full-field inverse from a partial display.
import assert from "node:assert/strict";
const safe=s=>typeof s==="string"&&s.length<=2048&&/^[\x20-\x7e]*$/.test(s);
const name=/^[A-Za-z0-9][A-Za-z0-9_.-]*$/;
const canonical=s=>{const v=JSON.parse(s);assert.equal(JSON.stringify(v),s);return v;};
const list=v=>{assert.ok(Array.isArray(v)&&v.length&&v.every(safe));return v;};
function expand(label,tag,text,n){
  if(tag==="range(inclusive)"){
    assert.equal(label,"Names");
    const m=/^([A-Za-z0-9_.-]*)\[(\d{1,9})\.\.(\d{1,9})\]$/.exec(text);assert.ok(m);
    const a=Number(m[2]),b=Number(m[3]),step=b>=a?1:-1;
    assert.equal(Math.abs(a-b)+1,n);
    const w=[m[2],m[3]].some(v=>v.length>1&&v.startsWith("0"))?m[2].length:0;
    const values=Array.from({length:n},(_,i)=>m[1]+String(a+i*step).padStart(w,"0"));
    assert.equal(values[0],m[1]+m[2]);assert.equal(values.at(-1),m[1]+m[3]);return values;
  }
  const v=canonical(text);
  if(!tag){assert.ok(safe(v));return Array(n).fill(v);}
  if(tag==="list"){const a=list(v);assert.equal(a.length,n);return a;}
  if(tag==="cycle"){
    const a=list(v);assert.ok(a.length<n&&a.length>=2);
    return Array.from({length:n},(_,i)=>a[i%a.length]);
  }
  if(tag==="runs(count,value)"){
    assert.ok(Array.isArray(v)&&v.length>=2&&v.length<=n);
    const a=[];
    for(const entry of v){
      assert.ok(Array.isArray(entry)&&entry.length===2&&Number.isSafeInteger(entry[0])&&entry[0]>0&&entry[0]<=n-a.length&&safe(entry[1]));
      for(let i=0;i<entry[0];i++)a.push(entry[1]);
    }
    assert.equal(a.length,n);return a;
  }
  if(tag==="product(left-fast)"||tag==="product(right-fast)"){
    assert.equal(label,"Names");assert.ok(Array.isArray(v)&&v.length===3&&["-","_"].includes(v[1]));
    const a=list(v[0]),b=list(v[2]),sep=v[1];
    assert.ok(a.length>=2&&b.length>=2&&a.length*b.length===n&&new Set(a).size===a.length&&new Set(b).size===b.length);
    assert.ok([...a,...b].every(x=>x.length&&!x.includes(sep)));
    return tag==="product(left-fast)"?b.flatMap(y=>a.map(x=>x+sep+y)):a.flatMap(x=>b.map(y=>x+sep+y));
  }
  if(tag==="sparse(row;else empty)"){
    assert.equal(label,"Ports");
    assert.ok(v&&typeof v==="object"&&!Array.isArray(v));
    const entries=Object.entries(v);assert.ok(entries.length>0&&entries.length<n);
    const a=Array(n).fill("");
    for(const [k,value] of entries){
      assert.match(k,/^[1-9][0-9]*$/);const i=Number(k);
      assert.ok(Number.isSafeInteger(i)&&i<=n&&safe(value)&&value.length);a[i-1]=value;
    }
    return a;
  }
  throw Error("unknown column encoding");
}
export function readView(view){
  assert.ok(typeof view==="string"&&view.endsWith("\n")&&!view.includes("\r")&&Buffer.byteLength(view)<=131072);
  const lines=view.slice(0,-1).split("\n");
  const h=/^(docker ps(?: -a| --all)?) partial (no-id|operations|roster) \(([1-9]\d*) rows; raw line=row\+1\)$/.exec(lines.shift());assert.ok(h);
  const n=Number(h[3]);assert.ok(n<=256);
  const f=/^\[full output: hugr-lean recall ([a-f0-9]{32})\]$/.exec(lines.pop());assert.ok(f);
  const fields=new Map();
  for(const line of lines){
    const m=/^(Names|State\(no times\)|Image|Command|Created|Status|Ports)(?: (list|cycle|runs\(count,value\)|range\(inclusive\)|product\((?:left-fast|right-fast)\)|sparse\(row;else empty\)))?=(.*)$/.exec(line);
    assert.ok(m&&!fields.has(m[1]));
    fields.set(m[1],expand(m[1],m[2]??"",m[3],n));
  }
  const expected=h[2]==="no-id"?["Names","Image","Command","Created","Status","Ports"]:
    h[2]==="operations"?["Names","State(no times)","Image","Ports"]:["Names","State(no times)"];
  assert.deepEqual([...fields.keys()],expected);
  const names=fields.get("Names");assert.ok(names.every(v=>name.test(v))&&new Set(names).size===n);
  const states=fields.get("State(no times)");
  if(states)assert.ok(states.every(s=>/^(?:Created|Dead|Removal In Progress|Up(?: \((?:Paused|healthy|unhealthy|health: starting)\))?|(?:Exited|Restarting) \(-?[0-9]+\))$/.test(s)));
  assert.ok([...fields.values()].every(a=>a.length===n&&a.every(safe)));
  return {command:h[1],tier:h[2],n,id:f[1],fields};
}
