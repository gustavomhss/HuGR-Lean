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
  // A sparse consecutive numeric sequence, keeping exact positions and
  // numeric spellings. No arithmetic inferred without checking every value.
  if(vs.includes("-")&&vs.every(v=>v==="-"||/^\d{1,9}$/.test(v))){
    const values=vs.filter(v=>v!=="-"),range=values.length>=2?namesRange(values):undefined;
    if(range){
      const positions=vs.flatMap((v,i)=>v==="-"?[]:[i+1]);
      result.push({value:"at:"+positions.join(",")+";"+range,features:["at","range"]});
    }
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

// A shape dictionary factors one varying numeric run per literal template.
// A split column factors two independently repeated components. Both are
// optional bounded candidates, with full expansion verified independently.
function factored(vs,count){
  const options=choices(vs);
  if(same(vs)||vs.some(v=>v.includes("~")))return options;
  const bestTwo=xs=>xs.slice().sort((a,b)=>count(a.value)-count(b.value)||a.value.length-b.value.length||a.value.localeCompare(b.value)).slice(0,2);
  const groups=new Map();
  for(let i=0;i<vs.length;i++){
    const k=vs[i].replace(/\d+/g,"#");
    if(!groups.has(k))groups.set(k,[]);
    groups.get(k).push(i);
  }
  if(groups.size>=2&&groups.size<=8){
    const templates=[],codes=Array(vs.length),numbers=Array(vs.length);
    let valid=true,variable=false;
    for(const indices of groups.values()){
      const id=templates.length,pieces=indices.map(i=>vs[i].match(/\d+|\D+/g)??[]);
      if(!pieces.every(p=>p.length===pieces[0].length)){valid=false;break;}
      const changed=pieces[0].map((_,i)=>i).filter(i=>!same(pieces.map(p=>p[i])));
      if(changed.length===0){
        templates.push(vs[indices[0]]);
        for(const i of indices){codes[i]=alphabet[id];numbers[i]="-";}
      }else if(changed.length===1&&pieces.every(p=>/^\d{1,12}$/.test(p[changed[0]]))){
        const k=changed[0];variable=true;
        templates.push(pieces[0].slice(0,k).join("")+"{n}"+pieces[0].slice(k+1).join(""));
        indices.forEach((i,j)=>{codes[i]=alphabet[id];numbers[i]=pieces[j][k]});
      }else{valid=false;break;}
    }
    if(valid&&variable){
      for(const n of bestTwo(choices(numbers,false)))options.push({value:"shape:"+templates.join("|")+";"+codes.join("")+"~"+n.value,features:[...n.features,"shape"]});
    }
  }
  for(const delimiter of ["-","_","/"]){
    const pairs=vs.map(v=>v.split(delimiter));
    if(!pairs.every(p=>p.length===2&&p.every(Boolean)))continue;
    for(const left of bestTwo(choices(pairs.map(p=>p[0]),false)))
      for(const right of bestTwo(choices(pairs.map(p=>p[1]),false)))
        options.push({value:"zip:"+delimiter+";"+left.value+"~"+right.value,features:[...left.features,...right.features,"zip"]});
  }
  return options;
}
function shortDuration(v){
  return v.replace(/Less than a second(?= ago$|$| \()/,"<1s")
    .replace(/\b([1-9]\d*) seconds?(?= ago$|$| \()/,"$1s");
}

const instructions={
  cycle:"cycle repeats",
  runs:"N* repeats",
  dict:"dict: 0-9,a-z indexes",
  sparse:"sparse default; rows:value (1-based)",
  range:"inclusive ranges",
  at:"at: 1-based rows; others -",
  num:"{n}=number; -=empty",
  shape:"shape: templates 0-9, codes~numbers; {n}=number, -=fixed",
  zip:"zip joins per row",
  exitref:"Cmd {exit}=Exited code; other commands in remaining ID order"
};
// Only normalize exact Docker duration forms. Unsupported units stay in the
// literal or existing short-seconds mode; exact native inverse is mandatory.
function durationNumber(s){
  if(s==="Less than a second")return "<1";
  const m=/^([1-9]\d{0,8}) (second|seconds)$/.exec(s);
  if(!m||((m[1]==="1")!==(m[2]==="second")))return;
  return m[1];
}
function unitsRow(row){
  const age=/^(.*) ago$/.exec(row[3]),a=age&&durationNumber(age[1]);
  if(!a)return;
  let s=row[4];
  const up=/^Up (.*)$/.exec(s),exit=/^Exited \((-?(?:0|[1-9]\d*))\) (.*) ago$/.exec(s);
  if(up){const n=durationNumber(up[1]);if(!n)return;s="Up "+n;}
  else if(exit){const n=durationNumber(exit[2]);if(!n)return;s="Exited ("+exit[1]+") "+n+" ago";}
  else if(s!=="Created")return;
  return row.map((v,i)=>i===3?a:i===4?s:v);
}
function relatedCommands(rows,count){
  const code=row=>/^Exited \((-?(?:0|[1-9]\d*))\) .+ ago$/.exec(row[4])?.[1];
  const codes=rows.map(code);
  if(codes.every(x=>x===undefined)||codes.every(x=>x!==undefined))return [];
  if(rows.some((row,i)=>codes[i]!==undefined&&row[2]!==('"sh -c \'exit '+codes[i]+'\'"')))return [];
  const other=rows.filter((_,i)=>codes[i]===undefined).map(row=>row[2]);
  return factored(other,count).map(c=>({value:'fromexit:"sh -c \'exit {exit}\'"~'+c.value,features:[...c.features,"exitref"]}));
}
const reserved=/^(?:all|list|cycle|runs|dict|dictcycle|sparse|range|at|num|shape|zip|fromexit):/;
function visibleValue(x){
  if(x.value.startsWith("all:")&&!reserved.test(x.value.slice(4)))return x.value.slice(4);
  return x.value;
}

function view(t,selected,compactHeader){
  const features=new Set(selected.flatMap(x=>x.features));
  const explanation=Object.entries(instructions).filter(([k])=>features.has(k)).map(([,v])=>v).join("; ");
  const lines=[(t.eol==="\r\n"?"CRLF ":"")+"Docker3 (ID order"+(t.mode==="short"?"; s=seconds, <1s=Less than a second":t.mode==="units"?"; Created seconds ago, Status seconds, <1=Less than a second":"")+")",
    ...(explanation?[explanation]:[]),
    ...selected.map((x,i)=>LABELS[i]+"="+visibleValue(x)),
    "IDs="+t.rows.map(r=>r[0]).join(" "),RECOVER];
  if(compactHeader){
    // Adjacent constant fields can be on a shared header with a single
    // value line; nonconstant columns retain the normal explicit labels.
    const constants=selected.flatMap((v,i)=>v.value.startsWith("all:")?[i]:[]);
    if(constants.length>=2){
      const keep=selected.flatMap((v,i)=>constants.includes(i)?[]:[LABELS[i]+"="+visibleValue(v)]);
      return [lines[0],...(explanation?[explanation]:[]),"Shared "+constants.map(i=>LABELS[i]).join("|"),
        constants.map(i=>selected[i].value.slice(4)).join("|"),...keep,lines.at(-2),RECOVER].join("\n")+"\n";
    }
  }
  return lines.join("\n")+"\n";
}
export function proposeCorrelated(raw,command,count){
  const t=table(raw,command);if(!t)return [];
  if(typeof count!=="function")throw new TypeError("pinned token counter required");
  // Three time conventions, two layouts, fixed two-pass search.
  const results=[];
  for(const mode of ["literal","short","units"]){
    const rows=mode==="units"?t.rows.map(unitsRow):t.rows.map(r=>r.map((v,i)=>mode==="short"&&(i===3||i===4)?shortDuration(v):v));
    if(rows.some(r=>!r))continue;
    const data={...t,mode,rows};
    const options=LABELS.map((_,i)=>factored(data.rows.map(r=>r[i+1]),count));
    options[1].push(...relatedCommands(data.rows,count));
    for(const shared of [false,true]){
    let selected=options.map(list=>list.slice().sort((a,b)=>count(a.value)-count(b.value)||a.value.length-b.value.length||a.value.localeCompare(b.value))[0]);
    let current=view(data,selected,shared),cost=count(current);
    for(let pass=0;pass<2;pass++){
      let changed=false;
      for(let i=0;i<options.length;i++){
        for(const candidate of options[i]){
          const next=selected.slice();next[i]=candidate;
          const doc=view(data,next,shared),tokens=count(doc);
          if(tokens<cost||tokens===cost&&doc.length<current.length){current=doc;cost=tokens;selected=next;changed=true;}
        }
      }
      if(!changed)break;
    }
    if(Buffer.byteLength(current)<=MAX)results.push({kind:"correlated-"+mode+(shared?"-shared":""),view:current,tsv:t.tsv});
    }
  }
  return results;
}
