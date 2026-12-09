// J4 research emitter, same J3 wire format and decoder. Derived from J3; derived from HuGR-Lean T5 at c2d929af02808c27f7e80a408d179bbda4ec01b1 (MIT).
// Added exact sibling equality, verified resource address and integer progression rules.
import {createHash} from "node:crypto";
import {decodeStateJ3} from "./w04-j3-state-codec.mjs";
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
  "# %N schema fields: V=row value, C=raw constant, E=equal earlier field, B=address from prefix/type/name/index. @N=literal; @N\"suffix\" or S[parts]=string concatenation.",
  "# %N[values]=object; Tn:count[columns]=ordered rows; O n[columns]=nested objects; W=singleton arrays.",
  "# Columns: [values], C(value)=constant, D(value,[index,value,...])=exceptions, R[count,value,...]=runs, N(base,[offsets])=sum, P(prefix,[suffixes])=prefix.",
  "# F(p,q,[units],[residuals])=exact units*10^-p + residuals*10^-q; I(start,step,suffix,column)=stem + suffix + (start+i*step).",
  "# Q(n,col)=array; A([lengths],col)=split flat array; G([positions],col,...)=merge groups at zero-based positions; K([values],\"indices\")=dictionary per row, 0-9/a-z; Z(start,step)=exact integer progression."
].join("\n");
function decimal(value,scale){
  if(value<0n||!Number.isInteger(scale)||scale<0||scale>24)throw Error("decimal range");
  const digits=value.toString().padStart(scale+1,"0");
  if(!scale)return digits;
  return (digits.slice(0,-scale)+"."+digits.slice(-scale)).replace(/0+$/u,"").replace(/\.$/u,"");
}
const signedInteger=/^-?(?:0|[1-9][0-9]*)$/u;
const canonicalString=raw=>{
  try{const v=JSON.parse(raw);return typeof v==="string"&&JSON.stringify(v)===raw?v:undefined;}catch{return undefined;}
};
function addressSuffix(typeRaw,nameRaw,indexRaw){
  const t=canonicalString(typeRaw),n=canonicalString(nameRaw);
  if(t===undefined||n===undefined||!/^[A-Za-z_][A-Za-z0-9_-]{0,255}$/u.test(t)||!/^[A-Za-z_][A-Za-z0-9_-]{0,255}$/u.test(n))return;
  if(indexRaw===undefined)return t+"."+n;
  if(canonicalString(indexRaw)!==undefined)return t+"."+n+"["+indexRaw+"]";
  if(/^(0|[1-9][0-9]*)$/u.test(indexRaw)&&Number.isSafeInteger(Number(indexRaw)))return t+"."+n+"["+indexRaw+"]";
}
function validPrefix(p){return typeof p==="string"&&p.length<=1024&&(p===""||(p.startsWith("module.")&&p.endsWith(".")));}
function addressRule(node,source){
  if(!obj(node))return;
  const names=node.entries.map(e=>e.name),a=names.indexOf("address"),t=names.indexOf("type"),n=names.indexOf("name"),i=names.indexOf("index");
  if(a<0||t<0||n<0)return;
  const value=k=>source.slice(...node.entries[k].value.span);
  const addr=canonicalString(value(a)),suffix=addressSuffix(value(t),value(n),i<0?undefined:value(i));
  if(addr===undefined||suffix===undefined||!addr.endsWith(suffix))return;
  const prefix=addr.slice(0,addr.length-suffix.length);
  if(!validPrefix(prefix)||JSON.stringify(prefix+suffix)!==value(a))return;
  return ["B","address",prefix,t,n,i];
}
function commonSuffix(strings){
  const reversed=strings.map(x=>Array.from(x).reverse().join(""));
  return Array.from(commonPrefix(reversed)).reverse().join("");
}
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
export function encodeStateJ4(source,tokenCount){
  if(!safeJsonText(source))return;
  try{
    const root=parseJson(source);if(!root)return;
    const layout=recognizeJsonV2Layout(source,root);if(!layout)return;
    const tcCache=new Map(),tc=s=>{if(tcCache.has(s))return tcCache.get(s);const v=tokenCount(s);if(tcCache.size<50000&&s.length<4096)tcCache.set(s,v);return v;};
    const best=values=>values.reduce((a,b)=>tc(b)<tc(a)?b:a);
    const rawCache=new Map(),raw=n=>{if(!rawCache.has(n))rawCache.set(n,literal(n,source));return rawCache.get(n);};
    const groups=new Map(),freq=new Map(),fragCache=new Map(),addresses=new WeakMap();
    function addr(n){if(!addresses.has(n))addresses.set(n,addressRule(n,source));return addresses.get(n);}
    function rowKey(n){return key(n)+"|"+JSON.stringify(addr(n)??null);}
    const bump=v=>{if(v.length<6||v.length>8192)return;freq.set(v,(freq.get(v)??0)+1);if(freq.size>50000)throw Error("definition candidates");};
    function collect(n){
      if(obj(n)){
        if(n.entries.length>0&&n.span[1]-n.span[0]<=8192&&raw(n).length>=32)bump(raw(n));
        if(n.entries.length>=2&&n.entries.every(e=>canon(e.key,source))){
          const k=rowKey(n),g=groups.get(k)??[];g.push(n);groups.set(k,g);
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
      const address=addr(g[0]);
      if(address&&g.every(n=>JSON.stringify(addr(n))===JSON.stringify(address))){
        const ai=names.indexOf("address");if(rules[ai][0]==="V")rules[ai]=address;
      }
      for(let i=0;i<rules.length;i++){
        if(rules[i][0]!=="V")continue;
        const v=raw(g[0].entries[i].value);
        if(v.length<3)continue;
        for(let j=0;j<i;j++){
          if(rules[j][0]==="B"||raw(g[0].entries[j].value)!==v)continue;
          if(g.every(n=>raw(n.entries[j].value)===raw(n.entries[i].value))){
            rules[i]=["E",names[i],j];break;
          }
        }
      }
      const vs=rules.flatMap((r,i)=>r[0]==="V"?[i]:[]);
      if(!vs.length||schemas.length>=MAXDEFS)continue;
      const cost=JSON.stringify(rules).length;
      if(g.length*names.reduce((n,k)=>n+k.length+3,0)<=cost+g.length*4)continue;
      const id=schemas.length+1,schema={id,rules,vs};schemas.push(schema);schemaMap.set(k,schema);
    }
    function schema(n){return obj(n)&&n.entries.every(e=>canon(e.key,source))?schemaMap.get(rowKey(n)):undefined;}
    function stringValue(n){return encodeString(raw(n),canon(n,source)?n.value:undefined);}
    function encodeString(r,s){
      const options=[r],id=ids.get(r);
      if(id)options.push("@"+id);
      if(s===undefined)return best(options);
      const spans=[];
      for(const f of fragCache.get(s)??fragments(s)){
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
    const memo=new Map(),columnMemo=new Map();let planningWork=0;
    const nodeIds=new WeakMap();let nextNode=0;
    function nodeId(n){if(!nodeIds.has(n))nodeIds.set(n,++nextNode);return nodeIds.get(n);}
    function planCharge(n){planningWork+=n;if(planningWork>500000)throw Error("planning work limit");}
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
        const options=ref?[plain,"@"+ref]:[plain];
        if(n.items.length>=3&&n.items.length<=MAXROWS)options.push("Q("+n.items.length+","+column(n.items,0)+")");
        v=best(options);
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
      planCharge(n);
      const cacheKey=nodes.map(nodeId).join(",");
      if(columnMemo.has(cacheKey))return columnMemo.get(cacheKey);
      const rawValues=nodes.map(raw),exprs=nodes.map(value),options=["["+exprs.join(",")+"]"];
      const groups=new Map();
      for(let i=0;i<n;i++){const r=rawValues[i],g=groups.get(r)??[];g.push(i);groups.set(r,g);}
      if(groups.size===1){const chosen=best([options[0],"C("+exprs[0]+")"]);columnMemo.set(cacheKey,chosen);return chosen;}
      if(groups.size<=36&&groups.size<n){
        const first=[...groups.values()].map(g=>g[0]);const codes=new Map(first.map((i,j)=>[rawValues[i],j.toString(36)]));
        options.push("K(["+first.map(i=>exprs[i]).join(",")+"],"+JSON.stringify(rawValues.map(x=>codes.get(x)).join(""))+")");
      }
      const mode=[...groups.values()].sort((a,b)=>b.length-a.length)[0];
      if(mode.length>=Math.ceil(n/2)){
        const defaultRaw=rawValues[mode[0]],changes=rawValues.flatMap((x,i)=>x===defaultRaw?[]:[String(i),exprs[i]]);
        options.push("D("+exprs[mode[0]]+",["+changes.join(",")+"])");
      }
      const runs=[];
      for(let i=0;i<n;){let j=i+1;while(j<n&&rawValues[j]===rawValues[i])j++;runs.push(String(j-i),exprs[i]);i=j;}
      if(runs.length/2<n)options.push("R["+runs.join(",")+"]");
      const nums=rawValues.map(r=>/^(0|[1-9][0-9]*)(\.[0-9]+)?$/u.exec(r));
      if(n>=3&&rawValues.every(v=>/^(0|[1-9][0-9]*)$/u.test(v)&&v.length<=15&&Number.isSafeInteger(Number(v)))){
        const values=rawValues.map(Number),start=values[0],step=values[1]-start;
        if(step!==0&&Number.isSafeInteger(step)&&values.every((v,i)=>Number.isSafeInteger(start+i*step)&&v===start+i*step))
          options.push("Z("+start+","+step+")");
      }
      if(nums.every(m=>m!==null)&&nums.every(m=>m[1].length>=10)){
        const integers=nums.map(m=>BigInt(m[1])),min=integers.reduce((a,b)=>a<b?a:b);
        const base=(min/10000n)*10000n;
        if(integers.every(x=>x-base<=100000000n)){
          const offsets=nums.map((m,i)=>String(integers[i]-base)+(m[2]??""));
          options.push("N("+base+",["+offsets.join(",")+"])");
        }
      }
      // Exact fixed-point decimal columns. The residual is never discarded.
      if(n>=3&&nums.every(m=>m!==null&&m[1].length<=12&&(!m[2]||!m[2].endsWith("0")))){
        const q=Math.max(...nums.map(m=>(m[2]?.length??1)-1));
        if(q>0&&q<=24){
          const scale=10n**BigInt(q);
          const vals=nums.map(m=>BigInt(m[1])*scale+BigInt((m[2]?.slice(1)??"").padEnd(q,"0")||"0"));
          if(vals.every((x,i)=>decimal(x,q)===rawValues[i])){
            for(const p of [3,4,5,6,7,8,9,12]){
              if(p>=q)continue;
              const step=10n**BigInt(q-p);
              const units=vals.map(v=>(v+step/2n)/step),residuals=vals.map((v,i)=>v-units[i]*step);
              if(units.some(v=>v.toString().length>32)||residuals.some(v=>v.toString().length>32))continue;
              options.push("F("+p+","+q+",["+units.join(",")+"],["+residuals.join(",")+"])");
            }
          }
        }
      }
      if(nodes.every(x=>canon(x,source))){
        const strings=nodes.map(x=>x.value),p=commonPrefix(strings);
        if(p.length>=6)options.push("P("+JSON.stringify(p)+",["+strings.map(x=>JSON.stringify(x.slice(p.length))).join(",")+"])");
        if(n>=3){
          const parts=strings.map(v=>/^(.*?)([0-9]+)$/su.exec(v));
          if(parts.every(m=>m&&/^(0|[1-9][0-9]*)$/u.test(m[2])&&m[2].length<=9)){
            const nums=parts.map(m=>Number(m[2])),start=nums[0],step=nums[1]-start;
            if(step!==0&&Math.abs(step)<=1000000&&nums.every((x,i)=>x===start+step*i)){
              const stems=parts.map(m=>m[1]);
              for(const suffix of new Set(["",commonSuffix(stems)])){
                const values=stems.map(v=>v.slice(0,v.length-suffix.length));
                const expressions=values.map(v=>encodeString(JSON.stringify(v),v));
                const col=values.every(v=>v===values[0])?"C("+expressions[0]+")":"["+expressions.join(",")+"]";
                if(values.every((v,i)=>v+suffix+String(start+step*i)===strings[i]))
                  options.push("I("+start+","+step+","+JSON.stringify(suffix)+","+col+")");
              }
            }
          }
        }
      }
      if(nodes.every(x=>x.kind==="array"&&x.items.length===1)){
        options.push("W"+column(nodes.map(x=>x.items[0]),depth+1));
      }
      if(nodes.every(x=>x.kind==="array")){
        const lengths=nodes.map(x=>x.items.length),flat=nodes.flatMap(x=>x.items);
        if(flat.length>=3&&flat.length<=MAXROWS){
          options.push("A(["+lengths.join(",")+"],"+column(flat,depth+1)+")");
        }
      }
      const sc=schema(nodes[0]);
      if(sc&&nodes.every(x=>schema(x)===sc))options.push("O"+sc.id+"["+sc.vs.map(k=>column(nodes.map(x=>x.entries[k].value),depth+1)).join(",")+"]");
      else if(n>=4&&nodes.every(obj)){
        const partitions=new Map();
        for(let i=0;i<n;i++){
          const sc=schema(nodes[i]),k=sc?String(sc.id):"literal";
          const g=partitions.get(k)??[];g.push(i);partitions.set(k,g);
        }
        if(partitions.size>=2&&partitions.size<=16&&[...partitions.values()].some(g=>g.length>=3)){
          options.push("G("+[...partitions.values()].flatMap(g=>[
            "["+g.join(",")+"]",column(g.map(i=>nodes[i]),depth+1)
          ]).join(",")+")");
        }
      }
      const chosen=best(options);columnMemo.set(cacheKey,chosen);return chosen;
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
    // Re-render the subtree rather than inlining raw JSON for weak references.
    // Selection changes can expose previously unused schemas and references.
    for(let pass=0;pass<3;pass++){
      const counts=new Map(),prefixUsed=new Set();
      const current=refs(body);planCharge(current.length);
      for(const r of current)if(r.kind==="@"){
        counts.set(r.id,(counts.get(r.id)??0)+1);
        if(r.prefix)prefixUsed.add(r.id);
      }
      const weak=[];
      for(const [id,n] of counts){
        const v=dict[id-1],ref="@"+id;
        if(!prefixUsed.has(id)&&n*tc(v)<=n*tc(ref)+tc(ref+" = "+v+"\n"))weak.push(id);
      }
      if(!weak.length)break;
      for(const id of weak)ids.delete(dict[id-1]);
      planCharge(weak.length+1);memo.clear();columnMemo.clear();
      body=value(root);
    }
    const usedDict=new Set(),usedSchemas=new Set();
    for(const r of refs(body))(r.kind==="@"?usedDict:usedSchemas).add(r.id);
    const dictMap=new Map([...usedDict].sort((a,b)=>a-b).map((id,i)=>[id,i+1]));
    const schemaMapFinal=new Map([...usedSchemas].sort((a,b)=>a-b).map((id,i)=>[id,i+1]));
    body=replaceRefs(body,refs(body).map(r=>({...r,replacement:r.kind+(r.kind==="@"?dictMap.get(r.id):schemaMapFinal.get(r.id))})));
    const head="# Exact IaC state J3 "+bytes(source)+" "+sha(source)+" "+layout.indent+" "+layout.eol+" "+layout.tail+"\n";
    const defs=[...schemas.filter(s=>usedSchemas.has(s.id)).map(s=>"%"+schemaMapFinal.get(s.id)+" = "+JSON.stringify(s.rules)),
      ...dict.flatMap((v,i)=>usedDict.has(i+1)?["@"+dictMap.get(i+1)+" = "+v]:[])];
    const result=head+explain+"\n"+defs.join("\n")+"\n"+tokenHeader+body+"\n";
    if(!safeJsonText(result)||bytes(result)>=bytes(source))return;
    return decodeStateJ3(result)===source?result:undefined;
  }catch{return undefined;}
}


