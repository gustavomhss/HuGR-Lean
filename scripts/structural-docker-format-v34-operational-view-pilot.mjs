// Alternative semantic contract, research only. One column vocabulary,
// three fixed information levels. Never present an omitted ID as visible.
import assert from "node:assert/strict";
const HEAD=["CONTAINER ID","IMAGE","COMMAND","CREATED","STATUS","PORTS","NAMES"];
export const tiers=["no-id","operations","roster"];
const safe=s=>typeof s==="string"&&s.length<=2048&&/^[\x20-\x7e]*$/.test(s);
const equal=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
const same=a=>a.every(v=>v===a[0]);
const name=/^[A-Za-z0-9][A-Za-z0-9_.-]*$/;
function state(s){
  if(["Created","Dead","Removal In Progress"].includes(s))return s;
  const m=/^(Exited|Restarting) \((-?[0-9]+)\) .+ ago$/.exec(s);
  if(m)return m[1]+" ("+m[2]+")";
  const u=/^Up .+?( \((?:Paused|healthy|unhealthy|health: starting)\))?$/.exec(s);
  assert.ok(u,"unsupported state");
  return "Up"+(u[1]??"");
}
function nameRange(values){
  if(values.length<2)return;
  const a=values.map(v=>/^(.*?)(\d{1,9})$/.exec(v));
  if(a.some(v=>!v)||!same(a.map(v=>v[1])))return;
  const start=Number(a[0][2]),end=Number(a.at(-1)[2]),step=end>=start?1:-1;
  const width=a.some(v=>v[2].length>1&&v[2].startsWith("0"))?a[0][2].length:0;
  if(Math.abs(start-end)+1!==values.length||!a.every((v,i)=>v[2]===String(start+i*step).padStart(width,"0")))return;
  return a[0][1]+"["+a[0][2]+".."+a.at(-1)[2]+"]";
}
function nameProducts(values){
  const out=[];
  for(const sep of ["-","_"]){
    const parts=values.map(v=>v.split(sep));
    if(!parts.every(v=>v.length===2&&v.every(Boolean)))continue;
    const left=[...new Set(parts.map(v=>v[0]))],right=[...new Set(parts.map(v=>v[1]))];
    if(left.length<2||right.length<2||left.length*right.length!==values.length)continue;
    for(const order of ["left-fast","right-fast"]){
      const expanded=order==="left-fast"?right.flatMap(b=>left.map(a=>a+sep+b)):left.flatMap(a=>right.map(b=>a+sep+b));
      if(equal(expanded,values))out.push(["product("+order+")",JSON.stringify([left,sep,right])]);
    }
  }
  return out;
}
function column(label,a,count){
  assert.ok(a.length&&a.length<=256&&a.every(safe));
  const forms=[];
  const add=(tag,v)=>forms.push(label+(tag?" "+tag:"")+"="+v);
  if(same(a))add("",JSON.stringify(a[0]));
  else{
    add("list",JSON.stringify(a));
    // Exact prefix of a repeated cycle, including an incomplete final cycle.
    for(let k=2;k<a.length;k++)if(a.every((v,i)=>v===a[i%k])){
      add("cycle",JSON.stringify(a.slice(0,k)));break;
    }
    const runs=[];
    for(let i=0;i<a.length;){
      let j=i+1;while(j<a.length&&a[j]===a[i])j++;
      runs.push([j-i,a[i]]);i=j;
    }
    if(runs.length<a.length)add("runs(count,value)",JSON.stringify(runs));
    if(label==="Names"){
      const range=nameRange(a);if(range)add("range(inclusive)",range);
      for(const [tag,v] of nameProducts(a))add(tag,v);
    }
    if(label==="Ports"){
      const entries=a.flatMap((v,i)=>v?[[i+1,v]]:[]);
      if(entries.length&&entries.length<a.length)
        add("sparse(row;else empty)",JSON.stringify(Object.fromEntries(entries)));
    }
  }
  // Only these simple semantics. Score actual complete field syntax.
  return forms.map(line=>({line,tokens:count(line)})).sort((a,b)=>a.tokens-b.tokens||a.line.length-b.line.length||a.line.localeCompare(b.line))[0].line;
}
export function buildBody(tsv,command,tier,count){
  assert.ok(tiers.includes(tier)&&["docker ps","docker ps -a","docker ps --all"].includes(command));
  const eol=tsv.endsWith("\r\n")?"\r\n":"\n";
  assert.ok(tsv.endsWith(eol));
  const matrix=tsv.slice(0,-eol.length).split(eol).map(v=>v.split("\t"));
  assert.deepEqual(matrix.shift(),HEAD);
  assert.ok(matrix.length>0&&matrix.length<=256&&matrix.every(r=>r.length===7&&r.every(safe)&&/^[a-f0-9]{12}$/.test(r[0])));
  const names=matrix.map(r=>r[6]);assert.ok(names.every(v=>name.test(v))&&new Set(names).size===names.length,"ambiguous actionable name");
  const fields=[["Names",names]];
  if(tier==="no-id"){
    for(const [label,k] of [["Image",1],["Command",2],["Created",3],["Status",4],["Ports",5]])fields.push([label,matrix.map(r=>r[k])]);
  }else{
    fields.push(["State(no times)",matrix.map(r=>state(r[4]))]);
    if(tier==="operations")fields.push(["Image",matrix.map(r=>r[1])],["Ports",matrix.map(r=>r[5])]);
  }
  const body=[command+" partial "+tier+" ("+matrix.length+" rows; raw line=row+1)",
    ...fields.map(([k,v])=>column(k,v,count))].join("\n")+"\n";
  assert.ok(Buffer.byteLength(body)<131072);return body;
}
export function attach(body,id){
  assert.match(id,/^[a-f0-9]{32}$/);
  return body+"[full output: hugr-lean recall "+id+"]\n";
}
