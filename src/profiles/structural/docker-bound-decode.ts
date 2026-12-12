// Independent reader for the frozen candidate grammar. Never imports
// its encoder or any research pilot. Verify complete syntax and bounds.
import { byteSize, MAX_BYTES, requireShape as check } from "./work.js";
import { takeDockerCountHeader, takeDockerStateSummary, verifyDockerCountHeader, verifyDockerStateSummary } from "./docker-state-summary-read.js";

type Result = { raw: string; tsv: string };
const HEAD=["CONTAINER ID","IMAGE","COMMAND","CREATED","STATUS","PORTS","NAMES"];
const RECOVER="hugr-lean recover structural<v";
const LABELS:Readonly<Record<string,number>>=Object.freeze({"Image":1,"Cmd":2,"Age(s)":3,"Created":3,"Status":4,"Ports":5});
const alpha="0123456789abcdefghijklmnopqrstuvwxyz";
const safe=(s:unknown):s is string=>typeof s==="string"&&s.length<=2048&&/^[\x20-\x7e]*$/.test(s)&&!/[|;{}\[\]~]/.test(s);
const literal=(s:unknown):string=>{check(safe(s));return s};
const take=(lines:string[]):string=>{const s=lines.shift();check(s!==undefined);return s};
const pop=(lines:string[]):string=>{const s=lines.pop();check(s!==undefined);return s};
function number(s:string):number{check(/^(0|[1-9]\d{0,8})$/.test(s));return Number(s);}
function seconds(s:string):string{
  check(number(s)>0);
  return s+(s==="1"?" second":" seconds");
}
function duration(s:string):string{return s==="<1"?"Less than a second":seconds(s);}
function value(label:string,s:string):string{
  if(label==="Age(s)")return seconds(s)+" ago";
  if(label==="Status"){const m=/^Up (\d+)s$/.exec(s);if(m)return "Up "+seconds(m[1]!);}
  return literal(s);
}
function expandRange(s:string,n:number):{values:string[];start:number;end:number}{
  check(n>0&&n<=256&&s.length<=2048);
  const m=/^([^\[\]{}|;~]*)\[(\d{1,9})(?:\.\.|-)(\d{1,9})\]([^\[\]{}|;~]*)$/.exec(s);check(m);
  const a=Number(m[2]),b=Number(m[3]),d=b>=a?1:-1;
  check(Math.abs(a-b)+1===n);
  const width=[m[2]!,m[3]!].some(x=>x.length>1&&x.startsWith("0"))?m[2]!.length:0;
  const values=Array.from({length:n},(_,i)=>literal(m[1]+String(a+i*d).padStart(width,"0")+m[4]));
  check(values[0]===m[1]!+m[2]!+m[4]!&&values.at(-1)===m[1]!+m[3]!+m[4]!);
  return {values,start:a,end:b};
}
function ids(s:string):string[]{
  check(/^[a-f0-9]{12}(?: [a-f0-9]{12})*$/.test(s));const a=s.split(" ");check(a.length<=256);return a;
}
function restore(rows:string[][],eol:string,names?:string):Result{
  check(rows.length>0&&rows.length<=256);
  if(names!==undefined){const n=expandRange(names,rows.length).values;rows.forEach((r,i)=>r[6]=n[i]!);}
  check(rows.every(r=>r.length===7&&r.every(safe)&&/^[a-f0-9]{12}$/.test(r[0]!)&&r[6]!.length>0));
  check(new Set(rows.map(r=>r[0])).size===rows.length);
  const all=[HEAD,...rows],widths=HEAD.map((_,i)=>Math.max(10,...all.map(r=>r[i]!.length+3)));
  const total=all.reduce((sum,r)=>sum+widths.slice(0,6).reduce((a,b)=>a+b,0)+r[6]!.length+eol.length,0);
  check(total<=MAX_BYTES);
  return {raw:all.map(r=>r.map((v,i)=>i===6?v:v.padEnd(widths[i]!)).join("")).join(eol)+eol,
    tsv:all.map(r=>r.join("\t")).join(eol)+eol};
}
function running(lines:string[],eol:string):Result{
  check(take(lines)==="Image|Cmd|Age|Name/ID;Ports=");
  const shared=take(lines).split("|");check(shared.length===4);
  const age=/^([1-9]\d*)s$/.exec(shared[2]!);check(age);
  const created=seconds(age[1]!)+" ago",rows:string[][]=[];
  const add=(group:string,up:string)=>{
    for(const id of ids(group)){check(rows.length<256);rows.push([id,literal(shared[0]),literal(shared[1]),created,"Up "+seconds(up),"",""]);}
  };
  if(lines[0]==="Up s"){
    lines.shift();check(lines.length>=2);
    for(const line of lines){const m=/^(\d+):(.*)$/.exec(line);check(m);add(m[2]!,m[1]!);}
  }else{
    check(lines.length===1);const m=/^Up(\d+)s:(.*)$/.exec(lines[0]!);check(m);add(m[2]!,m[1]!);
  }
  return restore(rows,eol,shared[3]!);
}
function label(s:string):number{check(Object.hasOwn(LABELS,s));return LABELS[s]!;}
function grouped(lines:string[],eol:string):Result{
  const sharedLabels=take(lines).split("|"),shared=take(lines).split("|");
  check(sharedLabels.length===shared.length&&pop(sharedLabels)==="Names(ID order)");
  const names=pop(shared),varied=take(lines).split("|");check(pop(varied)==="IDs");
  const cols=[...sharedLabels,...varied].map(label);check(cols.length===5&&new Set(cols).size===5);
  const common=Array<string>(7).fill("");
  sharedLabels.forEach((l,i)=>common[label(l)]=value(l,shared[i]!));
  const rows:string[][]=[];
  for(const line of lines){
    const cells=line.split("|");check(cells.length===varied.length+1);
    const group=ids(pop(cells)),row=common.slice();
    varied.forEach((l,i)=>row[label(l)]=value(l,cells[i]!));
    for(const id of group){check(rows.length<256);rows.push([id,...row.slice(1,6),""]);}
  }
  return restore(rows,eol,names);
}
function expandTemplate(s:string,r:number):string{
  if(!/[{}]/.test(s))return literal(s);
  const m=/^([^{}]*)\{r(?:%([1-9]\d*))?\}([^{}]*)$/.exec(s);check(m);
  let v=r;
  if(m[2]!==undefined){const mod=number(m[2]);check(mod>=2&&mod<=64);v%=mod;}
  return literal(m[1]+String(v)+m[3]);
}
function ordered(lines:string[],eol:string):Result{
  const name=/^Names\(r, ID order\)=(.*)$/.exec(take(lines));check(name);
  const last=/^IDs=(.*)$/.exec(pop(lines));check(last);
  const all=ids(last[1]!),n=all.length,expanded=expandRange(name[1]!,n);
  check(expanded.start===n-1&&expanded.end===0);
  const rows=all.map(id=>[id,"","","","","",""]);
  const notes=lines[0]&&!/^(Image|Cmd|Age\(s\)|Created|Status|Ports)=/.test(lines[0])?take(lines):"";
  check(lines.length===5);
  const seen=new Set<number>();let hasRuns=false,hasMod=false;
  for(const line of lines){
    const m=/^(Image|Cmd|Age\(s\)|Created|Status|Ports)=(.*)$/.exec(line);check(m);
    const col=label(m[1]!);check(!seen.has(col));seen.add(col);
    const parts=m[2]!.split("|");
    const segments=parts.length===1?[{count:n,template:parts[0]!}]:parts.map(part=>{
      const run=/^([1-9]\d*)\*(.*)$/.exec(part);check(run);hasRuns=true;
      const count=number(run[1]!);check(count<=n);return {count,template:run[2]!};
    });
    let at=0;
    for(const seg of segments){
      if(seg.template.includes("{r%"))hasMod=true;
      check(at+seg.count<=n);
      for(let k=0;k<seg.count;k++,at++)rows[at]![col]=value(m[1]!,expandTemplate(seg.template,n-1-at));
    }
    check(at===n);
  }
  check(seen.size===5&&notes===[...(hasRuns?["N* repeats"]:[]),...(hasMod?["% modulo"]:[])].join("; "));
  return restore(rows,eol,name[1]!);
}
const notes=[
  ["cycle","cycle repeats"],["runs","N* repeats"],["range","inclusive ranges"],
  ["dict","dict indexes 0-9,a-z"],["join","join per row"],
  ["ports","Ports @rows; others empty (1-based; /step)"],["seconds","<1=Less than a second"]
] as const;
function selectors(s:string,n:number):number[]{
  const out:number[]=[];
  for(const part of s.split(",")){
    const m=/^([1-9]\d*)(?:\.\.([1-9]\d*)(?:\/([1-9]\d*))?)?$/.exec(part);check(m);
    const a=number(m[1]!),b=number(m[2]??m[1]!),step=number(m[3]??"1");
    check(a<=b&&b<=n&&step>0&&(b-a)%step===0);
    for(let i=a;i<=b;i+=step){check(out.length===0||i>out.at(-1)!);out.push(i);}
  }
  check(out.length>0&&out.length<n);return out;
}
function expand(tag:string,s:string,n:number,features:Set<string>,nested=false):string[]{
  check(Number.isSafeInteger(n)&&n>0&&n<=256);
  if(tag==="")return Array<string>(n).fill(literal(s));
  if(tag==="list"){const a=s.split("|").map(literal);check(a.length===n);return a;}
  if(tag==="cycle"){
    features.add("cycle");const a=s.split("|").map(literal);
    check(a.length>0&&a.length<n&&a.length<=64);return Array.from({length:n},(_,i)=>a[i%a.length]!);
  }
  if(tag==="range"){features.add("range");return expandRange(s,n).values;}
  if(tag==="runs"){
    features.add("runs");const a:string[]=[];
    for(const part of s.split("|")){
      const m=/^([1-9]\d*)\*(.*)$/.exec(part);check(m);const k=number(m[1]!);
      check(k<=n-a.length);const v=literal(m[2]);for(let i=0;i<k;i++)a.push(v);
    }
    check(a.length===n);return a;
  }
  if(tag==="dict"||tag==="dictcycle"){
    features.add("dict");if(tag==="dictcycle")features.add("cycle");
    const p=s.split(";");check(p.length===2);
    const d=p[0]!.split("|").map(literal),seq=p[1]!;
    check(d.length<=36&&new Set(d).size===d.length&&seq.length>0);
    check(tag==="dict"?seq.length===n:seq.length<n&&seq.length<=64);
    return Array.from({length:n},(_,i)=>{const k=alpha.indexOf(seq[i%seq.length]!);check(k>=0&&k<d.length);return d[k]!;});
  }
  if(tag==="join"){
    check(!nested);features.add("join");
    const m=/^([-_/]);(.*)$/.exec(s);check(m);
    const parts=m[2]!.split("~");check(parts.length===2);
    const v=parts.map(p=>{const q=/^(range)?=(.*)$/.exec(p);check(q);return expand(q[1]??"",q[2]!,n,features,true);});
    check(features.has("range"));
    return v[0]!.map((x,i)=>{check(x&&v[1]![i]);return literal(x+m[1]+v[1]![i]);});
  }
  throw Error("Unknown bound Docker vector");
}
function scoped(lines:string[],eol:string):Result{
  check(take(lines)==="Docker scoped (ID order)");
  const guide=take(lines),last=/^IDs=(.*)$/.exec(pop(lines));check(last);
  const all=ids(last[1]!),n=all.length,encoded=new Map<string,{tag:string;value:string}>();
  const pattern=/^(Image|Cmd|Created\(s ago\)|State|Elapsed\(s non-Created\)|Exit code \(Exited\)|Ports(?: @[0-9,./]+)?|Names)(?: (list|cycle|runs|range|dict|dictcycle|join))?=(.*)$/;
  for(const line of lines){const m=pattern.exec(line);check(m&&!encoded.has(m[1]!));encoded.set(m[1]!,{tag:m[2]??"",value:m[3]!});}
  const used=new Set<string>(["seconds"]),wanted=new Set<string>();
  const get=(key:string,k:number):string[]=>{
    if(!k){check(!encoded.has(key));return [];}
    const v=encoded.get(key);check(v);wanted.add(key);return expand(v.tag,v.value,k,used);
  };
  const image=get("Image",n),cmd=get("Cmd",n),age=get("Created(s ago)",n).map(v=>duration(v)+" ago"),state=get("State",n),names=get("Names",n);
  check(state.every(s=>s==="Up"||s==="Created"||s==="Exited"));
  const active=state.filter(s=>s!=="Created").length,exited=state.filter(s=>s==="Exited").length;
  const elapsed=get("Elapsed(s non-Created)",active),codes=get("Exit code (Exited)",exited);
  check(codes.every(s=>/^-?(?:0|[1-9]\d*)$/.test(s)));
  const portLabels=[...encoded.keys()].filter(s=>s==="Ports"||s.startsWith("Ports @"));check(portLabels.length===1);
  const portLabel=portLabels[0]!,ports=Array<string>(n).fill("");
  if(portLabel==="Ports"){get(portLabel,n).forEach((v,i)=>ports[i]=v);}
  else{used.add("ports");const is=selectors(portLabel.slice(7),n),v=get(portLabel,is.length);check(v.every(Boolean));is.forEach((p,i)=>ports[p-1]=v[i]!);}
  check(encoded.size===wanted.size);
  let i=0,j=0;
  const status=state.map(s=>s==="Created"?s:s==="Up"?"Up "+duration(elapsed[i++]!):"Exited ("+codes[j++]+") "+duration(elapsed[i++]!)+" ago");
  check(i===active&&j===exited&&guide===notes.filter(([k])=>used.has(k)).map(([,v])=>v).join("; "));
  return restore(all.map((id,k)=>[id,image[k]!,cmd[k]!,age[k]!,status[k]!,ports[k]!,names[k]!]),eol);
}
export function decodeBoundDocker(view:string):Result|undefined{
  try{
    check(typeof view==="string"&&view.endsWith("\n")&&byteSize(view)<=MAX_BYTES&&!view.includes("\r"));
    const lines=view.slice(0,-1).split("\n"),summary=takeDockerStateSummary(lines),countHeader=takeDockerCountHeader(lines);
    check(summary===undefined||countHeader===undefined);check(pop(lines)===RECOVER);
    let eol="\n";check(lines.length>0);
    if(lines[0]!.startsWith("CRLF ")){eol="\r\n";lines[0]=lines[0]!.slice(5);}
    let result:Result;
    if(lines[0]!.startsWith("Docker9G ")||lines[0]!.startsWith("Docker9R ")){
      const kind=lines[0]!.slice(0,8);lines[0]=lines[0]!.slice(9);
      if(lines[0]!.startsWith("CRLF ")){eol="\r\n";lines[0]=lines[0]!.slice(5);}
      result=kind==="Docker9G"?grouped(lines,eol):ordered(lines,eol);
    }else result=lines[0]==="Docker scoped (ID order)"?scoped(lines,eol):running(lines,eol);
    if(summary!==undefined||countHeader!==undefined){
      const statuses=result.tsv.slice(0,-eol.length).split(eol).slice(1).map(row=>row.split("\t")[4]!);
      verifyDockerStateSummary(summary,statuses);verifyDockerCountHeader(countHeader,statuses);
    }
    return result;
  }catch{return undefined;}
}
