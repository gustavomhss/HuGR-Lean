// Research only: compact shared running-container tables. Never register a
// product route. All original IDs remain literal; full portable digest retained.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync,readdirSync,writeFileSync,mkdtempSync,mkdirSync,rmSync,lstatSync } from "node:fs";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { RawStore } from "../dist/raw/index.js";
import { decode as prior } from "./structural-docker-format-v9-pilot.mjs";
import { getRows,assignments,readView,restore,nameRange,expandNames,hash,call,fromDigest,digestValue } from "./structural-docker-format-v7-pilot.mjs";
const calls=[call,"hugr-lean recover structural <v","hugr-lean recover structural <view"];
const orderedNames=["Names(ID order)","Names in ID order","Names by ID order","Names"];
const units={"Age(s)":"created","Created(s ago)":"created","Created":"created","Up(s)":"status","Up":"status","Status":"status"};
function seconds(value,type){
  const m=(type==="created"?/^(\d+) seconds? ago$/:/^Up (\d+) seconds?$/).exec(value);
  return m?.[1];
}
function fullSeconds(n,type){
  assert.match(n,/^(0|[1-9]\d*)$/);
  const unit=n==="1"?" second":" seconds";
  return type==="created"?n+unit+" ago":"Up "+n+unit;
}
function ranges(rows){
  const base=nameRange(rows);if(!base)return [];
  const m=/^(.*)\[(\d+)\.\.(\d+)\]$/.exec(base);assert.ok(m);
  const list=[base];let k=0;
  while(k<Math.min(m[2].length,m[3].length)-1&&m[2][k]===m[3][k])k++;
  if(k)list.push(m[1]+m[2].slice(0,k)+"["+m[2].slice(k)+".."+m[3].slice(k)+"]");
  return [...new Set(list)].filter(x=>expandNames(x,rows.length).every((s,i)=>s===rows[i][6]));
}
function compactDoc(p,rows,mode,kind,opt){
  if(!rows.length||!rows.every(r=>[1,2,3,5].every(i=>r[i]===rows[0][i])))return;
  const age=seconds(rows[0][3],"created"),ups=rows.map(r=>seconds(r[4],"status"));
  if(age===undefined||ups.some(v=>v===undefined))return;
  if(rows[0].slice(1,6).some(v=>/[|\r\n;]/.test(v)))return;
  const common=ups.every(v=>v===ups[0]),names=opt.names;
  let specs=[["Image",rows[0][1]],["Cmd",rows[0][2]],
    [opt.ageLabel,opt.ageLabel==="Created"?rows[0][3]:age],
    ["Ports",rows[0][5]||opt.empty],
    [opt.nameLabel,names]];
  if(common&&opt.sharedUp)specs.splice(3,0,[opt.upLabel,opt.upLabel==="Status"?rows[0][4]:ups[0]]);
  if(opt.order===1)specs=[...specs.filter(x=>x[0]===opt.nameLabel),...specs.filter(x=>x[0]!==opt.nameLabel)];
  const label=opt.nameLabel==="Names"?"IDs(name order)":"IDs";
  const prefix="Docker10"+(p.eol==="CRLF"?" CRLF":"")+" ";
  const header=opt.style==="table"?[prefix+specs.map(x=>x[0]).join("|"),specs.map(x=>x[1]).join("|")]:
    [prefix+specs.map(x=>x[0]+"="+x[1]).join(";")];
  const body=[];
  const ids=rows.map(r=>r[0]);
  if(common&&opt.sharedUp){
    if(opt.inline)body.push(label+":"+ids.join(opt.idSep));
    else body.push(label,ids.join(opt.idSep));
  }else{
    body.push(opt.upLabel+(opt.upLabel==="Status"?"":"")+"|"+label);
    let at=0;
    while(at<ids.length){
      let end=at+1;while(end<ids.length&&ups[end]===ups[at])end++;
      body.push((opt.upLabel==="Status"?rows[at][4]:ups[at])+"|"+ids.slice(at,end).join(opt.idSep));
      at=end;
    }
  }
  return [...header,...body,...(mode==="portable"?["sha256="+digestValue(p.rawHash,kind)]:[]),opt.recovery].join("\n")+"\n";
}
function decodeCompact(doc,expectedHash){
  const ls=doc.slice(0,-1).split("\n");
  const h=/^Docker10( CRLF)? (.*)$/.exec(ls.shift());assert.ok(h);
  assert.ok(calls.includes(ls.pop()));
  let rawHash=expectedHash;
  if(ls.at(-1)?.startsWith("sha256=")){rawHash=fromDigest(ls.pop().slice(7));if(expectedHash)assert.equal(rawHash,expectedHash);}
  assert.match(rawHash,/^[A-Za-z0-9_-]{43}$/);
  let specs,values;
  if(h[2].includes("=")){
    const parts=h[2].split(";").map(x=>/^([^=]+)=(.*)$/.exec(x));assert.ok(parts.every(Boolean));
    specs=parts.map(x=>x[1]);values=parts.map(x=>x[2]);
  }else{specs=h[2].split("|");values=ls.shift().split("|");}
  assert.equal(specs.length,values.length);
  const shared={};
  specs.forEach((s,i)=>{
    let field=s,value=values[i];
    if(orderedNames.includes(s))field="Names";
    else if(units[s]){
      field=units[s]==="created"?"Created":"Status";
      if(s!=="Created"&&s!=="Status")value=fullSeconds(value,units[s]);
    }else assert.ok(["Image","Cmd","Ports"].includes(s));
    if(field==="Ports"&&(value==="-"||value==="none"))value="";
    assert.equal(shared[field],undefined);shared[field]=value;
  });
  for(const key of ["Image","Cmd","Created","Ports","Names"])assert.equal(typeof shared[key],"string");
  const nameLabel=specs.find(s=>orderedNames.includes(s));assert.ok(nameLabel);
  const idLabel=nameLabel==="Names"?"IDs(name order)":"IDs";
  const rows=[];
  function add(ids,status){
    assert.match(ids,/^[a-f0-9]{12}(?:[ ,][a-f0-9]{12})*$/);
    for(const id of ids.split(/[ ,]/)){
      assert.ok(rows.length<256);rows.push([id,shared.Image,shared.Cmd,shared.Created,status,shared.Ports,""]);
    }
  }
  if(shared.Status!==undefined){
    assert.equal(specs.length,6);
    if(ls[0]===idLabel){assert.equal(ls.length,2);add(ls[1],shared.Status);}
    else{assert.equal(ls.length,1);assert.ok(ls[0].startsWith(idLabel+":"));add(ls[0].slice(idLabel.length+1),shared.Status);}
  }else{
    assert.equal(specs.length,5);
    const heads=ls.shift().split("|");assert.equal(heads.length,2);assert.equal(heads[1],idLabel);
    assert.ok(["Up(s)","Up","Status"].includes(heads[0]));
    for(const l of ls){const cells=l.split("|");assert.equal(cells.length,2);add(cells[1],heads[0]==="Status"?cells[0]:fullSeconds(cells[0],"status"));}
  }
  const expanded=expandNames(shared.Names,rows.length);rows.forEach((r,i)=>r[6]=expanded[i]);
  return restore(rows,h[1]?"CRLF":"LF",rawHash);
}
function decode(doc,expectedHash){
  assert.ok(typeof doc==="string"&&doc.endsWith("\n")&&Buffer.byteLength(doc)<=131072);
  return doc.startsWith("Docker10")?decodeCompact(doc,expectedHash):prior(doc,expectedHash);
}
// Bounded candidate enumeration. Optimize the complete document, not pieces.
// Do not require a special format for unsupported/nonhomogeneous rows.
function* candidates(p,rows,mode){
  if(!rows.every(r=>[1,2,3,5].every(i=>r[i]===rows[0][i])))return;
  const names=ranges(rows);
  const kinds=mode==="portable"?["decimal","base64url","hex"]:["base64url"];
  // Choose fixed readable field and delimiter variants; no opaque ID encoding.
  for(const nm of names)for(const kind of kinds)for(const nameLabel of orderedNames)
    for(const style of ["table","assignments"])for(const recovery of calls)for(const idSep of [" ",","]){
      for(const ageLabel of ["Age(s)","Created(s ago)","Created"])
      for(const upLabel of ["Up(s)","Status"])
        yield compactDoc(p,rows,mode,kind,{names:nm,nameLabel,style,recovery,idSep,ageLabel,upLabel,empty:"",sharedUp:true,inline:true,order:0});
    }
  // Try independent smaller refinements only, not the full Cartesian product.
  for(const nm of names)for(const kind of kinds)for(const nameLabel of orderedNames)
    for(const empty of ["","-","none"])for(const order of [0,1])
      yield compactDoc(p,rows,mode,kind,{names:nm,nameLabel,style:"table",recovery:calls[1],idSep:" ",ageLabel:"Age(s)",upLabel:"Up(s)",empty,sharedUp:true,inline:false,order});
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
  const sandbox=mkdtempSync(join(tmpdir(),"lean-v10-"));mkdirSync(join(sandbox,"receipts"),{mode:0o700});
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
          const old=readFileSync(join(d,stem+(mode==="portable"?".v9-portable.txt":".v9-bound.txt")),"utf8");
          assert.equal(decode(old,p.rawHash).raw,raw);
          let best={doc:old,tokens:count(old),format:"v9-or-earlier"},valid=0;
          const offer=(doc,format)=>{
            if(!doc)return;let recovered;try{recovered=decode(doc,mode==="portable"?undefined:p.rawHash)}catch{return}
            if(recovered.raw!==raw)return;valid++;
            const tokens=count(doc);
            if(tokens<best.tokens||(tokens===best.tokens&&doc.length<best.doc.length))best={doc,tokens,format};
          };
          for(const candidate of candidates(p,table,mode))offer(candidate,"v10-shared-running");
          return {...best,oldTokens:count(old),valid};
        }
        const portable=choose("portable"),bound=choose("local"),n=count(raw),budget=Math.floor(n*3/10);
        assert.equal(decode(portable.doc).raw,raw);assert.equal(decode(bound.doc,p.rawHash).raw,raw);
        const altered=portable.doc.replace(/sha256=([A-Za-z0-9_-])/,(_,c)=>"sha256="+(c==="0"?"1":"0"));
        assert.notEqual(altered,portable.doc);assert.throws(()=>decode(altered));assert.throws(()=>decode(portable.doc.slice(0,-1)));
        const id=await store.put(raw);assert.equal(await store.get(id),raw);
        const key=hash(bound.doc),receipt={schema:1,viewHash:key,rawHash:p.rawHash,id},path=join(sandbox,"receipts",key+".json");
        writeFileSync(path,JSON.stringify(receipt),{flag:"wx",mode:0o600});
        let trial=run(bound.doc,join(d,stem+".v10-bound.txt"));assert.ifError(trial.error);assert.equal(trial.status,0,trial.stderr.toString());assert.equal(trial.stderr.length,0);assert.deepEqual(trial.stdout,Buffer.from(raw));
        const orig=table[0][0],badId=(orig[0]==="0"?"1":"0")+orig.slice(1);
        for(const bad of [bound.doc.slice(0,-1),bound.doc.replace(orig,badId)]){
          assert.notEqual(bad,bound.doc);trial=run(bad,join(sandbox,"negative.txt"));assert.ifError(trial.error);assert.notEqual(trial.status,0);assert.equal(trial.stdout.length,0);
        }
        writeFileSync(path,JSON.stringify({...receipt,rawHash:hash("wrong")}));
        trial=run(bound.doc,join(sandbox,"negative.txt"));assert.ifError(trial.error);assert.notEqual(trial.status,0);assert.equal(trial.stdout.length,0);
        writeFileSync(path,JSON.stringify(receipt));writeFileSync(join(d,stem+".v10-portable.txt"),portable.doc);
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
    const receipt={schema:"hugr-lean/docker-v10-qualification/1",floorPct:70,researchOnly:true,
      portablePassed:rows.filter(r=>r.portablePass).length,boundPassed:rows.filter(r=>r.boundPass).length,
      allPortablePass:rows.every(r=>r.portablePass),allBoundPass:rows.every(r=>r.boundPass),rows,providerCalls:0};
    writeFileSync(out,JSON.stringify(receipt,null,2)+"\n");console.log(JSON.stringify(receipt));
  }finally{rmSync(sandbox,{recursive:true,force:true})}
}
}
