// T1 research codec: one readable exact JSON representation, no runtime registration.
import {createHash} from "node:crypto";
import {decodeTable} from "./w03-table-codec.mjs";
export {decodeTable};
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
    // Plan long exact stacks first, before the bounded candidate cap.
    for(let i=1;i<Math.min(lines.length,33);i++){
      add(lines.slice(i).join(""));add(lines.slice(0,i).join(""));
    }
    for(let length=Math.min(lines.length-1,16);length>=1;length--){
      for(let i=0;i+length<=Math.min(lines.length,40);i++)add(lines.slice(i,i+length).join(""));
    }
    for(let i=0;i<Math.min(lines.length,32);i++)add(lines[i].replace(/\n$/u,""));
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
export function encodeTable2(source,tokenCount){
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
        if(n.entries.length>0&&n.span[1]-n.span[0]<=8192&&raw(n).length>=32)bump(raw(n));
        if(n.entries.length>=2&&n.entries.every(e=>canon(e.key,source))){
          const k=key(n),g=groups.get(k)??[];g.push(n);groups.set(k,g);
        }
        for(const e of n.entries)collect(e.value);
      }else if(n.kind==="array"){
        if(n.items.length>=2&&n.items.every(x=>canon(x,source)))bump(raw(n));
        else if(n.items.length>0&&n.span[1]-n.span[0]<=8192&&raw(n).length>=32)bump(raw(n));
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
      const render=plan=>{
        const parts=[];let cursor=0,used=0;
        for(const sp of plan){if(sp.start<cursor)continue;if(sp.start>cursor)parts.push(JSON.stringify(s.slice(cursor,sp.start)));parts.push("@"+sp.id);cursor=sp.end;used++;}
        if(used){if(cursor<s.length)parts.push(JSON.stringify(s.slice(cursor)));options.push("S["+parts.join(",")+"]");}
      };
      render(spans);
      // Weighted non-overlapping exact spans. Compare its actual tokenized
      // rendering against the original and the greedy candidate, not a proxy.
      const ordered=spans.map(sp=>({...sp,weight:tc(JSON.stringify(s.slice(sp.start,sp.end)))-tc("@"+sp.id)-1}))
        .filter(sp=>sp.weight>0).sort((a,b)=>a.end-b.end||a.start-b.start||a.id-b.id);
      const gains=[0],take=[],previous=[];
      for(let i=0;i<ordered.length;i++){
        let lo=0,hi=i;
        while(lo<hi){const mid=(lo+hi)>>>1;if(ordered[mid].end<=ordered[i].start)lo=mid+1;else hi=mid;}
        const prev=lo,c=ordered[i].weight+gains[prev];
        previous[i]=prev;take[i]=c>gains[i];gains.push(Math.max(c,gains[i]));
      }
      const plan=[];
      for(let i=ordered.length;i>0;){if(take[i-1]){plan.push(ordered[i-1]);i=previous[i-1];}else i--;}
      render(plan.reverse());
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
        const candidates=[ordinary],ref=ids.get(raw(n));
        if(sc)candidates.push("%"+sc.id+"["+sc.vs.map(k=>value(n.entries[k].value)).join(",")+"]");
        if(ref)candidates.push("@"+ref);
        v=best(candidates);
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
    let body=value(root);
    function refs(text){
      const found=[];let quoted=false,escaped=false;
      for(let i=0;i<text.length;i++){
        const c=text[i];
        if(quoted){if(escaped)escaped=false;else if(c==="\\")escaped=true;else if(c==='"')quoted=false;continue;}
        if(c==='"'){quoted=true;continue;}
        if(c==="@"||c==="%"||c==="T"||c==="O"){
          const m=/^[0-9]+/u.exec(text.slice(i+1));
          if(m){const end=i+1+m[0].length;found.push({kind:c,id:Number(m[0]),start:i,end,prefix:c==="@"&&text[end]==='"'});i=end-1;}
        }
      }
      return found;
    }
    function replaceRefs(text,edits){
      let at=0;const chunks=[];
      for(const e of edits){chunks.push(text.slice(at,e.start),e.replacement);at=e.end;}
      chunks.push(text.slice(at));return chunks.join("");
    }
    // Cost-account for actual references after column/table selection.
    // Inline weak standalone references; prefix references retain their literal.
    const counts=new Map(),prefixUsed=new Set();
    for(const r of refs(body))if(r.kind==="@"){counts.set(r.id,(counts.get(r.id)??0)+1);if(r.prefix)prefixUsed.add(r.id);}
    const inline=new Set();
    for(const [id,n] of counts){
      const v=dict[id-1],ref="@"+id;
      if(!prefixUsed.has(id)&&n*tc(v)<=n*tc(ref)+tc(ref+" = "+v+"\n"))inline.add(id);
    }
    body=replaceRefs(body,refs(body).filter(r=>r.kind==="@"&&inline.has(r.id)).map(r=>({...r,replacement:dict[r.id-1]})));
    const usedDict=new Set(),usedSchemas=new Set();
    for(const r of refs(body))(r.kind==="@"?usedDict:usedSchemas).add(r.id);
    const dictMap=new Map([...usedDict].sort((a,b)=>a-b).map((id,i)=>[id,i+1]));
    const schemaMapFinal=new Map([...usedSchemas].sort((a,b)=>a-b).map((id,i)=>[id,i+1]));
    body=replaceRefs(body,refs(body).map(r=>({...r,replacement:r.kind+(r.kind==="@"?dictMap.get(r.id):schemaMapFinal.get(r.id))})));
    const head="# Exact table JSON v1 "+bytes(source)+" "+sha(source)+" "+layout.indent+" "+layout.eol+" "+layout.tail+"\n";
    const defs=[...schemas.filter(s=>usedSchemas.has(s.id)).map(s=>"%"+schemaMapFinal.get(s.id)+" = "+JSON.stringify(s.rules)),
      ...dict.flatMap((v,i)=>usedDict.has(i+1)?["@"+dictMap.get(i+1)+" = "+v]:[])];
    const result=head+explain+"\n"+defs.join("\n")+"\n"+tokenHeader+body+"\n";
    if(!safeJsonText(result)||bytes(result)>=bytes(source))return;
    return decodeTable(result)===source?result:undefined;
  }catch{return undefined;}
}

