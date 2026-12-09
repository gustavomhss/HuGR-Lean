// Research only: readable ordered runs and shared Docker fields.
// Keep the previous independent reader and full original-byte check.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync,readdirSync,writeFileSync,mkdtempSync,mkdirSync,rmSync,lstatSync } from "node:fs";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { RawStore } from "../dist/raw/index.js";
import { decode as prior,groupsDoc } from "./structural-docker-format-v8-pilot.mjs";
import { getRows,assignments,readView,nameRange,hash,call,fromDigest,digestValue } from "./structural-docker-format-v7-pilot.mjs";
import { guide,shortGuide,recover } from "./structural-docker-format-v6-pilot.mjs";

const fields=["IMAGE","COMMAND","CREATED","STATUS","PORTS"];
const label={IMAGE:"Image",COMMAND:"Cmd",CREATED:"Age(s)",STATUS:"Status",PORTS:"Ports"};
const unlabel=Object.fromEntries(Object.entries(label).map(([k,v])=>[v,k]));
const footer=(p,mode,kind)=>[...(mode==="portable"?["sha256="+digestValue(p.rawHash,kind)]:[]),call];
function parseRange(s,n){
  if(!s)return [n-1,0];
  const m=/^@(\d+)(?:\.\.(\d+))?$/.exec(s);if(!m)return;
  const hi=Number(m[1]),lo=Number(m[2]??m[1]);
  if(!Number.isSafeInteger(hi)||!Number.isSafeInteger(lo)||hi>=n||lo<0||hi<lo)return;
  return [hi,lo];
}
function ageToNumber(v){
  return /^(\d+|\[[0-9x,]+\]) seconds? ago$/.exec(v)?.[1];
}
function runs(p,rows,mode,kind,sep){
  const names=nameRange(rows),range=names&&/\[(\d+)\.\.(\d+)\]$/.exec(names);
  if(!range||Number(range[1])!==rows.length-1||Number(range[2])!==0)return;
  const n=rows.length,map=new Map();
  for(const line of p.a){
    if(line.startsWith("NAMES"))continue;
    const m=/^(IMAGE|COMMAND|CREATED|STATUS|PORTS)(@[^=]+)?=(.*)$/.exec(line);assert.ok(m);
    const r=parseRange(m[2],n);if(!r||/[|;\r\n]/.test(m[3]))return;
    let value=m[3],key=label[m[1]];
    if(m[1]==="CREATED"){
      const a=ageToNumber(value);
      if(a===undefined)key="Created";else value=a;
    }
    if(!map.has(m[1]))map.set(m[1],[]);
    map.get(m[1]).push({key,hi:r[0],lo:r[1],value});
  }
  const body=[];let hasRuns=false;
  for(const field of fields){
    const xs=map.get(field)?.sort((a,b)=>b.hi-a.hi);if(!xs?.length)return;
    if(xs.some(x=>x.key!==xs[0].key))return;
    let next=n-1;
    for(const x of xs){if(x.hi!==next)return;next=x.lo-1;}
    if(next!==-1)return;
    if(xs.length===1)body.push(xs[0].key+"="+xs[0].value);
    else {
      hasRuns=true;body.push(xs[0].key+"="+xs.map(x=>(x.hi-x.lo+1)+"*"+x.value).join("|"));
    }
  }
  const notes=[];
  if(hasRuns)notes.push("N* repeats");
  if(p.a.some(x=>/\{r%/.test(x)))notes.push("% modulo");
  if(p.a.some(x=>/\{r(?:%\d+)?:\d+\}/.test(x)))notes.push(":W zero-pad");
  if(p.a.some(x=>/\[[^\]]*x\d+/.test(x)))notes.push("xN repeats");
  if(p.a.some(x=>/\[[^\]]*,/.test(x)))notes.push("lists in row order");
  return ["Docker9R"+(p.eol==="CRLF"?" CRLF":"")+" Names(r, ID order)="+names,
    ...(notes.length?[notes.join("; ")]:[]),body.join(sep),"IDs="+p.ids,...footer(p,mode,kind)].join("\n")+"\n";
}
function decodeRuns(doc,expectedHash){
  const ls=doc.slice(0,-1).split("\n");
  const head=/^Docker9R( CRLF)? Names\(r, ID order\)=(.*)$/.exec(ls.shift());assert.ok(head);
  assert.equal(ls.pop(),call);
  let rawHash=expectedHash;
  if(ls.at(-1)?.startsWith("sha256=")){rawHash=fromDigest(ls.pop().slice(7));if(expectedHash)assert.equal(rawHash,expectedHash);}
  assert.match(rawHash,/^[A-Za-z0-9_-]{43}$/);
  const ids=/^IDs=([a-f0-9]{12}(?: [a-f0-9]{12})*)$/.exec(ls.pop());assert.ok(ids);
  const n=ids[1].split(" ").length;assert.ok(n>0&&n<=256);
  const names=/\[(\d+)\.\.(\d+)\]$/.exec(head[2]);assert.ok(names&&Number(names[1])===n-1&&Number(names[2])===0);
  const headPattern=/^(Image|Cmd|Age\(s\)|Created|Status|Ports)=/;
  const note=ls[0]&&!headPattern.test(ls[0])?ls.shift():"";
  const a=[];const seen=new Set();let hasRuns=false;
  for(const line of ls.flatMap(x=>x.split(/; ?/))){
    const m=/^(Image|Cmd|Age\(s\)|Created|Status|Ports)=(.*)$/.exec(line);assert.ok(m);
    const field=m[1]==="Created"?"CREATED":unlabel[m[1]];
    assert.ok(field&&!seen.has(field));seen.add(field);
    const age=m[1]==="Age(s)";
    const value=v=>{
      if(!age)return v;
      assert.match(v,/^(?:\d+|\[[0-9x,]+\])$/);
      return v+(v==="1"?" second":" seconds")+" ago";
    };
    if(!m[2].includes("|")){
      a.push(field+"="+value(m[2]));continue;
    }
    hasRuns=true;let high=n-1;
    for(const part of m[2].split("|")){
      const r=/^([1-9]\d*)\*(.*)$/.exec(part);assert.ok(r);
      const k=Number(r[1]);assert.ok(Number.isSafeInteger(k)&&k<=high+1);
      const low=high-k+1;
      a.push(field+"@"+high+(low===high?"":".."+low)+"="+value(r[2]));
      high=low-1;
    }
    assert.equal(high,-1);
  }
  assert.equal(seen.size,fields.length);
  const notes=[];
  if(hasRuns)notes.push("N* repeats");
  if(a.some(x=>/\{r%/.test(x)))notes.push("% modulo");
  if(a.some(x=>/\{r(?:%\d+)?:\d+\}/.test(x)))notes.push(":W zero-pad");
  if(a.some(x=>/\[[^\]]*x\d+/.test(x)))notes.push("xN repeats");
  if(a.some(x=>/\[[^\]]*,/.test(x)))notes.push("lists in row order");
  assert.equal(note,notes.join("; "));
  a.push("NAMES="+head[2].replace(/\[\d+\.\.\d+\]$/,"{r"+(names[1].startsWith("0")&&names[1].length>1?":"+names[1].length:"")+"}"));
  const g=guide(a);
  return readView(["Docker4 "+(head[1]?"CRLF":"LF")+" r="+(n-1)+"..0 sha256="+rawHash,recover,...(g?[g]:[]),...a,"ID="+ids[1]].join("\n")+"\n");
}
// Reframe the already independently verified group form, preserving its field
// table and every literal ID. The name label explicitly states ID order.
function groupVariants(v8){
  const base=v8.slice(0,-1).split("\n");
  const first=/^Docker8G( CRLF)? (.*)$/.exec(base[0]);if(!first)return [];
  const last=base.findIndex(x=>x.endsWith("IDs (name order)"));
  if(last<1)return [];
  const out=[];
  for(const compact of [false,true])for(const nameLabel of ["Names(ID order)","Names by ID order","Names (ID order)"]){
    const ls=base.slice();
    ls[0]="Docker9G"+(first[1]??"")+" "+first[2].replace("Created(s ago)","Age(s)").replace(/Names(?==|$)/,nameLabel);
    ls[last]=ls[last].replace("IDs (name order)","IDs").replace("Created(s ago)","Age(s)");
    if(compact&&ls[last]==="Up(s)|IDs"){
      const next=[];
      let i=last+1;
      while(i<ls.length&&/^\d+\|[a-f0-9]/.test(ls[i])){
        next.push(ls[i].replace(/^(\d+)\|/,"$1s:"));i++;
      }
      if(!next.length)continue;
      ls.splice(last,i-last,"Up: IDs",...next);
    }
    out.push(ls.join("\n")+"\n");
  }
  return out;
}
function decodeGroup(doc,expectedHash){
  const ls=doc.slice(0,-1).split("\n"),first=/^Docker9G( CRLF)? (.*)$/.exec(ls[0]);assert.ok(first);
  const name=/Names(?:\(ID order\)| by ID order| \(ID order\))(?==|$)/;
  assert.match(first[2],name);
  ls[0]="Docker8G"+(first[1]??"")+" "+first[2].replace("Age(s)","Created(s ago)").replace(name,"Names");
  const at=ls.findIndex((s,i)=>i>0&&(s==="Up: IDs"||/(?:^|\|)IDs$/.test(s)));
  assert.ok(at>=1);
  if(ls[at]==="Up: IDs"){
    ls[at]="Up(s)|IDs (name order)";
    for(let i=at+1;i<ls.length&&/^\d+s:/.test(ls[i]);i++)ls[i]=ls[i].replace(/^(\d+)s:/,"$1|");
  }else ls[at]=ls[at].replace("Age(s)","Created(s ago)").replace(/IDs$/,"IDs (name order)");
  return prior(ls.join("\n")+"\n",expectedHash);
}
function decode(doc,expectedHash){
  assert.ok(typeof doc==="string"&&doc.endsWith("\n")&&Buffer.byteLength(doc)<=131072);
  if(doc.startsWith("Docker9R"))return decodeRuns(doc,expectedHash);
  if(doc.startsWith("Docker9G"))return decodeGroup(doc,expectedHash);
  return prior(doc,expectedHash);
}
export { decode };
if(process.argv[1] && fileURLToPath(import.meta.url)===resolve(process.argv[1])){
const [root,out,dir]=process.argv.slice(2);
if(root==="--recover"){
  const doc=readFileSync(dir,"utf8"),key=hash(doc),f=join(out,"receipts",key+".json"),st=lstatSync(f);
  assert.ok(st.isFile()&&!st.isSymbolicLink()&&st.size<1024&&(st.mode&0o777)===0o600);
  const r=JSON.parse(readFileSync(f,"utf8"));assert.equal(r.schema,1);assert.equal(r.viewHash,key);
  assert.match(r.rawHash,/^[A-Za-z0-9_-]{43}$/);assert.match(r.id,/^[a-f0-9]{32}$/);
  const raw=await new RawStore({directory:join(out,"raw"),maxBytes:8*1024*1024}).get(r.id);
  assert.equal(typeof raw,"string");assert.equal(hash(raw),r.rawHash);assert.equal(decode(doc,r.rawHash).raw,raw);process.stdout.write(raw);
}else{
  assert.ok(root&&out);
  const enc=createRequire(import.meta.url)("../dist/cli/structural-tokenizer-assets/tokenizer.cjs").open(),count=s=>enc.encode(s,[],[]).length;
  const sandbox=mkdtempSync(join(tmpdir(),"lean-v9-"));mkdirSync(join(sandbox,"receipts"),{mode:0o700});
  const store=new RawStore({directory:join(sandbox,"raw"),maxBytes:8*1024*1024});
  const run=(doc,path)=>{writeFileSync(path,doc,{mode:0o600});return spawnSync(process.execPath,[fileURLToPath(import.meta.url),"--recover",sandbox,path],{timeout:10000,maxBuffer:1024*1024});};
  const rows=[];
  try{
    for(const label of readdirSync(root).sort()){
      const d=join(root,label);
      for(const name of readdirSync(d).filter(n=>n.endsWith(".native.stdout")).sort()){
        const stem=name.replace(".native.stdout",""),raw=readFileSync(join(d,name),"utf8");
        const v4=readFileSync(join(d,stem+".v4-portable.txt"),"utf8"),p=assignments(v4),table=getRows(v4,p);
        assert.equal(readView(v4).raw,raw);assert.equal(p.rawHash,hash(raw));
        function choose(mode){
          const old=readFileSync(join(d,stem+(mode==="portable"?".v8-portable.txt":".v8-bound.txt")),"utf8");
          assert.equal(decode(old,p.rawHash).raw,raw);
          let best={doc:old,tokens:count(old),format:"v8-or-earlier"},valid=0;
          const offer=(doc,format)=>{
            if(!doc)return;let recovered;try{recovered=decode(doc,mode==="portable"?undefined:p.rawHash)}catch{return}
            if(recovered.raw!==raw)return;valid++;
            const tokens=count(doc);
            if(tokens<best.tokens||(tokens===best.tokens&&doc.length<best.doc.length))best={doc,tokens,format};
          };
          for(const kind of mode==="portable"?["base64url","hex","decimal"]:["base64url"]){
            for(const sep of ["\n",";","; "])offer(runs(p,table,mode,kind,sep),"v9-runs-"+kind);
            for(const short of [false,true])for(const units of [false,true])for(const style of ["table","assignments"])for(const sep of [" ",","]){
              const group=groupsDoc(p,table,mode,kind,short,units,style,sep);
              if(group)for(const candidate of groupVariants(group))offer(candidate,"v9-groups-"+kind);
            }
          }
          assert.ok(valid>0,"no valid V9 candidate");return {...best,oldTokens:count(old),valid};
        }
        const portable=choose("portable"),bound=choose("local"),n=count(raw),budget=Math.floor(n*3/10);
        assert.equal(decode(portable.doc).raw,raw);assert.equal(decode(bound.doc,p.rawHash).raw,raw);
        const altered=portable.doc.replace(/sha256=([A-Za-z0-9_-])/,(_,c)=>"sha256="+(c==="0"?"1":"0"));
        assert.notEqual(altered,portable.doc);assert.throws(()=>decode(altered));assert.throws(()=>decode(portable.doc.slice(0,-1)));
        const id=await store.put(raw);assert.equal(await store.get(id),raw);
        const key=hash(bound.doc),receipt={schema:1,viewHash:key,rawHash:p.rawHash,id},path=join(sandbox,"receipts",key+".json");
        writeFileSync(path,JSON.stringify(receipt),{flag:"wx",mode:0o600});
        let trial=run(bound.doc,join(d,stem+".v9-bound.txt"));assert.ifError(trial.error);assert.equal(trial.status,0,trial.stderr.toString());assert.equal(trial.stderr.length,0);assert.deepEqual(trial.stdout,Buffer.from(raw));
        const orig=table[0][0],badId=(orig[0]==="0"?"1":"0")+orig.slice(1);
        for(const bad of [bound.doc.slice(0,-1),bound.doc.replace(orig,badId)]){
          assert.notEqual(bad,bound.doc);trial=run(bad,join(sandbox,"negative.txt"));assert.ifError(trial.error);assert.notEqual(trial.status,0);assert.equal(trial.stdout.length,0);
        }
        writeFileSync(path,JSON.stringify({...receipt,rawHash:hash("wrong")}));
        trial=run(bound.doc,join(sandbox,"negative.txt"));assert.ifError(trial.error);assert.notEqual(trial.status,0);assert.equal(trial.stdout.length,0);
        writeFileSync(path,JSON.stringify(receipt));writeFileSync(join(d,stem+".v9-portable.txt"),portable.doc);
        const pass=x=>x.tokens*10<=n*3&&Buffer.byteLength(x.doc)<Buffer.byteLength(raw);
        rows.push({label,name,nativeTokens:n,budget,previousPortable:portable.oldTokens,previousBound:bound.oldTokens,
          portableTokens:portable.tokens,portablePct:100*(1-portable.tokens/n),portablePass:pass(portable),portableFormat:portable.format,
          boundTokens:bound.tokens,boundPct:100*(1-bound.tokens/n),boundPass:pass(bound),boundFormat:bound.format,
          portableGap:Math.max(0,portable.tokens-budget),localGap:Math.max(0,bound.tokens-budget),
          validPortableCandidates:portable.valid,validBoundCandidates:bound.valid,
          exactInverse:true,boundReadback:true,negativeControls:true,rawHash:p.rawHash});
      }
    }
    assert.equal(rows.length,19);
    const receipt={schema:"hugr-lean/docker-v9-qualification/1",floorPct:70,researchOnly:true,
      portablePassed:rows.filter(r=>r.portablePass).length,boundPassed:rows.filter(r=>r.boundPass).length,
      allPortablePass:rows.every(r=>r.portablePass),allBoundPass:rows.every(r=>r.boundPass),rows,providerCalls:0};
    writeFileSync(out,JSON.stringify(receipt,null,2)+"\n");console.log(JSON.stringify(receipt));
  }finally{rmSync(sandbox,{recursive:true,force:true})}
}
}
