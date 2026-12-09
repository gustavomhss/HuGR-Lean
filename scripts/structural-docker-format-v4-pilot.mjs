// Offline research only: independently reversible, compact column notation.
// The existing Docker grammar must admit the native output before any proposal.
// Full portable framing and an explicitly distinct local RawStore path are measured.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import { readFileSync, readdirSync, writeFileSync, mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { spawnSync } from "node:child_process";
import { dockerPsProfile } from "../dist/profiles/docker-ps.js";
import { renderReduction } from "../dist/core/structured-render.js";
import { decodeStructuralDocker } from "../dist/profiles/structural/docker-decode.js";
import { RawStore, defaultRawDirectory } from "../dist/raw/index.js";

const [root,out]=process.argv.slice(2);
assert.ok(root&&out);
const enc=createRequire(import.meta.url)("../dist/cli/structural-tokenizer-assets/tokenizer.cjs").open();
const count=s=>enc.encode(s,[],[]).length;
const hash=s=>createHash("sha256").update(s).digest("base64url");
const fields=["ID","IMAGE","COMMAND","CREATED","STATUS","PORTS","NAMES"];
const headers=["CONTAINER ID",...fields.slice(1)];
const oldGuide="ID=CONTAINER ID; i=row index from 0; {sN}=Data column N; {a*i+b%M:W}=affine, then optional modulo, then zero-pad; @start/step or @list selects rows.";
const recover="Recover: hugr-lean recover structural < view.txt";
const safe=s=>/^[\x20-\x7e]*$/.test(s)&&!/[{}\[\]]/.test(s);
const meet=(n,c)=>Number.isSafeInteger(n)&&Number.isSafeInteger(c)&&n>0&&c*10<=n*3;
assert.equal(meet(100,30),true);assert.equal(meet(999,300),false);

