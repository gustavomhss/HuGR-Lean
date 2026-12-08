// Independent reader for readable Docker row templates; no renderer imports.
import assert from "node:assert/strict";
const headers=["CONTAINER ID","IMAGE","COMMAND","CREATED","STATUS","PORTS","NAMES"];
const fields=["ID",...headers.slice(1)];
const guide="ID=CONTAINER ID; i=row index from 0; {sN}=Data column N; {a*i+b%M:W}=affine, then optional modulo, then zero-pad; @start/step or @list selects rows.";
const integer=x=>Number.isSafeInteger(x)&&Math.abs(x)<=1e12;
const MAX_BYTES=131072;
export function decodeCompactDocker(view){
  assert.ok(typeof view==="string"&&view.isWellFormed()&&view.endsWith("\n")&&Buffer.byteLength(view)<=MAX_BYTES);
  let expanded=0;
  function reserve(part){
    expanded+=Buffer.byteLength(part);
    assert.ok(expanded<=MAX_BYTES,"expanded byte budget");
    return part;
  }
  const lines=view.slice(0,-1).split("\n");
  const head=/^Docker ([1-9][0-9]*) rows (LF|CRLF)$/.exec(lines.shift());
  assert.ok(head);
  const n=Number(head[1]);assert.ok(integer(n)&&n<=256);
  assert.equal(lines.shift(),guide);
  const at=lines.findIndex(x=>x==="Data"||x.startsWith("Data\t"));
  assert.ok(at>=0);
  const dataHeader=lines[at].split("\t").slice(1);
  assert.ok(dataHeader.length<=128);
  assert.ok(dataHeader.every((s,i)=>s==="s"+(i+1)));
  const data=lines.slice(at+1).map(line=>line.split("\t"));
  assert.equal(data.length,dataHeader.length?n:0);
  assert.ok(data.every(r=>r.length===dataHeader.length&&r.every(s=>/^[\x20-\x7e]*$/.test(s))));
  const matrix=Array.from({length:n},()=>Array(7));
  const used=new Set();
  function indices(selector){
    if(selector===undefined)return Array.from({length:n},(_,i)=>i);
    const seq=/^([0-9]+)\/([1-9][0-9]*)$/.exec(selector);
    if(seq){
      const start=Number(seq[1]),step=Number(seq[2]);
      assert.ok(integer(start)&&start<n&&integer(step)&&step<=n);
      return Array.from({length:n},(_,i)=>i).filter(i=>i>=start&&(i-start)%step===0);
    }
    assert.match(selector,/^[0-9]+(?:,[0-9]+)*$/);
    const arr=selector.split(",").map(Number);
    assert.ok(arr.every((x,i)=>integer(x)&&x<n&&(i===0||arr[i-1]<x)));
    return arr;
  }
  function expand(template,i){
    return template.split(/(\{[^{}]+\})/).map(part=>{
      if(!part.startsWith("{")){assert.ok(!/[{}]/.test(part));return part;}
      assert.ok(part.endsWith("}"));
      const key=part.slice(1,-1);
      const slot=/^s([1-9][0-9]*)$/.exec(key);
      if(slot){
        const col=Number(slot[1])-1;
        assert.ok(integer(col)&&col<dataHeader.length);
        used.add(col);return data[i][col];
      }
      const m=/^(?:(-?[0-9]+)\*)?i([+-][0-9]+)?(?:%([1-9][0-9]*))?(?::([1-9][0-9]*))?$/.exec(key);
      assert.ok(m,"unknown placeholder");
      const a=m[1]===undefined?1:Number(m[1]),b=Number(m[2]??0),mod=Number(m[3]??0),w=Number(m[4]??0);
      assert.ok([a,b,mod,w].every(integer)&&w<=16);
      let v=a*i+b;assert.ok(integer(v)&&v>=0);
      if(mod)v%=mod;
      return String(v).padStart(w,"0");
    }).map(reserve).join("");
  }
  for(const line of lines.slice(0,at)){
    const m=/^([A-Z]+)(?:@([^=]+))?=(.*)$/.exec(line);
    assert.ok(m&&fields.includes(m[1]));
    const col=fields.indexOf(m[1]);
    for(const i of indices(m[2])){
      assert.equal(matrix[i][col],undefined,"duplicate field");
      matrix[i][col]=expand(m[3],i);
    }
  }
  assert.ok(matrix.every(row=>headers.every((_,i)=>typeof row[i]==="string"&&/^[\x20-\x7e]*$/.test(row[i]))),"missing or invalid field");
  assert.equal(used.size,dataHeader.length,"unused data slot");
  const rows=[headers,...matrix],eol=head[2]==="LF"?"\n":"\r\n";
  const widths=headers.map((_,i)=>Math.max(10,...rows.map(r=>r[i].length+3)));
  const paddedBytes=rows.reduce((sum,r)=>sum+widths.slice(0,6).reduce((a,b)=>a+b,0)+r[6].length+eol.length,0);
  assert.ok(paddedBytes<=MAX_BYTES,"padded byte budget");
  return {raw:rows.map(r=>r.map((v,i)=>i===6?v:v.padEnd(widths[i])).join("")).join(eol)+eol,
    tsv:rows.map(r=>r.join("\t")).join(eol)+eol};
}
