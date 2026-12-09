// Unregistered pure SQLite bytecode codec. MIT internal donor: consolidated
// candidate cb400edc9b461971f1ad16f6f1393e02c32074e2; B2 JSON / B3 CSV.
// This port changes types and checked indexed accesses, not visible bytes.
import {createHash} from "node:crypto";
import {parseJson, type JsonNode} from "../core/structured-json.js";
import {safeJsonText} from "./kubectl-pods-json-model.js";

type Format = "json" | "csv";
type Counter = (text: string) => number;
type JsonLayout = {format: "json"; before: string; between: string; after: string; parts: string[]};
type CsvLayout = {format: "csv"; header: string; eol: string};
type Layout = JsonLayout | CsvLayout;
type Meta = Layout & {rows: number; columns: string[]};
type Parsed = {meta: Meta; rows: string[][]};
type BytecodeRow = {op: string; fields: string[]};
type Normalized = {meta: Meta; rows: BytecodeRow[]};
type Group = {id: number; rows: string[][]; addresses: number[]};
type DecodedGroup = {op: string; cols: string[][]; at: number};
type Budget = {value: number};

// Indexed accesses are checked even where the grammar already proves cardinality.
function required<T>(value: T | undefined): T {
  if(value===undefined)throw Error("missing value");
  return value;
}
function item<T>(values: readonly T[], index: number): T {
  return required(values[index]);
}
const LIMIT=1024*1024,MAX_ROWS=512,MAX_COLS=8,MAX_GROUPS=128;
const bytes=(s: string)=>Buffer.byteLength(s,"utf8"),sha=(s: string)=>createHash("sha256").update(s).digest("hex");
const keys=["addr","opcode","p1","p2","p3","p4","p5","comment"];
const integer=/^(?:0|-?[1-9][0-9]{0,23})$/u,opcode=/^[A-Za-z][A-Za-z0-9_]{0,63}$/u;
const alphabet="0123456789abcdefghijklmnopqrstuvwxyz";
const marker={json:"# SQLite bytecode B2 ",csv:"# SQLite bytecode B3 "};
const legendJSON="# addr=0..n-1; [layout,group-index-width,order,defaults]; defaults=p1,p2,p3,p4,p5,comment. [opcode,mask,fields...] bit j=explicit field j, else default. Base36 order. Scalar=constant; V=list; D=dict+indices; S=default+1 exception mask+values; Z=start+step.";
const legendCSV="# addr=0..n-1; [layout,width,order,defaults]; defaults=p1,p2,p3,p4,p5,comment. [opcode,mask,fields...] bit j=explicit field j, else default. Base36 order. Scalar=constant; V=list; D=dict+indices; S=default+1 exception mask+values; Z=start+step; Q=one decimal digit per value; A=addr+offset field.";
function jsonRows(source: string): Parsed | undefined {
  const root=parseJson(source);
  if(root?.kind!=="array"||!root.items.length||root.items.length>MAX_ROWS)return;
  const first=item(root.items,0);
  if(first.kind!=="object"||!first.entries.length||first.entries.length>MAX_COLS)return;
  const columns=first.entries.map(e=>e.name),parts: string[]=[];
  function layout(row: JsonNode): {gaps: string[]; cells: string[]} | undefined {
    if(row.kind!=="object"||row.entries.length!==columns.length||
       row.entries.some((e,i)=>e.name!==columns[i]||e.value.kind!=="scalar"))return;
    const gaps: string[]=[],cells: string[]=[];let at=row.span[0];
    for(const e of row.entries){gaps.push(source.slice(at,e.value.span[0]));cells.push(source.slice(...e.value.span));at=e.value.span[1];}
    gaps.push(source.slice(at,row.span[1]));
    return {gaps,cells};
  }
  const initial=layout(first);if(!initial)return;
  parts.push(...initial.gaps);
  const rows: string[][]=[],before=source.slice(0,first.span[0]),after=source.slice(required(root.items.at(-1)).span[1]);
  const between=root.items.length>1?source.slice(first.span[1],item(root.items,1).span[0]):",";
  for(let i=0;i<root.items.length;i++){
    const row=item(root.items,i),parsed=layout(row);
    if(!parsed||parsed.gaps.some((x,j)=>x!==parts[j]))return;
    if(i&&source.slice(item(root.items,i-1).span[1],row.span[0])!==between)return;
    rows.push(parsed.cells);
  }
  return {meta:{format:"json",rows:rows.length,columns,before,between,after,parts},rows};
}

