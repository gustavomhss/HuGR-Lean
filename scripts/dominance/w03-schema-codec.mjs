// Research-only exact schema codec; not registered in any production route.
import {createHash} from "node:crypto";
import {parseJson} from "../../src/core/structured-json.ts";
import {literal,safeJsonText} from "../../src/profiles/kubectl-pods-json-model.ts";
import {recognizeJsonV2Layout,restoreJsonV2Layout} from "../../src/profiles/kubectl-pods-json-v2-layout.ts";
const limit=1024*1024;
const digest=s=>createHash("sha256").update(s).digest("hex");
const object=n=>n?.kind==="object";
const rulesKey=n=>JSON.stringify(n.entries.map(e=>e.name));
const isCanonicalString=(n,s)=>n?.kind==="scalar"&&typeof n.value==="string"&&JSON.stringify(n.value)===s.slice(...n.span);

export function encodeSchema(source,arm){
  if(!["S1","S2"].includes(arm)||!safeJsonText(source))return;
  const root=parseJson(source);
  if(!root)return;
  const layout=recognizeJsonV2Layout(source,root);
  if(!layout)return;
  const groups=new Map();
  function collect(n){
    if(object(n)){
      // Exclude noncanonical key lexemes: no silent normalization of spelling.
      if(n.entries.length>=2&&n.entries.every(e=>isCanonicalString(e.key,source))){
        const key=rulesKey(n),g=groups.get(key)??[];
        g.push(n);groups.set(key,g);
      }
      for(const e of n.entries)collect(e.value);
    }else if(n.kind==="array")for(const c of n.items)collect(c);
  }
  collect(root);
  const definitions=[],schemas=new Map();
  for(const [key,g] of groups){
    if(g.length<3)continue;
    const names=g[0].entries.map(e=>e.name);
    const rules=names.map((name,i)=>{
      const val=literal(g[0].entries[i].value,source);
      // Restrict constant columns to modest literals; dictionary cost counts.
      if(val.length<=256&&g.every(n=>literal(n.entries[i].value,source)===val))return ["C",name,val];
      return ["V",name];
    });
    if(arm==="S2"){
      const a=names.indexOf("ancestorTitles"),t=names.indexOf("title"),f=names.indexOf("fullName");
      if(a>=0&&t>=0&&f>=0&&rules[f][0]==="V"&&g.every(n=>{
        const anc=n.entries[a].value,title=n.entries[t].value,full=n.entries[f].value;
        return anc.kind==="array"&&anc.items.every(v=>isCanonicalString(v,source))&&
          isCanonicalString(title,source)&&isCanonicalString(full,source)&&
          full.value===[...anc.items.map(v=>v.value),title.value].join(" ");
      }))rules[f]=["J",names[f],a,t];
    }
    // At least one explicit column; skip a schema that cannot amortize its definition.
    const rowCount=rules.filter(x=>x[0]==="V").length;
    if(!rowCount)continue;
    const definition=JSON.stringify(rules),id=definitions.length+1;
    const nativeKeyCost=g.length*names.reduce((sum,k)=>sum+JSON.stringify(k).length+1,0);
    if(nativeKeyCost<=definition.length+g.length*(String(id).length+2))continue;
    definitions.push(rules);schemas.set(key,{id,rules});
  }
  if(!definitions.length)return;
  function encode(n){
    if(n.kind==="scalar")return source.slice(...n.span);
    if(n.kind==="array")return "["+n.items.map(encode).join(",")+"]";
    const schema=schemas.get(rulesKey(n));
    if(schema&&n.entries.every(e=>isCanonicalString(e.key,source))){
      return "%"+schema.id+"["+schema.rules.flatMap((r,i)=>r[0]==="V"?[encode(n.entries[i].value)]:[]).join(",")+"]";
    }
    return "{"+n.entries.map(e=>source.slice(...e.key.span)+":"+encode(e.value)).join(",")+"}";
  }
  const body=encode(root);
  const out="# Exact schema JSON v1 "+arm+" "+Buffer.byteLength(source)+" "+digest(source)+" "+layout.indent+" "+layout.eol+" "+layout.tail+"\n"+
    "# %N[...] represents ordered object schema N. V=next row value; C=exact constant JSON literal; J=join ancestor-title array and title with spaces (zero-based columns).\n"+
    definitions.map((r,i)=>"%"+(i+1)+" = "+JSON.stringify(r)).join("\n")+"\n# Body\n"+body+"\n";
  if(!safeJsonText(out)||Buffer.byteLength(out)>=Buffer.byteLength(source))return;
  return decodeSchema(out)===source?out:undefined;
}

