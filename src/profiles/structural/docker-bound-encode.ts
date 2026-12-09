// Internal candidate: the three frozen V19 forms and the winning scoped
// V25 subset. No research-script dependencies, filesystem or model calls.
import { byteSize, MAX_BYTES, requireShape, type WorkBudget } from "./work.js";

type Row = string[];
type Group = { values: string[]; ids: string[] };
type Range = { text: string; start: number; end: number };
type Option = { tag: string; value: string; features: string[] };
export type BoundDockerProposal = { kind: string; view: string };

const HEAD = ["CONTAINER ID", "IMAGE", "COMMAND", "CREATED", "STATUS", "PORTS", "NAMES"];
const RECOVER = "hugr-lean recover structural<v";
const alpha = "0123456789abcdefghijklmnopqrstuvwxyz";
const same = (values: readonly string[]): boolean => values.every(v => v === values[0]);
const safe = (s: string): boolean => s.length <= 2048 && /^[\x20-\x7e]*$/.test(s) && !/[|;{}\[\]~]/.test(s);
const equals = (a: readonly string[], b: readonly string[]): boolean => a.length === b.length && a.every((v,i) => v === b[i]);

function table(tsv: string): { rows: Row[]; eol: string } {
  requireShape(byteSize(tsv) <= MAX_BYTES && tsv.endsWith("\n"));
  const eol = tsv.endsWith("\r\n") ? "\r\n" : "\n";
  const rows = tsv.slice(0,-eol.length).split(eol).map(s=>s.split("\t"));
  requireShape(equals(rows.shift() ?? [],HEAD));
  requireShape(rows.length > 0 && rows.length <= 256 && rows.every(r=>r.length===7 && r.every(safe)));
  requireShape(rows.every(r=>/^[a-f0-9]{12}$/.test(r[0]!)));
  return {rows,eol};
}
function range(values: readonly string[], separator = ".."): Range | undefined {
  if (!values.length) return;
  const found = values.map(v=>/^(.*?)(\d{1,9})(\D*)$/.exec(v));
  if (found.some(v=>!v)) return;
  const parts = found.map(v=>v!);
  if (!same(parts.map(v=>v[1]!)) || !same(parts.map(v=>v[3]!))) return;
  const a=parts[0]![2]!, b=parts.at(-1)![2]!, start=Number(a), end=Number(b);
  const d=end>=start?1:-1, width=parts.some(v=>v[2]!.length>1&&v[2]!.startsWith("0"))?a.length:0;
  if(Math.abs(start-end)+1!==values.length || !parts.every((v,i)=>String(start+i*d).padStart(width,"0")===v[2]))return;
  return {text:parts[0]![1]+"["+a+separator+b+"]"+parts[0]![3],start,end};
}
function namesRange(rows: Row[], sep=".."): Range | undefined {
  if(!rows.every(r=>/\d$/.test(r[6]!)))return;
  return range(rows.map(r=>r[6]!),sep);
}
function seconds(s: string, age: boolean): string | undefined {
  const m=(age?/^([1-9]\d{0,8}) seconds? ago$/:/^Up ([1-9]\d{0,8}) seconds?$/).exec(s);
  if(!m)return;
  const n=m[1]!,unit=n==="1"?" second":" seconds";
  if(s===(age?n+unit+" ago":"Up "+n+unit))return n;
}
function groups(rows: Row[], values: string[][]): Group[] {
  const out: Group[]=[];
  rows.forEach((r,i)=>{
    const v=values[i]!,last=out.at(-1);
    if(last&&equals(last.values,v))last.ids.push(r[0]!);
    else out.push({values:v,ids:[r[0]!]});
  });
  return out;
}
function running(rows: Row[], eol: string): string | undefined {
  if(![1,2,3,5].every(i=>same(rows.map(r=>r[i]!)))||rows[0]![5]!=="")return;
  const name=namesRange(rows,"-"),age=seconds(rows[0]![3]!,true),up=rows.map(r=>seconds(r[4]!,false));
  if(!name||age===undefined||up.some(v=>v===undefined))return;
  const g=groups(rows,up.map(v=>[v!]));
  const lines=[(eol==="\r\n"?"CRLF ":"")+"Image|Cmd|Age|Name/ID;Ports=",
    [rows[0]![1],rows[0]![2],age+"s",name.text].join("|")];
  if(g.length===1)lines.push("Up"+g[0]!.values[0]+"s:"+g[0]!.ids.join(" "));
  else lines.push("Up s",...g.map(x=>x.values[0]+":"+x.ids.join(" ")));
  return [...lines,RECOVER].join("\n")+"\n";
}
function grouped(rows: Row[], eol: string): string | undefined {
  const name=namesRange(rows);if(!name)return;
  const ages=rows.map(r=>seconds(r[3]!,true)),short=ages.every(v=>v!==undefined);
  const labels=["Image","Cmd",short?"Age(s)":"Created","Status","Ports"];
  const matrix=rows.map((r,i)=>r.slice(1,6).map((v,k)=>k===2&&short?ages[i]!:k===3&&seconds(v,false)!==undefined?"Up "+seconds(v,false)+"s":v));
  const common=labels.map((_,i)=>i).filter(i=>same(matrix.map(r=>r[i]!)));
  const varied=labels.map((_,i)=>i).filter(i=>!common.includes(i));
  const g=groups(rows,matrix.map(r=>varied.map(i=>r[i]!)));
  return ["Docker9G "+(eol==="\r\n"?"CRLF ":"")+[...common.map(i=>labels[i]),"Names(ID order)"].join("|"),
    [...common.map(i=>matrix[0]![i]),name.text].join("|"),[...varied.map(i=>labels[i]),"IDs"].join("|"),
    ...g.map(x=>[...x.values,x.ids.join(" ")].join("|")),RECOVER].join("\n")+"\n";
}
function template(values: string[], indices: number[], work: WorkBudget): string | undefined {
  if(same(values))return values[0];
  const parts=values.map(v=>v.match(/\d+|\D+/g)??[]);
  if(!parts.length||!parts.every(v=>v.length===parts[0]!.length))return;
  work.charge(values.length*(parts[0]!.length+64));
  const changed=parts[0]!.map((_,i)=>i).filter(i=>!same(parts.map(v=>v[i]!)));
  if(changed.length!==1)return;
  const k=changed[0]!,digits=parts.map(v=>v[k]!);
  if(!digits.every(v=>/^(0|[1-9]\d{0,8})$/.test(v)))return;
  const pre=parts[0]!.slice(0,k).join(""),suf=parts[0]!.slice(k+1).join("");
  if(digits.every((v,i)=>v===String(indices[i])))return pre+"{r}"+suf;
  for(let mod=2;mod<=64;mod++)if(digits.every((v,i)=>v===String(indices[i]!%mod)))return pre+"{r%"+mod+"}"+suf;
}
function runs(values: string[], indices: number[], work: WorkBudget): string | undefined {
  const blocks: { count:number; value:string }[]=[];
  const shape=values.map(v=>v.replace(/\d+/g,"#"));
  for(let i=0;i<values.length;){
    let j=i+1;while(j<values.length&&shape[j]===shape[i])j++;
    const t=template(values.slice(i,j),indices.slice(i,j),work);
    if(t!==undefined)blocks.push({count:j-i,value:t});
    else for(let k=i;k<j;){
      let q=k+1;while(q<j&&values[q]===values[k])q++;
      blocks.push({count:q-k,value:values[k]!});k=q;
    }
    i=j;
  }
  if(blocks.length===1)return blocks[0]!.value;
  if(blocks.some(b=>b.value.includes("*")))return;
  return blocks.map(b=>b.count+"*"+b.value).join("|");
}
function ordered(rows: Row[], eol: string, work: WorkBudget): string | undefined {
  const name=namesRange(rows);
  if(!name||name.start!==rows.length-1||name.end!==0)return;
  const indices=rows.map((_,i)=>rows.length-1-i),ages=rows.map(r=>seconds(r[3]!,true)),short=ages.every(v=>v!==undefined);
  const labels=["Image","Cmd",short?"Age(s)":"Created","Status","Ports"],body: string[]=[];
  for(let i=0;i<5;i++){
    const v=runs(i===2&&short?ages.map(v=>v!):rows.map(r=>r[i+1]!),indices,work);
    if(v===undefined)return;
    body.push(labels[i]+"="+v);
  }
  const notes=[...(body.some(v=>/=\d+\*/.test(v)&&v.includes("|"))?["N* repeats"]:[]),...(body.some(v=>v.includes("{r%"))?["% modulo"]:[])];
  return ["Docker9R "+(eol==="\r\n"?"CRLF ":"")+"Names(r, ID order)="+name.text,...(notes.length?[notes.join("; ")]:[]),
    ...body,"IDs="+rows.map(r=>r[0]).join(" "),RECOVER].join("\n")+"\n";
}
export function proposeBoundGrouped(tsv: string, work: WorkBudget): BoundDockerProposal[] {
  const {rows,eol}=table(tsv);work.charge(byteSize(tsv)*4);
  const out: BoundDockerProposal[]=[];
  for(const [kind,view] of [["running",running(rows,eol)],["groups",grouped(rows,eol)],["runs",ordered(rows,eol,work)]] as const)
    if(view!==undefined&&byteSize(view)<=MAX_BYTES)out.push({kind,view});
  return out;
}

