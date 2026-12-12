// Typed port of the frozen V34 Operations/Roster vocabulary. No I/O.
// This is a partial semantic view, not an independently reversible codec.
import type { Observation } from "../../core/types.js";
import { renderReduction } from "../../core/structured-render.js";
import { dockerPsProfile } from "../docker-ps.js";
import { dockerStateSummary, withDockerStateHeader } from "./docker-state-summary.js";
import { byteSize, createWorkBudget, MAX_BYTES, requireShape as check, wellFormed, type WorkBudget } from "./work.js";

export type OperationalTier = "operations" | "roster";
export type OperationalBody = { tier: OperationalTier; body: string; summary?: string; counted?: string; readable?: true };
const HEAD=["CONTAINER ID","IMAGE","COMMAND","CREATED","STATUS","PORTS","NAMES"];
const safe=(s:unknown):s is string=>typeof s==="string"&&s.length<=2048&&/^[\x20-\x7e]*$/.test(s);
const equal=(a:readonly string[],b:readonly string[]):boolean=>a.length===b.length&&a.every((v,i)=>v===b[i]);
const same=(a:readonly string[]):boolean=>a.every(v=>v===a[0]);
const name=/^[A-Za-z0-9][A-Za-z0-9_.-]*$/;
function state(s:string):string{
  if(["Created","Dead","Removal In Progress"].includes(s))return s;
  const m=/^(Exited|Restarting) \((-?[0-9]+)\) .+ ago$/.exec(s);
  if(m)return m[1]+" ("+m[2]+")";
  const u=/^Up .+?( \((?:Paused|healthy|unhealthy|health: starting)\))?$/.exec(s);
  check(u,"unsupported state");return "Up"+(u[1]??"");
}
function nameRange(values:string[]):string|undefined{
  if(values.length<2)return;
  const found=values.map(v=>/^(.*?)(\d{1,9})$/.exec(v));
  if(found.some(v=>!v))return;
  const a=found.map(v=>v!);
  if(!same(a.map(v=>v[1]!)))return;
  const first=a[0]![2]!,last=a.at(-1)![2]!,start=Number(first),end=Number(last),step=end>=start?1:-1;
  const w=a.some(v=>v[2]!.length>1&&v[2]!.startsWith("0"))?first.length:0;
  if(Math.abs(start-end)+1!==values.length||!a.every((v,i)=>v[2]===String(start+i*step).padStart(w,"0")))return;
  return a[0]![1]+"["+first+".."+last+"]";
}
function nameProducts(values:string[]):[string,string][]{
  const out:[string,string][]=[];
  for(const sep of ["-","_"]){
    const parts=values.map(v=>v.split(sep));
    if(!parts.every(v=>v.length===2&&v.every(Boolean)))continue;
    const left=[...new Set(parts.map(v=>v[0]!))],right=[...new Set(parts.map(v=>v[1]!))];
    if(left.length<2||right.length<2||left.length*right.length!==values.length)continue;
    for(const order of ["left-fast","right-fast"]){
      const expanded=order==="left-fast"?right.flatMap(b=>left.map(a=>a+sep+b)):left.flatMap(a=>right.map(b=>a+sep+b));
      if(equal(expanded,values))out.push(["product("+order+")",JSON.stringify([left,sep,right])]);
    }
  }
  return out;
}
function column(label:string,a:string[],count:(s:string)=>number,work:WorkBudget):string{
  check(a.length>0&&a.length<=256&&a.every(safe));
  const chars=a.reduce((n,v)=>n+v.length+1,0);
  // Charge a conservative quadratic cycle search before it begins.
  work.charge(chars*(a.length+8));
  const forms:string[]=[];
  const add=(tag:string,v:string)=>forms.push(label+(tag?" "+tag:"")+"="+v);
  if(same(a))add("",JSON.stringify(a[0]));
  else{
    add("list",JSON.stringify(a));
    for(let k=2;k<a.length;k++)if(a.every((v,i)=>v===a[i%k])){
      add("cycle",JSON.stringify(a.slice(0,k)));break;
    }
    const runs:[number,string][]=[];
    for(let i=0;i<a.length;){
      let j=i+1;while(j<a.length&&a[j]===a[i])j++;
      runs.push([j-i,a[i]!]);i=j;
    }
    if(runs.length<a.length)add("runs(count,value)",JSON.stringify(runs));
    if(label==="Names"){
      const r=nameRange(a);if(r)add("range(inclusive)",r);
      for(const [tag,v] of nameProducts(a))add(tag,v);
    }
    if(label==="Ports"){
      const entries=a.flatMap((v,i)=>v?[[i+1,v] as const]:[]);
      if(entries.length&&entries.length<a.length)add("sparse(row;else empty)",JSON.stringify(Object.fromEntries(entries)));
    }
  }
  return forms.map(line=>({line,tokens:count(line)}))
    .sort((a,b)=>a.tokens-b.tokens||a.line.length-b.line.length||a.line.localeCompare(b.line))[0]!.line;
}
export function buildDockerOperationalBodies(o:Observation,count:(s:string)=>number):OperationalBody[]|undefined{
  const raw=o.output;
  if(typeof raw!=="string"||!wellFormed(raw)||byteSize(raw)>MAX_BYTES||
    o.source!=="shell"||o.completeness!=="complete"||o.presentation!=="unknown"||
    o.termination?.kind!=="exited"||o.termination.code!==0||
    !["docker ps","docker ps -a","docker ps --all"].includes(o.command))return;
  const reduction=dockerPsProfile.reduce(raw,o);if(!reduction)return;
  const tsv=renderReduction(raw,reduction),eol=tsv.endsWith("\r\n")?"\r\n":"\n";
  check(tsv.endsWith(eol)&&byteSize(tsv)<=MAX_BYTES);
  const rows=tsv.slice(0,-eol.length).split(eol).map(v=>v.split("\t"));
  check(equal(rows.shift()??[],HEAD));
  check(rows.length>0&&rows.length<=256&&rows.every(r=>r.length===7&&r.every(safe)&&/^[a-f0-9]{12}$/.test(r[0]!)));
  const summary=dockerStateSummary(tsv);
  const names=rows.map(r=>r[6]!);
  // Native link aliases (including comma/slash lists) are not a single
  // unambiguous actionable name. Refuse the partial contract on ambiguity.
  if(!names.every(v=>name.test(v))||new Set(names).size!==names.length)return;
  const work=createWorkBudget();
  const common=[column("Names",names,count,work),column("State(no times)",rows.map(r=>state(r[4]!)),count,work)];
  const operational=[...common,column("Image",rows.map(r=>r[1]!),count,work),column("Ports",rows.map(r=>r[5]!),count,work)];
  const make=(tier:OperationalTier,fields:string[]):OperationalBody=>{
    const body=[o.command+" partial "+tier+" ("+rows.length+" rows; raw line=row+1)",...fields].join("\n")+"\n";
    check(byteSize(body)<MAX_BYTES);
    const counted=withDockerStateHeader(body,tsv);
    return {tier,body,...(summary===undefined?{}:{summary}),...(counted===undefined?{}:{counted})};
  };
  // Row-oriented roster for irregular small reports. A declared default
  // only abbreviates a literal state, never identity or row order.
  const states=rows.map(r=>state(r[4]!)),out=[make("operations",operational),make("roster",common)];
  const defaultUp=states.filter(s=>s==="Up").length>=2;
  const body=[o.command+" partial roster (raw line=row+1)",
    defaultUp?"Name|State (default Up)":"Name|State",
    ...names.map((name,i)=>defaultUp&&states[i]==="Up"?name:name+"|"+states[i])].join("\n")+"\n";
  if(byteSize(body)<MAX_BYTES)out.push({tier:"roster",body,...(summary===undefined?{}:{summary})});
  // Each count belongs to its contiguous block. Repeated states stay separate
  // so expansion preserves every native name position, including raw line +1.
  const blocks: string[]=[];
  for(let i=0;i<names.length;){
    let j=i+1;while(j<names.length&&states[j]===states[i])j++;
    blocks.push((j-i)+" "+states[i]+": "+names.slice(i,j).join(", "));i=j;
  }
  const readable=[o.command+" partial roster ("+rows.length+" rows, native name order; raw line=position+1)",
    ...blocks].join("\n")+"\n";
  if(byteSize(readable)<MAX_BYTES)out.push({tier:"roster",body:readable,readable:true});
  return out;
}
export function attachDockerRecall(body:string,id:string):string{
  check(id.length===32&&/^[a-f0-9]{32}$/.test(id),"invalid full raw locator");
  return body+"[full output: hugr-lean recall "+id+"]\n";
}