function getTable(raw,command){
  const o={source:"shell",command,output:raw,termination:{kind:"exited",code:0},completeness:"complete",presentation:"unknown"};
  const reduced=dockerPsProfile.reduce(raw,o);assert.ok(reduced);
  const tsv=renderReduction(raw,reduced);
  const ending=tsv.endsWith("\r\n")?"\r\n":"\n";
  assert.ok(tsv.endsWith(ending));
  const rows=tsv.slice(0,-ending.length).split(ending).map(line=>line.split("\t"));
  assert.deepEqual(rows.shift(),headers);
  assert.ok(rows.length>0&&rows.length<=256&&rows.every(row=>row.length===7&&row.every(safe)));
  assert.ok(rows.every(row=>/^[0-9a-f]{12}$/.test(row[0])));
  return {rows,eol:ending==="\r\n"?"CRLF":"LF",tsv};
}
function selector(rs,n){
  if(rs.length===n)return "";
  const chunks=[];
  for(let k=0;k<rs.length;){
    let j=k;
    while(j+1<rs.length&&rs[j+1]===rs[j]-1)j++;
    chunks.push(j===k?String(rs[k]):rs[k]+".."+rs[j]);k=j+1;
  }
  return "@"+chunks.join(",");
}
function numericParts(values){
  const chunks=values.map(v=>v.match(/\d+|\D+/g)??[]);
  if(!chunks.every(row=>row.length===chunks[0].length))return;
  const different=chunks[0].map((_,i)=>i).filter(i=>chunks.some(row=>row[i]!==chunks[0][i]));
  if(different.length!==1)return;
  const k=different[0],digits=chunks.map(row=>row[k]);
  if(!digits.every(s=>/^\d{1,9}$/.test(s)))return;
  return {prefix:chunks[0].slice(0,k).join(""),suffix:chunks[0].slice(k+1).join(""),digits};
}
function templates(values,rs){
  if(values.every(v=>v===values[0]))return [values[0]];
  const part=numericParts(values);if(!part)return [];
  const {prefix,suffix,digits}=part,nums=digits.map(Number),out=new Set();
  const wrap=s=>out.add(prefix+s+suffix);
  const width=digits.some(s=>s.length>1&&s.startsWith("0"))?digits[0].length:0;
  const fmt=n=>String(n).padStart(width,"0");
  if(nums.every((v,i)=>fmt(v)===digits[i])){
    if(nums.every((v,i)=>v===nums[0]+i)||nums.every((v,i)=>v===nums[0]-i))
      wrap("["+digits[0]+".."+digits.at(-1)+"]");
    for(const mod of [0,...Array.from({length:63},(_,i)=>i+2)]){
      if(rs.every((r,i)=>fmt(mod?r%mod:r)===digits[i]))
        wrap("{r"+(mod?"%"+mod:"")+(width?":"+width:"")+"}");
    }
  }
  const runs=[];
  for(let i=0;i<digits.length;){let j=i;while(j+1<digits.length&&digits[j+1]===digits[i])j++;
    runs.push(digits[i]+(j>i?"x"+(j-i+1):""));i=j+1;}
  wrap("["+runs.join(",")+"]");
  return [...out];
}
function fieldOptions(field,values,n){
  const rs=values.map((_,i)=>n-1-i);
  const options=new Set();
  const groupsOf=key=>{
    const m=new Map();
    for(let i=0;i<n;i++){const k=key(values[i]);if(!m.has(k))m.set(k,[]);m.get(k).push(i);}
    return [...m.values()];
  };
  for(const t of templates(values,rs))options.add(field+"="+t);
  for(const groups of [groupsOf(s=>s),groupsOf(s=>s.replace(/\d+/g,"#"))]){
    if(groups.length>64)continue;
    const assignments=[];
    for(const group of groups){
      const r=group.map(i=>rs[i]),v=group.map(i=>values[i]),lead=field+selector(r,n)+"=";
      const ts=templates(v,r);if(!ts.length)break;
      const best=ts.map(t=>lead+t).sort((a,b)=>count(a)-count(b)||a.length-b.length)[0];
      assignments.push(best);
    }
    if(assignments.length===groups.length)options.add(assignments.join("\n"));
  }
  return [...options];
}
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
function render(table,lines,raw,id){
  const g=guide(lines),n=table.rows.length;
  const head="Docker4 "+table.eol+" r="+(n-1)+"..0 "+(id?"local":"sha256="+hash(raw));
  return [head,id?"hugr-lean recall "+id:recover,...(g?[g]:[]),...lines,
    "ID="+table.rows.map(r=>r[0]).join(" ")].join("\n")+"\n";
}
// Reader uses independently parsed assignments and expands into the existing
// lossless decoder's full-column representation, never calling the encoder.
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
function select(table,raw,ids){
  const options=fields.slice(1).map((f,i)=>fieldOptions(f,table.rows.map(r=>r[i+1]),table.rows.length));
  assert.ok(options.every(x=>x.length));
  let lines=options.map(a=>a.slice().sort((a,b)=>count(a)-count(b)||a.length-b.length)[0]);
  const score=ls=>Math.max(...ids.map(id=>count(render(table,ls,raw,id))));
  // At most 3 bounded coordinate passes. Whole document cost includes guide,
  // integrity/recall framing and all identifiers.
  for(let pass=0;pass<3;pass++){
    let changed=false;
    for(let i=0;i<options.length;i++){
      let best=score(lines),winner=lines[i];
      for(const candidate of options[i]){
        const next=lines.slice();next[i]=candidate;const cost=score(next);
        if(cost<best||(cost===best&&candidate.length<winner.length)){best=cost;winner=candidate;}
      }
      if(winner!==lines[i]){lines[i]=winner;changed=true;}
    }
    if(!changed)break;
  }
  const docs=ids.map(id=>render(table,lines,raw,id));
  for(const doc of docs){const check=readView(doc);assert.equal(check.raw,raw);assert.equal(check.tsv,table.tsv);}
  return {docs,tokens:docs.map(count),maxTokens:Math.max(...docs.map(count))};
}
const home=mkdtempSync(join(tmpdir(),"lean-docker-v4-")),savedHome=process.env.HOME;
process.env.HOME=home;
const results=[];
try{
  const store=new RawStore({directory:defaultRawDirectory(),maxBytes:8*1024*1024});
  for(const label of readdirSync(root).sort()){
    const dir=join(root,label);
    for(const name of readdirSync(dir).filter(n=>n.endsWith(".native.stdout")).sort()){
      const raw=readFileSync(join(dir,name),"utf8"),v3=readFileSync(join(dir,name.replace(".native.stdout",".v3-pilot.txt")),"utf8");
      const command=name.includes("running-8")?"docker ps":name.includes("replicas-64")?"docker ps --all":"docker ps -a";
      const table=getTable(raw,command),native=count(raw),portable=select(table,raw,[null]);
      const doc=portable.docs[0];
      assert.throws(()=>readView(doc.replace(/sha256=([A-Za-z0-9_-])/,(_,c)=>"sha256="+(c==="A"?"B":"A"))));
      assert.throws(()=>readView(doc.slice(0,-1)));
      assert.throws(()=>readView(doc.replace("Docker4","Docker5")));
      assert.throws(()=>readView(doc.replace(/ID=([a-f0-9])/,(_,c)=>"ID="+(c==="a"?"b":"a"))));
      const ids=[];
      for(let i=0;i<3;i++){
        const id=await store.put(raw);assert.equal(await store.get(id),raw);ids.push(id);
        const recall=spawnSync(process.execPath,["dist/cli/index.js","recall",id],{env:process.env,encoding:null,timeout:10000,maxBuffer:1024*1024});
        assert.ifError(recall.error);assert.equal(recall.status,0,recall.stderr.toString());assert.deepEqual(recall.stdout,Buffer.from(raw));
        assert.equal(recall.stderr.length,0);
      }
      const local=select(table,raw,ids);
      const prefix=name.replace(".native.stdout","");
      writeFileSync(join(dir,prefix+".v4-portable.txt"),doc);
      for(let i=0;i<local.docs.length;i++)writeFileSync(join(dir,prefix+".v4-local-"+i+".txt"),local.docs[i]);
      results.push({label,name,nativeTokens:native,v3Tokens:count(v3),portableTokens:portable.maxTokens,
        portablePct:100*(1-portable.maxTokens/native),portablePass:meet(native,portable.maxTokens)&&Buffer.byteLength(doc)<Buffer.byteLength(raw),
        localTokens:local.tokens,localWorstTokens:local.maxTokens,localWorstPct:100*(1-local.maxTokens/native),
        localPass:meet(native,local.maxTokens)&&local.docs.every(v=>Buffer.byteLength(v)<Buffer.byteLength(raw)),
        idTokens:count(table.rows.map(r=>r[0]).join(" ")),digestTokens:count(hash(raw)),rawSha256:createHash("sha256").update(raw).digest("hex"),
        exactInverse:true,localRecallVerified:true});
    }
  }
  assert.equal(results.length,19);
  const receipt={schema:"hugr-lean/docker-v4-qualification/1",researchOnly:true,
    floorPct:70,allPortablePass:results.every(r=>r.portablePass),allLocalPass:results.every(r=>r.localPass),
    portablePassed:results.filter(r=>r.portablePass).length,localPassed:results.filter(r=>r.localPass).length,
    localRecovery:"existing local RawStore; temporary isolated HOME; 3 random IDs per case, worst observed token count; not portable or persistent",
    localIsSeparateUnapprovedContract:true,providerCalls:0,rows:results};
  writeFileSync(out,JSON.stringify(receipt,null,2)+"\n");console.log(JSON.stringify(receipt));
}finally{
  if(savedHome===undefined)delete process.env.HOME;else process.env.HOME=savedHome;
  rmSync(home,{recursive:true,force:true});
}