// Scoped subset: retain only primitives needed by the winning V25 timed
// record. No arbitrary expressions, recursive templates or per-row aliases.
function period(values: readonly string[], work: WorkBudget): number | undefined {
  for(let k=1;k<=Math.min(64,Math.floor(values.length/2));k++){
    work.charge(values.length);
    if(values.every((v,i)=>v===values[i%k]))return k;
  }
}
function choices(values: string[], work: WorkBudget): Option[] {
  requireShape(values.length>0&&values.length<=256&&values.every(safe));
  work.charge(values.reduce((n,v)=>n+v.length+1,0)*4);
  const out: Option[]=[];
  const add=(tag:string,value:string,features:string[]=[])=>out.push({tag,value,features});
  if(same(values)){add("",values[0]!);return out}
  add(" list",values.join("|"));
  const p=period(values,work);
  if(p)add(" cycle",values.slice(0,p).join("|"),["cycle"]);
  const blocks: string[]=[];
  for(let i=0;i<values.length;){
    let j=i+1;while(j<values.length&&values[j]===values[i])j++;
    blocks.push((j-i)+"*"+values[i]);i=j;
  }
  add(" runs",blocks.join("|"),["runs"]);
  const r=range(values);if(r)add(" range",r.text,["range"]);
  const dict=[...new Set(values)];
  if(dict.length<=alpha.length){
    const seq=values.map(v=>alpha[dict.indexOf(v)]!).join(""),q=period([...seq],work);
    add(" dict",dict.join("|")+";"+seq,["dict"]);
    if(q)add(" dictcycle",dict.join("|")+";"+seq.slice(0,q),["dict","cycle"]);
  }
  // Only exact constant + contiguous numeric range pairs.
  for(const sep of ["-","_","/"]){
    const parts=values.map(v=>v.split(sep));
    if(!parts.every(p=>p.length===2&&p.every(Boolean)))continue;
    const sides=[parts.map(p=>p[0]!),parts.map(p=>p[1]!)];
    const encoded=sides.map(v=>same(v)?{tag:"",value:v[0]!}:range(v)?{tag:"range",value:range(v)!.text}:undefined);
    if(encoded.every(v=>v!==undefined))add(" join",sep+";"+encoded.map(v=>v!.tag+"="+v!.value).join("~"),["range","join"]);
  }
  return out;
}
function duration(s: string): string | undefined {
  if(s==="Less than a second")return "<1";
  const m=/^([1-9]\d{0,8}) (second|seconds)$/.exec(s);
  if(m&&((m[1]==="1")===(m[2]==="second")))return m[1];
}
function timed(rows: Row[]): { age:string; state:string; elapsed:string; exit:string }[] | undefined {
  const out: {age:string;state:string;elapsed:string;exit:string}[]=[];
  for(const r of rows){
    const created=/^(.*) ago$/.exec(r[3]!),age=created&&duration(created[1]!);
    if(!age)return;
    let state="Created",elapsed: string|undefined="",exit="";
    if(r[4]!=="Created"){
      const up=/^Up (.*)$/.exec(r[4]!),ex=/^Exited \((-?(?:0|[1-9]\d*))\) (.*) ago$/.exec(r[4]!);
      if(up){state="Up";elapsed=duration(up[1]!);}
      else if(ex){state="Exited";elapsed=duration(ex[2]!);exit=ex[1]!;}
      else return;
    }
    if(elapsed===undefined)return;
    out.push({age,state,elapsed,exit});
  }
  return out;
}
const notes = [
  ["cycle","cycle repeats"],["runs","N* repeats"],["range","inclusive ranges"],
  ["dict","dict indexes 0-9,a-z"],["join","join per row"],
  ["ports","Ports @rows; others empty (1-based; /step)"],["seconds","<1=Less than a second"]
] as const;
function positions(indices: number[]): string {
  // A stride is valid only when every original row position matches.
  const [first, second] = indices;
  if (indices.length >= 3 && first !== undefined && second !== undefined) {
    const step = second - first;
    if (step > 0 && indices.every((value, i) => value === first + i * step)) {
      return first + ".." + indices.at(-1) + (step === 1 ? "" : "/" + step);
    }
  }
  return indices.join(",");
}
export function proposeBoundScoped(tsv: string, count: (s:string)=>number, work:WorkBudget): BoundDockerProposal | undefined {
  const {rows,eol}=table(tsv),a=timed(rows);if(!a)return;
  // Scope by actual state and nonempty ports. Each field has a bounded
  // sequence grammar; one pass over complete document costs, no grid search.
  const fields: {label:string;options:Option[]}[]=[];
  const add=(label:string,values:string[],features:string[]=[])=>{
    fields.push({label,options:choices(values,work).map(v=>({...v,features:[...v.features,...features]}))});
  };
  add("Image",rows.map(r=>r[1]!));add("Cmd",rows.map(r=>r[2]!));
  add("Created(s ago)",a.map(x=>x.age),["seconds"]);add("State",a.map(x=>x.state));
  const active=a.filter(x=>x.state!=="Created"),exited=a.filter(x=>x.state==="Exited");
  if(active.length)add("Elapsed(s non-Created)",active.map(x=>x.elapsed));
  if(exited.length)add("Exit code (Exited)",exited.map(x=>x.exit));
  const ports=rows.flatMap((r,i)=>r[5]?[i+1]:[]);
  if(ports.length&&ports.length<rows.length)add("Ports @"+positions(ports),ports.map(i=>rows[i-1]![5]!),["ports"]);
  else add("Ports",rows.map(r=>r[5]!));
  add("Names",rows.map(r=>r[6]!));
  const line=(field:typeof fields[number],option:Option)=>field.label+option.tag+"="+option.value;
  const render=(options:Option[])=>{
    const used=new Set(options.flatMap(o=>o.features));
    const guide=notes.filter(([id])=>used.has(id)).map(([,v])=>v).join("; ");
    return [(eol==="\r\n"?"CRLF ":"")+"Docker scoped (ID order)",guide,...fields.map((f,i)=>line(f,options[i]!)),
      "IDs="+rows.map(r=>r[0]).join(" "),RECOVER].join("\n")+"\n";
  };
  // Score each field once, then one deterministic coordinate pass using
  // complete document tokens including the applicable decoding conventions.
  let selected=fields.map(f=>f.options.map(o=>({o,n:count(line(f,o))})).sort((x,y)=>x.n-y.n||x.o.value.length-y.o.value.length||x.o.value.localeCompare(y.o.value))[0]!.o);
  let view=render(selected),cost=count(view);
  for(let i=0;i<fields.length;i++)for(const o of fields[i]!.options){
    if(o===selected[i])continue;
    const next=selected.slice();next[i]=o;
    const candidate=render(next),n=count(candidate);
    if(n<cost||(n===cost&&candidate.length<view.length)){selected=next;view=candidate;cost=n;}
  }
  if(byteSize(view)<=MAX_BYTES)return {kind:"scoped",view};
}
