// Independent readers for the two experimental human-readable formats.
import assert from "node:assert/strict";
const columns=["CONTAINER ID","IMAGE","COMMAND","CREATED","STATUS","PORTS","NAMES"];
export function decodeDocker(view) {
  assert.ok(view.endsWith("\n"));
  const lines=view.slice(0,-1).split("\n");
  const first=lines.shift();
  assert.ok(first==="Docker TSV LF"||first==="Docker TSV CRLF");
  const eol=first.endsWith("CRLF")?"\r\n":"\n";
  const all=new Map(),pre=new Map(),post=new Map(),maps=new Map();
  let active;
  const pair=(s)=>{
    const i=s.indexOf("=");
    assert.ok(i>0);
    return [s.slice(0,i),s.slice(i+1)];
  };
  const put=(m,k,v)=>{assert.ok(columns.includes(k)&&!m.has(k));m.set(k,v);};
  while(lines.length) {
    const [tag,...parts]=lines.shift().split("\t");
    if(tag==="Columns"){active=parts;break;}
    if(tag==="All rows"||tag==="Prefix"||tag==="Suffix"){
      assert.ok(parts.length>0);
      const map=tag==="All rows"?all:tag==="Prefix"?pre:post;
      for(const item of parts)put(map,...pair(item));
    } else if(tag==="Map"){
      const [col,...entries]=parts,dict=new Map();
      assert.ok(entries.length>=2);
      for(const entry of entries){const [key,v]=pair(entry);assert.match(key,/^[a-z]$/);assert.ok(!dict.has(key));dict.set(key,v);}
      put(maps,col,dict);
    } else assert.fail("unknown directive");
  }
  assert.deepEqual(active,columns.filter(c=>!all.has(c)));
  for(const c of all.keys())assert.ok(!pre.has(c)&&!post.has(c)&&!maps.has(c));
  assert.ok(lines.length>0);
  const rows=[columns,...lines.map(line=>{
    const cells=line.split("\t");
    assert.equal(cells.length,active.length);
    return columns.map(c=>{
      if(all.has(c))return all.get(c);
      let value=cells[active.indexOf(c)];
      if(maps.has(c)){const dict=maps.get(c);assert.ok(dict.has(value));value=dict.get(value);}
      return (pre.get(c)??"")+value+(post.get(c)??"");
    });
  })];
  const widths=columns.map((_,i)=>Math.max(10,...rows.map(r=>r[i].length+3)));
  // Restore the admitted producer's original padding, order and line endings.
  const raw=rows.map(row=>row.map((cell,i)=>i===6?cell:cell.padEnd(widths[i])).join("")).join(eol)+eol;
  return {raw,tsv:rows.map(r=>r.join("\t")).join(eol)+eol,rows};
}
export function decodeTurbo(view) {
  const header="Turbo refs (replace @n; with the listed exact strings)\n";
  assert.ok(view.startsWith(header));
  const marker=view.indexOf("\n---\n",header.length);
  assert.ok(marker>=0);
  const defs=view.slice(header.length,marker).split("\n");
  const dict=new Map();
  for(const line of defs){
    const m=/^(@[1-9][0-9]*;)=(.+)$/.exec(line);
    assert.ok(m&&!dict.has(m[1]));
    const value=JSON.parse(m[2]);
    assert.equal(typeof value,"string");
    assert.ok(value.length>0&&!/@[1-9][0-9]*;/.test(value));
    dict.set(m[1],value);
  }
  assert.ok(dict.size>0);
  const used=new Set();
  const body=view.slice(marker+5).replace(/@[1-9][0-9]*;/g,ref=>{
    assert.ok(dict.has(ref),"undefined reference");
    used.add(ref);return dict.get(ref);
  });
  assert.equal(used.size,dict.size,"unused definitions");
  return body;
}