// Strict finite CSV scanner; retain quoting and delimiters, not inferred SQL types.
function csvRows(source: string): Parsed | undefined {
  const records: string[][]=[],ends: string[]=[];let fields: string[]=[],at=0;
  function finish(end: string): void {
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
  const header=item(records,0),eol=item(ends,0),columns=header.map(s=>s.startsWith('"')?s.slice(1,-1).replaceAll('""','"'):s);
  if(!columns.length||columns.some(s=>!s)||new Set(columns).size!==columns.length||
     records.some(r=>r.length!==columns.length)||ends.some(s=>s!==eol))return;
  return {meta:{format:"csv",rows:records.length-1,columns,header:header.join(",")+eol,eol},
    rows:records.slice(1).map(r=>r.map(s=>JSON.stringify(s)))};
}
function parseSource(source: string,format: string): Parsed | undefined {
  if(typeof source!=="string"||source.length>LIMIT||!safeJsonText(source))return;
  if(format==="json")return jsonRows(source);
  if(format==="csv")return csvRows(source);
}
const arr=(a: readonly string[])=>"["+a.join(",")+"]";
function exactString(raw: string): string | undefined {
  try{const x=JSON.parse(raw);return typeof x==="string"&&JSON.stringify(x)===raw?x:undefined;}catch{return undefined;}
}

const same=(a: unknown,b: unknown)=>JSON.stringify(a)===JSON.stringify(b);
function scalar(s: string): boolean {
  const n=parseJson(s);
  return n?.kind==="scalar"&&n.span[0]===0&&n.span[1]===s.length;
}
function normalize(parsed: Parsed | undefined): Normalized | undefined {
  if(!parsed||!same(parsed.meta.columns,keys)||parsed.rows.length<4)return;
  const fmt=parsed.meta.format,rows: BytecodeRow[]=[];
  for(let i=0;i<parsed.rows.length;i++){
    const raw=item(parsed.rows,i);
    const values=fmt==="csv"?raw.map(s=>{const v=exactString(s);if(v===undefined)throw Error("csv cell");return integer.test(v)?v:s;}):raw;
    if(values[0]!==String(i)||!values.every(scalar))return;
    const op=exactString(item(values,1));
    if(op===undefined||!opcode.test(op)||![2,3,4,6].every(j=>integer.test(item(values,j))))return;
    // p4/comment are preserved raw lexemes; no coercion of SQL values.
    if(fmt==="json"&&[5,7].some(j=>item(values,j)!=="null"&&val(parseJson(item(values,j)))===undefined))return;
    rows.push({op,fields:values.slice(2)});
  }
  return {meta:parsed.meta,rows};
}
function bestField(values: readonly string[],tc: Counter,addresses: readonly number[] | undefined,extended: boolean): string {
  const n=values.length,d=[...new Set(values)];
  if(d.length===1)return item(values,0);
  const options=['["V",'+arr(values)+']'];
  if(d.length<=36&&d.length<n){
    const ids=new Map(d.map((v,i)=>[v,alphabet.charAt(i)]));
    options.push('["D",'+arr(d)+','+JSON.stringify(values.map(v=>ids.get(v)).join(""))+']');
  }
  const freq=new Map<string,number>();
  for(const v of values)freq.set(v,(freq.get(v)??0)+1);
  const base=item([...freq].sort((a,b)=>b[1]-a[1]),0)[0],mask=values.map(v=>v===base?"0":"1").join("");
  const exceptions=values.filter(v=>v!==base);
  if(n-exceptions.length>=2)options.push('["S",'+base+','+JSON.stringify(mask)+','+arr(exceptions)+']');
  if(n>=3&&values.every(v=>integer.test(v))){
    const v=values.map(BigInt),step=item(v,1)-item(v,0);
    if(step!==0n&&integer.test(String(step))&&v.every((x,i)=>x===item(v,0)+BigInt(i)*step))
      options.push('["Z",'+item(v,0)+','+step+']');
  }
  if(extended&&values.every(v=>/^[0-9]$/u.test(v)))
    options.push('["Q",'+JSON.stringify(values.join(""))+']');
  // Address-relative arithmetic is purely lexical, never opcode semantics.
  if(extended&&addresses&&addresses.length===n&&n>=2&&values.every(v=>integer.test(v))){
    const offsets=values.map((v,i)=>String(BigInt(v)-BigInt(item(addresses,i))));
    if(offsets.every(v=>integer.test(v)))
      options.push('["A",'+bestField(offsets,tc,undefined,true)+']');
  }
  let best=item(options,0),cost=tc(best);
  for(const s of options.slice(1)){const c=tc(s);if(c<cost){best=s;cost=c;}}
  return best;
}
const raw=(n: JsonNode,l: string)=>l.slice(...n.span);
const val=(n: JsonNode | undefined)=>n?.kind==="scalar"?n.value:undefined;
function intNode(n: JsonNode | undefined,l: string): bigint {
  if(n?.kind!=="scalar"||!integer.test(raw(n,l)))throw Error("integer");
  return BigInt(raw(n,l));
}
function field(node: JsonNode | undefined,line: string,n: number,remaining: Budget,addresses: readonly number[] | undefined,extended: boolean): string[] {
  const out: string[]=[];
  const add=(s: string)=>{
    if(!scalar(s)||out.length>=n||bytes(s)>remaining.value)throw Error("field expansion");
    remaining.value-=bytes(s);out.push(s);
  };
  const literal=(x: JsonNode | undefined)=>{if(x?.kind!=="scalar")throw Error("literal");return raw(x,line);};
  if(node?.kind==="scalar"){
    const s=literal(node);for(let i=0;i<n;i++)add(s);
  }else if(node?.kind==="array"){
    const a=node.items,kind=val(a[0]);
    if(kind==="V"&&a.length===2&&a[1]?.kind==="array"){
      for(const x of a[1].items)add(literal(x));
    }else if(kind==="D"&&a.length===3&&a[1]?.kind==="array"){
      const d=a[1].items.map(literal),codes=val(a[2]);
      if(d.length<2||d.length>36||new Set(d).size!==d.length||typeof codes!=="string"||codes.length!==n)throw Error("dictionary");
      for(const ch of codes){const i=alphabet.indexOf(ch);if(i<0||i>=d.length)throw Error("dictionary index");add(item(d,i));}
    }else if(kind==="S"&&a.length===4&&a[3]?.kind==="array"){
      const base=literal(a[1]),mask=val(a[2]),other=a[3].items;let at=0;
      if(typeof mask!=="string"||mask.length!==n||!/^[01]+$/u.test(mask))throw Error("mask");
      for(const bit of mask){
        if(bit==="0")add(base);
        else{if(at>=other.length)throw Error("exception count");add(literal(other[at++]));}
      }
      if(at!==other.length||at===0||n-at<2)throw Error("exceptions");
    }else if(extended&&kind==="Q"&&a.length===2){
      const digits=val(a[1]);
      if(typeof digits!=="string"||digits.length!==n||!/^[0-9]+$/u.test(digits))throw Error("digits");
      for(const digit of digits)add(digit);
    }else if(extended&&kind==="A"&&a.length===2){
      if(!addresses||addresses.length!==n||n<2)throw Error("address relation");
      const offsets=field(a[1],line,n,remaining,undefined,true);
      for(let i=0;i<n;i++){
        if(!integer.test(item(offsets,i)))throw Error("offset");
        const s=String(BigInt(item(addresses,i))+BigInt(item(offsets,i)));
        if(!integer.test(s))throw Error("address range");
        add(s);
      }
    }else if(kind==="Z"&&a.length===3){
      const start=intNode(a[1],line),step=intNode(a[2],line);
      if(!step||n<3)throw Error("progression");
      for(let i=0;i<n;i++){const s=String(start+BigInt(i)*step);if(!integer.test(s))throw Error("progression range");add(s);}
    }else throw Error("field grammar");
  }else throw Error("field");
  if(out.length!==n)throw Error("field count");
  return out;
}
function validMeta(meta: Meta | undefined): meta is Meta {
  return !!meta&&["json","csv"].includes(meta.format)&&Number.isSafeInteger(meta.rows)&&meta.rows>=4&&meta.rows<=MAX_ROWS&&same(meta.columns,keys)&&
    (meta.format==="json"?[meta.before,meta.after,meta.between].every(x=>typeof x==="string")&&
      Array.isArray(meta.parts)&&meta.parts.length===9&&meta.parts.every(x=>typeof x==="string"):
      typeof meta.header==="string"&&["\n","\r\n"].includes(meta.eol));
}
// Fixed layout IDs: 0/1 CSV LF/CRLF; 2..13 compact JSON array layout.
const layouts: Layout[]=[];
for(const eol of ["\n","\r\n"])layouts.push({format:"csv",header:keys.join(",")+eol,eol});
const parts=keys.map((k,i)=>(i?",":"{")+JSON.stringify(k)+":").concat("}");
for(const before of ["[","[\n"])for(const between of [",",",\n"])for(const after of ["]","]\n","\n]\n"])
  layouts.push({format:"json",before,between,after,parts});
function layoutMeta(id: number,rows: number): Meta | undefined {
  if(!Number.isSafeInteger(id)||id<0||id>=layouts.length||!Number.isSafeInteger(rows)||rows<4||rows>MAX_ROWS)return;
  const l=item(layouts,id);
  // Keep the donor's metadata key order for exact reparse.
  return l.format==="csv"?{format:"csv",rows,columns:keys,header:l.header,eol:l.eol}:
    {format:"json",rows,columns:keys,before:l.before,between:l.between,after:l.after,parts:l.parts};
}
function layoutId(meta: Meta): number {
  return layouts.findIndex((_,i)=>same(layoutMeta(i,meta.rows),meta));
}
function defaultFields(rows: readonly BytecodeRow[]): string[] {
  return Array.from({length:6},(_,i)=>{
    const freq=new Map<string,number>();
    for(const row of rows){const v=item(row.fields,i);freq.set(v,(freq.get(v)??0)+1);}
    return item([...freq].sort((a,b)=>b[1]-a[1]),0)[0];
  });
}
function csvRaw(s: string): string {
  if(integer.test(s))return s;
  const v=exactString(s);if(v===undefined)throw Error("csv raw");
  return v;
}
function restore(meta: Meta,rows: readonly BytecodeRow[],expected: number): string | undefined {
  let size=0;const chunks: string[]=[];
  const append=(x: string)=>{size+=bytes(x);if(size>expected)throw Error("source bound");chunks.push(x);};
  append(meta.format==="json"?meta.before:meta.header);
  for(let i=0;i<rows.length;i++){
    const cells=[String(i),JSON.stringify(item(rows,i).op),...item(rows,i).fields];
    if(meta.format==="json"){
      if(i)append(meta.between);
      for(let j=0;j<cells.length;j++){append(item(meta.parts,j));append(item(cells,j));}
      append(required(meta.parts.at(-1)));
    }else{
      for(let j=0;j<cells.length;j++){if(j)append(",");append(csvRaw(item(cells,j)));}
      append(meta.eol);
    }
  }
  if(meta.format==="json")append(meta.after);
  if(size!==expected)return;
  return chunks.join("");
}
export function encodeSqliteBytecode(source: string,format: string,count: Counter): string | undefined {
  try{
    if(format!=="csv"&&format!=="json")return;
    const extended=format==="csv";
    const parsed=normalize(parseSource(source,format));if(!parsed)return;
    const {meta,rows}=parsed,groups=new Map<string,Group>(),indices: number[]=[];
    for(const [address,{op,fields}] of rows.entries()){
      if(!groups.has(op))groups.set(op,{id:groups.size,rows:[],addresses:[]});
      const g=required(groups.get(op));g.rows.push(fields);g.addresses.push(address);indices.push(g.id);
    }
    if(groups.size>MAX_GROUPS)return;
    const width=groups.size<=36?1:2,order=indices.map(i=>i.toString(36).padStart(width,"0")).join("");
    let calls=0,used=0;
    const tc=(s: string)=>{
      const size=bytes(s);if(size>LIMIT||++calls>20000||(used+=size)>16*LIMIT)throw Error("token work");
      const n=count(s);if(!Number.isSafeInteger(n)||n<=0||n>size)throw Error("counter");return n;
    };
    const layout=layoutId(meta);if(layout<0)return;
    const defaults=defaultFields(rows),lines: string[]=[];
    for(const [op,g] of groups){
      let mask=0;const fields: string[]=[];
      for(let i=0;i<6;i++){
        const values=g.rows.map(r=>item(r,i));
        if(values.every(v=>v===defaults[i]))continue;
        mask|=1<<i;fields.push(bestField(values,tc,g.addresses,extended));
      }
      lines.push(arr([JSON.stringify(op),String(mask),...fields]));
    }
    const info=arr([String(layout),String(width),JSON.stringify(order),arr(defaults)]);
    const view=[marker[format]+bytes(source)+" "+sha(source),extended?legendCSV:legendJSON,info,...lines,""].join("\n");
    if(bytes(view)>=bytes(source)||tc(view)>=tc(source)||decodeSqliteBytecode(view)!==source)return;
    return view;
  }catch{return undefined;}
}
export function decodeSqliteBytecode(view: string): string | undefined {
  try{
    if(typeof view!=="string"||!safeJsonText(view)||!view.endsWith("\n"))return;
    const lines=view.slice(0,-1).split("\n");
    const h=/^# SQLite bytecode (B2|B3) ([1-9]\d*) ([a-f0-9]{64})$/u.exec(lines[0]??"");
    if(!h||lines.length<4||lines.length>MAX_GROUPS+3)return;
    const extended=h[1]==="B3";
    if(lines[1]!==(extended?legendCSV:legendJSON))return;
    const expected=Number(h[2]);if(!Number.isSafeInteger(expected)||expected>LIMIT)return;
    const info=parseJson(item(lines,2));
    if(info?.kind!=="array"||info.items.length!==4)return;
    const [layoutNode,widthNode,orderNode,defaultNode]=info.items;
    const layout=Number(intNode(layoutNode,item(lines,2))),width=Number(intNode(widthNode,item(lines,2))),order=val(orderNode);
    const groups=lines.length-3;
    if(width!==(groups<=36?1:2)||typeof order!=="string"||order.length%width||!/^[0-9a-z]+$/u.test(order))return;
    const meta=layoutMeta(layout,order.length/width);
    if(!validMeta(meta)||meta.format!==(extended?"csv":"json")||defaultNode?.kind!=="array"||defaultNode.items.length!==6||defaultNode.items.some(n=>n.kind!=="scalar"))return;
    const defaults=defaultNode.items.map(n=>raw(n,item(lines,2)));
    const ids: number[]=[];
    for(let i=0;i<order.length;i+=width){const j=Number.parseInt(order.slice(i,i+width),36);if(j>=groups)return;ids.push(j);}
    const counts=Array<number>(groups).fill(0),addresses=Array.from({length:groups},(): number[]=>[]);
    for(const [address,j] of ids.entries()){counts[j]=item(counts,j)+1;item(addresses,j).push(address);}
    if(counts.some(n=>!n))return;
    const ops=new Set<string>(),decoded: DecodedGroup[]=[],remaining={value:4*LIMIT};
    for(let i=0;i<groups;i++){
      const line=item(lines,3+i),r=parseJson(line);
      if(r?.kind!=="array"||r.items.length<2||r.items.length>8)return;
      const op=val(r.items[0]);if(typeof op!=="string"||!opcode.test(op)||ops.has(op))return;ops.add(op);
      const mask=Number(intNode(r.items[1],line));
      if(!Number.isSafeInteger(mask)||mask<0||mask>63)return;
      const cols: string[][]=[];let at=2;
      for(let j=0;j<6;j++){
        if(mask&(1<<j)){
          if(at>=r.items.length)return;
          cols.push(field(r.items[at++],line,item(counts,i),remaining,item(addresses,i),extended));
        }else{
          const s=item(defaults,j),cost=bytes(s)*item(counts,i);
          if(!scalar(s)||cost>remaining.value)return;
          remaining.value-=cost;cols.push(Array<string>(item(counts,i)).fill(s));
        }
      }
      if(at!==r.items.length)return;
      decoded.push({op,cols,at:0});
    }
    const rows=ids.map(j=>{const g=item(decoded,j),i=g.at++;return {op:g.op,fields:g.cols.map(c=>item(c,i))};});
    const source=restore(meta,rows,expected);
    if(source===undefined||sha(source)!==h[3])return;
    const checked=normalize(parseSource(source,meta.format));
    return checked&&same(checked.meta,meta)&&same(checked.rows,rows)?source:undefined;
  }catch{return undefined;}
}
