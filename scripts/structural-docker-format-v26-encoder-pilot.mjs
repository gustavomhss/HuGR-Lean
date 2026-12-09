// Research only: direct column vectors with exact row association.
// Fixed readable grammar, independent decoder, no hidden IDs or fields.
import {dockerPsProfile} from "../dist/profiles/docker-ps.js";
import {renderReduction} from "../dist/core/structured-render.js";
const MAX=131072,HEAD=["CONTAINER ID","IMAGE","COMMAND","CREATED","STATUS","PORTS","NAMES"];
const FIELDS=["Image","Cmd","Created","Status","Ports","Names"];
const ALPHABET="0123456789abcdefghijklmnopqrstuvwxyz";
const recovery="hugr-lean recover structural<v";
const safe=s=>typeof s==="string"&&/^[\x20-\x7e]*$/.test(s)&&!/[|;{}\[\]~]/.test(s);
const same=a=>a.every(v=>v===a[0]);
const equals=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
function table(raw,command){
  if(typeof raw!=="string"||Buffer.byteLength(raw)>MAX||!["docker ps","docker ps -a","docker ps --all"].includes(command))return;
  const reduced=dockerPsProfile.reduce(raw,{source:"shell",command,output:raw,termination:{kind:"exited",code:0},completeness:"complete",presentation:"unknown"});
  if(!reduced)return;
  const tsv=renderReduction(raw,reduced),eol=tsv.endsWith("\r\n")?"\r\n":"\n";
  const rows=tsv.slice(0,-eol.length).split(eol).map(r=>r.split("\t"));
  if(!equals(rows.shift()??[],HEAD)||!rows.length||rows.length>256||rows.some(r=>r.length!==7||!r.every(safe)))return;
  return {tsv,eol,rows};
}
function period(values){
  for(let k=1;k<=Math.min(64,Math.floor(values.length/2));k++)if(values.every((v,i)=>v===values[i%k]))return k;
}
function range(values){
  if(values.length<2)return;
  const parts=values.map(v=>/^(.*?)(\d{1,9})(\D*)$/.exec(v));
  if(parts.some(v=>!v)||!same(parts.map(v=>v[1]))||!same(parts.map(v=>v[3])))return;
  const a=parts[0][2],b=parts.at(-1)[2],start=Number(a),end=Number(b),d=end>=start?1:-1;
  if(Math.abs(end-start)+1!==values.length)return;
  const w=parts.some(v=>v[2].startsWith("0")&&v[2].length>1)?a.length:0;
  if(!parts.every((v,i)=>v[2]===String(start+i*d).padStart(w,"0")))return;
  return parts[0][1]+"["+a+".."+b+"]"+parts[0][3];
}
function runs(values){
  const list=[];
  for(let i=0;i<values.length;){
    let j=i+1;while(j<values.length&&values[j]===values[i])j++;
    list.push((j-i)+"*"+values[i]);i=j;
  }
  return list.join("|");
}
// A selector can express a contiguous or arithmetic set, only after
// comparison with every actual index. 1-based row order is explicit.
function indices(is){
  if(is.length===1)return String(is[0]);
  if(is.every((v,i)=>v===is[0]+i))return is[0]+".."+is.at(-1);
  if(is.length>=3&&is.every((v,i)=>v===is[0]+i*(is[1]-is[0])))
    return is[0]+".."+is.at(-1)+"/"+(is[1]-is[0]);
  const parts=[];
  for(let i=0;i<is.length;){
    let j=i+1;while(j<is.length&&is[j]===is[j-1]+1)j++;
    parts.push(j-i===1?String(is[i]):is[i]+".."+is[j-1]);i=j;
  }
  return parts.join(",");
}

