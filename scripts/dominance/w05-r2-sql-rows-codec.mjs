// R2 research only: bounded exact cross-column relations and integer representations.
// Derived from internal MIT R1 at cd1d0b8579b40b532ffa743a1b3c4f4ee33e829b.
import {createHash} from "node:crypto";
import {parseJson} from "../../src/core/structured-json.ts";
import {safeJsonText} from "../../src/profiles/kubectl-pods-json-model.ts";
const LIMIT=1024*1024,MAX_ROWS=512,MAX_COLS=32;
const bytes=s=>Buffer.byteLength(s,"utf8");
const sha=s=>createHash("sha256").update(s).digest("hex");
const alphabet="0123456789abcdefghijklmnopqrstuvwxyz";
const marker="# Exact SQL rows R2 ";
const legend="# Ordered columns follow the layout metadata. V=literal cells; C=constant; K=dictionary and per-row base36 indices; R=[count,cell] runs; Z=start,step exact integers; P=string prefix and suffixes. JSON cells are original scalar lexemes; CSV cells are strings containing exact raw field text. Reassemble rows with layout and verify original SHA-256. I=unquoted CSV integer cells; D=base+offsets; M=signed magnitudes base+offsets with sign bits (1 negative); G=[count,start,step] exact integer runs. B=[earlier column,start,length,prefix,mask,tails,others]: UTF-16 slice with prefix and suffix; mask null means all rows, 1 selects a derived row, 0 consumes the next other cell. Tails and others are ordinary column expressions.";
const integer=/^(?:0|-?[1-9][0-9]{0,23})$/u;

function jsonRows(source){
  const root=parseJson(source);
  if(root?.kind!=="array"||!root.items.length||root.items.length>MAX_ROWS)return;
  const first=root.items[0];
  if(first.kind!=="object"||!first.entries.length||first.entries.length>MAX_COLS)return;
  const columns=first.entries.map(e=>e.name),parts=[];
  function layout(row){
    if(row.kind!=="object"||row.entries.length!==columns.length||
       row.entries.some((e,i)=>e.name!==columns[i]||e.value.kind!=="scalar"))return;
    const gaps=[],cells=[];let at=row.span[0];
    for(const e of row.entries){gaps.push(source.slice(at,e.value.span[0]));cells.push(source.slice(...e.value.span));at=e.value.span[1];}
    gaps.push(source.slice(at,row.span[1]));
    return {gaps,cells};
  }
  const initial=layout(first);if(!initial)return;
  parts.push(...initial.gaps);
  const rows=[],before=source.slice(0,first.span[0]),after=source.slice(root.items.at(-1).span[1]);
  const between=root.items.length>1?source.slice(first.span[1],root.items[1].span[0]):",";
  for(let i=0;i<root.items.length;i++){
    const row=root.items[i],parsed=layout(row);
    if(!parsed||parsed.gaps.some((x,j)=>x!==parts[j]))return;
    if(i&&source.slice(root.items[i-1].span[1],row.span[0])!==between)return;
    rows.push(parsed.cells);
  }
  return {meta:{format:"json",rows:rows.length,columns,before,between,after,parts},rows};
}

