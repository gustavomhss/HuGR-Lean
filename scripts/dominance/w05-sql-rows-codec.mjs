// R1 research-only exact scalar SQL result rows, no native process registration.
import {createHash} from "node:crypto";
import {parseJson} from "../../src/core/structured-json.ts";
import {safeJsonText} from "../../src/profiles/kubectl-pods-json-model.ts";
const LIMIT=1024*1024,MAX_ROWS=512,MAX_COLS=32;
const bytes=s=>Buffer.byteLength(s,"utf8");
const sha=s=>createHash("sha256").update(s).digest("hex");
const alphabet="0123456789abcdefghijklmnopqrstuvwxyz";
const marker="# Exact SQL rows R1 ";
const legend="# Ordered columns follow the layout metadata. V=literal cells; C=constant; K=dictionary and per-row base36 indices; R=[count,cell] runs; Z=start,step exact integers; P=string prefix and suffixes. JSON cells are original scalar lexemes; CSV cells are strings containing exact raw field text. Reassemble rows with layout and verify original SHA-256.";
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
export function encodeRows(source,format,count){
  try{
    const parsed=parseSource(source,format);
    if(!parsed||parsed.rows.length<4)return;
    const tc=s=>{
      if(bytes(s)>LIMIT)throw Error("candidate bound");
      const n=count(s);if(!Number.isSafeInteger(n)||n<=0||n>bytes(s))throw Error("counter");
      return n;
    };
    const {meta,rows}=parsed,encoded=meta.columns.map((_,i)=>column(rows.map(r=>r[i]),format,tc));
    const view=[marker+bytes(source)+" "+sha(source),legend,JSON.stringify(meta),...encoded,""].join("\n");
    if(bytes(view)>=bytes(source)||tc(view)>=tc(source)||decodeRows(view)!==source)return;
    return view;
  }catch{return undefined;}
}
function raw(node,line){return line.slice(...node.span);}
const value=n=>n?.kind==="scalar"?n.value:undefined;
function canonicalInt(node,line){
  if(node?.kind!=="scalar")throw Error("integer");
  const s=raw(node,line);if(!integer.test(s))throw Error("integer");return BigInt(s);
}
function decodeColumn(line,meta,remaining){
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
export function decodeRows(view){
  try{
    if(typeof view!=="string"||!safeJsonText(view)||!view.endsWith("\n"))return;
    const lines=view.slice(0,-1).split("\n",MAX_COLS+4);
    const h=/^# Exact SQL rows R1 ([1-9]\d*) ([a-f0-9]{64})$/u.exec(lines[0]??"");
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
    const cols=lines.slice(3).map(l=>decodeColumn(l,meta,remaining));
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
