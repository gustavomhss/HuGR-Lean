// Frozen research candidate, not registered in the runtime.
// Three deterministic grammars, no historical encoder or corpus-specific IDs.
// Pure, bounded input and output. All IDs and operational field values remain.
import { dockerPsProfile } from "../dist/profiles/docker-ps.js";
import { renderReduction } from "../dist/core/structured-render.js";
const MAX=131072,MAX_ROWS=256;
const fields=["IMAGE","COMMAND","CREATED","STATUS","PORTS"];
const labels=["Image","Cmd","Age(s)","Status","Ports"];
const header=["CONTAINER ID",...fields,"NAMES"];
const bytes=s=>Buffer.byteLength(s,"utf8");
const safe=s=>/^[\x20-\x7e]*$/.test(s)&&!/[|;{}\[\]]/.test(s);
const allSame=vs=>vs.every(v=>v===vs[0]);
const seconds=(s,age)=>(age?/^([1-9]\d*) seconds? ago$/:/^Up ([1-9]\d*) seconds?$/).exec(s)?.[1];
const secText=(v,age)=>age?v+(v==="1"?" second":" seconds")+" ago":"Up "+v+(v==="1"?" second":" seconds");
const ageShort=v=>{const n=seconds(v,true);return n!==undefined&&secText(n,true)===v?n:null};
const upShort=v=>{const n=seconds(v,false);return n!==undefined&&secText(n,false)===v?n:null};
const call="hugr-lean recover structural<v";
const namesOf=rows=>rows.map(r=>r[6]);
function native(raw,command){
  if(typeof raw!=="string"||bytes(raw)>MAX||!["docker ps","docker ps -a","docker ps --all"].includes(command))return;
  const observation={source:"shell",command,output:raw,termination:{kind:"exited",code:0},completeness:"complete",presentation:"unknown"};
  const reduction=dockerPsProfile.reduce(raw,observation);if(!reduction)return;
  const tsv=renderReduction(raw,reduction),eol=tsv.endsWith("\r\n")?"\r\n":"\n";
  const rows=tsv.slice(0,-eol.length).split(eol).map(line=>line.split("\t"));
  if(JSON.stringify(rows.shift())!==JSON.stringify(header)||rows.length<1||rows.length>MAX_ROWS||
    rows.some(r=>r.length!==7||!r.every(safe)||!(/^[a-f0-9]{12}$/).test(r[0])))return;
  return {rows,eol,tsv};
}
function range(rows,sep){
  const names=namesOf(rows),parts=names.map(v=>/^(.*?)(\d{1,9})$/.exec(v));
  if(parts.some(v=>!v)||!allSame(parts.map(v=>v[1])))return;
  const a=parts[0][2],b=parts.at(-1)[2],start=Number(a),end=Number(b),step=end>=start?1:-1;
  if(Math.abs(end-start)+1!==rows.length)return;
  const width=parts.some(v=>v[2].startsWith("0")&&v[2].length>1)?a.length:0;
  if(!parts.every((v,i)=>String(start+i*step).padStart(width,"0")===v[2]))return;
  return {text:parts[0][1]+"["+a+sep+b+"]",start,end};
}
function groupBy(rows,values){
  const groups=[];
  rows.forEach((r,i)=>{
    const vals=values[i],last=groups.at(-1);
    if(last&&last.vals.length===vals.length&&last.vals.every((x,k)=>x===vals[k]))last.ids.push(r[0]);
    else groups.push({vals,ids:[r[0]]});
  });
  return groups;
}
function compactRunning(rows,eol){
  if(![1,2,3,5].every(i=>allSame(rows.map(r=>r[i])))||rows[0][5]!=="")return;
  const name=range(rows,"-"),age=ageShort(rows[0][3]),ups=rows.map(r=>upShort(r[4]));
  if(!name||age===null||ups.some(v=>v===null))return;
  const groups=groupBy(rows,ups.map(v=>[v]));
  const lines=[(eol==="\r\n"?"CRLF ":"")+"Image|Cmd|Age|Name/ID;Ports=",
    [rows[0][1],rows[0][2],age+"s",name.text].join("|")];
  if(groups.length===1)lines.push("Up"+groups[0].vals[0]+"s:"+groups[0].ids.join(" "));
  else lines.push("Up s",...groups.map(g=>g.vals[0]+":"+g.ids.join(" ")));
  return [...lines,call].join("\n")+"\n";
}
function groupTable(rows,eol){
  const name=range(rows,"..");if(!name)return;
  const compactAge=rows.every(r=>ageShort(r[3])!==null);
  const cols=["Image","Cmd",compactAge?"Age(s)":"Created","Status","Ports"];
  const matrix=rows.map(r=>r.slice(1,6).map((v,i)=>{
    if(i===2&&compactAge)return ageShort(v);
    if(i===3&&upShort(v)!==null)return "Up "+upShort(v)+"s";
    return v;
  }));
  const shared=cols.map((_,i)=>i).filter(i=>allSame(matrix.map(r=>r[i])));
  const varied=cols.map((_,i)=>i).filter(i=>!shared.includes(i));
  const groups=groupBy(rows,matrix.map(r=>varied.map(i=>r[i])));
  const lines=["Docker9G "+(eol==="\r\n"?"CRLF ":"")+[...shared.map(i=>cols[i]),"Names(ID order)"].join("|"),
    [...shared.map(i=>matrix[0][i]),name.text].join("|"),[...varied.map(i=>cols[i]),"IDs"].join("|"),
    ...groups.map(g=>[...g.vals,g.ids.join(" ")].join("|")),call];
  return lines.join("\n")+"\n";
}
// One varying decimal run per template. Match row label r or r modulo a
// small integer, only after testing every original field in the run.
function numericShape(v){return v.replace(/\d+/g,"#")}
function template(values,rs){
  if(allSame(values))return values[0];
  const pieces=values.map(v=>v.match(/\d+|\D+/g)??[]);
  if(!pieces.length||!pieces.every(v=>v.length===pieces[0].length))return;
  const changed=pieces[0].map((_,i)=>i).filter(i=>!allSame(pieces.map(v=>v[i])));
  if(changed.length!==1)return;
  const k=changed[0],digits=pieces.map(v=>v[k]);
  if(!digits.every(v=>/^(0|[1-9]\d{0,8})$/.test(v)))return;
  const prefix=pieces[0].slice(0,k).join(""),suffix=pieces[0].slice(k+1).join("");
  if(digits.every((v,i)=>v===String(rs[i])))return prefix+"{r}"+suffix;
  for(let mod=2;mod<=64;mod++)if(digits.every((v,i)=>v===String(rs[i]%mod)))return prefix+"{r%"+mod+"}"+suffix;
}
function valueRuns(values,rs){
  const groups=[];
  for(let i=0;i<values.length;){
    let j=i+1;
    while(j<values.length&&numericShape(values[j])===numericShape(values[i]))j++;
    const f=template(values.slice(i,j),rs.slice(i,j));
    if(f!==undefined)groups.push({count:j-i,value:f});
    else{
      for(let k=i;k<j;){
        let q=k+1;while(q<j&&values[q]===values[k])q++;
        groups.push({count:q-k,value:values[k]});k=q;
      }
    }
    i=j;
  }
  if(groups.length===1)return groups[0].value;
  if(groups.some(g=>g.value.includes("*")))return;
  return groups.map(g=>g.count+"*"+g.value).join("|");
}
function orderedRuns(rows,eol){
  const name=range(rows,"..");
  if(!name||name.start!==rows.length-1||name.end!==0)return;
  const rs=rows.map((_,i)=>rows.length-1-i),age=rows.map(r=>ageShort(r[3]));
  const compactAge=age.every(v=>v!==null);
  const cols=["Image","Cmd",compactAge?"Age(s)":"Created","Status","Ports"];
  const body=[];
  for(let i=0;i<5;i++){
    const values=i===2&&compactAge?age:rows.map(r=>r[i+1]);
    const v=valueRuns(values,rs);if(v===undefined)return;
    body.push(cols[i]+"="+v);
  }
  const notes=[];
  if(body.some(v=>/=\d+\*/.test(v)&&v.includes("|")))notes.push("N* repeats");
  if(body.some(v=>v.includes("{r%")))notes.push("% modulo");
  const lines=["Docker9R "+(eol==="\r\n"?"CRLF ":"")+"Names(r, ID order)="+name.text,
    ...(notes.length?[notes.join("; ")]:[]),...body,"IDs="+rows.map(r=>r[0]).join(" "),call];
  return lines.join("\n")+"\n";
}
export function propose(raw,command){
  const n=native(raw,command);if(!n)return [];
  // Exactly one deterministic proposal per grammar, no formatting search.
  const proposals=[["running",compactRunning(n.rows,n.eol)],["groups",groupTable(n.rows,n.eol)],["runs",orderedRuns(n.rows,n.eol)]];
  return proposals.filter(([,v])=>typeof v==="string"&&bytes(v)<=MAX).map(([kind,view])=>({kind,view,tsv:n.tsv}));
}
