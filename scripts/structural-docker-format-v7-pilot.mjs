// Research only. Keep the previous exact decoder as an independent byte oracle.
// V7 uses compact shared-field tables and name-range row labels; full raw
// SHA-256 remains in portable documents, and full IDs remain readable.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync,readdirSync,writeFileSync,mkdtempSync,mkdirSync,rmSync,lstatSync } from "node:fs";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { RawStore } from "../dist/raw/index.js";
import { decodeAny,assignments,getRows,readView,guide,shortGuide,shortDuration,expandDuration,restore,nameRange,expandNames,hash,call,fields,recover } from "./structural-docker-format-v6-pilot.mjs";

const alias={IMAGE:"Image",COMMAND:"Cmd",CREATED:"Created",STATUS:"Status",PORTS:"Ports"};
const unalias=Object.fromEntries(Object.entries(alias).map(([k,v])=>[v,k]));
const others=fields.slice(1,-1);
const decimal=h=>BigInt("0x"+Buffer.from(h,"base64url").toString("hex")).toString().padStart(78,"0");
function digestValue(h,kind){
  if(kind==="decimal")return decimal(h);
  if(kind==="hex")return Buffer.from(h,"base64url").toString("hex");
  return h;
}
function fromDigest(s){
  let hex;
  if(/^\d{78}$/.test(s)){
    hex=BigInt(s).toString(16).padStart(64,"0");assert.equal(hex.length,64);
  }else if(/^[a-f0-9]{64}$/.test(s))hex=s;
  else {assert.match(s,/^[A-Za-z0-9_-]{43}$/);assert.equal(Buffer.from(s,"base64url").toString("base64url"),s);return s;}
  return Buffer.from(hex,"hex").toString("base64url");
}
function head(p,mode,kind,layout){
  return "Docker7"+layout+(p.eol==="CRLF"?" CRLF":"")+(mode==="portable"?" sha256="+digestValue(p.rawHash,kind):" local");
}
function readHead(s,expectedHash){
  const m=/^Docker7([GC])( CRLF)? (?:sha256=([A-Za-z0-9_-]+)|(local))$/.exec(s);assert.ok(m);
  const rawHash=m[3]?fromDigest(m[3]):expectedHash;
  assert.match(rawHash,/^[A-Za-z0-9_-]{43}$/);if(expectedHash)assert.equal(rawHash,expectedHash);
  return {layout:m[1],eol:m[2]?"CRLF":"LF",rawHash};
}
function display(f,v,short){
  assert.ok(typeof v==="string");
  return short&&(f==="CREATED"||f==="STATUS")?shortDuration(v):v;
}
function undisplay(f,v){
  return f==="CREATED"||f==="STATUS"?expandDuration(v):v;
}
function groupDoc(p,rows,mode,kind,short,commonStyle,idSep){
  const names=nameRange(rows);if(!names)return;
  const shared=others.filter(f=>rows.every(r=>r[fields.indexOf(f)]===rows[0][fields.indexOf(f)]));
  const varied=others.filter(f=>!shared.includes(f));
  if(rows.some(r=>r.slice(1,6).some(v=>/[|;\r\n]/.test(v))))return;
  const commonLabels=[...shared.map(f=>alias[f]),"Names (ID order)"];
  const commonValues=[...shared.map(f=>display(f,rows[0][fields.indexOf(f)],short)),names];
  if(commonValues.some(x=>/[|;\r\n]/.test(x)))return;
  const statusSeconds=varied.includes("STATUS")&&rows.every(r=>/^Up \d+ seconds?$/.test(r[4]));
  const headings=varied.map(f=>f==="STATUS"&&statusSeconds?"Status Up(s)":alias[f]);
  const groups=[];
  for(const row of rows){
    const vals=varied.map(f=>f==="STATUS"&&statusSeconds?row[4].match(/\d+/)[0]:display(f,row[fields.indexOf(f)],short));
    const key=JSON.stringify(vals),last=groups.at(-1);
    if(last&&last.key===key)last.ids.push(row[0]);
    else groups.push({key,vals,ids:[row[0]]});
  }
  const common=commonStyle==="table"?[commonLabels.join("|"),commonValues.join("|")]:
    [commonLabels.map((f,i)=>f+"="+commonValues[i]).join(";")];
  return [head(p,mode,kind,"G"),...common,[...headings,"IDs"].join("|"),
    ...groups.map(g=>[...g.vals,g.ids.join(idSep)].join("|")),call].join("\n")+"\n";
}
function readGroups(ls,h){
  let labels,values;
  if(ls[0].includes("|")&&!ls[0].includes("=")){
    labels=ls.shift().split("|");values=ls.shift().split("|");assert.equal(labels.length,values.length);
  }else{
    const parts=ls.shift().split(";").map(x=>/^([^=]+)=(.*)$/.exec(x));assert.ok(parts.every(Boolean));
    labels=parts.map(x=>x[1]);values=parts.map(x=>x[2]);
  }
  assert.equal(labels.pop(),"Names (ID order)");const names=values.pop(),shared={};
  labels.forEach((l,i)=>{const f=unalias[l];assert.ok(f&&shared[f]===undefined);shared[f]=undisplay(f,values[i]);});
  const columns=ls.shift().split("|");assert.equal(columns.pop(),"IDs");
  const varied=columns.map(l=>l==="Status Up(s)"?"STATUS":unalias[l]);assert.ok(varied.every(Boolean));
  assert.equal(new Set([...Object.keys(shared),...varied]).size,others.length);
  assert.equal(Object.keys(shared).length+varied.length,others.length);
  const rows=[];
  for(const line of ls){
    const cells=line.split("|");assert.equal(cells.length,varied.length+1);
    const ids=cells.pop();assert.match(ids,/^[a-f0-9]{12}(?:[ ,][a-f0-9]{12})*$/);
    const values={...shared};
    varied.forEach((f,i)=>{
      const v=cells[i];
      if(columns[i]==="Status Up(s)"){assert.match(v,/^(0|[1-9]\d*)$/);values[f]="Up "+v+(v==="1"?" second":" seconds");}
      else values[f]=undisplay(f,v);
    });
    for(const id of ids.split(/[ ,]/))rows.push([id,...others.map(f=>values[f]),""]);
  }
  const expanded=expandNames(names,rows.length);rows.forEach((r,i)=>r[6]=expanded[i]);
  return restore(rows,h.eol,h.rawHash);
}
function columnDoc(p,rows,mode,kind,short,sep){
  const names=nameRange(rows);if(!names)return;
  const range=/\[(\d+)\.\.(\d+)\]$/.exec(names);
  if(!range||Number(range[1])!==rows.length-1||Number(range[2])!==0)return;
  const a=p.a.filter(l=>!l.startsWith("NAMES"));
  const lines=a.map(l=>{
    const m=/^(IMAGE|COMMAND|CREATED|STATUS|PORTS)(@[^=]+)?=(.*)$/.exec(l);assert.ok(m);
    if(/[;\r\n]/.test(m[3]))return;
    return alias[m[1]]+(m[2]??"")+"="+display(m[1],m[3],short);
  });
  if(lines.some(x=>x===undefined))return;
  const g=shortGuide(a);
  return [head(p,mode,kind,"C"),"Names (r, ID order)="+names,...(g?[g]:[]),
    lines.join(sep),"IDs="+p.ids,call].join("\n")+"\n";
}
function readColumns(ls,h){
  const names=/^Names \(r, ID order\)=(.*)$/.exec(ls.shift());assert.ok(names);
  const ids=/^IDs=([a-f0-9]{12}(?: [a-f0-9]{12})*)$/.exec(ls.pop());assert.ok(ids);
  const n=ids[1].split(" ").length;assert.ok(n>0&&n<=256);
  const range=/\[(\d+)\.\.(\d+)\]$/.exec(names[1]);assert.ok(range&&Number(range[1])===n-1&&Number(range[2])===0);
  const g=ls[0]&&!/^(Image|Cmd|Created|Status|Ports)(?:@[^=]+)?=/.test(ls[0])?ls.shift():"";
  const a=ls.flatMap(x=>x.split(/; ?/)).map(l=>{
    const m=/^(Image|Cmd|Created|Status|Ports)(@[^=]+)?=(.*)$/.exec(l);assert.ok(m);
    const f=unalias[m[1]];return f+(m[2]??"")+"="+undisplay(f,m[3]);
  });
  assert.equal(shortGuide(a),g);
  const expanded=expandNames(names[1],n);
  expanded.forEach((v,i)=>a.push("NAMES@"+(n-1-i)+"="+v));
  const g4=guide(a);
  return readView(["Docker4 "+h.eol+" r="+(n-1)+"..0 sha256="+h.rawHash,recover,...(g4?[g4]:[]),...a,"ID="+ids[1]].join("\n")+"\n");
}
function decode(doc,expectedHash){
  if(!doc.startsWith("Docker7"))return decodeAny(doc,expectedHash);
  assert.ok(doc.endsWith("\n")&&Buffer.byteLength(doc)<=131072);
  const ls=doc.slice(0,-1).split("\n"),h=readHead(ls.shift(),expectedHash);
  assert.equal(ls.pop(),call);
  return h.layout==="G"?readGroups(ls,h):readColumns(ls,h);
}
export { decode, getRows, assignments, readView, restore, nameRange, expandNames, hash, call, fields, fromDigest, digestValue };
if(process.argv[1] && fileURLToPath(import.meta.url)===resolve(process.argv[1])){
const [root,out,dir]=process.argv.slice(2);
if(root==="--recover"){
  const doc=readFileSync(dir,"utf8"),key=hash(doc),file=join(out,"receipts",key+".json"),st=lstatSync(file);
  assert.ok(st.isFile()&&!st.isSymbolicLink()&&st.size<1024&&(st.mode&0o777)===0o600);
  const r=JSON.parse(readFileSync(file,"utf8"));assert.equal(r.schema,1);assert.equal(r.viewHash,key);
  assert.match(r.rawHash,/^[A-Za-z0-9_-]{43}$/);assert.match(r.id,/^[a-f0-9]{32}$/);
  const raw=await new RawStore({directory:join(out,"raw"),maxBytes:8*1024*1024}).get(r.id);
  assert.equal(typeof raw,"string");assert.equal(hash(raw),r.rawHash);assert.equal(decode(doc,r.rawHash).raw,raw);process.stdout.write(raw);
}else{
  assert.ok(root&&out);
  const enc=createRequire(import.meta.url)("../dist/cli/structural-tokenizer-assets/tokenizer.cjs").open(),count=s=>enc.encode(s,[],[]).length;
  const sandbox=mkdtempSync(join(tmpdir(),"lean-v7-"));mkdirSync(join(sandbox,"receipts"),{mode:0o700});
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
          const old=readFileSync(join(d,stem+(mode==="portable"?".v6-portable.txt":".v6-bound.txt")),"utf8");
          assert.equal(decode(old,p.rawHash).raw,raw);
          let best={doc:old,tokens:count(old),format:"v6-or-earlier"},valid=0;
          const offer=(doc,format)=>{
            if(!doc)return;let recovered;
            try{recovered=decode(doc,mode==="portable"?undefined:p.rawHash)}catch{return}
            if(recovered.raw!==raw)return;valid++;
            const tokens=count(doc);
            if(tokens<best.tokens||(tokens===best.tokens&&doc.length<best.doc.length))best={doc,tokens,format};
          };
          for(const kind of mode==="portable"?["base64url","hex","decimal"]:["base64url"])for(const short of [false,true]){
            for(const style of ["table","assignments"])for(const idSep of [" ",","])
              offer(groupDoc(p,table,mode,kind,short,style,idSep),"v7-groups-"+kind);
            for(const sep of ["\n",";","; "])offer(columnDoc(p,table,mode,kind,short,sep),"v7-columns-"+kind);
          }
          return {...best,oldTokens:count(old),valid};
        }
        const portable=choose("portable"),bound=choose("local"),n=count(raw);
        assert.equal(decode(portable.doc).raw,raw);assert.equal(decode(bound.doc,p.rawHash).raw,raw);
        const altered=portable.doc.replace(/sha256=([A-Za-z0-9_-])/,(_,c)=>"sha256="+(c==="0"?"1":"0"));
        assert.notEqual(altered,portable.doc);assert.throws(()=>decode(altered));assert.throws(()=>decode(portable.doc.slice(0,-1)));
        const id=await store.put(raw);assert.equal(await store.get(id),raw);
        const key=hash(bound.doc),receipt={schema:1,viewHash:key,rawHash:p.rawHash,id},path=join(sandbox,"receipts",key+".json");
        writeFileSync(path,JSON.stringify(receipt),{flag:"wx",mode:0o600});
        let trial=run(bound.doc,join(d,stem+".v7-bound.txt"));
        assert.ifError(trial.error);assert.equal(trial.status,0,trial.stderr.toString());assert.equal(trial.stderr.length,0);assert.deepEqual(trial.stdout,Buffer.from(raw));
        const originalId=table[0][0],badId=(originalId[0]==="0"?"1":"0")+originalId.slice(1);
        for(const bad of [bound.doc.slice(0,-1),bound.doc.replace(originalId,badId)]){
          assert.notEqual(bad,bound.doc);trial=run(bad,join(sandbox,"negative.txt"));assert.ifError(trial.error);assert.notEqual(trial.status,0);assert.equal(trial.stdout.length,0);
        }
        writeFileSync(path,JSON.stringify({...receipt,rawHash:hash("wrong")}));
        trial=run(bound.doc,join(sandbox,"negative.txt"));assert.ifError(trial.error);assert.notEqual(trial.status,0);assert.equal(trial.stdout.length,0);
        writeFileSync(path,JSON.stringify(receipt));writeFileSync(join(d,stem+".v7-portable.txt"),portable.doc);
        const pass=x=>x.tokens*10<=n*3&&Buffer.byteLength(x.doc)<Buffer.byteLength(raw);
        rows.push({label,name,nativeTokens:n,previousPortable:portable.oldTokens,previousBound:bound.oldTokens,
          portableTokens:portable.tokens,portablePct:100*(1-portable.tokens/n),portablePass:pass(portable),portableFormat:portable.format,
          boundTokens:bound.tokens,boundPct:100*(1-bound.tokens/n),boundPass:pass(bound),boundFormat:bound.format,
          validPortableCandidates:portable.valid,validBoundCandidates:bound.valid,
          digestTokenCosts:{base64url:count(p.rawHash),hex:count(digestValue(p.rawHash,"hex")),decimal:count(decimal(p.rawHash))},
          exactInverse:true,boundReadback:true,negativeControls:true,rawHash:p.rawHash});
      }
    }
    assert.equal(rows.length,19);
    const receipt={schema:"hugr-lean/docker-v7-qualification/1",floorPct:70,researchOnly:true,
      portablePassed:rows.filter(r=>r.portablePass).length,boundPassed:rows.filter(r=>r.boundPass).length,
      allPortablePass:rows.every(r=>r.portablePass),allBoundPass:rows.every(r=>r.boundPass),rows,providerCalls:0};
    writeFileSync(out,JSON.stringify(receipt,null,2)+"\n");console.log(JSON.stringify(receipt));
  }finally{rmSync(sandbox,{recursive:true,force:true})}
}
}
