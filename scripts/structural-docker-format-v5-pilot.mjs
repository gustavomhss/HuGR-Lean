// Research-only, V4 reader retained as independent exact inverse.
// Compact V5 framing; local mode binds exact visible bytes to a private full
// SHA-256 receipt and existing RawStore. No runtime registration or new CLI.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import { readFileSync, readdirSync, writeFileSync, mkdtempSync, mkdirSync, rmSync, lstatSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { decodeStructuralDocker } from "../dist/profiles/structural/docker-decode.js";
import { RawStore } from "../dist/raw/index.js";
const hash=s=>createHash("sha256").update(s).digest("base64url");
const fields=["ID","IMAGE","COMMAND","CREATED","STATUS","PORTS","NAMES"];
const oldGuide="ID=CONTAINER ID; i=row index from 0; {sN}=Data column N; {a*i+b%M:W}=affine, then optional modulo, then zero-pad; @start/step or @list selects rows.";
const recover="Recover: hugr-lean recover structural < view.txt";
const safe=s=>/^[\x20-\x7e]*$/.test(s)&&!/[{}\[\]]/.test(s);
const labels={IMAGE:"Image",COMMAND:"Cmd",CREATED:"Created",STATUS:"Status",PORTS:"Ports",NAMES:"Names"};
const inv=Object.fromEntries(Object.entries(labels).map(([k,v])=>[v,k]));
function guide(lines){
  const t=lines.join("\n"),notes=[];
  if(/@[0-9]/.test(t))notes.push("@r");
  if(t.includes(".."))notes.push("ranges inclusive");
  if(/\{r%/.test(t))notes.push("% modulo");
  if(/\{r(?:%\d+)?:\d+\}/.test(t))notes.push(":W zero-pad");
  if(/\[[^\]]*x\d+/.test(t))notes.push("xN repeats");
  if(/\[[^\]]*,/.test(t))notes.push("lists in row order");
  return notes.length?notes.join("; ")+".":"";
}
function readView(doc){
  assert.ok(doc.endsWith("\n")&&Buffer.byteLength(doc)<=131072);
  const ls=doc.slice(0,-1).split("\n"),head=/^Docker4 (LF|CRLF) r=(\d+)\.\.0 (sha256=([A-Za-z0-9_-]{43})|local)$/.exec(ls.shift());
  assert.ok(head);const n=Number(head[2])+1;assert.ok(n>0&&n<=256);
  const local=head[3]==="local";const recoverLine=ls.shift();
  if(local)assert.match(recoverLine,/^hugr-lean recall [a-f0-9]{32}$/);
  else assert.equal(recoverLine,recover);
  const ids=/^ID=([0-9a-f]{12}(?: [0-9a-f]{12})*)$/.exec(ls.pop());
  assert.ok(ids);const idValues=ids[1].split(" ");assert.equal(idValues.length,n);
  const g=ls[0]&&!/^(IMAGE|COMMAND|CREATED|STATUS|PORTS|NAMES)(?:@[^=]+)?=/.test(ls[0])?ls.shift():"";
  assert.equal(g,guide(ls));
  const matrix=idValues.map(id=>[id,...Array(6).fill(undefined)]);
  for(const l of ls){
    const m=/^(IMAGE|COMMAND|CREATED|STATUS|PORTS|NAMES)(?:@([0-9.,]+))?=(.*)$/.exec(l);
    assert.ok(m);const col=fields.indexOf(m[1]),r=[];
    if(!m[2])for(let i=n-1;i>=0;i--)r.push(i);
    else for(const part of m[2].split(",")){
      const p=/^(\d+)(?:\.\.(\d+))?$/.exec(part);assert.ok(p);
      const a=Number(p[1]),b=Number(p[2]??p[1]);assert.ok(a<n&&a>=b&&b>=0);
      for(let k=a;k>=b;k--)r.push(k);
    }
    assert.ok(r.length&&r.every((x,i)=>i===0||x<r[i-1]));
    const t=m[3];let values;
    if(safe(t))values=r.map(()=>t);
    else {
      const f=/^([^\[\]{}]*)\{r(?:%([1-9]\d*))?(?::([1-9]\d*))?\}([^\[\]{}]*)$/.exec(t);
      const a=/^([^\[\]{}]*)\[([^\[\]{}]+)\]([^\[\]{}]*)$/.exec(t);
      if(f){
        const mod=Number(f[2]??0),width=Number(f[3]??0);assert.ok(mod<=64&&width<=9);
        values=r.map(i=>f[1]+String(mod?i%mod:i).padStart(width,"0")+f[4]);
      }else{
        assert.ok(a);let numbers=[];
        const range=/^(\d{1,9})\.\.(\d{1,9})$/.exec(a[2]);
        if(range){
          const x=Number(range[1]),y=Number(range[2]),d=y>=x?1:-1;
          assert.equal(Math.abs(y-x)+1,r.length);
          const pad=[range[1],range[2]].some(v=>v.length>1&&v.startsWith("0"))?range[1].length:0;
          numbers=Array.from({length:r.length},(_,i)=>String(x+i*d).padStart(pad,"0"));
          assert.equal(numbers[0],range[1]);assert.equal(numbers.at(-1),range[2]);
        }else for(const run of a[2].split(",")){
          const match=/^(\d{1,9})(?:x([1-9]\d*))?$/.exec(run);assert.ok(match);
          const copies=Number(match[2]??1);assert.ok(copies<=n-numbers.length);
          for(let i=0;i<copies;i++)numbers.push(match[1]);
        }
        assert.equal(numbers.length,r.length);
        values=numbers.map(s=>a[1]+s+a[3]);
      }
    }
    for(let i=0;i<r.length;i++){const row=matrix[n-1-r[i]];assert.equal(row[col],undefined);row[col]=values[i];}
  }
  assert.ok(matrix.every(row=>row.length===7&&row.every(v=>typeof v==="string"&&safe(v))));
  const old=["Docker "+n+" rows "+head[1],oldGuide,...fields.map((f,i)=>f+"={s"+(i+1)+"}"),
    "Data\t"+fields.map((_,i)=>"s"+(i+1)).join("\t"),...matrix.map(row=>row.join("\t"))].join("\n")+"\n";
  const decoded=decodeStructuralDocker(old);
  if(!local)assert.equal(hash(decoded.raw),head[4]);
  return {...decoded,id:local?recoverLine.slice("hugr-lean recall ".length):null};
}

const call="hugr-lean recover structural < view.txt";
function shortGuide(a){
  const t=a.join("\n"), notes=[];
  if(/@[0-9]/.test(t))notes.push("@r selects");
  if(t.includes(".."))notes.push(".. inclusive");
  if(/\{r%/.test(t))notes.push("% modulo");
  if(/\{r(?:%\d+)?:\d+\}/.test(t))notes.push(":W zero-pad");
  if(/\[[^\]]*x\d+/.test(t))notes.push("xN repeats");
  if(/\[[^\]]*,/.test(t))notes.push("lists in row order");
  return notes.join("; ");
}
function shortDuration(v){
  // Only exact recognized grammar; no arbitrary time arithmetic.
  return v.replace(/(\d+|\[[0-9x,]+\]) seconds(?= ago$|$)/g,"$1s")
    .replace(/\b1 second(?= ago$|$)/g,"1s");
}
function expandDuration(v){
  return v.replace(/(\d+|\[[0-9x,]+\])s(?= ago$|$)/g,(_,n)=>n+(n==="1"?" second":" seconds"));
}
function assignments(doc){
  const l=doc.slice(0,-1).split("\n"), h=/^Docker4 (LF|CRLF) r=(\d+)\.\.0 sha256=([A-Za-z0-9_-]{43})$/.exec(l.shift());
  assert.ok(h); assert.equal(l.shift(),recover);
  const ids=l.pop(); assert.match(ids,/^ID=[a-f0-9]{12}(?: [a-f0-9]{12})*$/);
  if(l.length&&!/^(IMAGE|COMMAND|CREATED|STATUS|PORTS|NAMES)(?:@[^=]+)?=/.test(l[0]))assert.equal(l.shift(),guide(l));
  return {eol:h[1],n:Number(h[2])+1,rawHash:h[3],a:l,ids:ids.slice(3)};
}
function render(p,mode,packed,abbrev){
  const a=p.a.map(line=>{
    const m=/^(IMAGE|COMMAND|CREATED|STATUS|PORTS|NAMES)(@[^=]+)?=(.*)$/.exec(line);assert.ok(m);
    let value=m[3];if(abbrev&&(m[1]==="CREATED"||m[1]==="STATUS"))value=shortDuration(value);
    if(m[1]==="PORTS"&&value==="")value="(none)";
    return labels[m[1]]+(m[2]??"")+"="+value;
  });
  const g=shortGuide(p.a),r=/@[0-9]|\{r/.test(p.a.join("\n"))?" r="+(p.n-1)+"..0":"";
  // Packed variant uses a single plain-language separator, only when unambiguous.
  if(packed&&a.some(x=>x.includes("; ")))return null;
  return ["Docker5 "+p.eol+(mode==="portable"?" sha256="+p.rawHash:" local")+r+(abbrev?" (s=seconds)":""),
    call,...(g?[g]:[]),...(packed?[a.join("; ")]:a),"IDs="+p.ids].join("\n")+"\n";
}
function decode(doc,expectedHash){
  assert.ok(typeof doc==="string"&&doc.endsWith("\n")&&Buffer.byteLength(doc)<=131072);
  const l=doc.slice(0,-1).split("\n");
  const h=/^Docker5 (LF|CRLF) (sha256=([A-Za-z0-9_-]{43})|local)(?: r=(\d+)\.\.0)?( \(s=seconds\))?$/.exec(l.shift());
  assert.ok(h);
  const rawHash=h[3]??expectedHash;
  assert.match(rawHash,/^[A-Za-z0-9_-]{43}$/);
  if(expectedHash)assert.equal(rawHash,expectedHash);
  assert.equal(l.shift(),call);
  const ids=l.pop();assert.match(ids,/^IDs=[a-f0-9]{12}(?: [a-f0-9]{12})*$/);
  const n=ids.slice(4).split(" ").length;
  assert.ok(n>0&&n<=256);
  if(h[4]!==undefined)assert.equal(Number(h[4])+1,n);
  const g=l[0]&&!/^(Image|Cmd|Created|Status|Ports|Names)(?:@[^=]+)?=/.test(l[0])?l.shift():"";
  const a=l.flatMap(line=>line.split("; ")).map(line=>{
    const m=/^(Image|Cmd|Created|Status|Ports|Names)(@[^=]+)?=(.*)$/.exec(line);assert.ok(m);
    let value=m[3];
    if(m[1]==="Ports"&&value==="(none)")value="";
    if(h[5]&&(m[1]==="Created"||m[1]==="Status"))value=expandDuration(value);
    return inv[m[1]]+(m[2]??"")+"="+value;
  });
  assert.equal(shortGuide(a),g);
  if(/@[0-9]|\{r/.test(a.join("\n")))assert.notEqual(h[4],undefined);
  const g4=guide(a),v4=["Docker4 "+h[1]+" r="+(n-1)+"..0 sha256="+rawHash,recover,...(g4?[g4]:[]),...a,"ID="+ids.slice(4)].join("\n")+"\n";
  return readView(v4);
}
const [root,out,dir]=process.argv.slice(2);
if(root==="--recover"){
  assert.ok(out&&dir);
  const doc=readFileSync(dir,"utf8"),key=hash(doc);
  const f=join(out,"receipts",key+".json");
  const stat=lstatSync(f);assert.ok(stat.isFile()&&!stat.isSymbolicLink()&&stat.size<1024);
  assert.equal(stat.mode&0o777,0o600);
  const rec=JSON.parse(readFileSync(f,"utf8"));
  assert.equal(rec.schema,1);assert.equal(rec.viewHash,key);
  assert.match(rec.rawHash,/^[A-Za-z0-9_-]{43}$/);assert.match(rec.id,/^[a-f0-9]{32}$/);
  const raw=await new RawStore({directory:join(out,"raw"),maxBytes:8*1024*1024}).get(rec.id);
  assert.equal(typeof raw,"string");assert.equal(hash(raw),rec.rawHash);
  assert.equal(decode(doc,rec.rawHash).raw,raw);
  process.stdout.write(raw);
}else{
  assert.ok(root&&out);
  const enc=createRequire(import.meta.url)("../dist/cli/structural-tokenizer-assets/tokenizer.cjs").open();
  const count=s=>enc.encode(s,[],[]).length;
  const sandbox=mkdtempSync(join(tmpdir(),"lean-v5-"));
  mkdirSync(join(sandbox,"receipts"),{mode:0o700});
  const store=new RawStore({directory:join(sandbox,"raw"),maxBytes:8*1024*1024});
  const run=(doc,path)=>{
    writeFileSync(path,doc,{mode:0o600});
    return spawnSync(process.execPath,[fileURLToPath(import.meta.url),"--recover",sandbox,path],{timeout:10000,maxBuffer:1024*1024});
  };
  const rows=[];
  try{
    for(const label of readdirSync(root).sort()){
      const d=join(root,label);
      for(const name of readdirSync(d).filter(n=>n.endsWith(".native.stdout")).sort()){
        const stem=name.replace(".native.stdout",""),raw=readFileSync(join(d,name),"utf8");
        const v4=readFileSync(join(d,stem+".v4-portable.txt"),"utf8"),p=assignments(v4);
        assert.equal(readView(v4).raw,raw);assert.equal(p.rawHash,hash(raw));
        function best(mode){
          let winner=null;
          for(const packed of [false,true])for(const abbreviated of [false,true]){
            const doc=render(p,mode,packed,abbreviated);if(!doc)continue;
            let actual;
            try{actual=decode(doc,p.rawHash).raw}catch{continue}
            if(actual!==raw)continue;
            const tokens=count(doc);
            if(!winner||tokens<winner.tokens||(tokens===winner.tokens&&doc.length<winner.doc.length))winner={doc,tokens};
          }
          assert.ok(winner);return winner;
        }
        const portable=best("portable"),bound=best("local"),n=count(raw);
        const id=await store.put(raw);assert.equal(await store.get(id),raw);
        const key=hash(bound.doc),receipt={schema:1,viewHash:key,rawHash:p.rawHash,id};
        const path=join(sandbox,"receipts",key+".json");
        writeFileSync(path,JSON.stringify(receipt),{flag:"wx",mode:0o600});
        const saved=join(d,stem+".v5-bound.txt");
        let trial=run(bound.doc,saved);assert.ifError(trial.error);assert.equal(trial.status,0,trial.stderr.toString());
        assert.equal(trial.stderr.length,0);assert.deepEqual(trial.stdout,Buffer.from(raw));
        // Changed / truncated view and corrupt receipt must fail without stdout.
        for(const bad of [bound.doc.replace(/IDs=([a-f0-9])/,(_,c)=>"IDs="+(c==="0"?"1":"0")),bound.doc.slice(0,-1)]){
          trial=run(bad,join(sandbox,"negative.txt"));assert.ifError(trial.error);assert.notEqual(trial.status,0);assert.equal(trial.stdout.length,0);
        }
        writeFileSync(path,JSON.stringify({...receipt,rawHash:hash("wrong")}));
        trial=run(bound.doc,join(sandbox,"negative.txt"));assert.ifError(trial.error);assert.notEqual(trial.status,0);assert.equal(trial.stdout.length,0);
        writeFileSync(path,JSON.stringify(receipt));
        writeFileSync(join(d,stem+".v5-portable.txt"),portable.doc);
        const pass=x=>x.tokens*10<=n*3&&Buffer.byteLength(x.doc)<Buffer.byteLength(raw);
        rows.push({label,name,nativeTokens:n,v4Tokens:count(v4),portableTokens:portable.tokens,
          portablePct:100*(1-portable.tokens/n),portablePass:pass(portable),boundTokens:bound.tokens,
          boundPct:100*(1-bound.tokens/n),boundPass:pass(bound),fullIdTokens:count(p.ids),
          exactInverse:true,boundReadback:true,negativeControls:true,rawHash:p.rawHash});
      }
    }
    assert.equal(rows.length,19);
    const receipt={schema:"hugr-lean/docker-v5-qualification/1",floorPct:70,researchOnly:true,
      portablePassed:rows.filter(x=>x.portablePass).length,boundPassed:rows.filter(x=>x.boundPass).length,
      allPortablePass:rows.every(x=>x.portablePass),allBoundPass:rows.every(x=>x.boundPass),rows,
      boundMode:"temporary private receipt keyed by full view SHA-256, full raw hash, existing RawStore; separate recovery process; future CLI syntax counted, not installed",
      localLifecycleNotQualified:true,providerCalls:0};
    writeFileSync(out,JSON.stringify(receipt,null,2)+"\n");console.log(JSON.stringify(receipt));
  }finally{rmSync(sandbox,{recursive:true,force:true})}
}
