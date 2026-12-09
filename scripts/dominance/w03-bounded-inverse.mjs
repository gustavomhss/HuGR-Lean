// W03 research-only bounded inverse. Grammar derived verbatim from frozen T3/T4.
import {createHash} from "node:crypto";
import {parseJson} from "../../src/core/structured-json.ts";
import {safeJsonText} from "../../src/profiles/kubectl-pods-json-model.ts";
import {restoreJsonV2Layout} from "../../src/profiles/kubectl-pods-json-v2-layout.ts";
const LIMIT=1024*1024, WORK=32*LIMIT, MAXROWS=512, MAXDEFS=1024;
const sha=s=>createHash("sha256").update(s).digest("hex");
const bytes=s=>Buffer.byteLength(s);
const key=n=>JSON.stringify(n.entries.map(e=>e.name));
const obj=n=>n?.kind==="object";
const canon=(n,s)=>n?.kind==="scalar"&&typeof n.value==="string"&&JSON.stringify(n.value)===s.slice(...n.span);
const explain=[
  "# %N schema fields: V=row value, C=raw constant, J=join ancestors/title with spaces. @N=literal; @N\"suffix\" or S[parts]=string concatenation.",
  "# %N[values]=object; Tn:count[columns]=ordered rows; O n[columns]=nested objects; W=singleton arrays.",
  "# Columns: [values], C(value)=constant, D(value,[index,value,...])=exceptions, R[count,value,...]=runs, N(base,[offsets])=sum, P(prefix,[suffixes])=prefix.",
  "# F(p,q,[units],[residuals])=exact units*10^-p + residuals*10^-q; I(start,step,suffix,column)=stem + suffix + (start+i*step). Indices are zero-based."
].join("\n");
function decimal(value,scale){
  if(value<0n||!Number.isInteger(scale)||scale<0||scale>24)throw Error("decimal range");
  const digits=value.toString().padStart(scale+1,"0");
  if(!scale)return digits;
  return (digits.slice(0,-scale)+"."+digits.slice(-scale)).replace(/0+$/u,"").replace(/\.$/u,"");
}
const signedInteger=/^-?(?:0|[1-9][0-9]*)$/u;

const STEP_LIMIT=200000,MAX_FRAGMENTS=96;
const note="# +N=literal fragment; S[parts] in @ definitions concatenates exact strings. Definitions precede use.";
const stringPattern=/"(?:[^"\\\r\n]|\\[^\r\n])*"/uy;
function makeBudget(limits={}){
  const cap=limits.workBytes??WORK,maxSteps=limits.steps??STEP_LIMIT;
  if(!Number.isSafeInteger(cap)||cap<1||cap>WORK||!Number.isSafeInteger(maxSteps)||maxSteps<1||maxSteps>STEP_LIMIT)
    throw Error("invalid limits");
  let workBytes=0,steps=0,limited=false;
  function charge(n=0,k=1){
    if(!Number.isSafeInteger(n)||n<0||!Number.isSafeInteger(k)||k<0||
       n>cap-workBytes||k>maxSteps-steps){limited=true;throw Error("work budget");}
    workBytes+=n;steps+=k;
  }
  function joined(parts,separator="",max=LIMIT){
    let size=0;charge(0,parts.length+1);
    const sep=bytes(separator);
    for(let i=0;i<parts.length;i++){
      if(typeof parts[i]!=="string")throw Error("non-string piece");
      size+=bytes(parts[i])+(i?sep:0);
      if(size>max)throw Error("expanded byte bound");
    }
    charge(size);return parts.join(separator);
  }
  function json(s){charge(bytes(s));return JSON.parse(s);}
  function tree(s){charge(bytes(s));return parseJson(s);}
  function quote(s,max=LIMIT){
    if(typeof s!=="string")throw Error("not a string");
    charge(bytes(s));let size=2;
    for(const c of s){
      const n=c.codePointAt(0);
      size+=c==='"'||c==="\\"||[8,9,10,12,13].includes(n)?2:
        n<32||n>=0xd800&&n<=0xdfff?6:bytes(c);
      if(size>max)throw Error("quoted byte bound");
    }
    charge(size);return JSON.stringify(s);
  }
  return {charge,joined,json,tree,quote,receipt:()=>({workBytes,steps,limited})};
}

