// Research only: independent string-component patterns instead of one
// dictionary or one template per whole field. All full IDs remain literal.
const MAX=131072,RECOVER="hugr-lean recover structural<v";
const safe=s=>typeof s==="string"&&s.length<=2048&&/^[\x20-\x7e]*$/.test(s)&&!/[|;{}\[\]~*]/.test(s)&&!/^\d+x:/.test(s)&&!s.startsWith("#")&&!s.startsWith("=");
const same=a=>a.every(v=>v===a[0]);
const labels=["Image","Cmd","Created","Status","Ports","Names"];
const alpha="0123456789abcdefghijklmnopqrstuvwxyz";
const notes={
  cycle:"[] cycle",runs:"N* repeats",block:"Nx: repeat each N times",range:".. inclusive",digits:"# digits",
  dict:"=values;0-9,a-z indexes",ports:"@rows (1-based); rest empty; /step",
  seconds:"0s=Less than a second",exit:"{code}=Exit code"
};
const option=(text,features=[])=>({text,features:[...new Set(features)]});
const merge=(a,b)=>option(a.text+b.text,[...a.features,...b.features]);
function period(a){
  for(let k=1;k<=Math.min(64,a.length-1);k++)if(a.every((v,i)=>v===a[i%k]))return k;
}
function range(a){
  if(a.length<2||!a.every(v=>/^\d{1,9}$/.test(v)))return;
  const start=Number(a[0]),end=Number(a.at(-1)),d=end>=start?1:-1;
  const w=a.some(v=>v.length>1&&v.startsWith("0"))?a[0].length:0;
  if(Math.abs(start-end)+1!==a.length||!a.every((v,i)=>v===String(start+i*d).padStart(w,"0")))return;
  return a[0]+".."+a.at(-1);
}
function pieces(a){
  const out=[];
  for(let i=0;i<a.length;){
    let j=i+1;while(j<a.length&&a[j]===a[i])j++;
    out.push((j-i>1?(j-i)+"*":"")+a[i]);i=j;
  }
  return out;
}
function atomic(a){
  if(same(a))return [option(a[0])];
  const out=[];
  const p=period(a);
  for(const seq of [a,...(p?[a.slice(0,p)]:[])]){
    // A shorter list repeats cyclically; full-length lists use the same rule.
    out.push(option("["+seq.join("|")+"]",["cycle"]));
    const r=range(seq);if(r)out.push(option("["+r+"]",["cycle","range"]));
    const runs=pieces(seq);
    if(runs.length<seq.length)out.push(option("["+runs.join("|")+"]",["cycle","runs"]));
    // Rectangular name blocks and monotone time blocks: one exact
    // multiplier for every item, only if every original position agrees.
    for(let k=2;k<=Math.min(64,Math.floor(seq.length/2));k++){
      if(seq.length%k)continue;
      const items=seq.filter((_,i)=>i%k===0);
      if(seq.every((v,i)=>v===items[Math.floor(i/k)]))
        out.push(option("["+k+"x:"+items.join("|")+"]",["cycle","block"]));
    }
    if(seq.every(v=>/^[0-9]$/.test(v)))out.push(option("[#"+seq.join("")+"]",["cycle","digits"]));
    const dict=[...new Set(seq)];
    if(dict.length<=36&&dict.length<seq.length){
      const indices=seq.map(v=>alpha[dict.indexOf(v)]).join("");
      out.push(option("[="+dict.join("|")+";"+indices+"]",["cycle","dict"]));
    }
  }
  return out;
}
function alternatives(a,count){
  if(!a.length||!a.every(safe))throw Error("unsupported pattern field");
  const out=atomic(a);
  if(same(a))return out;
  // Split at actual lexical component boundaries, not a corpus-specific
  // name pattern. Multiple independent components share the same row index.
  const candidates=[];
  for(const split of [
    v=>v.match(/\d+|\D+/g)??[],
    v=>v.match(/[A-Za-z]+|\d+|[^A-Za-z0-9]+/g)??[],
    v=>v.split(/([\-_.:/])/)
  ]){
    const ps=a.map(split);
    if(ps[0].length>1&&ps[0].length<=24&&ps.every(p=>p.length===ps[0].length)){
      candidates.push(ps[0].map((_,i)=>ps.map(p=>p[i])));
    }
  }
  let pre=a[0],suf=a[0];
  for(const v of a){
    let i=0;while(i<Math.min(pre.length,v.length)&&pre[i]===v[i])i++;pre=pre.slice(0,i);
    let j=0;while(j<Math.min(suf.length,v.length)&&suf[suf.length-1-j]===v[v.length-1-j])j++;
    suf=suf.slice(suf.length-j);
  }
  if(pre||suf){
    const len=Math.min(...a.map(v=>v.length));
    if(pre.length+suf.length<=len)candidates.push([a.map(()=>pre),a.map(v=>v.slice(pre.length,v.length-suf.length)),a.map(()=>suf)]);
  }
  const score=x=>count(x.text)+count(x.features.map(k=>notes[k]).join("; ")||" ");
  for(const parts of candidates){
    // Bounded per-component search; no exponential combinations.
    const best=parts.map(v=>atomic(v).sort((x,y)=>score(x)-score(y)||x.text.length-y.text.length||x.text.localeCompare(y.text))[0]);
    out.push(best.reduce(merge,option("")));
    // Choose a second plan using the actual field syntax only. The final
    // document search charges applicable notes once across all columns.
    const short=parts.map(v=>atomic(v).map(o=>({o,c:count(o.text||" ")}))
      .sort((x,y)=>x.c-y.c||x.o.text.length-y.o.text.length||x.o.text.localeCompare(y.o.text))[0].o);
    out.push(short.reduce(merge,option("")));
  }
  const unique=new Map();for(const o of out)unique.set(o.text+";"+o.features.slice().sort().join(","),o);
  return [...unique.values()];
}
function indices(a){
  if(a.length>=3){
    const step=a[1]-a[0];
    if(step>0&&a.every((v,i)=>v===a[0]+i*step))return a[0]+".."+a.at(-1)+(step===1?"":"/"+step);
  }
  return a.join(",");
}
function duration(v){
  if(v==="Less than a second")return "0";
  const m=/^([1-9]\d{0,8}) (second|seconds)$/.exec(v);
  if(m&&((m[1]==="1")===(m[2]==="second")))return m[1];
}
function timed(rows){
  const out=[];
  for(const r of rows){
    const m=/^(.*) ago$/.exec(r[3]),age=m&&duration(m[1]);
    if(age===undefined||age===null)return;
    let state="Created",elapsed="",exit="";
    if(r[4]!=="Created"){
      const up=/^Up (.*)$/.exec(r[4]),ex=/^Exited \((-?(?:0|[1-9]\d*))\) (.*) ago$/.exec(r[4]);
      if(up){state="Up";elapsed=duration(up[1]);}
      else if(ex){state="Exited";elapsed=duration(ex[2]);exit=ex[1];}
      else return;
      if(elapsed===undefined)return;
    }
    out.push({age,state,elapsed,exit});
  }
  return out;
}
export function proposePatterns33(rows,eol,count){
  if(!rows.length||rows.length>256||rows.some(r=>r.length!==7||!r.every(safe)||!/^[a-f0-9]{12}$/.test(r[0])))return [];
  // Memoized, bounded tokenization; all selected document costs are exact.
  const memo=new Map();let calls=0,charged=0;
  const n=s=>{
    if(!s)return 0;
    if(memo.has(s))return memo.get(s);
    charged+=Buffer.byteLength(s);
    if(++calls>12288||charged>24*1024*1024)throw Error("pattern work budget");
    const x=count(s);memo.set(s,x);return x;
  };
  const fields=(label,values,features=[])=>({label,options:alternatives(values,n).map(o=>option(o.text,[...o.features,...features]))});
  function ports(scoped){
    const all=rows.map(r=>r[5]),is=all.flatMap((v,i)=>v?[i+1]:[]);
    if(scoped&&is.length&&is.length<rows.length)return fields("Ports@"+indices(is),is.map(i=>all[i-1]),["ports"]);
    return fields("Ports",all);
  }
  const documents=[];
  function optimize(kind,specs){
    const line=(f,o)=>f.label+"="+o.text;
    function render(selected,layout,separator){
      const used=new Set(selected.flatMap(o=>o.features));
      const guide=Object.entries(notes).filter(([k])=>used.has(k)).map(([,v])=>v).join("; ");
      const header=(eol==="\r\n"?"CRLF ":"")+"Docker patterns 33 (ID order)";
      const constants=selected.flatMap((o,i)=>o.features.every(k=>!["cycle","range","runs","block","digits","dict"].includes(k))?[i]:[]);
      const body=layout==="columns"?["Columns "+specs.map(f=>f.label).join("|"),selected.map(o=>o.text).join("\t")]:
        layout==="shared"&&constants.length>=2?["Shared "+constants.map(i=>specs[i].label).join("|"),
          constants.map(i=>selected[i].text).join("|"),...specs.flatMap((f,i)=>constants.includes(i)?[]:[line(f,selected[i])])]:
          specs.map((f,i)=>line(f,selected[i]));
      return [header,...(guide?[guide]:[]),...body,"IDs="+rows.map(r=>r[0]).join(separator),RECOVER].join("\n")+"\n";
    }
    // Finite layout alternatives; never join IDs without explicit boundaries.
    for(const layout of ["fields","shared","columns"]){
      let selected=specs.map(f=>f.options.map(o=>({o,c:n(line(f,o))})).sort((a,b)=>a.c-b.c||a.o.text.length-b.o.text.length||a.o.text.localeCompare(b.o.text))[0].o);
      let separator=" ";
      let view=render(selected,layout,separator),cost=n(view);
      const comma=render(selected,layout,",");
      if(n(comma)<cost){separator=",";view=comma;cost=n(comma);}
      for(let pass=0;pass<2;pass++){
        let changed=false;
        for(let i=0;i<specs.length;i++)for(const o of specs[i].options){
          if(o===selected[i])continue;
          const trial=selected.slice();trial[i]=o;
          const doc=render(trial,layout,separator),tokens=n(doc);
          if(tokens<cost||(tokens===cost&&doc.length<view.length)){selected=trial;view=doc;cost=tokens;changed=true;}
        }
        if(!changed)break;
      }
      if(Buffer.byteLength(view)<=MAX)documents.push({kind:kind+"-"+layout,view});
    }
  }
  for(const scoped of [false,true]){
    optimize("literal"+(scoped?"-ports":""),labels.map((l,i)=>l==="Ports"?ports(scoped):fields(l,rows.map(r=>r[i+1]))));
  }
  const a=timed(rows);
  if(a){
    const exited=a.flatMap((x,i)=>x.state==="Exited"?[i]:[]),active=a.filter(x=>x.state!=="Created"),other=a.flatMap((x,i)=>x.state!=="Exited"?[i]:[]);
    const correlated=exited.length>0&&other.length>0&&exited.every(i=>rows[i][2]==='"sh -c \'exit '+a[i].exit+'\'"');
    for(const scoped of [false,true])for(const relation of correlated?[false,true]:[false]){
      const specs=[fields("Image",rows.map(r=>r[1])),
        ...(relation?[{label:"Cmd (Exited)",options:[option('"sh -c \'exit {code}\'"',["exit"])]},
          fields("Cmd (non-Exited)",other.map(i=>rows[i][2]))]:[fields("Cmd",rows.map(r=>r[2]))]),
        fields("Created(s ago)",a.map(x=>x.age),["seconds"]),
        fields("State",a.map(x=>x.state)),
        ...(active.length?[fields("Up/Exited(s)",active.map(x=>x.elapsed))]:[]),
        ...(exited.length?[fields("Exit code",exited.map(i=>a[i].exit))]:[]),
        ports(scoped),fields("Names",rows.map(r=>r[6]))];
      optimize("timed"+(scoped?"-ports":"")+(relation?"-exit":""),specs);
    }
  }
  return documents;
}
