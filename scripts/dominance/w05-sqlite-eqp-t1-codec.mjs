// T1: finite, readable exact SQLite EQP representation; research only.
import {createHash} from "node:crypto";
import {parseJson} from "../../src/core/structured-json.ts";
import {safeJsonText} from "../../src/profiles/kubectl-pods-json-model.ts";
const LIMIT=1024*1024,MAX_ROWS=512;
const keys=["id","parent","notused","detail"];
const sha=s=>createHash("sha256").update(s).digest("hex");
const bytes=s=>Buffer.byteLength(s,"utf8");
const int=/^(?:0|[1-9][0-9]{0,9})$/u;
const layouts=[];
for(const before of ["[","[\n"])for(const sep of [",",",\n"])for(const after of ["]","]\n","\n]\n"])
  layouts.push({before,sep,after});
const eols=["\n","\r\n"];
const bounded=s=>typeof s==="string"&&s.length<=LIMIT&&safeJsonText(s);
function csvDetail(s){
  if(s.length>LIMIT)return false;
  return s.startsWith('"')?/^"(?:[^"\r\n]|"")*"$/u.test(s):/^[^",\r\n]+$/u.test(s);
}
function jsonDetail(s){
  const p=parseJson(s);
  return p?.kind==="scalar"&&typeof p.value==="string"&&p.value.length>0&&p.span[0]===0&&p.span[1]===s.length;
}
function validate(rows,aux,format){
  if(!int.test(aux)||rows.length<2||rows.length>MAX_ROWS)return false;
  const parents=new Map();
  for(const [id,parent,detail] of rows){
    if(!int.test(id)||id==="0"||!int.test(parent)||parents.has(id)||
       !(format==="J"?jsonDetail(detail):csvDetail(detail)))return false;
    parents.set(id,parent);
  }
  // The source row order is retained; graph validity is checked independently.
  for(const id of parents.keys()){
    const visited=new Set();let at=id;
    while(at!=="0"){
      if(!parents.has(at)||visited.has(at))return false;
      visited.add(at);at=parents.get(at);
    }
  }
  return true;
}
function restore(format,layout,aux,rows){
  if(!validate(rows,aux,format))return;
  let output;
  if(format==="J"){
    const l=layouts[layout];if(!l)return;
    output=l.before+rows.map(([id,parent,detail])=>
      '{"id":'+id+',"parent":'+parent+',"notused":'+aux+',"detail":'+detail+'}').join(l.sep)+l.after;
  }else if(format==="C"){
    const eol=eols[layout];if(!eol)return;
    output="id,parent,notused,detail"+eol+rows.map(([id,parent,detail])=>[id,parent,aux,detail].join(",")).join(eol)+eol;
  }
  return bounded(output)?output:undefined;
}
function parse(source,format){
  if(!bounded(source))return;
  if(format==="json"){
    const root=parseJson(source);
    if(root?.kind!=="array"||root.items.length<2||root.items.length>MAX_ROWS)return;
    let aux;const rows=[];
    for(const row of root.items){
      if(row.kind!=="object"||row.entries.length!==4||row.entries.some((e,i)=>e.name!==keys[i]||e.value.kind!=="scalar"))return;
      const [id,parent,a,detail]=row.entries.map(e=>source.slice(...e.value.span));
      if(aux===undefined)aux=a;else if(a!==aux)return;
      rows.push([id,parent,detail]);
    }
    for(let i=0;i<layouts.length;i++)if(restore("J",i,aux,rows)===source)return {format:"J",layout:i,aux,rows};
  }else if(format==="csv"){
    for(let layout=0;layout<eols.length;layout++){
      const eol=eols[layout],header="id,parent,notused,detail"+eol;
      if(!source.startsWith(header)||!source.endsWith(eol))continue;
      const lines=source.slice(header.length,-eol.length).split(eol);
      if(lines.length<2||lines.length>MAX_ROWS)continue;
      let aux;const rows=[];
      for(const line of lines){
        const m=/^([0-9]+),([0-9]+),([0-9]+),([^\r\n]+)$/u.exec(line);
        if(!m){rows.length=0;break;}
        if(aux===undefined)aux=m[3];else if(aux!==m[3]){rows.length=0;break;}
        rows.push([m[1],m[2],m[4]]);
      }
      if(restore("C",layout,aux,rows)===source)return {format:"C",layout,aux,rows};
    }
  }
}
export function decodeTreeT1(view){
  try{
    if(!bounded(view)||!view.endsWith("\n"))return;
    const lines=view.slice(0,-1).split("\n");
    if(lines.length<3||lines.length>MAX_ROWS+1)return;
    const h=/^# SQLite EQP T1 ([JC])([0-9]{1,2}) notused=([0-9]+) rows=id,parent,detail sha256=([a-f0-9]{64})$/u.exec(lines[0]);
    if(!h)return;
    const rows=[];
    for(const line of lines.slice(1)){
      const m=/^([0-9]+),([0-9]+),([^\r\n]+)$/u.exec(line);
      if(!m)return;rows.push([m[1],m[2],m[3]]);
    }
    const result=restore(h[1],Number(h[2]),h[3],rows);
    if(result===undefined||sha(result)!==h[4])return;
    return result;
  }catch{return undefined;}
}
export function encodeTreeT1(source,format,count){
  try{
    const p=parse(source,format);if(!p)return;
    const view="# SQLite EQP T1 "+p.format+p.layout+" notused="+p.aux+" rows=id,parent,detail sha256="+sha(source)+"\n"+
      p.rows.map(r=>r.join(",")).join("\n")+"\n";
    if(bytes(view)>=bytes(source))return;
    const n=count(source),c=count(view);
    if(!Number.isSafeInteger(n)||!Number.isSafeInteger(c)||c<=0||n>bytes(source)||c>bytes(view)||c>=n)return;
    if(decodeTreeT1(view)!==source)return;
    return view;
  }catch{return undefined;}
}
