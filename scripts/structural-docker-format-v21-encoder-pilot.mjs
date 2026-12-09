// Research-only column dictionary encoder; full literal IDs and field values.
// Bounded alternatives; no historical assumptions about container names.
import { dockerPsProfile } from "../dist/profiles/docker-ps.js";
import { renderReduction } from "../dist/core/structured-render.js";
const HEAD=["CONTAINER ID","IMAGE","COMMAND","CREATED","STATUS","PORTS","NAMES"];
const LABELS=["Image","Cmd","Created","Status","Ports","Names"];
const MAX=131072,NMAX=256,RECOVER="hugr-lean recover structural<v";
const alphabet="0123456789abcdefghijklmnopqrstuvwxyz";
const equal=(a,b)=>a.length===b.length&&a.every((x,i)=>x===b[i]);
const same=a=>a.every(v=>v===a[0]);
const safe=v=>typeof v==="string"&&/^[\x20-\x7e]*$/.test(v)&&!/[|;{}\[\]]/.test(v);
function table(raw,command){
  if(typeof raw!=="string"||Buffer.byteLength(raw)>MAX||!["docker ps","docker ps -a","docker ps --all"].includes(command))return;
  const reduced=dockerPsProfile.reduce(raw,{source:"shell",command,output:raw,
    termination:{kind:"exited",code:0},completeness:"complete",presentation:"unknown"});
  if(!reduced)return;
  const tsv=renderReduction(raw,reduced),eol=tsv.endsWith("\r\n")?"\r\n":"\n";
  const rows=tsv.slice(0,-eol.length).split(eol).map(r=>r.split("\t"));
  if(!equal(rows.shift()??[],HEAD)||rows.length<1||rows.length>NMAX||rows.some(r=>r.length!==7||!r.every(safe)))return;
  return {rows,eol,tsv};
}
function namesRange(vs){
  const parts=vs.map(v=>/^(.*?)(\d{1,9})(\D*)$/.exec(v));
  if(parts.some(x=>!x)||!same(parts.map(x=>x[1]))||!same(parts.map(x=>x[3])))return;
  const a=parts[0][2],b=parts.at(-1)[2],start=Number(a),end=Number(b);
  if(Math.abs(start-end)+1!==vs.length)return;
  const step=end>=start?1:-1,width=parts.some(x=>x[2].length>1&&x[2][0]==="0")?a.length:0;
  if(!parts.every((v,i)=>v[2]===String(start+step*i).padStart(width,"0")))return;
  return parts[0][1]+"["+a+".."+b+"]"+parts[0][3];
}
function choices(vs,allowRange=true){
  const result=[];
  // Literal values cannot begin with a reserved grammar marker.
  if(same(vs))return [{value:"all:"+vs[0],features:[]}];
  result.push({value:"list:"+vs.join("|"),features:[]});
  const n=vs.length;
  for(let k=1;k<=Math.min(32,Math.floor(n/2));k++){
    if(vs.every((v,i)=>v===vs[i%k])){
      result.push({value:"cycle:"+vs.slice(0,k).join("|"),features:["cycle"]});break;
    }
  }
  const runs=[];
  for(let i=0;i<n;){
    let j=i+1;while(j<n&&vs[j]===vs[i])j++;
    runs.push((j-i)+"*"+vs[i]);i=j;
  }
  result.push({value:"runs:"+runs.join("|"),features:["runs"]});
  const dict=[...new Set(vs)];
  if(dict.length<=alphabet.length){
    const seq=vs.map(v=>alphabet[dict.indexOf(v)]).join("");
    result.push({value:"dict:"+dict.join("|")+";"+seq,features:["dict"]});
    for(let k=1;k<=Math.min(32,Math.floor(n/2));k++){
      if([...seq].every((v,i)=>v===seq[i%k])){
        result.push({value:"dictcycle:"+dict.join("|")+";"+seq.slice(0,k),features:["dict","cycle"]});break;
      }
    }
  }
  // Sparse columns: explicit default and row-index sets for each exception.
  // Use the two most frequent values as bounded possible defaults.
  const frequency=new Map();
  vs.forEach(v=>frequency.set(v,(frequency.get(v)??0)+1));
  for(const [base] of [...frequency].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0])).slice(0,2)){
    const assignments=[];
    for(const v of dict.filter(v=>v!==base)){
      const indices=vs.flatMap((x,i)=>x===v?[i+1]:[]);
      const ranges=[];
      for(let i=0;i<indices.length;){
        let j=i+1;while(j<indices.length&&indices[j]===indices[j-1]+1)j++;
        ranges.push(j-i===1?String(indices[i]):indices[i]+"-"+indices[j-1]);i=j;
      }
      assignments.push(ranges.join(",")+":"+v);
    }
    result.push({value:"sparse:"+base+";"+assignments.join("|"),features:["sparse"]});
  }
  if(allowRange){
    const r=namesRange(vs);if(r)result.push({value:"range:"+r,features:["range"]});
    // One shared numeric template, with '-' denoting an entirely empty field.
    // All surrounding characters and the original numeric spellings remain.
    const nonempty=vs.filter(Boolean);
    const pieces=nonempty.map(v=>v.match(/\d+|\D+/g)??[]);
    if(nonempty.length&&pieces.every(p=>p.length===pieces[0].length)){
      const changed=pieces[0].map((_,i)=>i).filter(i=>!same(pieces.map(p=>p[i])));
      if(changed.length===1&&pieces.every(p=>/^\d{1,12}$/.test(p[changed[0]]))){
        const i=changed[0],prefix=pieces[0].slice(0,i).join(""),suffix=pieces[0].slice(i+1).join("");
        const numbers=vs.map(v=>v?(v.match(/\d+|\D+/g)??[])[i]:"-");
        for(const option of choices(numbers,false)){
          result.push({value:"num:"+prefix+"{n}"+suffix+";"+option.value,features:[...option.features,"num"]});
        }
      }
    }
  }
  return result;
}
const instructions={
  cycle:"cycle to row count",
  runs:"N*value repeats N times",
  dict:"dict values indexed 0-9,a-z; codes in ID order",
  sparse:"sparse: default; 1-based rows:value",
  range:"inclusive range",
  num:"{n} inserts number; - means empty field"
};
function view(t,selected,compactHeader){
  const features=new Set(selected.flatMap(x=>x.features));
  const explanation=Object.entries(instructions).filter(([k])=>features.has(k)).map(([,v])=>v).join("; ");
  const lines=[(t.eol==="\r\n"?"CRLF ":"")+"Docker columns (ID order)",
    ...(explanation?[explanation]:[]),
    ...selected.map((x,i)=>LABELS[i]+"="+x.value),
    "IDs="+t.rows.map(r=>r[0]).join(" "),RECOVER];
  if(compactHeader){
    // Adjacent constant fields can be on a shared header with a single
    // value line; nonconstant columns retain the normal explicit labels.
    const constants=selected.flatMap((v,i)=>v.value.startsWith("all:")?[i]:[]);
    if(constants.length>=2){
      const keep=selected.flatMap((v,i)=>constants.includes(i)?[]:[LABELS[i]+"="+v.value]);
      return [lines[0],...(explanation?[explanation]:[]),"Shared "+constants.map(i=>LABELS[i]).join("|"),
        constants.map(i=>selected[i].value.slice(4)).join("|"),...keep,lines.at(-2),RECOVER].join("\n")+"\n";
    }
  }
  return lines.join("\n")+"\n";
}
export function proposeGeneral(raw,command,count){
  const t=table(raw,command);if(!t)return [];
  if(typeof count!=="function")throw new TypeError("pinned token counter required");
  const options=LABELS.map((_,i)=>choices(t.rows.map(r=>r[i+1])));
  // Bounded coordinate descent on complete documents, including legends.
  // Two passes and two fixed render layouts. No corpus-dependent parameters.
  const results=[];
  for(const shared of [false,true]){
    let selected=options.map(list=>list.slice().sort((a,b)=>count(a.value)-count(b.value)||a.value.length-b.value.length||a.value.localeCompare(b.value))[0]);
    let current=view(t,selected,shared),cost=count(current);
    for(let pass=0;pass<2;pass++){
      let changed=false;
      for(let i=0;i<options.length;i++){
        for(const candidate of options[i]){
          const next=selected.slice();next[i]=candidate;
          const doc=view(t,next,shared),tokens=count(doc);
          if(tokens<cost||tokens===cost&&doc.length<current.length){current=doc;cost=tokens;selected=next;changed=true;}
        }
      }
      if(!changed)break;
    }
    if(Buffer.byteLength(current)<=MAX)results.push({kind:shared?"dictionary-shared":"dictionary",view:current,tsv:t.tsv});
  }
  return results;
}
