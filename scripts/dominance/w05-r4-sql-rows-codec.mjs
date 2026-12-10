// R4 research only: bounded indexed substring search and wider exact dictionaries.
// Frozen internal R3 donor: 83a66f163a8968edacc7898fac749b55d0ecd062.
// Internal MIT R2 donor: fc158456431c25b44ef291979dcb6329e2cf52fc.
// Derived from internal MIT R1 at cd1d0b8579b40b532ffa743a1b3c4f4ee33e829b.
import {createHash} from "node:crypto";
import {parseJson} from "../../src/core/structured-json.ts";
import {safeJsonText} from "../../src/profiles/kubectl-pods-json-model.ts";
const LIMIT=1024*1024,MAX_ROWS=512,MAX_COLS=32;
const bytes=s=>Buffer.byteLength(s,"utf8");
const sha=s=>createHash("sha256").update(s).digest("hex");
const alphabet="0123456789abcdefghijklmnopqrstuvwxyz";
const marker="# Exact SQL rows R4 ";
const legend="# columns=original order; order=serialized original column indices. JSON cells retain scalar lexemes; CSV cells retain exact raw field strings. V=values; C=constant; K=dictionary/base36 row indices; L=dictionary/two fixed base36 digits per row; R=[count,cell] runs; Z=start,step; I=unquoted CSV integers; D=base+offsets; M=base+offsets with sign bits (1 negative); G=[count,start,step] runs; A=base+stride*offsets. P=string prefix/suffixes. B=[earlier position,start,length,prefix,mask,tails,others]: UTF-16 slice plus prefix/tail; mask null=all, 1=derived, 0=other. Y=[earlier position,map]: target cells for distinct earlier raw cells in first-occurrence order. Reassemble original layout/order; verify SHA-256.";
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
function gcd(a,b){
  if(a<0n)a=-a;if(b<0n)b=-b;
  while(b!==0n){const t=a%b;a=b;b=t;}
  return a;
}
function column(values,format,tc){
  const n=values.length,options=['["V",'+arr(values)+']'];
  const dictionary=[...new Set(values)];
  if(dictionary.length===1)options.push('["C",'+values[0]+']');
  if(dictionary.length>1&&dictionary.length<=36&&dictionary.length<n){
    const ids=new Map(dictionary.map((x,i)=>[x,alphabet[i]]));
    options.push('["K",'+arr(dictionary)+','+JSON.stringify(values.map(x=>ids.get(x)).join(""))+']');
  }
  if(dictionary.length>36&&dictionary.length<=128&&dictionary.length<n){
    const ids=new Map(dictionary.map((x,i)=>[x,i.toString(36).padStart(2,"0")]));
    options.push('["L",'+arr(dictionary)+','+JSON.stringify(values.map(x=>ids.get(x)).join(""))+']');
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
    let stride=0n;
    for(const x of v)stride=gcd(stride,x-minimum);
    if(stride>1n&&integer.test(String(stride))){
      const q=v.map(x=>String((x-minimum)/stride));
      if(q.every(x=>integer.test(x)))options.push('["A",'+minimum+','+stride+','+arr(q)+']');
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
// Each pair gets its own deterministic budget. Charge indexing, probes and
// character comparisons against both the local and aggregate work ceilings.
function longest(a,b,charge){
  if(a.length>256||b.length>256||a.length<8||b.length<8)return;
  const index=new Map(),covered=new Map();
  let best=0,ai=0,bi=0;
  for(let i=0;i+8<=a.length;i++){
    if(!charge(8))return;
    const seed=a.slice(i,i+8),positions=index.get(seed);
    if(positions)positions.push(i);else index.set(seed,[i]);
  }
  for(let j=0;j+8<=b.length;j++){
    if(!charge(8))break;
    const positions=index.get(b.slice(j,j+8))??[];
    for(const i of positions){
      if(!charge(1))return best>=8?{start:ai,length:best,prefix:b.slice(0,bi)}:undefined;
      const diagonal=i-j;
      if((covered.get(diagonal)??-1)>=j+8)continue;
      let left=0,right=8;
      while(i+right<a.length&&j+right<b.length){
        if(!charge(1))break;
        if(a.charCodeAt(i+right)!==b.charCodeAt(j+right))break;right++;
      }
      while(i-left>0&&j-left>0){
        if(!charge(1))break;
        if(a.charCodeAt(i-left-1)!==b.charCodeAt(j-left-1))break;left++;
      }
      covered.set(diagonal,j+right);
      const length=left+right;
      if(length>best||length===best&&(i-left<ai||i-left===ai&&j-left<bi)){
        best=length;ai=i-left;bi=j-left;
      }
    }
  }
  if(best>=8)return {start:ai,length:best,prefix:b.slice(0,bi)};
}
function crossColumn(values,earlier,format,tc,budget,ordinary){
  let best=ordinary,bestCost=tc(best);
  const target=values.map(exactString),n=target.length;
  const samples=[...new Set([...Array.from({length:Math.min(n,6)},(_,i)=>i),
    ...Array.from({length:Math.min(n,12)},(_,i)=>Math.floor(i*(n-1)/Math.max(1,Math.min(n,12)-1)))])];
  for(let j=0;j<earlier.length;j++){
    let pairLeft=128*1024;
    const charge=k=>{
      if(k>pairLeft||k>budget.left)return false;
      pairLeft-=k;budget.left-=k;return true;
    };
    const other=earlier[j].map(exactString),proposals=new Map();
    for(const i of samples){
      const a=other[i],b=target[i];if(a===undefined||b===undefined)continue;
      const rel=longest(a,b,charge);if(!rel)continue;
      const id=JSON.stringify(rel),entry=proposals.get(id);
      if(entry)entry.votes++;else proposals.set(id,{rel,votes:1});
    }
    const ranked=[...proposals.values()].sort((a,b)=>b.votes*b.rel.length-a.votes*a.rel.length||
      b.rel.length-a.rel.length||a.rel.start-b.rel.start||a.rel.prefix.length-b.rel.prefix.length||
      (a.rel.prefix<b.rel.prefix?-1:a.rel.prefix>b.rel.prefix?1:0));
    for(const {rel} of ranked.slice(0,6)){
      const {start,length,prefix}=rel;
      if(!charge(n*(length+prefix.length+1)))continue;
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
function categorical(values,ref,format,tc){
  const map=new Map();
  for(let i=0;i<ref.length;i++){
    const k=ref[i],v=values[i];
    if(map.has(k)&&map.get(k)!==v)return;
    map.set(k,v);
    if(map.size>128)return;
  }
  if(map.size<2||ref.length-map.size<4)return;
  return '["Y",0,'+column([...map.values()],format,tc)+']';
}
function planColumns(columns,format,tc){
  const n=columns.length,rows=columns[0].length,work={left:8*LIMIT},graph={left:2*LIMIT};
  const charge=k=>{if(k>graph.left)throw Error("graph work");graph.left-=k;};
  const base=columns.map(c=>column(c,format,tc)),cost=base.map(tc);
  const indices=Array.from({length:n},(_,i)=>i);
  // Most expensive literal columns are considered first, deterministic ties.
  // This spends the substring budget on high-value possible relations.
  const ranked=[...indices].sort((a,b)=>cost[b]-cost[a]||a-b),edges=[];
  for(const source of ranked)for(const target of ranked){
    if(source===target)continue;
    charge(2*rows+1);
    let best=base[target],bestCost=cost[target];
    const y=categorical(columns[target],columns[source],format,tc);
    if(y!==undefined){const t=tc(y);if(t<bestCost){best=y;bestCost=t;}}
    if(work.left>0&&bestCost>8){
      const b=crossColumn(columns[target],[columns[source]],format,tc,work,best);
      if(b!==best){const t=tc(b);if(t<bestCost){best=b;bestCost=t;}}
    }
    // All pairwise references use temporary position zero. Rebind only the
    // reference index, not JSON.parse/stringify of potentially huge integers.
    if(best!==base[target]&&/^\["[BY]",0,/u.test(best))
      edges.push({source,target,expr:best,gain:cost[target]-bestCost});
  }
  charge(edges.length*16+1);
  edges.sort((a,b)=>b.gain-a.gain||a.target-b.target||a.source-b.source);
  const parent=Array(n).fill(null),selected=Array(n).fill(null);
  for(const e of edges){
    charge(1);
    if(parent[e.target]!==null)continue;
    let at=e.source,cyclic=false;
    while(at!==null){
      charge(1);
      if(at===e.target){cyclic=true;break;}
      at=parent[at];
    }
    if(cyclic)continue;
    parent[e.target]=e.source;selected[e.target]=e.expr;
  }
  const order=[],position=new Map(),encoded=[];
  while(order.length<n){
    let advanced=false;
    for(const i of indices){
      charge(1);
      if(position.has(i)||parent[i]!==null&&!position.has(parent[i]))continue;
      let expr=base[i];
      if(parent[i]!==null){
        const ref=position.get(parent[i]);
        expr=selected[i].replace(/^(\["[BY]",)0,/u,(_,p)=>p+ref+",");
        if(tc(expr)>=cost[i])expr=base[i];
      }
      position.set(i,order.length);order.push(i);encoded.push(expr);advanced=true;
    }
    if(!advanced)throw Error("cycle");
  }
  return {order,encoded};
}
export function encodeRowsR4(source,format,count){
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
    const {order,encoded}=planColumns(columns,format,tc);
    const view=[marker+bytes(source)+" "+sha(source),legend,JSON.stringify({...meta,order}),...encoded,""].join("\n");
    if(bytes(view)>=bytes(source)||tc(view)>=tc(source)||decodeRowsR4(view)!==source)return;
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
  }else if(kind==="L"&&a.length===3&&a[1].kind==="array"){
    const d=a[1].items.map(cell),codes=value(a[2]);
    if(d.length<37||d.length>128||new Set(d).size!==d.length||typeof codes!=="string"||
      codes.length!==2*n||!/^[0-9a-z]+$/u.test(codes))throw Error("wide dictionary");
    for(let i=0;i<codes.length;i+=2){
      const k=alphabet.indexOf(codes[i])*36+alphabet.indexOf(codes[i+1]);
      if(k>=d.length)throw Error("wide dictionary index");add(d[k]);
    }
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
  }else if(kind==="A"&&a.length===4&&a[3].kind==="array"){
    const base=canonicalInt(a[1],line),stride=canonicalInt(a[2],line);
    if(stride<=1n)throw Error("stride");
    for(const item of a[3].items){
      const q=canonicalInt(item,line);
      const s=String(base+stride*q);if(!integer.test(s))throw Error("stride range");
      add(format==="csv"?JSON.stringify(s):s);
    }
  }else if(kind==="Y"&&a.length===3&&!nested&&a[2].kind==="array"){
    const j=canonicalInt(a[1],line);
    if(j<0n||j>=BigInt(earlier.length))throw Error("categorical reference");
    const source=earlier[Number(j)],distinct=[...new Set(source)];
    if(distinct.length<2||distinct.length>128||source.length-distinct.length<4)throw Error("categorical cardinality");
    const mapping=decodeColumn(raw(a[2],line),{...meta,rows:distinct.length},remaining,[],true);
    const byValue=new Map(distinct.map((v,i)=>[v,mapping[i]]));
    for(const cell of source){const mapped=byValue.get(cell);if(mapped===undefined)throw Error("mapping");add(mapped);}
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
export function decodeRowsR4(view){
  try{
    if(typeof view!=="string"||!safeJsonText(view)||!view.endsWith("\n"))return;
    const lines=view.slice(0,-1).split("\n",MAX_COLS+4);
    const h=/^# Exact SQL rows R4 ([1-9]\d*) ([a-f0-9]{64})$/u.exec(lines[0]??"");
    if(!h||lines[1]!==legend)return;
    const expected=Number(h[1]);if(!Number.isSafeInteger(expected)||expected>LIMIT)return;
    const meta=JSON.parse(lines[2]??"");
    if(!meta||!["json","csv"].includes(meta.format)||!Number.isSafeInteger(meta.rows)||meta.rows<4||meta.rows>MAX_ROWS||
       !Array.isArray(meta.columns)||!meta.columns.length||meta.columns.length>MAX_COLS||
       meta.columns.some(x=>typeof x!=="string"||!x)||new Set(meta.columns).size!==meta.columns.length||
       lines.length!==meta.columns.length+3)return;
    const order=meta.order;
    if(!Array.isArray(order)||order.length!==meta.columns.length||
      order.some(i=>!Number.isSafeInteger(i)||i<0||i>=meta.columns.length)||new Set(order).size!==order.length)return;
    delete meta.order;
    if(meta.format==="json"){
      if(![meta.before,meta.between,meta.after].every(x=>typeof x==="string")||
        !Array.isArray(meta.parts)||meta.parts.length!==meta.columns.length+1||meta.parts.some(x=>typeof x!=="string"))return;
    }else if(typeof meta.header!=="string"||!["\n","\r\n"].includes(meta.eol))return;
    // CSV encoded cells can be longer than native cells because of JSON quoting.
    // Cap all expanded cell lexemes at 4 MiB, then original output at 1 MiB.
    const remaining={value:4*LIMIT};
    const serialized=[],cols=Array(order.length);
    for(const [i,l] of lines.slice(3).entries()){
      const col=decodeColumn(l,meta,remaining,serialized);
      serialized.push(col);cols[order[i]]=col;
    }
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