// At most one varying decimal run per literal field. i is the zero-based
// index within this field's actual scope, r its reverse. No inferred values
// are admitted unless every original string, including padding, matches.
function formulas(values){
  if(values.length<2||same(values))return [];
  const parts=values.map(v=>v.match(/\d+|\D+/g)??[]);
  if(!parts[0].length||!parts.every(p=>p.length===parts[0].length))return [];
  const changed=parts[0].map((_,i)=>i).filter(i=>!same(parts.map(p=>p[i])));
  if(changed.length!==1)return [];
  const k=changed[0],digits=parts.map(p=>p[k]);
  if(!digits.every(s=>/^\d{1,9}$/.test(s)))return [];
  const nums=digits.map(Number),n=nums.length,out=new Set();
  const pre=parts[0].slice(0,k).join(""),suf=parts[0].slice(k+1).join("");
  const signed=v=>v>=0?"+"+v:String(v);
  function offer(base,step,variable,phase,mod){
    if(!Number.isSafeInteger(base)||!Number.isSafeInteger(step)||Math.abs(base)>1e9||Math.abs(step)>1e9||step===0)return;
    const w=digits.some(v=>v.startsWith("0")&&v.length>1)?digits[0].length:0;
    const at=i=>variable==="i"?i:n-1-i;
    const number=i=>base+step*(mod?(at(i)+phase)%mod:at(i));
    if(!nums.every((x,i)=>number(i)===x&&number(i)>=0&&String(number(i)).padStart(w,"0")===digits[i]))return;
    const term=mod?(phase?"(("+variable+"+"+phase+")%"+mod+")":"("+variable+"%"+mod+")"):variable;
    out.add(pre+"{"+base+signed(step)+"*"+term+(w?":"+w:"")+"}"+suf);
  }
  for(const v of ["i","r"]){
    const a=v==="i"?nums:nums.slice().reverse();
    offer(a[0],a[1]-a[0],v,0,0);
    // Detect an actual repeated period, then test affine values on that
    // period in each orientation. At most 32 phases per direction.
    const m=period(a);
    if(m&&m>=2&&m<=32){
      const unique=[...new Set(a)].sort((x,y)=>x-y);
      if(unique.length===m){
        const step=unique[1]-unique[0];
        if(step>0&&unique.every((x,i)=>x===unique[0]+i*step)){
          for(let phase=0;phase<m;phase++){
            offer(unique[0],step,v,phase,m);
            offer(unique.at(-1),-step,v,phase,m);
          }
        }
      }
    }
  }
  return [...out].sort();
}

function choices(values,count,numeric=true){
  const out=[];
  const add=(tag,value,flags=[])=>out.push({tag,value,flags});
  if(same(values)){add("",values[0]);return out}
  add(" list",values.join("|"));
  const k=period(values);
  if(k)add(" cycle",values.slice(0,k).join("|"),["cycle"]);
  add(" runs",runs(values),["runs"]);
  for(const f of formulas(values))add(" formula",f,["formula"]);
  // Identical adjacent blocks can encode a sequence without repeated
  // run counts. No omission; each value is repeated exactly B times.
  for(let size=2;size<=Math.min(32,Math.floor(values.length/2));size++){
    if(values.length%size!==0)continue;
    const samples=values.filter((_,i)=>i%size===0);
    if(values.every((v,i)=>v===samples[Math.floor(i/size)]))
      add(" block "+size,samples.join("|"),["block"]);
  }
  const r=range(values);if(r)add(" range",r,["range"]);
  const dict=[...new Set(values)];
  if(dict.length<=ALPHABET.length){
    const seq=values.map(v=>ALPHABET[dict.indexOf(v)]).join(""),p=period([...seq]);
    add(" dict",dict.join("|")+";"+seq,["dict"]);
    if(p)add(" dictcycle",dict.join("|")+";"+seq.slice(0,p),["dict","cycle"]);
  }
  // Same literal values grouped by row selectors. Sparse maps are
  // particularly useful for unique port assignments and long default runs.
  const frequency=dict.map(v=>[v,values.flatMap((x,i)=>x===v?[i+1]:[])]);
  const defaults=frequency.slice().sort((a,b)=>b[1].length-a[1].length||a[0].localeCompare(b[0])).slice(0,2);
  for(const [base] of defaults){
    const exceptions=frequency.filter(([v])=>v!==base).map(([v,is])=>indices(is)+":"+v);
    add(" map",base+";"+exceptions.join("|"),["map"]);
  }
  if(!numeric)return out;
  const present=values.filter(v=>v!=="");
  const pieces=present.map(v=>v.match(/\d+|\D+/g)??[]);
  if(present.length&&pieces.every(p=>p.length===pieces[0].length)){
    const changed=pieces[0].map((_,i)=>i).filter(i=>!same(pieces.map(p=>p[i])));
    if(changed.length===1&&pieces.every(p=>/^\d{1,12}$/.test(p[changed[0]]))){
      const i=changed[0],pre=pieces[0].slice(0,i).join(""),suf=pieces[0].slice(i+1).join("");
      const ns=values.map(v=>v?(v.match(/\d+|\D+/g)??[])[i]:"-");
      const inner=choices(ns,count,false);
      // Positions and exact number strings may have a shared range.
      const kept=ns.flatMap((v,i)=>v==="-"?[]:[i+1]),nums=ns.filter(v=>v!=="-"),seq=range(nums);
      if(kept.length<ns.length&&seq)inner.push({tag:" at",value:indices(kept)+";"+seq,flags:["map","range","at"]});
      for(const a of inner)add(" num"+a.tag,pre+"{n}"+suf+";"+a.value,[...a.flags,"num"]);
    }
  }
  // Factor repeated two-part names, with a cartesian product of independently
  // selected prefix and suffix sequences; all literal components remain.
  for(const delimiter of ["-","_","/"]){
    const parts=values.map(v=>v.split(delimiter));
    if(!parts.every(a=>a.length===2&&a.every(Boolean)))continue;
    const top=a=>choices(a,count,false).sort((a,b)=>count(a.tag+"="+a.value)-count(b.tag+"="+b.value)||a.value.localeCompare(b.value)).slice(0,2);
    for(const a of top(parts.map(v=>v[0])))for(const b of top(parts.map(v=>v[1])))
      add(" join",delimiter+";"+a.tag.trim()+"="+a.value+"~"+b.tag.trim()+"="+b.value,[...a.flags,...b.flags,"join"]);
  }
  return out;
}
function duration(v){
  if(v==="Less than a second")return "<1";
  const m=/^([1-9]\d{0,8}) (second|seconds)$/.exec(v);
  if(!m||((m[1]==="1")!==(m[2]==="second")))return;
  return m[1];
}
function timed(rows){
  const out=[];
  for(const r of rows){
    const age=/^(.*) ago$/.exec(r[3]),a=age&&duration(age[1]);
    if(!a)return;
    let state,elapsed="",exit="";
    if(r[4]==="Created")state="Created";
    else{
      const up=/^Up (.*)$/.exec(r[4]),x=/^Exited \((-?(?:0|[1-9]\d*))\) (.*) ago$/.exec(r[4]);
      if(up){state="Up";elapsed=duration(up[1]);}
      else if(x){state="Exited";elapsed=duration(x[2]);exit=x[1];}
      else return;
      if(elapsed===undefined)return;
    }
    out.push({row:r,age:a,state,elapsed,exit});
  }
  return out;
}
const NOTES={cycle:"cycle repeats",runs:"N* repeats",range:"inclusive ranges",
  dict:"dict 0-9,a-z indexes",map:"map default; 1-based rows:value; /step",
  at:"at rows; others -",num:"{n}=number; -=empty",join:"join per row",
  formula:"i=0-based field index; r=reverse index; % modulo; :W zero-pad",
  block:"block N repeats each value N times",
  ports:"Ports @rows; other rows empty (1-based; /step)",
  exit:"Cmd {code}=Exit code",seconds:"<1=Less than a second"};
