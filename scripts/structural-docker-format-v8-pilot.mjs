// Research only: exact Docker rows, explicit shared columns and status runs.
// No runtime registration; compare portable and temporary local bound contracts.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync,readdirSync,writeFileSync,mkdtempSync,mkdirSync,rmSync,lstatSync } from "node:fs";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { RawStore } from "../dist/raw/index.js";
import { decode as previous,getRows,assignments,readView,restore,nameRange,expandNames,hash,call,fromDigest,digestValue } from "./structural-docker-format-v7-pilot.mjs";
import { guide,shortGuide,shortDuration,expandDuration,recover } from "./structural-docker-format-v6-pilot.mjs";

const labels=["Image","Cmd","Created","Status","Ports"];
const keys=["IMAGE","COMMAND","CREATED","STATUS","PORTS","NAMES"];
const slot=Object.fromEntries(labels.map((v,i)=>[v,i+1]));
const upper=Object.fromEntries(labels.map((v,i)=>[v,keys[i]]));
const lower=Object.fromEntries(labels.map((v,i)=>[keys[i],v]));
const lineSafe=s=>!/[|;\r\n]/.test(s);
const digestLine=(p,kind,mode)=>mode==="portable"?["sha256="+digestValue(p.rawHash,kind)]:[];
function popFooter(ls,expectedHash){
  assert.equal(ls.pop(),call);
  const last=ls.at(-1);let rawHash=expectedHash;
  if(last?.startsWith("sha256=")){
    rawHash=fromDigest(ls.pop().slice(7));if(expectedHash)assert.equal(rawHash,expectedHash);
  }
  assert.match(rawHash,/^[A-Za-z0-9_-]{43}$/);return rawHash;
}
function shorten(f,v,short){
  if(short&&(f==="Created"||f==="Status"))return shortDuration(v);
  return v;
}
function expand(f,v){return f==="Created"||f==="Status"?expandDuration(v):v;}
function parseSpec(s){
  if(s==="Created(s ago)")return {f:"Created",kind:"age"};
  if(s==="Up(s)")return {f:"Status",kind:"up"};
  assert.ok(slot[s]);return {f:s,kind:"literal"};
}
function encodeValue(spec,v,short){
  if(spec.kind==="age"){const m=/^(\d+) seconds? ago$/.exec(v);assert.ok(m);return m[1];}
  if(spec.kind==="up"){const m=/^Up (\d+) seconds?$/.exec(v);assert.ok(m);return m[1];}
  return shorten(spec.f,v,short);
}
function decodeValue(spec,v){
  if(spec.kind==="literal")return expand(spec.f,v);
  assert.match(v,/^(0|[1-9]\d*)$/);
  const unit=v==="1"?" second":" seconds";
  return spec.kind==="age"?v+unit+" ago":"Up "+v+unit;
}
function specFor(f,rows,units){
  if(units&&f==="Created"&&rows.every(r=>/^\d+ seconds? ago$/.test(r[3])))return "Created(s ago)";
  if(units&&f==="Status"&&rows.every(r=>/^Up \d+ seconds?$/.test(r[4])))return "Up(s)";
  return f;
}
// Compact shared header, varying fields grouped by adjacent equal tuples.
// The header makes each field and association explicit. No data is dropped.
function groupsDoc(p,rows,mode,kind,short,units,style,sep){
  const names=nameRange(rows);if(!names||!lineSafe(names))return;
  if(rows.some(r=>r.slice(1,6).some(v=>!lineSafe(v))))return;
  const shared=labels.filter(f=>rows.every(r=>r[slot[f]]===rows[0][slot[f]]));
  const varied=labels.filter(f=>!shared.includes(f));
  const sharedSpec=shared.map(f=>specFor(f,rows,units)),varSpec=varied.map(f=>specFor(f,rows,units));
  const data=sharedSpec.map(s=>{const f=parseSpec(s);return encodeValue(f,rows[0][slot[f.f]],short)});
  const groups=[];
  for(const row of rows){
    const vals=varSpec.map(s=>{const f=parseSpec(s);return encodeValue(f,row[slot[f.f]],short)});
    const key=JSON.stringify(vals),last=groups.at(-1);
    if(last&&last.key===key)last.ids.push(row[0]);else groups.push({key,vals,ids:[row[0]]});
  }
  const header="Docker8G"+(p.eol==="CRLF"?" CRLF":"");
  const commonFields=[...sharedSpec,"Names"],commonValues=[...data,names];
  const common=style==="table"?[header+" "+commonFields.join("|"),commonValues.join("|")]:
    [header+" "+commonFields.map((f,i)=>f+"="+commonValues[i]).join(";")];
  return [...common,[...varSpec,"IDs (name order)"].join("|"),...groups.map(g=>[...g.vals,g.ids.join(sep)].join("|")),
    ...digestLine(p,kind,mode),call].join("\n")+"\n";
}
function readGroups(ls,first,rawHash){
  let labels,values;
  if(first.includes("=")){
    const parts=first.split(";").map(x=>/^([^=]+)=(.*)$/.exec(x));assert.ok(parts.every(Boolean));
    labels=parts.map(x=>x[1]);values=parts.map(x=>x[2]);
  }else{labels=first.split("|");values=ls.shift().split("|");assert.equal(labels.length,values.length);}
  assert.equal(labels.pop(),"Names");const names=values.pop(),shared={};
  labels.forEach((s,i)=>{const spec=parseSpec(s);assert.equal(shared[spec.f],undefined);shared[spec.f]=decodeValue(spec,values[i]);});
  const varying=ls.shift().split("|");assert.equal(varying.pop(),"IDs (name order)");
  const specs=varying.map(parseSpec);
  const all=[...Object.keys(shared),...specs.map(s=>s.f)];
  assert.equal(all.length,5);assert.equal(new Set(all).size,5);
  const rows=[];
  for(const line of ls){
    const cells=line.split("|");assert.equal(cells.length,specs.length+1);
    const ids=cells.pop();assert.match(ids,/^[a-f0-9]{12}(?:[ ,][a-f0-9]{12})*$/);
    const v={...shared};specs.forEach((s,i)=>v[s.f]=decodeValue(s,cells[i]));
    for(const id of ids.split(/[ ,]/)){assert.ok(rows.length<256);rows.push([id,...Object.keys(slot).map(f=>v[f]),""]);}
  }
  const full=expandNames(names,rows.length);rows.forEach((r,i)=>r[6]=full[i]);return rows;
}
// Fold repeated column labels and numeric age units into a single header.
function columnsDoc(p,rows,mode,kind,short,units,sep){
  const names=nameRange(rows),range=names&&/\[(\d+)\.\.(\d+)\]$/.exec(names);
  if(!range||Number(range[1])!==rows.length-1||Number(range[2])!==0)return;
  const map=new Map();
  const a=p.a.filter(l=>!l.startsWith("NAMES"));
  for(const line of a){
    const m=/^(IMAGE|COMMAND|CREATED|STATUS|PORTS)(@[^=]+)?=(.*)$/.exec(line);assert.ok(m);
    if(!lineSafe(m[3]))return;
    const f=lower[m[1]],spec=specFor(f,rows,units),kind=parseSpec(spec).kind;
    let value=m[3];
    if(kind==="age"){const n=/^(\d+|\[[0-9x,]+\]) seconds? ago$/.exec(value);if(!n)return;value=n[1];}
    else if(kind==="up"){const n=/^Up (\d+|\[[0-9x,]+\]) seconds?$/.exec(value);if(!n)return;value=n[1];}
    else value=shorten(f,value,short);
    if(!map.has(spec))map.set(spec,[]);
    map.get(spec).push((m[2]??"")+"="+value);
  }
  const body=[...map].map(([f,parts])=>f+parts.join("|"));
  const g=shortGuide(a);
  return ["Docker8C"+(p.eol==="CRLF"?" CRLF":"")+" Names(r)="+names,...(g?[g]:[]),body.join(sep),
    "IDs (name order)="+p.ids,...digestLine(p,kind,mode),call].join("\n")+"\n";
}
function readColumns(ls,first,eol,rawHash){
  const names=/^Names\(r\)=(.*)$/.exec(first);assert.ok(names);
  const idLine=/^IDs \(name order\)=([a-f0-9]{12}(?: [a-f0-9]{12})*)$/.exec(ls.pop());assert.ok(idLine);
  const n=idLine[1].split(" ").length;assert.ok(n>0&&n<=256);
  const range=/\[(\d+)\.\.(\d+)\]$/.exec(names[1]);assert.ok(range&&Number(range[1])===n-1&&Number(range[2])===0);
  let g="";if(ls[0]&&!/^(Image|Cmd|Created|Status|Ports|Up\(s\))/.test(ls[0]))g=ls.shift();
  const a=[];
  for(const line of ls.flatMap(x=>x.split(/; ?/))){
    const m=/^(Created\(s ago\)|Up\(s\)|Image|Cmd|Created|Status|Ports)(.*)$/.exec(line);assert.ok(m);
    const spec=parseSpec(m[1]),f=upper[spec.f];
    for(const segment of m[2].split("|")){
      const part=/^(@[0-9.,]+)?=(.*)$/.exec(segment);assert.ok(part);
      let value=part[2];
      if(spec.kind==="literal")value=expand(spec.f,value);
      else{
        assert.match(value,/^(?:\d+|\[[0-9x,]+\])$/);
        const unit=value==="1"?" second":" seconds";
        value=spec.kind==="age"?value+unit+" ago":"Up "+value+unit;
      }
      a.push(f+(part[1]??"")+"="+value);
    }
  }
  assert.equal(shortGuide(a),g);
  expandNames(names[1],n).forEach((v,i)=>a.push("NAMES@"+(n-1-i)+"="+v));
  const g4=guide(a);
  return readView(["Docker4 "+eol+" r="+(n-1)+"..0 sha256="+rawHash,recover,...(g4?[g4]:[]),...a,"ID="+idLine[1]].join("\n")+"\n");
}
function decode(doc,expectedHash){
  if(!doc.startsWith("Docker8"))return previous(doc,expectedHash);
  assert.ok(doc.endsWith("\n")&&Buffer.byteLength(doc)<=131072);
  const ls=doc.slice(0,-1).split("\n"),h=/^Docker8([GC])( CRLF)? (.*)$/.exec(ls.shift());assert.ok(h);
  const rawHash=popFooter(ls,expectedHash),eol=h[2]?"CRLF":"LF";
  return h[1]==="G"?restore(readGroups(ls,h[3],rawHash),eol,rawHash):readColumns(ls,h[3],eol,rawHash);
}
export { decode, groupsDoc, columnsDoc };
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
  const sandbox=mkdtempSync(join(tmpdir(),"lean-v8-"));mkdirSync(join(sandbox,"receipts"),{mode:0o700});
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
          const old=readFileSync(join(d,stem+(mode==="portable"?".v7-portable.txt":".v7-bound.txt")),"utf8");
          assert.equal(decode(old,p.rawHash).raw,raw);
          let best={doc:old,tokens:count(old),format:"v7-or-earlier"},valid=0;
          const offer=(doc,format)=>{
            if(!doc)return;let recovered;try{recovered=decode(doc,mode==="portable"?undefined:p.rawHash)}catch{return}
            if(recovered.raw!==raw)return;valid++;
            const tokens=count(doc);
            if(tokens<best.tokens||(tokens===best.tokens&&doc.length<best.doc.length))best={doc,tokens,format};
          };
          for(const kind of mode==="portable"?["base64url","hex","decimal"]:["base64url"])for(const short of [false,true])for(const units of [false,true]){
            for(const style of ["table","assignments"])for(const sep of [" ",","])
              offer(groupsDoc(p,table,mode,kind,short,units,style,sep),"v8-groups-"+kind);
            for(const sep of ["\n",";","; "])offer(columnsDoc(p,table,mode,kind,short,units,sep),"v8-columns-"+kind);
          }
          assert.ok(valid>0,"no valid V8 candidate");return {...best,oldTokens:count(old),valid};
        }
        const portable=choose("portable"),bound=choose("local"),n=count(raw),budget=Math.floor(n*3/10);
        assert.equal(decode(portable.doc).raw,raw);assert.equal(decode(bound.doc,p.rawHash).raw,raw);
        const altered=portable.doc.replace(/sha256=([A-Za-z0-9_-])/,(_,c)=>"sha256="+(c==="0"?"1":"0"));
        assert.notEqual(altered,portable.doc);assert.throws(()=>decode(altered));assert.throws(()=>decode(portable.doc.slice(0,-1)));
        const id=await store.put(raw);assert.equal(await store.get(id),raw);
        const key=hash(bound.doc),receipt={schema:1,viewHash:key,rawHash:p.rawHash,id},path=join(sandbox,"receipts",key+".json");
        writeFileSync(path,JSON.stringify(receipt),{flag:"wx",mode:0o600});
        let trial=run(bound.doc,join(d,stem+".v8-bound.txt"));assert.ifError(trial.error);assert.equal(trial.status,0,trial.stderr.toString());assert.equal(trial.stderr.length,0);assert.deepEqual(trial.stdout,Buffer.from(raw));
        const orig=table[0][0],badId=(orig[0]==="0"?"1":"0")+orig.slice(1);
        for(const bad of [bound.doc.slice(0,-1),bound.doc.replace(orig,badId)]){
          assert.notEqual(bad,bound.doc);trial=run(bad,join(sandbox,"negative.txt"));assert.ifError(trial.error);assert.notEqual(trial.status,0);assert.equal(trial.stdout.length,0);
        }
        writeFileSync(path,JSON.stringify({...receipt,rawHash:hash("wrong")}));
        trial=run(bound.doc,join(sandbox,"negative.txt"));assert.ifError(trial.error);assert.notEqual(trial.status,0);assert.equal(trial.stdout.length,0);
        writeFileSync(path,JSON.stringify(receipt));writeFileSync(join(d,stem+".v8-portable.txt"),portable.doc);
        const pass=x=>x.tokens*10<=n*3&&Buffer.byteLength(x.doc)<Buffer.byteLength(raw);
        rows.push({label,name,nativeTokens:n,budget,previousPortable:portable.oldTokens,previousBound:bound.oldTokens,
          portableTokens:portable.tokens,portablePct:100*(1-portable.tokens/n),portablePass:pass(portable),portableFormat:portable.format,
          boundTokens:bound.tokens,boundPct:100*(1-bound.tokens/n),boundPass:pass(bound),boundFormat:bound.format,
          portableGap:Math.max(0,portable.tokens-budget),localGap:Math.max(0,bound.tokens-budget),
          validPortableCandidates:portable.valid,validBoundCandidates:bound.valid,
          componentDiagnostics:{idTokens:count(p.ids),nameTokens:count(nameRange(table)??""),decimalDigestTokens:count(digestValue(p.rawHash,"decimal")),recoveryTokens:count(call)},
          exactInverse:true,boundReadback:true,negativeControls:true,rawHash:p.rawHash});
      }
    }
    assert.equal(rows.length,19);
    const receipt={schema:"hugr-lean/docker-v8-qualification/1",floorPct:70,researchOnly:true,
      portablePassed:rows.filter(r=>r.portablePass).length,boundPassed:rows.filter(r=>r.boundPass).length,
      allPortablePass:rows.every(r=>r.portablePass),allBoundPass:rows.every(r=>r.boundPass),rows,providerCalls:0};
    writeFileSync(out,JSON.stringify(receipt,null,2)+"\n");console.log(JSON.stringify(receipt));
  }finally{rmSync(sandbox,{recursive:true,force:true})}
}
}
