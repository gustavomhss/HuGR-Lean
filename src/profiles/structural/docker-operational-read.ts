// Independent bounded visible-field reader. It never imports the encoder.
// Verify against original native cells; no claim of recovering omitted data.
import type { Observation } from "../../core/types.js";
import { dockerPsProfile } from "../docker-ps.js";
import { byteSize, MAX_BYTES, requireShape as check } from "./work.js";
import { takeDockerCountHeader, takeDockerStateSummary, verifyDockerCountHeader, verifyDockerStateSummary } from "./docker-state-summary-read.js";

type Tier="operations"|"roster";
type View={ command:string; tier:Tier; n:number; id:string; fields:Map<string,string[]> };
const safe=(s:unknown):s is string=>typeof s==="string"&&s.length<=2048&&/^[\x20-\x7e]*$/.test(s);
const name=/^[A-Za-z0-9][A-Za-z0-9_.-]*$/;
function canonical(s:string):unknown{
  const v:unknown=JSON.parse(s);check(JSON.stringify(v)===s);return v;
}
function list(v:unknown):string[]{check(Array.isArray(v)&&v.length>0&&v.length<=256&&v.every(safe));return v;}
function expand(label:string,tag:string,text:string,n:number):string[]{
  if(tag==="range(inclusive)"){
    check(label==="Names");
    const m=/^([A-Za-z0-9_.-]*)\[(\d{1,9})\.\.(\d{1,9})\]$/.exec(text);check(m);
    const pre=m[1]!,first=m[2]!,last=m[3]!,a=Number(first),b=Number(last),step=b>=a?1:-1;
    check(Math.abs(a-b)+1===n);
    const w=[first,last].some(v=>v.length>1&&v.startsWith("0"))?first.length:0;
    const values=Array.from({length:n},(_,i)=>pre+String(a+i*step).padStart(w,"0"));
    check(values[0]===pre+first&&values.at(-1)===pre+last);return values;
  }
  const v=canonical(text);
  if(!tag){check(safe(v));return Array<string>(n).fill(v);}
  if(tag==="list"){const a=list(v);check(a.length===n);return a;}
  if(tag==="cycle"){
    const a=list(v);check(a.length<n&&a.length>=2);
    return Array.from({length:n},(_,i)=>a[i%a.length]!);
  }
  if(tag==="runs(count,value)"){
    check(Array.isArray(v)&&v.length>=2&&v.length<=n);
    const a:string[]=[];
    for(const entry of v){
      check(Array.isArray(entry)&&entry.length===2&&Number.isSafeInteger(entry[0])&&entry[0]>0&&entry[0]<=n-a.length&&safe(entry[1]));
      const k:number=entry[0],value:string=entry[1];
      for(let i=0;i<k;i++)a.push(value);
    }
    check(a.length===n);return a;
  }
  if(tag==="product(left-fast)"||tag==="product(right-fast)"){
    check(label==="Names"&&Array.isArray(v)&&v.length===3&&(v[1]==="-"||v[1]==="_"));
    const a=list(v[0]),b=list(v[2]),sep:string=v[1];
    check(a.length>=2&&b.length>=2&&a.length*b.length===n&&new Set(a).size===a.length&&new Set(b).size===b.length);
    check([...a,...b].every(x=>x.length>0&&!x.includes(sep)));
    return tag==="product(left-fast)"?b.flatMap(y=>a.map(x=>x+sep+y)):a.flatMap(x=>b.map(y=>x+sep+y));
  }
  if(tag==="sparse(row;else empty)"){
    check(label==="Ports"&&v!==null&&typeof v==="object"&&!Array.isArray(v));
    const entries=Object.entries(v);check(entries.length>0&&entries.length<n);
    const a=Array<string>(n).fill("");
    for(const [k,value] of entries){
      check(/^[1-9][0-9]*$/.test(k));const i=Number(k);
      check(Number.isSafeInteger(i)&&i<=n&&safe(value)&&value.length>0);a[i-1]=value;
    }
    return a;
  }
  throw Error("unknown operational encoding");
}
const validOperationalState=(s:string):boolean=>/^(?:Created|Dead|Removal In Progress|Up(?: \((?:Paused|healthy|unhealthy|health: starting)\))?|(?:Exited|Restarting) \(-?[0-9]+\))$/.test(s);
export function readDockerOperationalView(view:string):View|undefined{
  try{
    check(typeof view==="string"&&view.endsWith("\n")&&!view.includes("\r")&&byteSize(view)<=MAX_BYTES);
    const lines=view.slice(0,-1).split("\n"),summary=takeDockerStateSummary(lines),countHeader=takeDockerCountHeader(lines);
    check(summary===undefined||countHeader===undefined);
    const header=lines.shift()??"";
    const blocks=/^(docker ps(?: -a| --all)?) partial roster \(([1-9]\d{0,2}) rows, native name order; raw line=position\+1\)$/.exec(header);
    if(blocks){
      check(summary===undefined&&countHeader===undefined);
      const n=Number(blocks[2]);check(n<=256);
      const f=/^\[full output: hugr-lean recall ([a-f0-9]{32})\]$/.exec(lines.pop()??"");check(f);
      check(lines.length>0&&lines.length<=n);
      const names:string[]=[],states:string[]=[];
      let previous:string|undefined,expandedBytes=0;
      for(const line of lines){
        const block=/^([1-9]\d{0,2}) (.+): (.+)$/.exec(line);check(block);
        const k=Number(block[1]),state=block[2]!,group=block[3]!.split(", ");
        check(k<=256&&k<=n-names.length&&group.length===k);
        check(safe(state)&&validOperationalState(state)&&state!==previous);
        for(const nameValue of group){
          check(safe(nameValue)&&name.test(nameValue));
          expandedBytes+=byteSize(nameValue)+byteSize(state)+2;check(expandedBytes<=MAX_BYTES);
          names.push(nameValue);states.push(state);
        }
        previous=state;
      }
      check(names.length===n&&new Set(names).size===n);
      return {command:blocks[1]!,tier:"roster",n,id:f[1]!,fields:new Map([["Names",names],["State(no times)",states]])};
    }
    const rowHeader=/^(docker ps(?: -a| --all)?) partial roster \(raw line=row\+1\)$/.exec(header);
    if(rowHeader){
      const f=/^\[full output: hugr-lean recall ([a-f0-9]{32})\]$/.exec(lines.pop()??"");check(f);
      const schema=lines.shift(),defaultUp=schema==="Name|State (default Up)";
      check(defaultUp||schema==="Name|State");
      check(lines.length>0&&lines.length<=256);
      const names:string[]=[],states:string[]=[];
      for(const line of lines){
        const parts=line.split("|");check(parts.length===2||(defaultUp&&parts.length===1));
        const nameValue=parts[0]!,state=parts.length===1?"Up":parts[1]!;
        check(safe(nameValue)&&name.test(nameValue)&&safe(state)&&validOperationalState(state));
        names.push(nameValue);states.push(state);
      }
      check(new Set(names).size===names.length);
      verifyDockerStateSummary(summary,states);verifyDockerCountHeader(countHeader,states);
      return {command:rowHeader[1]!,tier:"roster",n:names.length,id:f[1]!,
        fields:new Map([["Names",names],["State(no times)",states]])};
    }
    const h=/^(docker ps(?: -a| --all)?) partial (operations|roster) \(([1-9]\d{0,2}) rows; raw line=row\+1\)$/.exec(header);
    check(h);const command=h[1]!,tier=h[2],n=Number(h[3]);
    check((tier==="operations"||tier==="roster")&&n<=256);
    const f=/^\[full output: hugr-lean recall ([a-f0-9]{32})\]$/.exec(lines.pop()??"");check(f);
    const expected=tier==="operations"?["Names","State(no times)","Image","Ports"]:["Names","State(no times)"];
    check(lines.length===expected.length);
    const fields=new Map<string,string[]>();let expandedBytes=0;
    for(const [i,line] of lines.entries()){
      const m=/^(Names|State\(no times\)|Image|Ports)(?: (list|cycle|runs\(count,value\)|range\(inclusive\)|product\((?:left-fast|right-fast)\)|sparse\(row;else empty\)))?=(.*)$/.exec(line);
      check(m&&m[1]===expected[i]&&!fields.has(m[1]!));
      const a=expand(m[1]!,m[2]??"",m[3]!,n);check(a.length===n&&a.every(safe));
      expandedBytes+=a.reduce((sum,s)=>sum+byteSize(s)+1,0);check(expandedBytes<=MAX_BYTES);
      fields.set(m[1]!,a);
    }
    const names=fields.get("Names")!,states=fields.get("State(no times)")!;
    check(names.every(v=>name.test(v))&&new Set(names).size===n);
    check(states.every(validOperationalState));
    verifyDockerStateSummary(summary,states);verifyDockerCountHeader(countHeader,states);
    return {command,tier,n,id:f[1]!,fields};
  }catch{return undefined;}
}
// Deliberately different from the encoder's state regular expression.
function expectedState(s:string):string{
  if(s.startsWith("Up ")){
    for(const q of ["Paused","healthy","unhealthy","health: starting"])
      if(s.endsWith(" ("+q+")"))return "Up ("+q+")";
    return "Up";
  }
  if(s.startsWith("Exited (")||s.startsWith("Restarting ("))return s.slice(0,s.indexOf(")")+1);
  check(["Created","Dead","Removal In Progress"].includes(s));return s;
}
export function verifyDockerOperationalView(view:string,o:Observation,id:string):boolean{
  try{
    const v=readDockerOperationalView(view);
    check(v&&v.id===id&&v.command===o.command&&byteSize(o.output)<=MAX_BYTES&&dockerPsProfile.reduce(o.output,o));
    // Recover cells from native column starts rather than the encoder's TSV.
    const raw=o.output,eol=raw.endsWith("\r\n")?"\r\n":"\n";
    const lines=raw.slice(0,-eol.length).split(eol),header=lines.shift()!;
    const labels=["CONTAINER ID","IMAGE","COMMAND","CREATED","STATUS","PORTS","NAMES"];
    const starts=labels.map(s=>header.indexOf(s));check(starts.every((s,i)=>s>=0&&(i===0||s>starts[i-1]!)));
    check(lines.length===v.n);
    const index:Readonly<Record<string,number>>={Names:6,Image:1,Ports:5};
    for(const [i,line] of lines.entries()){
      const cells=starts.map((s,k)=>line.slice(s,starts[k+1]??line.length).trimEnd());
      for(const [key,values] of v.fields){
        const expected=key==="State(no times)"?expectedState(cells[4]!):cells[index[key]!]!;
        check(values[i]===expected);
      }
    }
    return true;
  }catch{return false;}
}
