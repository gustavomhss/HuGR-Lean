// Independent exact reader for experimental row-vector representations.
// It does not import the renderer, tokenizer, corpus, or previous reducer.
import assert from "node:assert/strict";
const columns=["CONTAINER ID","IMAGE","COMMAND","CREATED","STATUS","PORTS","NAMES"];
const guide='Row i: join parts; strings literal; ["v",...] values (numbers decimal); ["r",start,step,width?] decimal range; ["c",...] cycle; {"g":[[count,indices,pattern],...]} groups (0-based indices); ["@",id] vector alias.';
const int=(x)=>Number.isSafeInteger(x)&&Math.abs(x)<=1e12;
const MAX_BYTES=131072;
const scalar=x=>{
  assert.ok(typeof x==="string"||int(x),"invalid vector value");
  return String(x);
};
function reader(defs){
  let expanded=0;
  function reserve(value,count=1){
    assert.ok(value.isWellFormed(),"invalid Unicode");
    expanded+=Buffer.byteLength(value)*count;
    assert.ok(expanded<=MAX_BYTES,"expanded byte budget");
    return value;
  }
  function values(a){return a.map(s=>reserve(s));}
  const used=new Set();
  function vector(v,n,allowRef=true){
    assert.ok(Array.isArray(v)&&n>=1&&n<=256);
    const [tag,...args]=v;
    if(tag==="@"){
      assert.ok(allowRef&&args.length===1&&int(args[0])&&defs.has(args[0]),"invalid vector alias");
      used.add(args[0]);return vector(defs.get(args[0]),n,false);
    }
    if(tag==="v"){
      assert.equal(args.length,n,"vector count");
      return values(args.map(scalar));
    }
    if(tag==="c"){
      assert.ok(args.length>=1&&args.length<n,"cycle size");
      const a=args.map(scalar);
      return values(Array.from({length:n},(_,i)=>a[i%a.length]));
    }
    if(tag==="r"){
      assert.ok(args.length===2||args.length===3,"range arity");
      const [start,step,width=0]=args;
      assert.ok(int(start)&&int(step)&&int(width)&&width>=0&&width<=16,"range values");
      return values(Array.from({length:n},(_,i)=>{
        const x=start+i*step;
        assert.ok(int(x)&&x>=0,"range bounds");
        return String(x).padStart(width,"0");
      }));
    }
    assert.fail("unknown vector tag");
  }
  function pattern(p,n,depth=0){
    assert.ok(depth<=4,"nested pattern bound");
    if(typeof p==="string")return Array(n).fill(reserve(p,n));
    if(Array.isArray(p)){
      assert.ok(p.length>0&&p.length<=256);
      const parts=p.map(part=>typeof part==="string"?Array(n).fill(reserve(part,n)):vector(part,n));
      return Array.from({length:n},(_,i)=>parts.map(values=>values[i]).join(""));
    }
    assert.ok(p&&typeof p==="object"&&Object.keys(p).length===1&&Array.isArray(p.g),"invalid group pattern");
    assert.ok(p.g.length>=2&&p.g.length<=16);
    const result=Array(n),seen=new Set();
    for(const group of p.g){
      assert.ok(Array.isArray(group)&&group.length===3);
      const [count,indices,body]=group;
      assert.ok(int(count)&&count>=1&&count<=n);
      const ids=vector(indices,count).map(s=>{
        assert.match(s,/^(?:0|[1-9][0-9]*)$/);
        const x=Number(s);assert.ok(int(x)&&x<n&&!seen.has(x),"duplicate or out-of-range row");
        seen.add(x);return x;
      });
      assert.ok(ids.every((x,i)=>i===0||ids[i-1]<x),"unordered group indices");
      const values=pattern(body,count,depth+1);
      ids.forEach((id,i)=>{result[id]=values[i];});
    }
    assert.equal(seen.size,n,"missing row");
    return result;
  }
  return {pattern,reserve,finish:()=>assert.equal(used.size,defs.size,"unused vector alias")};
}
export function decodeVectorView(view){
  assert.ok(typeof view==="string"&&view.isWellFormed()&&view.endsWith("\n")&&Buffer.byteLength(view)<=MAX_BYTES);
  const lines=view.slice(0,-1).split("\n");
  const title=lines.shift();
  const d=/^Docker ([1-9][0-9]*) rows (LF|CRLF)$/.exec(title);
  const t=/^Turbo ([1-9][0-9]*) blocks$/.exec(title);
  assert.ok(d||t,"invalid view title");
  const n=Number((d??t)[1]);
  assert.ok(int(n)&&n<=256);
  assert.equal(lines.shift(),guide,"invalid guide");
  const defs=new Map();
  while(lines[0]?.startsWith("@")){
    const m=/^@([1-9][0-9]*)=(.+)$/.exec(lines.shift());
    assert.ok(m&&Number(m[1])===defs.size+1&&defs.size<64,"invalid alias definition");
    const v=JSON.parse(m[2]);
    assert.ok(Array.isArray(v)&&["v","c","r"].includes(v[0]));
    defs.set(Number(m[1]),v);
  }
  const r=reader(defs);
  const parse=(line,key)=>{
    assert.ok(line?.startsWith(key+"="),"unexpected field: "+key);
    return JSON.parse(line.slice(key.length+1));
  };
  if(d){
    const vectors=columns.map(c=>r.pattern(parse(lines.shift(),c),n));
    assert.equal(lines.length,0);
    r.finish();
    const rows=[columns,...Array.from({length:n},(_,i)=>vectors.map(v=>v[i]))];
    assert.ok(rows.every(row=>row.every(s=>/^[\x20-\x7e]*$/.test(s))),"invalid table cell");
    const widths=columns.map((_,i)=>Math.max(10,...rows.map(row=>row[i].length+3)));
    const eol=d[2]==="LF"?"\n":"\r\n";
    const paddedBytes=rows.reduce((sum,row)=>sum+widths.slice(0,6).reduce((a,b)=>a+b,0)+row[6].length+eol.length,0);
    assert.ok(paddedBytes<=MAX_BYTES,"padded byte budget");
    return {kind:"docker",raw:rows.map(row=>row.map((s,i)=>i===6?s:s.padEnd(widths[i])).join("")).join(eol)+eol,
      tsv:rows.map(row=>row.join("\t")).join(eol)+eol};
  }
  const prefix=parse(lines.shift(),"Prefix");
  const suffix=parse(lines.pop(),"Suffix");
  assert.equal(typeof prefix,"string");assert.equal(typeof suffix,"string");
  r.reserve(prefix);r.reserve(suffix);
  assert.ok(lines.length>0&&lines.length<=1024);
  const parts=lines.map(line=>r.pattern(parse(line,"Part"),n));
  r.finish();
  const blocks=Array.from({length:n},(_,i)=>parts.map(part=>part[i]).join(""));
  assert.ok(blocks.every(b=>/^::group::[^\r\n]+\r?\n/.test(b)&&/::endgroup::\r?\n$/.test(b)),"invalid task block");
  return {kind:"turbo",raw:prefix+blocks.join("")+suffix};
}