function optimize(fields,t,count,kind,shared){
  const specs=fields.map(f=>({label:f.label,options:f.options??choices(f.values,count)}));
  function render(selected){
    const used=new Set(selected.flatMap(v=>v.flags));
    const notes=Object.entries(NOTES).filter(([k])=>used.has(k)).map(([,v])=>v).join("; ");
    const header=(t.eol==="\r\n"?"CRLF ":"")+"Docker formulas (ID order)";
    const constant=selected.flatMap((v,i)=>!v.tag?[i]:[]);
    const body=shared&&constant.length>=2?
      ["Shared "+constant.map(i=>specs[i].label).join("|"),constant.map(i=>selected[i].value).join("|"),
       ...selected.flatMap((v,i)=>constant.includes(i)?[]:[specs[i].label+v.tag+"="+v.value])]:
      selected.map((v,i)=>specs[i].label+v.tag+"="+v.value);
    return [header,...(notes?[notes]:[]),...body,"IDs="+t.rows.map(r=>r[0]).join(" "),recovery].join("\n")+"\n";
  }
  // Fixed bounded coordinate descent over full documents; no ID encoding.
  let selected=specs.map(f=>f.options.slice().sort((a,b)=>count(a.tag+"="+a.value)-count(b.tag+"="+b.value)||a.value.localeCompare(b.value))[0]);
  let doc=render(selected),cost=count(doc);
  for(let pass=0;pass<2;pass++){
    let changed=false;
    for(let i=0;i<specs.length;i++)for(const option of specs[i].options){
      const next=selected.slice();next[i]=option;
      const text=render(next),n=count(text);
      if(n<cost||(n===cost&&text.length<doc.length)){doc=text;cost=n;selected=next;changed=true}
    }
    if(!changed)break;
  }
  return Buffer.byteLength(doc)<=MAX?{kind:kind+(shared?"-shared":""),view:doc,tsv:t.tsv}:null;
}