// Strict finite CSV scanner; retain quoting and delimiters, not inferred SQL types.
function csvRows(source){
  const records=[],ends=[];let fields=[],at=0;
  function finish(end){
    if(fields.length>MAX_COLS||records.length>=MAX_ROWS+1)throw Error("row bound");
    records.push(fields);ends.push(end);fields=[];
  }
  while(at<source.length){
    const start=at;
    if(source[at]==='"'){
      at++;let closed=false;
      while(at<source.length){
        if(source[at]!=='"'){at++;continue;}
        at++;
        if(source[at]==='"'){at++;continue;}
        closed=true;break;
      }
      if(!closed)return;
    }else{
      while(at<source.length&&source[at]!==","&&source[at]!=="\n"&&source[at]!=="\r"){
        if(source[at]==='"')return;at++;
      }
    }
    fields.push(source.slice(start,at));
    if(fields.length>MAX_COLS)return;
    const next=source[at];
    if(next===","){at++;if(at===source.length)return;continue;}
    if(next==="\n"){at++;finish("\n");continue;}
    if(next==="\r"&&source[at+1]==="\n"){at+=2;finish("\r\n");continue;}
    return; // require complete record terminator; no guessed EOF field
  }
  if(fields.length||records.length<2||records.length>MAX_ROWS+1)return;
  const header=records[0],eol=ends[0],columns=header.map(s=>s.startsWith('"')?s.slice(1,-1).replaceAll('""','"'):s);
  if(!columns.length||columns.some(s=>!s)||new Set(columns).size!==columns.length||
     records.some(r=>r.length!==columns.length)||ends.some(s=>s!==eol))return;
  return {meta:{format:"csv",rows:records.length-1,columns,header:header.join(",")+eol,eol},
    rows:records.slice(1).map(r=>r.map(s=>JSON.stringify(s)))};
}
function parseSource(source,format){
  if(typeof source!=="string"||source.length>LIMIT||!safeJsonText(source))return;
  if(format==="json")return jsonRows(source);
  if(format==="csv")return csvRows(source);
}
const arr=a=>"["+a.join(",")+"]";
function exactString(raw){
  try{const x=JSON.parse(raw);return typeof x==="string"&&JSON.stringify(x)===raw?x:undefined;}catch{return undefined;}
}
function commonPrefix(values){
  let p=values[0];
  for(const s of values){let i=0;while(i<p.length&&i<s.length&&p[i]===s[i])i++;p=p.slice(0,i);}
  if(/[\ud800-\udbff]$/u.test(p))p=p.slice(0,-1);
  return p;
}
function column(values,format,tc){
  const n=values.length,options=['["V",'+arr(values)+']'];
  const dictionary=[...new Set(values)];
  if(dictionary.length===1)options.push('["C",'+values[0]+']');
  if(dictionary.length>1&&dictionary.length<=36&&dictionary.length<n){
    const ids=new Map(dictionary.map((x,i)=>[x,alphabet[i]]));
    options.push('["K",'+arr(dictionary)+','+JSON.stringify(values.map(x=>ids.get(x)).join(""))+']');
  }
  const runs=[];
  for(let i=0;i<n;){let j=i+1;while(j<n&&values[j]===values[i])j++;runs.push("["+(j-i)+","+values[i]+"]");i=j;}
  if(runs.length<n)options.push('["R",'+arr(runs)+']');
  const nums=format==="csv"?values.map(exactString):values;
  if(n>=3&&nums.every(x=>typeof x==="string"&&integer.test(x))){
    const v=nums.map(BigInt),step=v[1]-v[0];
    if(step!==0n&&integer.test(String(step))&&v.every((x,i)=>x===v[0]+BigInt(i)*step))
      options.push('["Z",'+v[0]+','+step+']');
    if(format==="csv")options.push('["I",'+arr(nums)+']');
    const minimum=v.reduce((a,b)=>a<b?a:b);
    for(const base of new Set([minimum,v[0]])){
      const delta=v.map(x=>String(x-base));
      if(delta.every(x=>integer.test(x)))options.push('["D",'+base+','+arr(delta)+']');
    }
    const abs=v.map(x=>x<0n?-x:x),base=abs.reduce((a,b)=>a<b?a:b),offsets=abs.map(x=>String(x-base));
    if(offsets.every(x=>integer.test(x)))
      options.push('["M",'+base+','+arr(offsets)+','+JSON.stringify(v.map(x=>x<0n?"1":"0").join(""))+']');
    const segments=[];
    for(let i=0;i<n;){
      let j=i+1,d=0n;
      if(i+2<n&&v[i+2]-v[i+1]===v[i+1]-v[i]){
        d=v[i+1]-v[i];j=i+3;
        while(j<n&&v[j]-v[j-1]===d)j++;
      }
      if(!integer.test(String(d)))throw Error("run step");
      segments.push("["+(j-i)+","+v[i]+","+d+"]");i=j;
    }
    if(segments.length*3<n)options.push('["G",'+arr(segments)+']');
  }
  const strings=values.map(exactString);
  if(n>=3&&strings.every(x=>x!==undefined)){
    const p=commonPrefix(strings);
    if(p.length>=4)options.push('["P",'+JSON.stringify(p)+','+JSON.stringify(strings.map(s=>s.slice(p.length)))+']');
  }
  let best=options[0],cost=tc(best);
  for(const s of options.slice(1)){const c=tc(s);if(c<cost){best=s;cost=c;}}
  return best;
}
// Find exact repeated lexical substrings, never infer a hash, field type or value.
function longest(a,b,budget){
  if(a.length>256||b.length>256||a.length<8||b.length<8)return;
  if(a.length*b.length>budget.left)return;
  budget.left-=a.length*b.length;
  const prev=new Uint16Array(b.length+1),curr=new Uint16Array(b.length+1);
  let best=0,ai=0,bi=0;
  for(let i=1;i<=a.length;i++){
    for(let j=1;j<=b.length;j++){
      curr[j]=a.charCodeAt(i-1)===b.charCodeAt(j-1)?prev[j-1]+1:0;
      if(curr[j]>best){best=curr[j];ai=i-best;bi=j-best;}
    }
    prev.set(curr);curr.fill(0);
  }
  if(best>=8)return {start:ai,length:best,prefix:b.slice(0,bi)};
}
function crossColumn(values,earlier,format,tc,budget){
  let best=column(values,format,tc),bestCost=tc(best);
  const target=values.map(exactString),n=target.length;
  const samples=[...new Set([...Array.from({length:Math.min(n,6)},(_,i)=>i),
    ...Array.from({length:Math.min(n,12)},(_,i)=>Math.floor(i*(n-1)/Math.max(1,Math.min(n,12)-1)))])];
  for(let j=0;j<earlier.length;j++){
    const other=earlier[j].map(exactString),seen=new Set();
    for(const i of samples){
      const a=other[i],b=target[i];if(a===undefined||b===undefined)continue;
      const rel=longest(a,b,budget);if(!rel)continue;
      const {start,length,prefix}=rel,id=JSON.stringify(rel);
      if(seen.has(id))continue;
      seen.add(id);if(seen.size>6)break;
      if(n*(length+prefix.length+1)>budget.left)break;
      budget.left-=n*(length+prefix.length+1);
      const tails=[],others=[],mask=[];
      for(let r=0;r<n;r++){
        const src=other[r],dst=target[r];
        if(src!==undefined&&dst!==undefined&&src.length>=start+length){
          const slice=src.slice(start,start+length),p=prefix+slice;
          if(dst.startsWith(p)){
            const tail=dst.slice(p.length);
            if(JSON.stringify(p+tail)===values[r]){tails.push(JSON.stringify(tail));mask.push("1");continue;}
          }
        }
        others.push(values[r]);mask.push("0");
      }
      if(tails.length<4||tails.length*5<n)continue;
      const relation='["B",'+[j,start,length,JSON.stringify(prefix),others.length?JSON.stringify(mask.join("")):"null",
        column(tails,"json",tc),others.length?column(others,format,tc):"null"].join(",")+']';
      const cost=tc(relation);
      if(cost<bestCost){best=relation;bestCost=cost;}
    }
  }
  return best;
}
export function encodeRowsR2(source,format,count){
  try{
    const parsed=parseSource(source,format);
    if(!parsed||parsed.rows.length<4)return;
    let calls=0,tokenBytes=0;
    const tc=s=>{
      const size=bytes(s);if(size>LIMIT||++calls>50000||(tokenBytes+=size)>32*LIMIT)throw Error("candidate bound");
      const n=count(s);if(!Number.isSafeInteger(n)||n<=0||n>bytes(s))throw Error("counter");
      return n;
    };
    const {meta,rows}=parsed,columns=meta.columns.map((_,i)=>rows.map(r=>r[i]));
    const work={left:8*LIMIT};
    const encoded=columns.map((values,i)=>crossColumn(values,columns.slice(0,i),format,tc,work));
    const view=[marker+bytes(source)+" "+sha(source),legend,JSON.stringify(meta),...encoded,""].join("\n");
    if(bytes(view)>=bytes(source)||tc(view)>=tc(source)||decodeRowsR2(view)!==source)return;
    return view;
  }catch{return undefined;}
}
function raw(node,line){return line.slice(...node.span);}
const value=n=>n?.kind==="scalar"?n.value:undefined;
function canonicalInt(node,line){
  if(node?.kind!=="scalar")throw Error("integer");
  const s=raw(node,line);if(!integer.test(s))throw Error("integer");return BigInt(s);
}
function decodeColumn(line,meta,remaining,earlier=[],nested=false){
  const root=parseJson(line);
  if(root?.kind!=="array")throw Error("column");
  const a=root.items,kind=value(a[0]),n=meta.rows,format=meta.format;
  let result=[];
  const cell=node=>{
    if(node?.kind!=="scalar")throw Error("non-scalar");
    const s=raw(node,line);
    if(format==="csv"&&exactString(s)===undefined)throw Error("CSV raw cell");
    return s;
  };
  function add(x,k=1){
    if(!Number.isSafeInteger(k)||k<1||k>n-result.length)throw Error("row count");
    const rawSize=bytes(x)*k;
    if(rawSize>remaining.value)throw Error("expansion");
    remaining.value-=rawSize;
    for(let j=0;j<k;j++)result.push(x);
  }
  if(kind==="V"&&a.length===2&&a[1].kind==="array"){
    for(const x of a[1].items)add(cell(x));
  }else if(kind==="C"&&a.length===2)add(cell(a[1]),n);
  else if(kind==="K"&&a.length===3&&a[1].kind==="array"){
    const d=a[1].items.map(cell),codes=value(a[2]);
    if(d.length<2||d.length>36||new Set(d).size!==d.length||typeof codes!=="string"||codes.length!==n)throw Error("dictionary");
    for(const ch of codes){const i=alphabet.indexOf(ch);if(i<0||i>=d.length)throw Error("index");add(d[i]);}
  }else if(kind==="R"&&a.length===2&&a[1].kind==="array"){
    for(const pair of a[1].items){
      if(pair.kind!=="array"||pair.items.length!==2)throw Error("run");
      const k=canonicalInt(pair.items[0],line);
      if(k<1n||k>BigInt(n))throw Error("run count");add(cell(pair.items[1]),Number(k));
    }
  }else if(kind==="I"&&a.length===2&&format==="csv"&&a[1].kind==="array"){
    for(const x of a[1].items)add(JSON.stringify(String(canonicalInt(x,line))));
  }else if((kind==="D"||kind==="M")&&a.length===(kind==="M"?4:3)&&a[2].kind==="array"){
    const base=canonicalInt(a[1],line),signs=kind==="M"?value(a[3]):null;
    if(kind==="M"&&(base<0n||typeof signs!=="string"||signs.length!==n||!/^[01]+$/u.test(signs)))throw Error("sign bits");
    for(let i=0;i<a[2].items.length;i++){
      const d=canonicalInt(a[2].items[i],line);
      if(kind==="M"&&d<0n)throw Error("magnitude");
      const v=(base+d)*(signs?.[i]==="1"?-1n:1n),s=String(v);
      if(!integer.test(s)||v===0n&&signs?.[i]==="1")throw Error("delta range");
      add(format==="csv"?JSON.stringify(s):s);
    }
  }else if(kind==="G"&&a.length===2&&a[1].kind==="array"){
    for(const run of a[1].items){
      if(run.kind!=="array"||run.items.length!==3)throw Error("integer run");
      const k=canonicalInt(run.items[0],line),start=canonicalInt(run.items[1],line),step=canonicalInt(run.items[2],line);
      if(k<1n||k>BigInt(n-result.length))throw Error("run count");
      for(let i=0n;i<k;i++){
        const s=String(start+i*step);if(!integer.test(s))throw Error("integer run range");
        add(format==="csv"?JSON.stringify(s):s);
      }
    }
  }else if(kind==="B"&&a.length===8&&!nested){
    const j=canonicalInt(a[1],line),offset=canonicalInt(a[2],line),length=canonicalInt(a[3],line);
    if(j<0n||j>=BigInt(earlier.length)||offset<0n||offset>256n||length<8n||offset+length>256n)throw Error("relation index");
    const p=value(a[4]),mask=value(a[5]);
    if(typeof p!=="string"||p.length>256||!(mask===null||typeof mask==="string"&&mask.length===n&&/^[01]+$/u.test(mask)))throw Error("relation mask");
    const bits=mask===null?"1".repeat(n):mask,k=bits.split("1").length-1;
    if(k<4||k*5<n||a[6].kind!=="array"||(k===n?value(a[7])!==null:a[7].kind!=="array"))throw Error("relation cardinality");
    const tails=decodeColumn(raw(a[6],line),{...meta,rows:k,format:"json"},remaining,[],true);
    const others=k===n?[]:decodeColumn(raw(a[7],line),{...meta,rows:n-k},remaining,[],true);
    let t=0,o=0;
    for(let i=0;i<n;i++){
      if(bits[i]==="0"){add(others[o++]);continue;}
      const ref=exactString(earlier[Number(j)][i]),suffix=exactString(tails[t++]);
      if(ref===undefined||suffix===undefined||ref.length<Number(offset+length))throw Error("relation source");
      const slice=ref.slice(Number(offset),Number(offset+length));
      if(bytes(p)+bytes(slice)+bytes(suffix)>remaining.value)throw Error("relation expansion");
      add(JSON.stringify(p+slice+suffix));
    }
  }else if(kind==="Z"&&a.length===3){
    const start=canonicalInt(a[1],line),step=canonicalInt(a[2],line);
    if(!step)throw Error("step");
    for(let i=0;i<n;i++){
      const s=String(start+BigInt(i)*step);
      if(!integer.test(s))throw Error("progression");
      add(format==="csv"?JSON.stringify(s):s);
    }
  }else if(kind==="P"&&a.length===3&&a[2].kind==="array"){
    const p=value(a[1]);if(typeof p!=="string"||p.length>LIMIT)throw Error("prefix");
    for(const x of a[2].items){
      const s=value(x);
      if(typeof s!=="string"||bytes(p)+bytes(s)>remaining.value)throw Error("suffix");
      add(JSON.stringify(p+s));
    }
  }else throw Error("column grammar");
  if(result.length!==n)throw Error("length");
  return result;
}
export function decodeRowsR2(view){
  try{
    if(typeof view!=="string"||!safeJsonText(view)||!view.endsWith("\n"))return;
    const lines=view.slice(0,-1).split("\n",MAX_COLS+4);
    const h=/^# Exact SQL rows R2 ([1-9]\d*) ([a-f0-9]{64})$/u.exec(lines[0]??"");
    if(!h||lines[1]!==legend)return;
    const expected=Number(h[1]);if(!Number.isSafeInteger(expected)||expected>LIMIT)return;
    const meta=JSON.parse(lines[2]??"");
    if(!meta||!["json","csv"].includes(meta.format)||!Number.isSafeInteger(meta.rows)||meta.rows<4||meta.rows>MAX_ROWS||
       !Array.isArray(meta.columns)||!meta.columns.length||meta.columns.length>MAX_COLS||
       meta.columns.some(x=>typeof x!=="string"||!x)||new Set(meta.columns).size!==meta.columns.length||
       lines.length!==meta.columns.length+3)return;
    if(meta.format==="json"){
      if(![meta.before,meta.between,meta.after].every(x=>typeof x==="string")||
        !Array.isArray(meta.parts)||meta.parts.length!==meta.columns.length+1||meta.parts.some(x=>typeof x!=="string"))return;
    }else if(typeof meta.header!=="string"||!["\n","\r\n"].includes(meta.eol))return;
    // CSV encoded cells can be longer than native cells because of JSON quoting.
    // Cap all expanded cell lexemes at 4 MiB, then original output at 1 MiB.
    const remaining={value:4*LIMIT};
    const cols=[];for(const l of lines.slice(3))cols.push(decodeColumn(l,meta,remaining,cols));
    const chunks=[];let size=0;
    function append(x){size+=bytes(x);if(size>expected)throw Error("source bound");chunks.push(x);}
    append(meta.format==="json"?meta.before:meta.header);
    for(let i=0;i<meta.rows;i++){
      if(meta.format==="json"){
        if(i)append(meta.between);
        for(let j=0;j<cols.length;j++){append(meta.parts[j]);append(cols[j][i]);}
        append(meta.parts.at(-1));
      }else{
        for(let j=0;j<cols.length;j++){
          if(j)append(",");
          const s=exactString(cols[j][i]);if(s===undefined)throw Error("CSV cell");append(s);
        }
        append(meta.eol);
      }
    }
    if(meta.format==="json")append(meta.after);
    const source=chunks.join("");
    if(size!==expected||sha(source)!==h[2])return;
    const checked=parseSource(source,meta.format);
    return checked&&JSON.stringify(checked.meta)===JSON.stringify(meta)?source:undefined;
  }catch{return undefined;}
}
