// Research-only E3: exact E2 grammar, including native noop output metadata.
import {createHash} from "node:crypto";
const LIMIT=1024*1024,MAX_ROWS=4096,MAX_GROUPS=256;
const bytes=s=>Buffer.byteLength(s,"utf8");
const sha=s=>createHash("sha256").update(s,"utf8").digest("hex");
const marker="# IaC plan events E3 ";
const legend="# G=[UI module,resource module,provider,type]; P=[group,timestamp suffix,name,key,action,reason(null=absent)]; L=literal JSON line. Prefix+suffix is timestamp; address=module.type.name[key] (empty module/no key omitted); message=address+': Plan to '+action. Restore LF per row, in order.";
const stamp=/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,9})?(?:Z|[+-]\d\d:\d\d)$/u;
const name=/^[A-Za-z_][A-Za-z0-9_-]{0,255}$/u;
const actions=new Set(["create","delete","update","replace"]);
function canonical(raw){
  try{const v=JSON.parse(raw);return JSON.stringify(v)===raw?v:undefined;}
  catch{return undefined;}
}
function cleanString(s,max=1024){
  return typeof s==="string"&&s.length<=max&&!/[\x00-\x1f\x7f]/u.test(s);
}
function build(group,ts,resourceName,key,action,reason){
  if(!Array.isArray(group)||group.length!==4||!group.every(x=>cleanString(x))||
     !stamp.test(ts)||!name.test(resourceName)||!name.test(group[3])||
     !actions.has(action)||!(reason===null||cleanString(reason))||
     !(key===null||cleanString(key)||Number.isSafeInteger(key)&&key>=0))return;
  const [ui,module,provider,type]=group;
  if(!ui||!provider||ui.length>128)return;
  const resource=type+"."+resourceName+(key===null?"":"["+JSON.stringify(key)+"]");
  const addr=module?module+"."+resource:resource;
  const change={resource:{addr,module,resource,implied_provider:provider,
    resource_type:type,resource_name:resourceName,resource_key:key},action};
  if(reason!==null)change.reason=reason;
  return JSON.stringify({"@level":"info","@message":addr+": Plan to "+action,
    "@module":ui,"@timestamp":ts,change,type:"planned_change"});
}
function classify(raw,record){
  if(record.type!=="planned_change")return;
  const c=record.change,r=c?.resource;
  if(!r)return;
  const group=[record["@module"],r.module,r.implied_provider,r.resource_type];
  const reason=Object.hasOwn(c,"reason")?c.reason:null;
  if(Object.hasOwn(c,"reason")&&reason===null)return;
  const ts=record["@timestamp"];
  if(typeof ts!=="string"||typeof r.resource_name!=="string")return;
  if(build(group,ts,r.resource_name,r.resource_key,c.action,reason)!==raw)return;
  return {group,ts,name:r.resource_name,key:r.resource_key,action:c.action,reason};
}
function split(source){
  if(typeof source!=="string"||source.length>LIMIT||bytes(source)>LIMIT||
     !source.endsWith("\n")||source.includes("\r"))return;
  const lines=source.slice(0,-1).split("\n");
  if(lines.length<2||lines.length>MAX_ROWS)return;
  const records=[];
  for(const raw of lines){
    if(!raw)return;
    // Full strict canonicality keeps lexical precision and key order; unknown
    // canonical events still travel as literal lines. Noncanonical is refused.
    const record=canonical(raw);
    if(!record||typeof record!=="object"||Array.isArray(record)||
       typeof record.type!=="string"||record.type==="diagnostic"||
       record["@level"]==="error")return;
    records.push(record);
  }
  // E2 admits just one known output metadata tail. It remains literal.
  // Unknown tails, output records elsewhere and diagnostics never qualify.
  const summary=records.at(-2),tail=records.at(-1);
  if(records[0].type!=="version"||summary?.type!=="change_summary"||
     records.filter(r=>r.type==="change_summary").length!==1||
     summary.changes?.operation!=="plan"||tail?.type!=="outputs"||
     records.filter(r=>r.type==="outputs").length!==1||
     tail["@level"]!=="info"||!cleanString(tail["@module"])||
     tail["@module"]!==summary["@module"]||
     typeof tail["@timestamp"]!=="string"||!stamp.test(tail["@timestamp"]))return;
  const outputs=tail.outputs;
  if(!outputs||typeof outputs!=="object"||Array.isArray(outputs))return;
  const items=Object.entries(outputs);
  if(!items.length||items.length>MAX_ROWS||
     tail["@message"]!=="Outputs: "+items.length||
     Object.keys(tail).length!==6)return;
  for(const [key,value] of items){
    if(!cleanString(key)||!key||!value||typeof value!=="object"||Array.isArray(value)||
       Object.keys(value).length!==2||typeof value.sensitive!=="boolean"||
       !["create","delete","update","no-op","noop"].includes(value.action))return;
  }
  return {lines,records};
}
function prefix(values){
  let p=values[0]??"";
  for(const v of values){let i=0;while(i<p.length&&i<v.length&&p[i]===v[i])i++;p=p.slice(0,i);}
  return p;
}
export function encodeEventsE3(source){
  const parsed=split(source);if(!parsed)return;
  const {lines,records}=parsed,typed=lines.map((l,i)=>classify(l,records[i]));
  const accepted=typed.filter(Boolean);if(accepted.length<2)return;
  const common=prefix(accepted.map(x=>x.ts));
  const groups=[],ids=new Map(),body=[];
  for(let i=0;i<lines.length;i++){
    const row=typed[i];
    if(!row){body.push("L "+lines[i]);continue;}
    const key=JSON.stringify(row.group);
    if(!ids.has(key)){if(groups.length>=MAX_GROUPS)return;ids.set(key,groups.length);groups.push(row.group);}
    body.push("P "+JSON.stringify([ids.get(key),row.ts.slice(common.length),row.name,row.key,row.action,row.reason]));
  }
  const view=[marker+bytes(source)+" "+sha(source),legend,"Timestamp prefix "+JSON.stringify(common),
    ...groups.map((g,i)=>"G"+i+" "+JSON.stringify(g)),"# Rows",...body,""].join("\n");
  return bytes(view)<bytes(source)&&decodeEventsE3(view)===source?view:undefined;
}
export function decodeEventsE3(view){
  try{
    if(typeof view!=="string"||view.length>LIMIT||bytes(view)>LIMIT||!view.endsWith("\n"))return;
    const lines=view.slice(0,-1).split("\n");
    if(lines.length>MAX_ROWS+MAX_GROUPS+4||lines[1]!==legend)return;
    const h=/^# IaC plan events E3 ([1-9]\d*) ([a-f0-9]{64})$/u.exec(lines[0]);
    if(!h)return;const expected=Number(h[1]);if(!Number.isSafeInteger(expected)||expected>LIMIT)return;
    const pre="Timestamp prefix ";if(!lines[2]?.startsWith(pre))return;
    const common=canonical(lines[2].slice(pre.length));if(typeof common!=="string"||common.length>40)return;
    const groups=[];let i=3;
    while(lines[i]!=="# Rows"){
      const key="G"+groups.length+" ";
      if(groups.length>=MAX_GROUPS||!lines[i]?.startsWith(key))return;
      const g=canonical(lines[i++].slice(key.length));
      if(!Array.isArray(g)||g.length!==4||!g.every(x=>cleanString(x)))return;
      groups.push(g);
    }
    i++;
    const out=[];let size=0,typed=0;
    for(;i<lines.length;i++){
      if(out.length>=MAX_ROWS)return;
      let raw;
      if(lines[i].startsWith("L "))raw=lines[i].slice(2);
      else if(lines[i].startsWith("P ")){
        const r=canonical(lines[i].slice(2));
        if(!Array.isArray(r)||r.length!==6||!Number.isSafeInteger(r[0])||
          r[0]<0||r[0]>=groups.length||typeof r[1]!=="string"||r[1].length>40||
          typeof r[2]!=="string")return;
        raw=build(groups[r[0]],common+r[1],r[2],r[3],r[4],r[5]);typed++;
      }else return;
      if(typeof raw!=="string")return;
      size+=bytes(raw)+1;if(size>expected)return;
      out.push(raw);
    }
    if(typed<2||size!==expected)return;
    const source=out.join("\n")+"\n";
    return sha(source)===h[2]&&split(source)?source:undefined;
  }catch{return undefined;}
}
