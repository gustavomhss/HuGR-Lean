// Research only. A compact but explicitly labeled shared-table form for
// homogeneous running Docker output. No production registration.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync,readdirSync,writeFileSync,mkdtempSync,mkdirSync,rmSync,lstatSync } from "node:fs";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { RawStore } from "../dist/raw/index.js";
import { decode as prior } from "./structural-docker-format-v10-pilot.mjs";
import { getRows,assignments,readView,restore,nameRange,expandNames,hash,call,fromDigest,digestValue } from "./structural-docker-format-v7-pilot.mjs";

const recovery="hugr-lean recover structural <v";
const namesLabels=["Names(ID order)","Names/IDs","Names by ID order","Names"];
const sharedFields=["Image","Cmd","Age(s)","Ports"];
const separators=[" ","|","\t",";"];
const fullSeconds=(n,type)=>{
  assert.match(n,/^(0|[1-9]\d*)$/);
  const unit=n==="1"?" second":" seconds";
  return type==="age"?n+unit+" ago":"Up "+n+unit;
};
function ageSeconds(s){return /^(\d+) seconds? ago$/.exec(s)?.[1]}
function upSeconds(s){return /^Up (\d+) seconds?$/.exec(s)?.[1]}
function nameVariants(rows){
  const base=nameRange(rows);if(!base)return [];
  const m=/^(.*)\[(\d+)\.\.(\d+)\]$/.exec(base);if(!m)return [];
  const variants=[base];
  let k=0;
  while(k<Math.min(m[2].length,m[3].length)-1&&m[2][k]===m[3][k])k++;
  if(k)variants.push(m[1]+m[2].slice(0,k)+"["+m[2].slice(k)+".."+m[3].slice(k)+"]");
  return [...new Set(variants)].filter(x=>expandNames(x,rows.length).every((s,i)=>s===rows[i][6]));
}
function render(p,rows,mode,kind,opt){
  if(!rows.length||!rows.every(r=>[1,2,3,5].every(i=>r[i]===rows[0][i])))return;
  const age=ageSeconds(rows[0][3]),ups=rows.map(r=>upSeconds(r[4]));
  if(age===undefined||ups.some(x=>x===undefined)||rows[0][5]!=="")return;
  const common=ups.every(x=>x===ups[0]),ids=rows.map(r=>r[0]);
  const ageLabel=opt.ageLabel,ageValue=ageLabel==="Age(s)"?age:age+"s";
  const port=opt.port;
  const names=opt.names;
  const prefix="Docker11"+(p.eol==="CRLF"?" CRLF":"");
  const cols=["Image","Cmd",ageLabel,"Ports",opt.nameLabel];
  const vals=[rows[0][1],rows[0][2],ageValue,port,names];
  if(common&&opt.common) {cols.splice(3,0,"Up(s)");vals.splice(3,0,ups[0]);}
  if(vals.some(v=>v.includes(opt.sep)))return;
  let header;
  if(opt.style==="pairs"){
    if(vals.some(v=>/[;\r\n]/.test(v)))return;
    header=[prefix+" "+cols.map((c,i)=>c+"="+vals[i]).join(";")];
  }else if(opt.style==="shared"){
    // Labeled columns and data on adjacent lines, with exact separator.
    header=[prefix+" "+cols.join(opt.sep),vals.join(opt.sep)];
  }else return;
  const body=[],idLabel=opt.nameLabel==="Names"?"IDs(name order)":"IDs";
  if(common&&opt.common)body.push(idLabel+":"+ids.join(opt.idSep));
  else if(opt.statusStyle==="runs"){
    // Status by row order: one explicit duration per contiguous ID group.
    body.push("Up(s):"+idLabel);
    for(let i=0;i<rows.length;){
      let j=i+1;while(j<rows.length&&ups[j]===ups[i])j++;
      body.push(ups[i]+":"+ids.slice(i,j).join(opt.idSep));i=j;
    }
  }else if(opt.statusStyle==="inline"){
    // Each group says Up explicitly, avoiding a repeated header.
    for(let i=0;i<rows.length;){
      let j=i+1;while(j<rows.length&&ups[j]===ups[i])j++;
      body.push("Up "+ups[i]+"s:"+ids.slice(i,j).join(opt.idSep));i=j;
    }
    if(opt.nameLabel==="Names")return;
  }else if(opt.statusStyle==="counts"){
    // One status run specification, then IDs in that same order.
    const runs=[];
    for(let i=0;i<rows.length;){
      let j=i+1;while(j<rows.length&&ups[j]===ups[i])j++;
      runs.push((j-i)+"x"+ups[i]+"s");i=j;
    }
    body.push("Up (ID order):"+runs.join(","),idLabel+":"+ids.join(opt.idSep));
  }else return;
  return [...header,...body,...(mode==="portable"?["sha256="+digestValue(p.rawHash,kind)]:[]),recovery].join("\n")+"\n";
}
function decodeCompact(doc,expectedHash){
  const ls=doc.slice(0,-1).split("\n");
  const h=/^Docker11( CRLF)? (.*)$/.exec(ls.shift());assert.ok(h);
  assert.equal(ls.pop(),recovery);
  let rawHash=expectedHash;
  if(ls.at(-1)?.startsWith("sha256=")){rawHash=fromDigest(ls.pop().slice(7));if(expectedHash)assert.equal(rawHash,expectedHash);}
  assert.match(rawHash,/^[A-Za-z0-9_-]{43}$/);
  let cols,vals;
  if(h[2].includes("=")){
    const parts=h[2].split(";").map(x=>/^([^=]+)=(.*)$/.exec(x));assert.ok(parts.every(Boolean));
    cols=parts.map(x=>x[1]);vals=parts.map(x=>x[2]);
  }else{
    // Space separator would be ambiguous in Cmd and labels; never admit it.
    const sep=["|","\t",";"].find(s=>h[2].includes(s));assert.ok(sep);
    cols=h[2].split(sep);vals=ls.shift().split(sep);
  }
  assert.equal(cols.length,vals.length);
  const shared={};let nameLabel;
  cols.forEach((f,i)=>{
    let key=f,v=vals[i];
    if(namesLabels.includes(f)){key="Names";nameLabel=f;}
    else if(f==="Age(s)"){key="Created";v=fullSeconds(v,"age");}
    else if(f==="Age"){key="Created";const m=/^(\d+)s$/.exec(v);assert.ok(m);v=fullSeconds(m[1],"age");}
    else if(f==="Up(s)"){key="Status";v=fullSeconds(v,"up");}
    else if(f==="Ports"){assert.ok(["","-","none"].includes(v));v="";}
    else assert.ok(["Image","Cmd"].includes(f));
    assert.equal(shared[key],undefined);shared[key]=v;
  });
  for(const k of ["Names","Created","Image","Cmd","Ports"])assert.equal(typeof shared[k],"string");
  const rows=[];
  const idLabel=nameLabel==="Names"?"IDs(name order)":"IDs";
  const idsFrom=s=>{assert.match(s,/^[a-f0-9]{12}(?:[ ,][a-f0-9]{12})*$/);return s.split(/[ ,]/)};
  function add(id,status){assert.ok(rows.length<256);rows.push([id,shared.Image,shared.Cmd,shared.Created,status,shared.Ports,""]);}
  function readIds(s){assert.ok(s.startsWith(idLabel+":"));return idsFrom(s.slice(idLabel.length+1));}
  if(shared.Status!==undefined){
    assert.equal(cols.length,6);assert.equal(ls.length,1);
    for(const id of readIds(ls[0]))add(id,shared.Status);
  }else{
    assert.equal(cols.length,5);
    if(ls[0]==="Up(s):"+idLabel){
      ls.shift();
      for(const line of ls){
        const m=/^(\d+):(.*)$/.exec(line);assert.ok(m);
        for(const id of idsFrom(m[2]))add(id,fullSeconds(m[1],"up"));
      }
    }else if(ls[0]?.startsWith("Up (ID order):")){
      assert.equal(ls.length,2);const durations=[];
      for(const run of ls[0].slice("Up (ID order):".length).split(",")){
        const m=/^([1-9]\d*)x(\d+)s$/.exec(run);assert.ok(m);
        const n=Number(m[1]);assert.ok(Number.isSafeInteger(n)&&n<=256-durations.length);
        for(let i=0;i<n;i++)durations.push(fullSeconds(m[2],"up"));
      }
      const ids=readIds(ls[1]);assert.equal(ids.length,durations.length);
      ids.forEach((id,i)=>add(id,durations[i]));
    }else{
      assert.notEqual(nameLabel,"Names");
      for(const line of ls){
        const m=/^Up (\d+)s:(.*)$/.exec(line);assert.ok(m);
        for(const id of idsFrom(m[2]))add(id,fullSeconds(m[1],"up"));
      }
    }
  }
  const names=expandNames(shared.Names,rows.length);
  rows.forEach((r,i)=>r[6]=names[i]);
  return restore(rows,h[1]?"CRLF":"LF",rawHash);
}
function decode(doc,expectedHash){
  assert.ok(typeof doc==="string"&&doc.endsWith("\n")&&Buffer.byteLength(doc)<=131072);
  return doc.startsWith("Docker11")?decodeCompact(doc,expectedHash):prior(doc,expectedHash);
}
function* candidates(p,rows,mode){
  if(!rows.length||rows.length>16||!rows.every(r=>[1,2,3,5].every(i=>r[i]===rows[0][i])))return;
  for(const names of nameVariants(rows))
    for(const kind of mode==="portable"?["decimal","base64url","hex"]:["base64url"])
      for(const nameLabel of namesLabels)for(const statusStyle of ["runs","inline","counts"])
        for(const ageLabel of ["Age(s)","Age"])for(const sep of ["|","\t",";"])
          for(const idSep of [" ",","])for(const port of ["","-"]){
            const opt={names,nameLabel,statusStyle,ageLabel,sep,idSep,port,common:true,style:"shared"};
            yield render(p,rows,mode,kind,opt);
            if(sep==="|")yield render(p,rows,mode,kind,{...opt,style:"pairs"});
          }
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
  const sandbox=mkdtempSync(join(tmpdir(),"lean-v11-"));mkdirSync(join(sandbox,"receipts"),{mode:0o700});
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
          const old=readFileSync(join(d,stem+(mode==="portable"?".v10-portable.txt":".v10-bound.txt")),"utf8");
          assert.equal(decode(old,p.rawHash).raw,raw);
          let best={doc:old,tokens:count(old),format:"v10-or-earlier"},valid=0;
          const offer=(doc,format)=>{
            if(!doc)return;let recovered;try{recovered=decode(doc,mode==="portable"?undefined:p.rawHash)}catch{return}
            if(recovered.raw!==raw)return;valid++;
            const tokens=count(doc);
            if(tokens<best.tokens||(tokens===best.tokens&&doc.length<best.doc.length))best={doc,tokens,format};
          };
          for(const candidate of candidates(p,table,mode))offer(candidate,"v11-shared-running");
          return {...best,oldTokens:count(old),valid};
        }
        const portable=choose("portable"),bound=choose("local"),n=count(raw),budget=Math.floor(n*3/10);
        assert.equal(decode(portable.doc).raw,raw);assert.equal(decode(bound.doc,p.rawHash).raw,raw);
        const altered=portable.doc.replace(/sha256=([A-Za-z0-9_-])/,(_,c)=>"sha256="+(c==="0"?"1":"0"));
        assert.notEqual(altered,portable.doc);assert.throws(()=>decode(altered));assert.throws(()=>decode(portable.doc.slice(0,-1)));
        const id=await store.put(raw);assert.equal(await store.get(id),raw);
        const key=hash(bound.doc),receipt={schema:1,viewHash:key,rawHash:p.rawHash,id},path=join(sandbox,"receipts",key+".json");
        writeFileSync(path,JSON.stringify(receipt),{flag:"wx",mode:0o600});
        let trial=run(bound.doc,join(d,stem+".v11-bound.txt"));assert.ifError(trial.error);assert.equal(trial.status,0,trial.stderr.toString());assert.equal(trial.stderr.length,0);assert.deepEqual(trial.stdout,Buffer.from(raw));
        const orig=table[0][0],badId=(orig[0]==="0"?"1":"0")+orig.slice(1);
        for(const bad of [bound.doc.slice(0,-1),bound.doc.replace(orig,badId)]){
          assert.notEqual(bad,bound.doc);trial=run(bad,join(sandbox,"negative.txt"));assert.ifError(trial.error);assert.notEqual(trial.status,0);assert.equal(trial.stdout.length,0);
        }
        writeFileSync(path,JSON.stringify({...receipt,rawHash:hash("wrong")}));
        trial=run(bound.doc,join(sandbox,"negative.txt"));assert.ifError(trial.error);assert.notEqual(trial.status,0);assert.equal(trial.stdout.length,0);
        writeFileSync(path,JSON.stringify(receipt));writeFileSync(join(d,stem+".v11-portable.txt"),portable.doc);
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
    const receipt={schema:"hugr-lean/docker-v11-qualification/1",floorPct:70,researchOnly:true,
      portablePassed:rows.filter(r=>r.portablePass).length,boundPassed:rows.filter(r=>r.boundPass).length,
      allPortablePass:rows.every(r=>r.portablePass),allBoundPass:rows.every(r=>r.boundPass),rows,providerCalls:0};
    writeFileSync(out,JSON.stringify(receipt,null,2)+"\n");console.log(JSON.stringify(receipt));
  }finally{rmSync(sandbox,{recursive:true,force:true})}
}
}
