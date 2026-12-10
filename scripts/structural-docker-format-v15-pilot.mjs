// Offline research: explicitly empty ports in the shared header, direct
// running-status groups, literal IDs, and exact independent reconstruction.
// Portable and temporary bound-local recovery are separate contracts.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync,readdirSync,writeFileSync,mkdtempSync,mkdirSync,rmSync,lstatSync } from "node:fs";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { RawStore } from "../dist/raw/index.js";
import { decode as prior } from "./structural-docker-format-v13-pilot.mjs";
import { getRows,assignments,readView,restore,nameRange,expandNames,hash,fromDigest,digestValue } from "./structural-docker-format-v7-pilot.mjs";

const recovery="hugr-lean recover structural <v";
const validIds=/^[a-f0-9]{12}(?:[ ,][a-f0-9]{12})*$/;
const suffixes=[";no ports"," (no ports)",";Ports=none",";Ports="];
const nameLabels=["Names/IDs","Names(ID order)"];
const dur=(s,age)=>(age?/^(\d+) seconds? ago$/:/^Up (\d+) seconds?$/).exec(s)?.[1];
function fullSeconds(n,age){
  assert.match(n,/^(0|[1-9]\d*)$/);
  const unit=n==="1"?" second":" seconds";
  return age?n+unit+" ago":"Up "+n+unit;
}
function canonicalRange(s){
  const m=/^(.*)\[(\d+)(?:\.\.|-)(\d+)\]$/.exec(s);assert.ok(m);
  return m[1]+"["+m[2]+".."+m[3]+"]";
}
function nameVariants(rows){
  const base=nameRange(rows);if(!base)return [];
  const m=/^(.*)\[(\d+)\.\.(\d+)\]$/.exec(base);assert.ok(m);
  const names=[base];let k=0;
  while(k<Math.min(m[2].length,m[3].length)-1&&m[2][k]===m[3][k])k++;
  if(k)names.push(m[1]+m[2].slice(0,k)+"["+m[2].slice(k)+".."+m[3].slice(k)+"]");
  return [...new Set(names.flatMap(s=>[s,s.replace(/\[(\d+)\.\.(\d+)\]$/,"[$1-$2]")]))]
    .filter(s=>expandNames(canonicalRange(s),rows.length).every((v,i)=>v===rows[i][6]));
}
function render(p,rows,mode,kind,opt){
  if(!rows.length||rows.length>16||!rows.every(r=>[1,2,3,5].every(i=>r[i]===rows[0][i]))||rows[0][5]!=="")return;
  const age=dur(rows[0][3],true),ups=rows.map(r=>dur(r[4],false));
  if(age===undefined||ups.some(v=>v===undefined))return;
  const groups=[];
  rows.forEach((r,i)=>{
    const last=groups.at(-1);
    if(last?.up===ups[i])last.ids.push(r[0]);else groups.push({up:ups[i],ids:[r[0]]});
  });
  const fields=["Image","Cmd",opt.age,opt.namesLabel],values=[rows[0][1],rows[0][2],opt.age==="Age"?age+"s":age,opt.names];
  if(values.some(v=>v.includes(opt.sep)||/[\r\n]/.test(v)))return;
  const marker=(p.eol==="CRLF"?"CRLF ":"")+(opt.marker?"Docker ":"");
  const lines=[];
  if(opt.style==="common"&&groups.length===1){
    fields.splice(3,0,"Up(s)");values.splice(3,0,groups[0].up);
    lines.push(marker+fields.join(opt.sep)+opt.suffix,values.join(opt.sep),groups[0].ids.join(opt.idSep));
  }else if(opt.style==="groups"){
    lines.push(marker+fields.join(opt.sep)+opt.suffix,values.join(opt.sep));
    if(opt.status==="direct"||opt.status==="spaced"){
      for(const g of groups)lines.push((opt.status==="spaced"?"Up ":"Up")+g.up+"s:"+g.ids.join(opt.idSep));
    }else{
      lines.push("Up(s)",...groups.map(g=>g.up+":"+g.ids.join(opt.idSep)));
    }
  }else if(opt.style==="pairs"){
    if(values.some(v=>v.includes(";")))return;
    lines.push(marker+fields.map((f,i)=>f+"="+values[i]).join(";")+opt.suffix);
    for(const g of groups)lines.push("Up "+g.up+"s:"+g.ids.join(opt.idSep));
  }else return;
  if(mode==="portable")lines.push("sha256="+digestValue(p.rawHash,kind));
  lines.push(recovery);
  return lines.join("\n")+"\n";
}
function decodeNew(doc,expectedHash){
  const ls=doc.slice(0,-1).split("\n");
  const first=/^(CRLF )?(?:Docker )?(Image.*)$/.exec(ls.shift());assert.ok(first);
  assert.equal(ls.pop(),recovery);
  let rawHash=expectedHash;
  if(ls.at(-1)?.startsWith("sha256=")){
    const actual=fromDigest(ls.pop().slice(7));if(expectedHash)assert.equal(actual,expectedHash);rawHash=actual;
  }
  assert.match(rawHash,/^[A-Za-z0-9_-]{43}$/);
  const suffix=suffixes.find(v=>first[2].endsWith(v));assert.ok(suffix);
  const header=first[2].slice(0,-suffix.length);
  let cols,values;
  if(header.startsWith("Image=")){
    const pairs=header.split(";").map(x=>/^([^=]+)=(.*)$/.exec(x));assert.ok(pairs.every(Boolean));
    cols=pairs.map(x=>x[1]);values=pairs.map(x=>x[2]);
  }else{
    const sep=["|","\t",";"].find(v=>header.includes(v));assert.ok(sep);
    cols=header.split(sep);values=ls.shift().split(sep);
  }
  assert.equal(cols.length,values.length);assert.equal(cols[0],"Image");assert.equal(cols[1],"Cmd");
  assert.ok(["Age","Age(s)"].includes(cols[2]));assert.ok(nameLabels.includes(cols.at(-1)));
  assert.ok(cols.length===4||cols.length===5);
  const age=cols[2]==="Age"?/^(\d+)s$/.exec(values[2])?.[1]:values[2];
  const created=fullSeconds(age,true),rows=[];
  const append=(ids,up)=>{
    assert.match(ids,validIds);const status=fullSeconds(up,false);
    for(const id of ids.split(/[ ,]/)){assert.ok(rows.length<256);rows.push([id,values[0],values[1],created,status,"",""]);}
  };
  if(cols.length===5){
    assert.equal(cols[3],"Up(s)");assert.equal(ls.length,1);append(ls[0],values[3]);
  }else if(ls[0]==="Up(s)"){
    ls.shift();for(const l of ls){const m=/^(\d+):(.*)$/.exec(l);assert.ok(m);append(m[2],m[1]);}
  }else for(const l of ls){
    const m=/^Up ?(\d+)s:(.*)$/.exec(l);assert.ok(m);append(m[2],m[1]);
  }
  const names=expandNames(canonicalRange(values.at(-1)),rows.length);
  rows.forEach((r,i)=>r[6]=names[i]);
  return restore(rows,first[1]?"CRLF":"LF",rawHash);
}
// Equivalent shell redirection syntax, and explicit singular column labels.
// Only these bounded, readable rewrites of a validated V14 document are tested.
const instructions=["hugr-lean recover structural <v","hugr-lean recover structural<v","hugr-lean recover structural< v"];
const statusHeads=["Up(s)","Up(s):","Up s","Up s:","Up seconds:"];
const namesAliases=["Names/IDs","Name/ID"];
function normalize(doc){
  assert.ok(typeof doc==="string"&&doc.endsWith("\n")&&Buffer.byteLength(doc)<=131072);
  const ls=doc.slice(0,-1).split("\n");
  if(!/^(?:CRLF )?(?:Docker )?Image/.test(ls[0]))return doc;
  if(!suffixes.some(v=>ls[0].endsWith(v)))return doc;
  // Rewrite only complete header fields, never payload or IDs.
  ls[0]=ls[0].replace(/(^|[|\t;])Name\/ID(?==|;| \(|$)/,"$1Names/IDs");
  const instruction=ls.at(-1);
  if(instructions.includes(instruction))ls[ls.length-1]=recovery;
  const at=ls.findIndex((line,i)=>i>0&&/^(?:Up\(s\):|Up s:|Up seconds:)\d+:/.test(line));
  if(at>=0){
    const m=/^(?:Up\(s\):|Up s:|Up seconds:)(\d+:.*)$/.exec(ls[at]);
    assert.ok(m);ls.splice(at,1,"Up(s)",m[1]);
  }else{
    const pos=ls.findIndex((v,i)=>i>0&&v==="Up s");
    if(pos>=0)ls[pos]="Up(s)";
  }
  return ls.join("\n")+"\n";
}
function* narrowVariants(doc){
  if(!doc.endsWith("\n"))return;
  const ls=doc.slice(0,-1).split("\n");
  if(!/^(?:CRLF )?(?:Docker )?Image/.test(ls[0])||!suffixes.some(v=>ls[0].endsWith(v)))return;
  if(ls.at(-1)!==recovery)return;
  for(const label of namesAliases)for(const instruction of instructions){
    const base=ls.slice();
    base[0]=base[0].replace(/(^|[|\t;])Names\/IDs(?==|;| \(|$)/,"$1"+label);
    base[base.length-1]=instruction;
    yield base.join("\n")+"\n";
    const i=base.indexOf("Up(s)");
    if(i>=0&&/^\d+:/.test(base[i+1]??"")){
      for(const heading of statusHeads){
        const lines=base.slice();
        if(heading.endsWith(":"))lines.splice(i,2,heading+lines[i+1]);
        else lines[i]=heading;
        yield lines.join("\n")+"\n";
      }
    }
  }
}
function decode(doc,expectedHash){
  assert.ok(typeof doc==="string"&&doc.endsWith("\n")&&Buffer.byteLength(doc)<=131072);
  const canonical=normalize(doc);
  const first=canonical.split("\n",1)[0];
  return /^(?:CRLF )?(?:Docker )?Image/.test(first)&&suffixes.some(v=>first.endsWith(v))?decodeNew(canonical,expectedHash):prior(canonical,expectedHash);
}
function* candidates(p,rows,mode){
  if(!rows.length||rows.length>16||!rows.every(r=>[1,2,3,5].every(i=>r[i]===rows[0][i]))||rows[0][5]!=="")return;
  for(const names of nameVariants(rows))for(const kind of mode==="portable"?["decimal","base64url","hex"]:["base64url"])
    for(const suffix of suffixes)for(const namesLabel of nameLabels)
      for(const age of ["Age","Age(s)"])for(const sep of ["|","\t",";"])
        for(const idSep of [" ",","])for(const marker of [false,true]){
          for(const status of ["direct","spaced","header"])
            yield render(p,rows,mode,kind,{names,suffix,namesLabel,age,sep,idSep,marker,status,style:"groups"});
          yield render(p,rows,mode,kind,{names,suffix,namesLabel,age,sep,idSep,marker,style:"common"});
          if(sep==="|")yield render(p,rows,mode,kind,{names,suffix,namesLabel,age,sep,idSep,marker,style:"pairs"});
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
  const sandbox=mkdtempSync(join(tmpdir(),"lean-v15-"));mkdirSync(join(sandbox,"receipts"),{mode:0o700});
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
          const old=readFileSync(join(d,stem+(mode==="portable"?".v14-portable.txt":".v14-bound.txt")),"utf8");
          assert.equal(decode(old,p.rawHash).raw,raw);
          let best={doc:old,tokens:count(old),format:"v14-or-earlier"},valid=0;
          const offer=(doc,format)=>{
            if(!doc)return;let recovered;try{recovered=decode(doc,mode==="portable"?undefined:p.rawHash)}catch{return}
            if(recovered.raw!==raw)return;valid++;
            const tokens=count(doc);
            if(tokens<best.tokens||(tokens===best.tokens&&doc.length<best.doc.length))best={doc,tokens,format};
          };
          for(const candidate of narrowVariants(old))offer(candidate,"v15-framing");
          // Keep the previous valid candidate; no broad search or new dialect.

          return {...best,oldTokens:count(old),valid};
        }
        const portable=choose("portable"),bound=choose("local"),n=count(raw),budget=Math.floor(n*3/10);
        assert.equal(decode(portable.doc).raw,raw);assert.equal(decode(bound.doc,p.rawHash).raw,raw);
        const altered=portable.doc.replace(/sha256=([A-Za-z0-9_-])/,(_,c)=>"sha256="+(c==="0"?"1":"0"));
        assert.notEqual(altered,portable.doc);assert.throws(()=>decode(altered));assert.throws(()=>decode(portable.doc.slice(0,-1)));
        const id=await store.put(raw);assert.equal(await store.get(id),raw);
        const key=hash(bound.doc),receipt={schema:1,viewHash:key,rawHash:p.rawHash,id},path=join(sandbox,"receipts",key+".json");
        writeFileSync(path,JSON.stringify(receipt),{flag:"wx",mode:0o600});
        let trial=run(bound.doc,join(d,stem+".v15-bound.txt"));assert.ifError(trial.error);assert.equal(trial.status,0,trial.stderr.toString());assert.equal(trial.stderr.length,0);assert.deepEqual(trial.stdout,Buffer.from(raw));
        const orig=table[0][0],badId=(orig[0]==="0"?"1":"0")+orig.slice(1);
        for(const bad of [bound.doc.slice(0,-1),bound.doc.replace(orig,badId)]){
          assert.notEqual(bad,bound.doc);trial=run(bad,join(sandbox,"negative.txt"));assert.ifError(trial.error);assert.notEqual(trial.status,0);assert.equal(trial.stdout.length,0);
        }
        writeFileSync(path,JSON.stringify({...receipt,rawHash:hash("wrong")}));
        trial=run(bound.doc,join(sandbox,"negative.txt"));assert.ifError(trial.error);assert.notEqual(trial.status,0);assert.equal(trial.stdout.length,0);
        writeFileSync(path,JSON.stringify(receipt));writeFileSync(join(d,stem+".v15-portable.txt"),portable.doc);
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
    const receipt={schema:"hugr-lean/docker-v15-qualification/1",floorPct:70,researchOnly:true,
      portablePassed:rows.filter(r=>r.portablePass).length,boundPassed:rows.filter(r=>r.boundPass).length,
      allPortablePass:rows.every(r=>r.portablePass),allBoundPass:rows.every(r=>r.boundPass),rows,providerCalls:0};
    writeFileSync(out,JSON.stringify(receipt,null,2)+"\n");console.log(JSON.stringify(receipt));
  }finally{rmSync(sandbox,{recursive:true,force:true})}
}
}