// One representation for each semantic scope. Scope order is always
// inherited from the original ID vector, never sorted or inferred by name.
function scopedOptions(label,values,count,flags=[]){
  return {label,options:choices(values,count).map(v=>({...v,flags:[...v.flags,...flags]}))};
}
function portField(rows,count,scoped){
  const values=rows.map(r=>r[5]),present=values.flatMap((v,i)=>v?[i+1]:[]);
  if(!scoped||!present.length||present.length===rows.length)return {label:"Ports",values};
  return scopedOptions("Ports @"+indices(present),present.map(i=>values[i-1]),count,["ports"]);
}
export function proposeFormula(raw,command,count){
  const t=table(raw,command);if(!t)return [];
  const result=[];
  for(const scoped of [false,true]){
    const plain=FIELDS.map((label,i)=>label==="Ports"?portField(t.rows,count,scoped):({label,values:t.rows.map(r=>r[i+1])}));
    for(const shared of [false,true]){
      const x=optimize(plain,t,count,"formula-literal"+(scoped?"-ports":""),shared);if(x)result.push(x);
    }
  }
  const a=timed(t.rows);if(!a)return result;
  const active=a.filter(x=>x.state!=="Created"),exited=a.filter(x=>x.state==="Exited"),others=a.filter(x=>x.state!=="Exited");
  const canDerive=exited.length>0&&others.length>0&&exited.every(x=>x.row[2]==='"sh -c \'exit '+x.exit+'\'"');
  for(const relation of canDerive?[false,true]:[false])for(const scoped of [false,true]){
    const fields=[
      {label:"Image",values:a.map(x=>x.row[1])},
      ...(relation?[
        {label:"Cmd (Exited)",options:[{tag:"",value:'"sh -c \'exit {code}\'"',flags:["exit"]}]},
        {label:"Cmd (non-Exited)",values:others.map(x=>x.row[2])}
      ]:[{label:"Cmd",values:a.map(x=>x.row[2])}]),
      scopedOptions("Created(s ago)",a.map(x=>x.age),count,["seconds"]),
      {label:"State",values:a.map(x=>x.state)},
      ...(active.length?[{label:"Elapsed(s non-Created)",values:active.map(x=>x.elapsed)}]:[]),
      ...(exited.length?[{label:"Exit code (Exited)",values:exited.map(x=>x.exit)}]:[]),
      portField(t.rows,count,scoped),
      {label:"Names",values:a.map(x=>x.row[6])}
    ];
    for(const shared of [false,true]){
      const x=optimize(fields,t,count,"formula-time"+(relation?"-exit":"")+(scoped?"-ports":""),shared);if(x)result.push(x);
    }
  }
  return result;
}


function sharedRunning(t){
  const a=timed(t.rows);if(!a||!a.every(x=>x.state==="Up"&&x.row[5]===""))return;
  if(![1,2].every(i=>same(t.rows.map(r=>r[i]))))return;
  const names=range(t.rows.map(r=>r[6]));if(!names)return;
  const constTime=same(a.map(x=>x.elapsed)),constAge=same(a.map(x=>x.age));
  const fields=["Image","Cmd",...(constAge?["Created(s ago)"]:[]),...(constTime?["Up(s)"]:[]),"Names/IDs"];
  const values=[t.rows[0][1],t.rows[0][2],...(constAge?[a[0].age]:[]),...(constTime?[a[0].elapsed]:[]),names];
  const varied=[...(!constAge?["Created(s ago)"]:[]),...(!constTime?["Up(s)"]:[])];
  const groups=[];
  for(const x of a){
    const cells=[...(!constAge?[x.age]:[]),...(!constTime?[x.elapsed]:[])];
    const last=groups.at(-1);
    if(last&&equals(last.cells,cells))last.ids.push(x.row[0]);else groups.push({cells,ids:[x.row[0]]});
  }
  const head=(t.eol==="\r\n"?"CRLF ":"")+"Docker running "+fields.join("|")+"; no ports; <1=Less than a second";
  return {kind:"formula-shared-running",view:[head,values.join("|"),[...varied,"IDs"].join("|"),
    ...groups.map(g=>[...g.cells,g.ids.join(" ")].join("|")),recovery].join("\n")+"\n",tsv:t.tsv};
}
export function proposeAllFormula(raw,command,count){
  const t=table(raw,command);if(!t)return [];
  const all=proposeFormula(raw,command,count),short=sharedRunning(t);
  if(short&&Buffer.byteLength(short.view)<=MAX)all.push(short);
  return all;
}