// Independent lexical expansion: preserve scalar tokens rather than parse-and-reserialize them.
// Schema definitions carry canonical key spellings and exact raw JSON for constants.
export function decodeSchema(view){
  try{
    if(!safeJsonText(view)||!view.endsWith("\n"))return;
    const lines=view.split("\n");
    const m=/^# Exact schema JSON v1 (S1|S2) ([1-9][0-9]*) ([a-f0-9]{64}) (0|2|4|tab) (lf|crlf) (0|1)$/u.exec(lines[0]);
    if(!m||Number(m[2])>limit)return;
    if(lines[1]!=="# %N[...] represents ordered object schema N. V=next row value; C=exact constant JSON literal; J=join ancestor-title array and title with spaces (zero-based columns).")return;
    const schemas=[];
    let i=2;
    for(;i<lines.length&&lines[i]!=="# Body";i++){
      const prefix="%"+(schemas.length+1)+" = ";
      if(!lines[i].startsWith(prefix)||schemas.length>=1024)return;
      const rules=JSON.parse(lines[i].slice(prefix.length));
      if(!Array.isArray(rules)||rules.length<2||rules.length>256)return;
      const names=new Set();
      for(const r of rules){
        if(!Array.isArray(r)||typeof r[1]!=="string"||names.has(r[1]))return;
        names.add(r[1]);
        if(r[0]==="V"){if(r.length!==2)return;}
        else if(r[0]==="C"){
          if(r.length!==3||typeof r[2]!=="string"||!parseJson(r[2]))return;
        }else if(r[0]==="J"){
          if(m[1]!=="S2"||r.length!==4||r[1]!=="fullName"||
             !Number.isSafeInteger(r[2])||!Number.isSafeInteger(r[3])||
             rules[r[2]]?.[1]!=="ancestorTitles"||rules[r[3]]?.[1]!=="title"||
             rules[r[2]][0]==="J"||rules[r[3]][0]==="J")return;
        }else return;
      }
      if(!rules.some(r=>r[0]==="V"))return;
      schemas.push(rules);
    }
    if(lines[i]!=="# Body"||i+3!==lines.length||lines[i+2]!=="")return;
    const body=lines[i+1];let pos=0,steps=0;
    const bounded=s=>{if(Buffer.byteLength(s)>limit)throw Error("expanded limit");return s;};
    function expect(c){if(body[pos++]!==c)throw Error("delimiter");}
    function string(){
      const start=pos;expect('"');let escaped=false;
      while(pos<body.length){
        const c=body[pos++];
        if(escaped){escaped=false;continue;}
        if(c==="\\"){escaped=true;continue;}
        if(c==='"'){
          const s=body.slice(start,pos);
          if(typeof JSON.parse(s)!=="string")throw Error("string");
          return s;
        }
      }
      throw Error("unterminated string");
    }
    function array(depth){
      expect("[");const out=[];
      if(body[pos]!=="]")while(true){
        out.push(value(depth+1));
        if(body[pos]!==",")break;
        pos++;
      }
      expect("]");return out;
    }
    function value(depth){
      if(depth>64||++steps>25000)throw Error("limit");
      const c=body[pos];
      if(c==='"')return string();
      if(c==="[")return bounded("["+array(depth).join(",")+"]");
      if(c==="{"){
        expect("{");const entries=[],keys=new Set();
        if(body[pos]!=="}")while(true){
          const key=string(),name=JSON.parse(key);
          if(keys.has(name))throw Error("duplicate");
          keys.add(name);expect(":");entries.push(key+":"+value(depth+1));
          if(body[pos]!==",")break;pos++;
        }
        expect("}");return bounded("{"+entries.join(",")+"}");
      }
      if(c==="%"){
        const id=/^%([1-9][0-9]*)/u.exec(body.slice(pos));
        if(!id)throw Error("schema");
        pos+=id[0].length;
        const rules=schemas[Number(id[1])-1];
        if(!rules)throw Error("unknown schema");
        const row=array(depth);
        if(row.length!==rules.filter(r=>r[0]==="V").length)throw Error("column count");
        let j=0;
        const cols=rules.map(r=>r[0]==="V"?row[j++]:r[0]==="C"?r[2]:undefined);
        for(let k=0;k<rules.length;k++){
          const r=rules[k];
          if(r[0]!=="J")continue;
          const anc=JSON.parse(cols[r[2]]),title=JSON.parse(cols[r[3]]);
          if(!Array.isArray(anc)||!anc.every(v=>typeof v==="string")||typeof title!=="string")throw Error("join");
          cols[k]=JSON.stringify([...anc,title].join(" "));
        }
        return bounded("{"+rules.map((r,k)=>JSON.stringify(r[1])+":"+cols[k]).join(",")+"}");
      }
      const raw=/^(?:true|false|null|-?(?:0|[1-9][0-9]*)(?:\.[0-9]+)?(?:[eE][+-]?[0-9]+)?)/u.exec(body.slice(pos));
      if(!raw)throw Error("scalar");
      pos+=raw[0].length;return raw[0];
    }
    const compact=value(0);
    if(pos!==body.length)return;
    const root=parseJson(compact);
    if(!root)return;
    const source=restoreJsonV2Layout(root,compact,{indent:m[4],eol:m[5],tail:m[6]});
    if(source===undefined||Buffer.byteLength(source)!==Number(m[2])||digest(source)!==m[3])return;
    return source;
  }catch{return undefined;}
}
