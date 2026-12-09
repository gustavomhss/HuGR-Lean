// T1 research codec: one readable exact JSON representation, no runtime registration.
import {createHash} from "node:crypto";
import {parseJson} from "../../src/core/structured-json.ts";
import {literal,safeJsonText} from "../../src/profiles/kubectl-pods-json-model.ts";
import {recognizeJsonV2Layout,restoreJsonV2Layout} from "../../src/profiles/kubectl-pods-json-v2-layout.ts";
const LIMIT=1024*1024, WORK=16*LIMIT, MAXROWS=512, MAXDEFS=1024;
const sha=s=>createHash("sha256").update(s).digest("hex");
const bytes=s=>Buffer.byteLength(s);
const key=n=>JSON.stringify(n.entries.map(e=>e.name));
const obj=n=>n?.kind==="object";
const canon=(n,s)=>n?.kind==="scalar"&&typeof n.value==="string"&&JSON.stringify(n.value)===s.slice(...n.span);
const explain=[
  "# %N defines ordered object fields: V=value, C=constant raw JSON, J=join ancestorTitles and title with spaces.",
  "# @N is an exact JSON literal; @N followed by a quoted suffix or S[...] concatenates strings.",
  "# %N[...] is one object. Tn:count[...] in an array expands ordered rows of schema n; columns follow V fields.",
  "# Columns: [...] literal sequence; C(value) constant; D(value,[index,value,...]) sparse exceptions; R[count,value,...] runs; N(base,[offsets]) exact numeric offsets; P(prefix,[suffixes]) string prefix; O n[...] nested object columns; W column wraps each value in a one-element array."
].join("\n");
const tokenHeader="# Body\n";
function commonPrefix(strings){
  if(!strings.length)return "";
  let p=strings[0];
  for(const s of strings){let i=0,m=Math.min(p.length,s.length);while(i<m&&p[i]===s[i])i++;p=p.slice(0,i);if(!p)break;}
  // No splitting surrogate pairs.
  if(/[\ud800-\udbff]$/u.test(p))p=p.slice(0,-1);
  return p;
}
function fragments(s){
  if(s.length<8||s.length>65536)return [];
  const out=new Set(),add=x=>{if(x.length>=8&&x.length<=8192&&x.length<s.length&&out.size<96)out.add(x);};
  const lines=s.match(/[^\n]*\n|[^\n]+$/gu)??[];
  if(lines.length>1){
    for(let i=0;i<Math.min(lines.length,32);i++){
      let v="";for(let j=i;j<Math.min(lines.length,i+8);j++){v+=lines[j];add(v);}
      add(lines[i].replace(/\n$/u,""));
    }
    for(let i=1;i<Math.min(lines.length,5);i++)add(lines.slice(i).join(""));
  }
  for(const m of s.matchAll(/(?:file:\/\/)?\/(?:[A-Za-z0-9_.@-]+\/){2,20}/gu)){
    const p=m[0];for(let i=0;i<p.length;i++)if(p[i]==="/"&&i>=8)add(p.slice(0,i+1));
  }
  if(!s.includes("\n")&&s.length<=512){
    const matches=[...s.matchAll(/[\s./:_-]+/gu)];
    for(const m of matches.slice(0,9))add(s.slice(0,m.index+m[0].length));
    for(const m of matches.slice(-5))add(s.slice(m.index));
  }
  return [...out];
}
export function encodeTable(source,tokenCount){
  if(!safeJsonText(source))return;
  try{
    const root=parseJson(source);if(!root)return;
    const layout=recognizeJsonV2Layout(source,root);if(!layout)return;
    const tcCache=new Map(),tc=s=>{if(tcCache.has(s))return tcCache.get(s);const v=tokenCount(s);if(tcCache.size<50000&&s.length<4096)tcCache.set(s,v);return v;};
    const best=values=>values.reduce((a,b)=>tc(b)<tc(a)?b:a);
    const rawCache=new Map(),raw=n=>{if(!rawCache.has(n))rawCache.set(n,literal(n,source));return rawCache.get(n);};
    const groups=new Map(),freq=new Map(),fragCache=new Map();
    const bump=v=>{if(v.length<6||v.length>8192)return;freq.set(v,(freq.get(v)??0)+1);if(freq.size>50000)throw Error("definition candidates");};
    function collect(n){
      if(obj(n)){
        if(n.entries.length>=2&&n.entries.every(e=>canon(e.key,source))){
          const k=key(n),g=groups.get(k)??[];g.push(n);groups.set(k,g);
        }
        for(const e of n.entries)collect(e.value);
      }else if(n.kind==="array"){
        if(n.items.length>=2&&n.items.every(x=>canon(x,source)))bump(raw(n));
        for(const c of n.items)collect(c);
      }else if(canon(n,source)){
        bump(raw(n));
        const v=n.value;
        let fs=fragCache.get(v);if(!fs){fs=fragments(v);fragCache.set(v,fs);}
        for(const f of fs)bump(JSON.stringify(f));
      }
    }
    collect(root);
    const dict=[],ids=new Map();
    const ranked=[...freq].filter(([v,n])=>n>=2).map(([v,n])=>({v,n,gain:(n-1)*tc(v)-(n+1)*3-4}))
      .filter(x=>x.gain>=3).sort((a,b)=>b.gain-a.gain||b.v.length-a.v.length||(a.v<b.v?-1:1));
    for(const x of ranked.slice(0,MAXDEFS)){
      const id=dict.length+1,ref="@"+id;
      if(x.n*(tc(x.v)-tc(ref))<=tc(ref+" = "+x.v+"\n")+2)continue;
      dict.push(x.v);ids.set(x.v,id);
    }
    const schemas=[],schemaMap=new Map();
    for(const [k,g] of groups){
      if(g.length<3)continue;
      const names=g[0].entries.map(e=>e.name);
      const rules=names.map((name,i)=>{
        const val=raw(g[0].entries[i].value);
        return val.length<=512&&g.every(n=>raw(n.entries[i].value)===val)?["C",name,val]:["V",name];
      });
      const a=names.indexOf("ancestorTitles"),t=names.indexOf("title"),f=names.indexOf("fullName");
      if(a>=0&&t>=0&&f>=0&&rules[f][0]==="V"&&g.every(n=>{
        const anc=n.entries[a].value,title=n.entries[t].value,full=n.entries[f].value;
        return anc.kind==="array"&&anc.items.every(v=>canon(v,source))&&canon(title,source)&&canon(full,source)&&
          full.value===[...anc.items.map(v=>v.value),title.value].join(" ");
      }))rules[f]=["J",names[f],a,t];
      const vs=rules.flatMap((r,i)=>r[0]==="V"?[i]:[]);
      if(!vs.length||schemas.length>=MAXDEFS)continue;
      const cost=JSON.stringify(rules).length;
      if(g.length*names.reduce((n,k)=>n+k.length+3,0)<=cost+g.length*4)continue;
      const id=schemas.length+1,schema={id,rules,vs};schemas.push(schema);schemaMap.set(k,schema);
    }
    function schema(n){return obj(n)&&n.entries.every(e=>canon(e.key,source))?schemaMap.get(key(n)):undefined;}
    function stringValue(n){
      const r=raw(n),options=[r],id=ids.get(r);
      if(id)options.push("@"+id);
      if(!canon(n,source))return best(options);
      const s=n.value,spans=[];
      for(const f of fragCache.get(s)??[]){
        const d=ids.get(JSON.stringify(f));if(!d)continue;
        let at=0,k=0;
        while(k++<64){const i=s.indexOf(f,at);if(i<0)break;spans.push({start:i,end:i+f.length,id:d});at=i+f.length;}
        if(s.startsWith(f))options.push("@"+d+JSON.stringify(s.slice(f.length)));
      }
      spans.sort((a,b)=>a.start-b.start||(b.end-b.start)-(a.end-a.start)||a.id-b.id);
      const parts=[];let cursor=0,used=0;
      for(const sp of spans){if(sp.start<cursor)continue;if(sp.start>cursor)parts.push(JSON.stringify(s.slice(cursor,sp.start)));parts.push("@"+sp.id);cursor=sp.end;used++;}
      if(used){if(cursor<s.length)parts.push(JSON.stringify(s.slice(cursor)));options.push("S["+parts.join(",")+"]");}
      return best(options);
    }
    const memo=new Map();
    function value(n){
      if(memo.has(n))return memo.get(n);
      let v;
      if(n.kind==="scalar")v=typeof n.value==="string"?stringValue(n):raw(n);
      else if(n.kind==="array"){
        const pieces=[];
        for(let i=0;i<n.items.length;){
          const sc=schema(n.items[i]);let j=i+1;
          if(sc)while(j<n.items.length&&j-i<MAXROWS&&schema(n.items[j])===sc)j++;
          const run=n.items.slice(i,j),ordinary=run.map(value).join(",");
          if(sc&&run.length>=3){
            const t="T"+sc.id+":"+run.length+"["+sc.vs.map(k=>column(run.map(x=>x.entries[k].value),0)).join(",")+"]";
            pieces.push(best([ordinary,t]));
          }else pieces.push(ordinary);
          i=j;
        }
        const plain="["+pieces.join(",")+"]",ref=ids.get(raw(n));
        v=ref?best([plain,"@"+ref]):plain;
      }else{
        const sc=schema(n);
        const ordinary="{"+n.entries.map(e=>source.slice(...e.key.span)+":"+value(e.value)).join(",")+"}";
        v=sc?best([ordinary,"%"+sc.id+"["+sc.vs.map(k=>value(n.entries[k].value)).join(",")+"]"]):ordinary;
      }
      memo.set(n,v);return v;
    }
    function column(nodes,depth){
      const n=nodes.length;
      if(n<1||n>MAXROWS||depth>32)throw Error("column bound");
      const rawValues=nodes.map(raw),exprs=nodes.map(value),options=["["+exprs.join(",")+"]"];
      const groups=new Map();
      for(let i=0;i<n;i++){const r=rawValues[i],g=groups.get(r)??[];g.push(i);groups.set(r,g);}
      if(groups.size===1)return best([options[0],"C("+exprs[0]+")"]);
      const mode=[...groups.values()].sort((a,b)=>b.length-a.length)[0];
      if(mode.length>=Math.ceil(n/2)){
        const defaultRaw=rawValues[mode[0]],changes=rawValues.flatMap((x,i)=>x===defaultRaw?[]:[String(i),exprs[i]]);
        options.push("D("+exprs[mode[0]]+",["+changes.join(",")+"])");
      }
      const runs=[];
      for(let i=0;i<n;){let j=i+1;while(j<n&&rawValues[j]===rawValues[i])j++;runs.push(String(j-i),exprs[i]);i=j;}
      if(runs.length/2<n)options.push("R["+runs.join(",")+"]");
      const nums=rawValues.map(r=>/^(0|[1-9][0-9]*)(\.[0-9]+)?$/u.exec(r));
      if(nums.every(m=>m!==null)&&nums.every(m=>m[1].length>=10)){
        const integers=nums.map(m=>BigInt(m[1])),min=integers.reduce((a,b)=>a<b?a:b);
        const base=(min/10000n)*10000n;
        if(integers.every(x=>x-base<=100000000n)){
          const offsets=nums.map((m,i)=>String(integers[i]-base)+(m[2]??""));
          options.push("N("+base+",["+offsets.join(",")+"])");
        }
      }
      if(nodes.every(x=>canon(x,source))){
        const strings=nodes.map(x=>x.value),p=commonPrefix(strings);
        if(p.length>=6)options.push("P("+JSON.stringify(p)+",["+strings.map(x=>JSON.stringify(x.slice(p.length))).join(",")+"])");
      }
      if(nodes.every(x=>x.kind==="array"&&x.items.length===1)){
        options.push("W"+column(nodes.map(x=>x.items[0]),depth+1));
      }
      const sc=schema(nodes[0]);
      if(sc&&nodes.every(x=>schema(x)===sc))options.push("O"+sc.id+"["+sc.vs.map(k=>column(nodes.map(x=>x.entries[k].value),depth+1)).join(",")+"]");
      return best(options);
    }
    const body=value(root);
    // Emit only definitions referenced by the chosen body, scanning outside JSON strings.
    const usedDict=new Set(),usedSchemas=new Set();
    let quoted=false,escaped=false;
    for(let i=0;i<body.length;i++){
      const c=body[i];
      if(quoted){if(escaped)escaped=false;else if(c==="\\")escaped=true;else if(c==='"')quoted=false;continue;}
      if(c==='"'){quoted=true;continue;}
      if(c==="@"||c==="%"||c==="T"||c==="O"){
        const m=/^[0-9]+/u.exec(body.slice(i+1));if(m){(c==="@"?usedDict:usedSchemas).add(Number(m[0]));i+=m[0].length;}
      }
    }
    const head="# Exact table JSON v1 "+bytes(source)+" "+sha(source)+" "+layout.indent+" "+layout.eol+" "+layout.tail+"\n";
    const defs=[...schemas.filter(s=>usedSchemas.has(s.id)).map(s=>"%"+s.id+" = "+JSON.stringify(s.rules)),
      ...dict.flatMap((v,i)=>usedDict.has(i+1)?["@"+(i+1)+" = "+v]:[])];
    const result=head+explain+"\n"+defs.join("\n")+"\n"+tokenHeader+body+"\n";
    if(!safeJsonText(result)||bytes(result)>=bytes(source))return;
    return decodeTable(result)===source?result:undefined;
  }catch{return undefined;}
}