function decodeTable3Bounded(view,budget){
  try{
    if(typeof view!=="string"||view.length>LIMIT||bytes(view)>LIMIT)return;
    budget.charge(bytes(view));
    if(!safeJsonText(view)||!view.endsWith("\n"))return;
    const lines=view.split("\n");
    const h=/^# Exact table JSON v2 ([1-9][0-9]*) ([a-f0-9]{64}) (0|2|4|tab) (lf|crlf) (0|1)$/u.exec(lines[0]);
    if(!h||Number(h[1])>LIMIT||lines.slice(1,5).join("\n")!==explain)return;
    const expected=Number(h[1]),schemas=new Map(),dict=new Map();
    let ix=5;
    for(;ix<lines.length&&lines[ix]!=="# Body";ix++){
      const m=/^([%@])([1-9][0-9]*) = (.+)$/u.exec(lines[ix]);if(!m)return;
      const id=Number(m[2]);if(id>MAXDEFS||!Number.isSafeInteger(id))return;
      if(m[1]==="@"){
        if(dict.has(id)||!budget.tree(m[3]))return;
        dict.set(id,m[3]);
      }else{
        if(schemas.has(id))return;
        const rules=budget.json(m[3]);if(!Array.isArray(rules)||rules.length<2||rules.length>256)return;
        const keys=new Set();
        for(const r of rules){
          if(!Array.isArray(r)||typeof r[1]!=="string"||keys.has(r[1]))return;
          keys.add(r[1]);
          if(r[0]==="V"){if(r.length!==2)return;}
          else if(r[0]==="C"){if(r.length!==3||typeof r[2]!=="string"||!budget.tree(r[2]))return;}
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
    const body=lines[ix+1];let pos=0;
    const charge=n=>budget.charge(n);
    const joinBound=(parts,separator="")=>budget.joined(parts,separator,expected);
    const quote=s=>budget.quote(s,expected);
    function tick(depth){if(depth>64)throw Error("depth limit");budget.charge(0);}
    const numberPattern=/(0|[1-9][0-9]*)/uy;
    const scalarPattern=/(?:true|false|null|-?(?:0|[1-9][0-9]*)(?:\.[0-9]+)?(?:[eE][+-]?[0-9]+)?)/uy;
    function expect(c){if(body[pos++]!==c)throw Error("delimiter");}
    function number(){
      numberPattern.lastIndex=pos;const m=numberPattern.exec(body);if(!m||m[0].length>10)throw Error("index");
      charge(m[0].length);pos=numberPattern.lastIndex;return Number(m[0]);
    }
    function string(){
      const start=pos;expect('"');let escaped=false;
      while(pos<body.length){const c=body[pos++];if(escaped){escaped=false;continue;}if(c==="\\"){escaped=true;continue;}if(c==='"'){const r=body.slice(start,pos);if(typeof budget.json(r)!=="string")throw Error("string");return r;}}
      throw Error("string EOF");
    }
    function scalar(){
      scalarPattern.lastIndex=pos;const m=scalarPattern.exec(body);
      if(!m)throw Error("scalar");charge(m[0].length);pos=scalarPattern.lastIndex;return m[0];
    }
    function sequence(read,max=25000){
      expect("[");const a=[];let size=0;
      if(body[pos]!=="]")while(true){
        if(a.length>=max)throw Error("list size");
        const v=read(),items=Array.isArray(v)?v:[v];
        budget.charge(0,items.length+1);
        for(const item of items){
          if(typeof item!=="string")throw Error("sequence item");
          size+=bytes(item);if(size>expected)throw Error("sequence expansion");
        }
        a.push(v);if(body[pos]!==",")break;pos++;
      }
      expect("]");return a;
    }
    function objectRows(rules,columns,n){
      const vs=rules.filter(r=>r[0]==="V");if(columns.length!==vs.length||columns.some(c=>c.length!==n))throw Error("columns");
      const rows=[];let size=0;
      for(let i=0;i<n;i++){
        budget.charge(0,rules.length+1);
        let j=0;const cols=rules.map(r=>r[0]==="V"?columns[j++][i]:r[0]==="C"?r[2]:undefined);
        for(let k=0;k<rules.length;k++){const r=rules[k];if(r[0]!=="J")continue;const a=budget.json(cols[r[2]]),t=budget.json(cols[r[3]]);if(!Array.isArray(a)||!a.every(s=>typeof s==="string")||typeof t!=="string")throw Error("join");cols[k]=quote(joinBound([...a,t]," "));}
        const parts=[];let rowBytes=2;
        for(let k=0;k<rules.length;k++){const name=quote(rules[k][1]),val=cols[k];if(typeof val!=="string")throw Error("column missing");rowBytes+=bytes(name)+1+bytes(val)+(k?1:0);if(rowBytes>expected-size)throw Error("row size");if(k)parts.push(",");parts.push(name,":",val);}
        const row=joinBound(["{",...parts,"}"]);
        size+=bytes(row);if(size>expected)throw Error("row size");rows.push(row);
      }
      return rows;
    }
    function readTable(depth){
      expect("T");const id=number();expect(":");const n=number(),r=schemas.get(id);
      if(!r||n<3||n>MAXROWS)throw Error("table size");
      const cols=sequence(()=>column(n,depth+1),r.filter(x=>x[0]==="V").length);
      return objectRows(r,cols,n);
    }
    function value(depth){
      tick(depth);const c=body[pos];
      if(c==='"')return string();
      if(c==="@"){pos++;const ref=dict.get(number());if(ref===undefined)throw Error("reference");if(body[pos]==='"'){const a=budget.json(ref),b=budget.json(string());if(typeof a!=="string")throw Error("prefix");return quote(joinBound([a,b]));}charge(bytes(ref));return ref;}
      if(c==="S"){
        pos++;const parts=sequence(()=>{const x=budget.json(value(depth+1));if(typeof x!=="string")throw Error("fragment");return x;});
        return quote(joinBound(parts));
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
          const k=string(),decoded=budget.json(k);if(keys.has(decoded))throw Error("key");keys.add(decoded);expect(":");
          const v=joinBound([k,":",value(depth+1)]);size+=bytes(v);if(size>expected)throw Error("object bound");a.push(v);
          if(body[pos]!==",")break;pos++;
        }
        expect("}");return joinBound(["{",joinBound(a,","),"}"]);
      }
      if(c==="%"){
        pos++;const r=schemas.get(number());if(!r)throw Error("schema");
        const vals=sequence(()=>[value(depth+1)],r.filter(x=>x[0]==="V").length);return objectRows(r,vals,1)[0];
      }
      return scalar();
    }
    function column(n,depth){
      tick(depth);const c=body[pos];let rows;
      if(c==="C"){pos++;expect("(");const v=value(depth+1);expect(")");if(bytes(v)*n>expected)throw Error("constant bound");budget.charge(bytes(v)*n,n);rows=Array(n).fill(v);}
      else if(c==="D"){
        pos++;expect("(");const v=value(depth+1);expect(",");
        const overrides=sequence(()=>value(depth+1),2*n);expect(")");
        if(overrides.length%2)throw Error("sparse pairs");
        if(bytes(v)*n>expected*2)throw Error("sparse bound");
        budget.charge(0,n);rows=Array(n).fill(v);let last=-1;
        for(let i=0;i<overrides.length;i+=2){if(!/^(0|[1-9][0-9]*)$/u.test(overrides[i]))throw Error("sparse index");const k=Number(overrides[i]);if(!Number.isSafeInteger(k)||k<=last||k>=n)throw Error("sparse order");rows[k]=overrides[i+1];last=k;}
      }else if(c==="R"){
        pos++;const a=sequence(()=>value(depth+1),2*n);if(a.length%2)throw Error("run pairs");rows=[];
        let size=0;for(let i=0;i<a.length;i+=2){if(!/^[1-9][0-9]*$/u.test(a[i]))throw Error("run length");const k=Number(a[i]);if(!Number.isSafeInteger(k)||k>n-rows.length)throw Error("run bound");size+=k*bytes(a[i+1]);if(size>expected)throw Error("run size");for(let j=0;j<k;j++)rows.push(a[i+1]);}
      }else if(c==="N"){
        pos++;expect("(");const base=scalar();if(!/^(0|[1-9][0-9]*)$/u.test(base)||base.length>32)throw Error("base");
        expect(",");const offsets=sequence(()=>scalar(),n);expect(")");
        rows=offsets.map(x=>{const m=/^(0|[1-9][0-9]*)(\.[0-9]+)?$/u.exec(x);if(!m||m[1].length>9)throw Error("offset");return String(BigInt(base)+BigInt(m[1]))+(m[2]??"");});
      }else if(c==="F"){
        pos++;expect("(");const p=number();expect(",");const q=number();expect(",");
        if(p<0||q<=p||q>24)throw Error("decimal scales");
        const units=sequence(()=>scalar(),n);expect(",");const residuals=sequence(()=>scalar(),n);expect(")");
        if(units.length!==n||residuals.length!==n||units.some(x=>!signedInteger.test(x)||x.length>32||x.startsWith("-"))||
           residuals.some(x=>!signedInteger.test(x)||x.length>32))throw Error("decimal column");
        const step=10n**BigInt(q-p);
        rows=units.map((x,i)=>decimal(BigInt(x)*step+BigInt(residuals[i]),q));
      }else if(c==="I"){
        pos++;expect("(");const start=number();expect(",");const stepRaw=scalar();expect(",");
        if(!signedInteger.test(stepRaw)||stepRaw.length>8)throw Error("sequence step");
        const step=Number(stepRaw);if(!step||Math.abs(step)>1000000)throw Error("sequence step");
        const suffix=budget.json(string());expect(",");const stems=column(n,depth+1);expect(")");
        let size=0;
        rows=stems.map((v,i)=>{
          const stem=budget.json(v),id=start+i*step;
          if(typeof stem!=="string"||!Number.isSafeInteger(id)||id<0||id>999999999)throw Error("sequence stem");
          const row=quote(joinBound([stem,suffix,String(id)]));size+=bytes(row);if(size>expected)throw Error("sequence bound");return row;
        });
      }else if(c==="P"){
        pos++;expect("(");const prefix=budget.json(string());expect(",");const suffixes=sequence(()=>budget.json(string()),n);expect(")");
        let total=0;rows=suffixes.map(s=>{const v=quote(joinBound([prefix,s]));total+=bytes(v);if(total>expected)throw Error("prefix size");return v;});
      }else if(c==="W"){pos++;rows=column(n,depth+1).map(v=>joinBound(["[",v,"]"]));}
      else if(c==="O"){pos++;const r=schemas.get(number());if(!r)throw Error("nested schema");rows=objectRows(r,sequence(()=>column(n,depth+1),r.filter(x=>x[0]==="V").length),n);}
      else rows=sequence(()=>value(depth+1),n);
      if(rows.length!==n)throw Error("column length");
      const total=rows.reduce((a,r)=>a+bytes(r),0);if(total>expected)throw Error("column size");charge(total);return rows;
    }
    const compact=value(0);if(pos!==body.length)return;
    const root=budget.tree(compact);if(!root)return;
    // Existing formatter has its own 1 MiB output cap. Reserve that work before calling.
    budget.charge(LIMIT);
    const source=restoreJsonV2Layout(root,compact,{indent:h[3],eol:h[4],tail:h[5]});
    return source!==undefined&&bytes(source)===expected&&sha(source)===h[2]?source:undefined;
  }catch{return undefined;}
}

function expandTable4Bounded(view,budget){
  try{
    if(typeof view!=="string"||view.length>LIMIT||bytes(view)>LIMIT||!view.endsWith("\n"))return;
    budget.charge(bytes(view));
    const canonical=s=>{try{const v=budget.json(s);return typeof v==="string"&&budget.quote(v)===s?v:undefined;}catch{return undefined;}};
    const lines=view.split("\n");
    if(!lines[0].startsWith("# Exact table JSON v3 ")||lines[5]!==note)return;
    const defs=new Map();let i=6;
    for(;i<lines.length&&lines[i].startsWith("+");i++){
      const m=/^\+([1-9][0-9]*) = (.+)$/u.exec(lines[i]);
      if(!m||Number(m[1])!==defs.size+1||defs.size>=MAX_FRAGMENTS)return;
      const v=canonical(m[2]);if(v===undefined||v.length<12||v.length>2048)return;
      defs.set(Number(m[1]),v);
    }
    if(!defs.size)return;
    const out=lines.slice(0,5);out[0]=out[0].replace("# Exact table JSON v3 ","# Exact table JSON v2 ");
    let total=bytes(out.join("\n"))+1,steps=0,transformed=0,used=new Set();
    function push(line){const n=bytes(line)+1;if(n>LIMIT-total)throw Error("expanded size");budget.charge(n);total+=n;out.push(line);}
    function expand(s){
      if(!s.startsWith("S[")||!s.endsWith("]"))throw Error("expression");
      let pos=2,size=0;const parts=[];
      while(pos<s.length-1){
        if(++steps>25000)throw Error("step limit");
        let v;
        if(s[pos]==="+"){
          const m=/^\+([1-9][0-9]*)/u.exec(s.slice(pos));
          if(!m||!defs.has(Number(m[1])))throw Error("unknown fragment");
          const id=Number(m[1]);v=defs.get(id);used.add(id);pos+=m[0].length;
        }else{
          stringPattern.lastIndex=pos;const m=stringPattern.exec(s);
          if(!m)throw Error("string");v=canonical(m[0]);if(v===undefined)throw Error("noncanonical");
          pos=stringPattern.lastIndex;
        }
        size+=bytes(v);budget.charge(bytes(v));if(size>LIMIT-total)throw Error("fragment expansion");
        parts.push(v);
        if(pos===s.length-1)break;
        if(s[pos++]!==","||pos===s.length-1)throw Error("delimiter");
      }
      if(pos!==s.length-1||!parts.length)throw Error("truncation");
      const raw=budget.quote(budget.joined(parts,"",LIMIT-total),LIMIT-total);
      if(bytes(raw)>LIMIT-total)throw Error("literal bound");
      return raw;
    }
    for(;i<lines.length&&lines[i]!=="# Body";i++){
      const m=/^@([1-9][0-9]*) = (S\[.*\])$/u.exec(lines[i]);
      if(m){push("@"+m[1]+" = "+expand(m[2]));transformed++;}
      else {if(lines[i].startsWith("+"))return;push(lines[i]);}
    }
    if(lines[i]!=="# Body"||i+3!==lines.length||!transformed||used.size!==defs.size)return;
    for(;i<lines.length;i++)push(lines[i]);
    return budget.joined(out,"\n");
  }catch{return undefined;}
}


// No partial result: every public result either includes the verified full source or is a refusal.
export function inspectBoundedInverse(view,limits){
  const budget=makeBudget(limits);
  let source;
  try{
    if(typeof view==="string"&&view.startsWith("# Exact table JSON v3 ")){
      const expanded=expandTable4Bounded(view,budget);
      if(expanded!==undefined)source=decodeTable3Bounded(expanded,budget);
    }else source=decodeTable3Bounded(view,budget);
  }catch{/* failed or unsupported input remains a refusal */}
  const receipt=budget.receipt();
  return source===undefined?{state:receipt.limited?"BUDGET_REFUSAL":"INVALID_OR_UNSUPPORTED",...receipt}:
    {state:"RECOVERED",source,...receipt};
}
