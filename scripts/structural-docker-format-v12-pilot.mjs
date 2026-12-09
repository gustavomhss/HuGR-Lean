// Offline research. Reframe shared running-container rows without dropping
// fields or identifiers. The prior independent decoder checks native bytes.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync,readdirSync,writeFileSync,mkdtempSync,mkdirSync,rmSync,lstatSync } from "node:fs";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { RawStore } from "../dist/raw/index.js";
import { decode as prior } from "./structural-docker-format-v11-pilot.mjs";
import { getRows,assignments,readView,nameRange,expandNames,hash,call,fromDigest,digestValue } from "./structural-docker-format-v7-pilot.mjs";

const recovery="hugr-lean recover structural <v";
const markers=["Docker12","Docker"];
const namesLabels=["Names/IDs","Names(ID order)","Names by ID order"];
const validIds=/^[a-f0-9]{12}(?:[ ,][a-f0-9]{12})*$/;
const statusNumber=s=>/^Up (\d+) seconds?$/.exec(s)?.[1];
const createdNumber=s=>/^(\d+) seconds? ago$/.exec(s)?.[1];
const rangeSyntax=/^(.*)\[(\d+)(?:\.\.|-)(\d+)\]$/;
function originalRange(s){
  const m=rangeSyntax.exec(s);assert.ok(m);
  return m[1]+"["+m[2]+".."+m[3]+"]";
}
function nameVariants(rows){
  const base=nameRange(rows);if(!base)return [];
  const m=rangeSyntax.exec(base);if(!m)return [];
  const candidates=[base];
  let k=0;
  while(k<Math.min(m[2].length,m[3].length)-1&&m[2][k]===m[3][k])k++;
  if(k)candidates.push(m[1]+m[2].slice(0,k)+"["+m[2].slice(k)+".."+m[3].slice(k)+"]");
  const names=candidates.flatMap(s=>[s,s.replace(/\[(\d+)\.\.(\d+)\]$/,"[$1-$2]")]);
  return [...new Set(names)].filter(s=>expandNames(originalRange(s),rows.length).every((v,i)=>v===rows[i][6]));
}
function groupRows(rows){
  const groups=[];
  for(const row of rows){
    const up=statusNumber(row[4]),last=groups.at(-1);
    if(up===undefined)return;
    if(last?.up===up)last.ids.push(row[0]);
    else groups.push({up,ids:[row[0]]});
  }
  return groups;
}
function render(p,rows,mode,kind,opt){
  if(!rows.length||rows.length>16||!rows.every(r=>[1,2,3,5].every(i=>r[i]===rows[0][i])))return;
  const age=createdNumber(rows[0][3]),groups=groupRows(rows);
  if(age===undefined||!groups||rows[0][5]!=="")return;
  const cols=["Image",opt.cmd,opt.age,"Ports",opt.nameLabel];
  const values=[rows[0][1],rows[0][2],opt.age==="Age"?age+"s":age,"",opt.names];
  if(groups.length===1&&opt.shared){
    cols.splice(3,0,"Up(s)");values.splice(3,0,groups[0].up);
  }
  if(values.some(v=>v.includes(opt.sep)))return;
  const lines=[opt.marker+(p.eol==="CRLF"?" CRLF":"")+" "+cols.join(opt.sep),values.join(opt.sep)];
  if(groups.length===1&&opt.shared){
    const ids=groups[0].ids.join(opt.idSep);
    lines.push(opt.constantLabel? "IDs:"+ids:ids);
  }else{
    const items=groups.map(g=>g.up+":"+g.ids.join(opt.idSep));
    if(opt.group==="line")lines.push("Up(s)",...items);
    else if(opt.group==="inline")lines.push("Up(s):"+items[0],...items.slice(1));
    else if(opt.group==="single")lines.push("Up(s):"+items.join(";"));
    else if(opt.group==="units")lines.push(...groups.map(g=>"Up "+g.up+"s:"+g.ids.join(opt.idSep)));
    else return;
  }
  if(mode==="portable")lines.push("sha256="+digestValue(p.rawHash,kind));
  lines.push(recovery);
  return lines.join("\n")+"\n";
}
function decodeCompact(doc,expectedHash){
  const ls=doc.slice(0,-1).split("\n");
  const h=/^(Docker12|Docker)( CRLF)? (Image[|\t;].*)$/.exec(ls.shift());assert.ok(h);
  assert.equal(ls.pop(),recovery);
  let digest;
  if(ls.at(-1)?.startsWith("sha256=")){
    digest=ls.pop();
    const actual=fromDigest(digest.slice(7));
    if(expectedHash)assert.equal(actual,expectedHash);
  }else assert.match(expectedHash,/^[A-Za-z0-9_-]{43}$/);
  const sep=["|","\t",";"].find(s=>h[3].includes(s));assert.ok(sep);
  const cols=h[3].split(sep),values=ls.shift().split(sep);
  assert.equal(cols.length,values.length);
  assert.equal(cols[0],"Image");assert.ok(["Cmd","Command"].includes(cols[1]));
  assert.ok(["Age","Age(s)"].includes(cols[2]));
  const shared=cols.length===6;
  assert.ok(shared||cols.length===5);
  if(shared)assert.equal(cols[3],"Up(s)");
  assert.equal(cols.at(-2),"Ports");assert.equal(values.at(-2),"");
  assert.ok(namesLabels.includes(cols.at(-1)));
  const name=originalRange(values.at(-1));
  cols[1]="Cmd";cols[cols.length-1]="Names/IDs";values[values.length-1]=name;
  const body=[];
  if(shared){
    assert.equal(ls.length,1);
    const ids=ls[0].startsWith("IDs:")?ls[0].slice(4):ls[0];
    assert.match(ids,validIds);body.push("IDs:"+ids);
  }else if(ls[0]?.startsWith("Up(s)")){
    const first=ls.shift();
    let items;
    if(first==="Up(s)")items=ls;
    else {assert.ok(first.startsWith("Up(s):"));items=[...first.slice(6).split(";"),...ls];}
    body.push("Up(s):IDs");
    for(const item of items){
      const m=/^(\d+):(.*)$/.exec(item);assert.ok(m);assert.match(m[2],validIds);
      body.push(m[1]+":"+m[2]);
    }
  }else{
    assert.ok(ls.length);body.push("Up(s):IDs");
    for(const line of ls){
      const m=/^Up (\d+)s:(.*)$/.exec(line);assert.ok(m);assert.match(m[2],validIds);
      body.push(m[1]+":"+m[2]);
    }
  }
  const v11=["Docker11"+(h[2]??"")+" "+cols.join(sep),values.join(sep),...body,
    ...(digest?[digest]:[]),recovery].join("\n")+"\n";
  return prior(v11,expectedHash);
}
function decode(doc,expectedHash){
  assert.ok(typeof doc==="string"&&doc.endsWith("\n")&&Buffer.byteLength(doc)<=131072);
  return /^(?:Docker12|Docker)(?: CRLF)? Image[|\t;]/.test(doc)?decodeCompact(doc,expectedHash):prior(doc,expectedHash);
}
function* candidates(p,rows,mode){
  if(!rows.length||rows.length>16||!rows.every(r=>[1,2,3,5].every(i=>r[i]===rows[0][i])))return;
  for(const names of nameVariants(rows))
    for(const kind of mode==="portable"?["decimal","base64url","hex"]:["base64url"])
      for(const marker of markers)for(const nameLabel of namesLabels)
        for(const group of ["line","inline","single","units"])
          for(const age of ["Age","Age(s)"])for(const sep of ["|","\t",";"])
            for(const idSep of [" ",","]){
              yield render(p,rows,mode,kind,{names,marker,nameLabel,group,age,sep,idSep,cmd:"Cmd",shared:true,constantLabel:false});
            }
  // A few independent label choices rather than an unbounded search.
  for(const names of nameVariants(rows))for(const kind of mode==="portable"?["decimal","base64url"]:["base64url"])
    for(const cmd of ["Cmd","Command"])for(const constantLabel of [false,true])
      yield render(p,rows,mode,kind,{names,marker:"Docker",nameLabel:"Names/IDs",group:"inline",age:"Age",sep:"|",idSep:" ",cmd,shared:true,constantLabel});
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
  const sandbox=mkdtempSync(join(tmpdir(),"lean-v12-"));mkdirSync(join(sandbox,"receipts"),{mode:0o700});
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
          const old=readFileSync(join(d,stem+(mode==="portable"?".v11-portable.txt":".v11-bound.txt")),"utf8");
          assert.equal(decode(old,p.rawHash).raw,raw);
          let best={doc:old,tokens:count(old),format:"v11-or-earlier"},valid=0;
          const offer=(doc,format)=>{
            if(!doc)return;let recovered;try{recovered=decode(doc,mode==="portable"?undefined:p.rawHash)}catch{return}
            if(recovered.raw!==raw)return;valid++;
            const tokens=count(doc);
            if(tokens<best.tokens||(tokens===best.tokens&&doc.length<best.doc.length))best={doc,tokens,format};
          };
          for(const candidate of candidates(p,table,mode))offer(candidate,"v12-shared-running");
          return {...best,oldTokens:count(old),valid};
        }
        const portable=choose("portable"),bound=choose("local"),n=count(raw),budget=Math.floor(n*3/10);
        assert.equal(decode(portable.doc).raw,raw);assert.equal(decode(bound.doc,p.rawHash).raw,raw);
        const altered=portable.doc.replace(/sha256=([A-Za-z0-9_-])/,(_,c)=>"sha256="+(c==="0"?"1":"0"));
        assert.notEqual(altered,portable.doc);assert.throws(()=>decode(altered));assert.throws(()=>decode(portable.doc.slice(0,-1)));
        const id=await store.put(raw);assert.equal(await store.get(id),raw);
        const key=hash(bound.doc),receipt={schema:1,viewHash:key,rawHash:p.rawHash,id},path=join(sandbox,"receipts",key+".json");
        writeFileSync(path,JSON.stringify(receipt),{flag:"wx",mode:0o600});
        let trial=run(bound.doc,join(d,stem+".v12-bound.txt"));assert.ifError(trial.error);assert.equal(trial.status,0,trial.stderr.toString());assert.equal(trial.stderr.length,0);assert.deepEqual(trial.stdout,Buffer.from(raw));
        const orig=table[0][0],badId=(orig[0]==="0"?"1":"0")+orig.slice(1);
        for(const bad of [bound.doc.slice(0,-1),bound.doc.replace(orig,badId)]){
          assert.notEqual(bad,bound.doc);trial=run(bad,join(sandbox,"negative.txt"));assert.ifError(trial.error);assert.notEqual(trial.status,0);assert.equal(trial.stdout.length,0);
        }
        writeFileSync(path,JSON.stringify({...receipt,rawHash:hash("wrong")}));
        trial=run(bound.doc,join(sandbox,"negative.txt"));assert.ifError(trial.error);assert.notEqual(trial.status,0);assert.equal(trial.stdout.length,0);
        writeFileSync(path,JSON.stringify(receipt));writeFileSync(join(d,stem+".v12-portable.txt"),portable.doc);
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
    const receipt={schema:"hugr-lean/docker-v12-qualification/1",floorPct:70,researchOnly:true,
      portablePassed:rows.filter(r=>r.portablePass).length,boundPassed:rows.filter(r=>r.boundPass).length,
      allPortablePass:rows.every(r=>r.portablePass),allBoundPass:rows.every(r=>r.boundPass),rows,providerCalls:0};
    writeFileSync(out,JSON.stringify(receipt,null,2)+"\n");console.log(JSON.stringify(receipt));
  }finally{rmSync(sandbox,{recursive:true,force:true})}
}
}