// Separate bounded decoder. All reconstructed source values retain their lexical JSON spelling.
export function decodeTable(view){
  try{
    if(!safeJsonText(view)||!view.endsWith("\n"))return;
    const lines=view.split("\n");
    const h=/^# Exact table JSON v1 ([1-9][0-9]*) ([a-f0-9]{64}) (0|2|4|tab) (lf|crlf) (0|1)$/u.exec(lines[0]);
    if(!h||Number(h[1])>LIMIT||lines.slice(1,5).join("\n")!==explain)return;
    const expected=Number(h[1]),schemas=new Map(),dict=new Map();
    let ix=5;
    for(;ix<lines.length&&lines[ix]!=="# Body";ix++){
      const m=/^([%@])([1-9][0-9]*) = (.+)$/u.exec(lines[ix]);if(!m)return;
      const id=Number(m[2]);if(id>MAXDEFS||!Number.isSafeInteger(id))return;
      if(m[1]==="@"){
        if(dict.has(id)||!parseJson(m[3]))return;
        dict.set(id,m[3]);
      }else{
        if(schemas.has(id))return;
        const rules=JSON.parse(m[3]);if(!Array.isArray(rules)||rules.length<2||rules.length>256)return;
        const keys=new Set();
        for(const r of rules){
          if(!Array.isArray(r)||typeof r[1]!=="string"||keys.has(r[1]))return;
          keys.add(r[1]);
          if(r[0]==="V"){if(r.length!==2)return;}
          else if(r[0]==="C"){if(r.length!==3||typeof r[2]!=="string"||!parseJson(r[2]))return;}
          else if(r[0]==="J"){
            if(r.length!==4||r[1]!=="fullName"||!Number.isSafeInteger(r[2])||!Number.isSafeInteger(r[3])||
              rules[r[2]]?.[1]!=="ancestorTitles"||rules[r[3]]?.[1]!=="title"||rules[r[2]][0]==="J"||rules[r[3]][0]==="J")return;
          }else return;
        }
        if(!rules.some(r=>r[0]==="V"))return;
        schemas.set(id,rules);
      }
    }
    if(lines[ix]!=="# Body"||ix+3!==lines.length||lines[ix+2]!=="")return;
    const body=lines[ix+1];let pos=0,steps=0,work=0;
    function charge(n){if(!Number.isSafeInteger(n)||n<0||n>WORK-work)throw Error("work limit");work+=n;}
    function joinBound(parts,separator=""){
      const total=parts.reduce((a,v)=>a+bytes(v),Math.max(0,parts.length-1)*bytes(separator));
      if(total>expected||total>LIMIT)throw Error("expanded output bound");
      charge(total);return parts.join(separator);
    }
    function tick(depth){if(depth>64||++steps>200000)throw Error("step limit");}
    function expect(c){if(body[pos++]!==c)throw Error("delimiter");}
    function number(){
      const m=/^(0|[1-9][0-9]*)/u.exec(body.slice(pos));if(!m||m[0].length>10)throw Error("index");
      pos+=m[0].length;return Number(m[0]);
    }
    function string(){
      const start=pos;expect('"');let escaped=false;
      while(pos<body.length){const c=body[pos++];if(escaped){escaped=false;continue;}if(c==="\\"){escaped=true;continue;}if(c==='"'){const r=body.slice(start,pos);if(typeof JSON.parse(r)!=="string")throw Error("string");return r;}}
      throw Error("string EOF");
    }
    function scalar(){
      const m=/^(?:true|false|null|-?(?:0|[1-9][0-9]*)(?:\.[0-9]+)?(?:[eE][+-]?[0-9]+)?)/u.exec(body.slice(pos));
      if(!m)throw Error("scalar");pos+=m[0].length;return m[0];
    }
    function sequence(read){expect("[");const a=[];if(body[pos]!=="]")while(true){if(a.length>=25000)throw Error("list size");a.push(read());if(body[pos]!==",")break;pos++;}expect("]");return a;}
    function objectRows(rules,columns,n){
      const vs=rules.filter(r=>r[0]==="V");if(columns.length!==vs.length||columns.some(c=>c.length!==n))throw Error("columns");
      const rows=[];let size=0;
      for(let i=0;i<n;i++){
        let j=0;const cols=rules.map(r=>r[0]==="V"?columns[j++][i]:r[0]==="C"?r[2]:undefined);
        for(let k=0;k<rules.length;k++){const r=rules[k];if(r[0]!=="J")continue;const a=JSON.parse(cols[r[2]]),t=JSON.parse(cols[r[3]]);if(!Array.isArray(a)||!a.every(s=>typeof s==="string")||typeof t!=="string")throw Error("join");charge(a.reduce((sum,x)=>sum+bytes(x),bytes(t))+a.length);cols[k]=JSON.stringify([...a,t].join(" "));}
        const row=joinBound(["{",joinBound(rules.map((r,k)=>JSON.stringify(r[1])+":"+cols[k]),","),"}"]);
        size+=bytes(row);if(size>expected)throw Error("row size");rows.push(row);
      }
      return rows;
    }
    function readTable(depth){
      expect("T");const id=number();expect(":");const n=number(),r=schemas.get(id);
      if(!r||n<3||n>MAXROWS)throw Error("table size");
      const cols=sequence(()=>column(n,depth+1));
      return objectRows(r,cols,n);
    }
    function value(depth){
      tick(depth);const c=body[pos];
      if(c==='"')return string();
      if(c==="@"){pos++;const ref=dict.get(number());if(ref===undefined)throw Error("reference");if(body[pos]==='"'){const a=JSON.parse(ref),b=JSON.parse(string());if(typeof a!=="string")throw Error("prefix");charge(bytes(a)+bytes(b));return JSON.stringify(a+b);}return ref;}
      if(c==="S"){
        pos++;const parts=sequence(()=>{const x=JSON.parse(value(depth+1));if(typeof x!=="string")throw Error("fragment");return x;});
        return JSON.stringify(joinBound(parts));
      }
      if(c==="["){
        expect("[");const rows=[];let size=0;
        if(body[pos]!=="]")while(true){
          const x=body[pos]==="T"?readTable(depth+1):[value(depth+1)];
          for(const r of x){size+=bytes(r);if(size>expected||rows.length>=25000)throw Error("array expansion");rows.push(r);}
          if(body[pos]!==",")break;pos++;
        }
        expect("]");return joinBound(["[",joinBound(rows,","),"]"]);
      }
      if(c==="{"){
        expect("{");const a=[],keys=new Set();let size=0;
        if(body[pos]!=="}")while(true){
          const k=string(),decoded=JSON.parse(k);if(keys.has(decoded))throw Error("key");keys.add(decoded);expect(":");
          const v=k+":"+value(depth+1);size+=bytes(v);if(size>expected)throw Error("object bound");a.push(v);
          if(body[pos]!==",")break;pos++;
        }
        expect("}");return joinBound(["{",joinBound(a,","),"}"]);
      }
      if(c==="%"){
        pos++;const r=schemas.get(number());if(!r)throw Error("schema");
        const vals=sequence(()=>[value(depth+1)]);return objectRows(r,vals,1)[0];
      }
      return scalar();
    }
    function column(n,depth){
      tick(depth);const c=body[pos];let rows;
      if(c==="C"){pos++;expect("(");const v=value(depth+1);expect(")");if(bytes(v)*n>expected)throw Error("constant bound");rows=Array(n).fill(v);}
      else if(c==="D"){
        pos++;expect("(");const v=value(depth+1);expect(",");
        const overrides=sequence(()=>value(depth+1));expect(")");
        if(overrides.length%2)throw Error("sparse pairs");
        if(bytes(v)*n>expected*2)throw Error("sparse bound");
        rows=Array(n).fill(v);let last=-1;
        for(let i=0;i<overrides.length;i+=2){if(!/^(0|[1-9][0-9]*)$/u.test(overrides[i]))throw Error("sparse index");const k=Number(overrides[i]);if(!Number.isSafeInteger(k)||k<=last||k>=n)throw Error("sparse order");rows[k]=overrides[i+1];last=k;}
      }else if(c==="R"){
        pos++;const a=sequence(()=>value(depth+1));if(a.length%2)throw Error("run pairs");rows=[];
        let size=0;for(let i=0;i<a.length;i+=2){if(!/^[1-9][0-9]*$/u.test(a[i]))throw Error("run length");const k=Number(a[i]);if(!Number.isSafeInteger(k)||k>n-rows.length)throw Error("run bound");size+=k*bytes(a[i+1]);if(size>expected)throw Error("run size");for(let j=0;j<k;j++)rows.push(a[i+1]);}
      }else if(c==="N"){
        pos++;expect("(");const base=scalar();if(!/^(0|[1-9][0-9]*)$/u.test(base)||base.length>32)throw Error("base");
        expect(",");const offsets=sequence(()=>scalar());expect(")");
        rows=offsets.map(x=>{const m=/^(0|[1-9][0-9]*)(\.[0-9]+)?$/u.exec(x);if(!m||m[1].length>9)throw Error("offset");return String(BigInt(base)+BigInt(m[1]))+(m[2]??"");});
      }else if(c==="P"){
        pos++;expect("(");const prefix=JSON.parse(string());expect(",");const suffixes=sequence(()=>JSON.parse(string()));expect(")");
        if(bytes(prefix)*suffixes.length>expected)throw Error("prefix size");rows=suffixes.map(s=>JSON.stringify(prefix+s));
      }else if(c==="W"){pos++;rows=column(n,depth+1).map(v=>"["+v+"]");}
      else if(c==="O"){pos++;const r=schemas.get(number());if(!r)throw Error("nested schema");rows=objectRows(r,sequence(()=>column(n,depth+1)),n);}
      else rows=sequence(()=>value(depth+1));
      if(rows.length!==n)throw Error("column length");
      const total=rows.reduce((a,r)=>a+bytes(r),0);if(total>expected)throw Error("column size");charge(total);return rows;
    }
    const compact=value(0);if(pos!==body.length)return;
    const root=parseJson(compact);if(!root)return;
    const source=restoreJsonV2Layout(root,compact,{indent:h[3],eol:h[4],tail:h[5]});
    return source!==undefined&&bytes(source)===expected&&sha(source)===h[2]?source:undefined;
  }catch{return undefined;}
}
