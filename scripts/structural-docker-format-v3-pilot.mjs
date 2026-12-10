// Research-only second representation: implicit ID column, readable reverse
// row formulas, optional grouped repeated values. Preserve complete SHA-256,
// recovery instruction and all original bytes. Never register a runtime route.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { decodeStructuralDocker } from "../dist/profiles/structural/docker-decode.js";
const [root,out]=process.argv.slice(2);
assert.ok(root&&out);
const enc=createRequire(import.meta.url)("../dist/cli/structural-tokenizer-assets/tokenizer.cjs").open();
const count=s=>enc.encode(s,[],[]).length;
const digest=s=>createHash("sha256").update(s).digest("base64url");
const recovery="Recover: hugr-lean recover structural < view.txt";
const oldGuide="ID=CONTAINER ID; i=row index from 0; {sN}=Data column N; {a*i+b%M:W}=affine, then optional modulo, then zero-pad; @start/step or @list selects rows.";
const refs=t=>[...t.matchAll(/\{s(\d+)\}/g)].map(m=>Number(m[1]));
function parseLine(line){
  const m=/^([A-Z]+)(?:@([^=]+))?=(.*)$/.exec(line);
  assert.ok(m);
  return {field:m[1],selector:m[2]??"",template:m[3]};
}
function indices(s,n){
  if(!s)return Array.from({length:n},(_,i)=>i);
  if(/^\d+-\d+$/.test(s)){
    const [a,b]=s.split("-").map(Number);assert.ok(a<=b&&b<n);
    return Array.from({length:b-a+1},(_,i)=>a+i);
  }
  if(/^\d+\/[1-9]\d*$/.test(s)){
    const [a,b]=s.split("/").map(Number);assert.ok(a<n);
    return Array.from({length:n},(_,i)=>i).filter(i=>i>=a&&(i-a)%b===0);
  }
  assert.match(s,/^\d+(,\d+)*$/);
  const ix=s.split(",").map(Number);
  assert.ok(ix.every((x,i)=>x<n&&(!i||x>ix[i-1])));
  return ix;
}
function selector(ix,n){
  if(ix.length===n)return "";
  if(ix.length>1&&ix.every((x,i)=>x===ix[0]+i))return ix[0]+"-"+ix.at(-1);
  return ix.join(",");
}
function guide(lines){
  const t=lines.map(l=>l.template).join("\n"), selections=lines.map(l=>l.selector).filter(Boolean);
  const p=[];
  if(/\{[^}]*\bi\b[^}]*\}/.test(t))p.push("i=0-based row");
  if(/\{r(?:[%:]|\})/.test(t))p.push("r=reverse row (N-1..0)");
  if(selections.length)p.push("@=0-based rows");
  if(selections.some(s=>s.includes("-")))p.push("ranges inclusive");
  if(selections.some(s=>s.includes("/")))p.push("a/b=start/step to end");
  if(refs(t).length)p.push("{sN}=column sN");
  if(/\{[^}]*%[^}]*\}/.test(t))p.push("% modulo after affine");
  if(/\{[^}]*:\d+\}/.test(t))p.push(":W zero-pad");
  return p.join("; ")+(p.length?".":"");
}
function parseV2(doc){
  const lines=doc.trimEnd().split("\n"), h=/^Docker v2 (\d+) (LF|CRLF) sha256=([A-Za-z0-9_-]{43})$/.exec(lines.shift());
  assert.ok(h);assert.equal(lines.shift(),recovery);lines.shift();
  const at=lines.findIndex(l=>l.startsWith("Data\t"));assert.ok(at>=0);
  const assignments=lines.slice(0,at).map(parseLine);
  const data=lines.slice(at+1).map(l=>l.split("\t"));
  const n=Number(h[1]);assert.equal(n,data.length);assert.ok(n>0&&n<=256);
  const id=assignments.find(l=>l.field==="ID");
  assert.ok(id&&!id.selector&&/^\{s\d+\}$/.test(id.template));
  const idSlot=refs(id.template)[0];
  assert.ok(data.every(row=>/^[0-9a-f]{12}$/.test(row[idSlot-1])));
  assert.equal(assignments.filter(l=>l.field==="ID").length,1);
  return {n,eol:h[2],idSlot,lines:assignments.filter(l=>l.field!=="ID"),data};
}
function render(s,raw,flat,reverse){
  const allRefs=[...new Set(s.lines.flatMap(l=>refs(l.template)))].sort((a,b)=>a-b);
  assert.ok(!allRefs.includes(s.idSlot));
  const expr=new RegExp("\\{-1\\*i\\+"+(s.n-1)+"(%[1-9]\\d*)?(:[1-9]\\d*)?\\}","g");
  const lines=s.lines.map(l=>({...l,template:l.template
    .replace(/\{s(\d+)\}/g,(_,n)=>"{s"+(allRefs.indexOf(Number(n))+1)+"}")
    .replace(expr,(whole,mod="",width="")=>reverse?"{r"+mod+width+"}":whole)}));
  const g=guide(lines);
  const data=s.data.map(row=>[row[s.idSlot-1],...allRefs.map(c=>row[c-1])].join("\t"));
  return ["Docker v3 "+s.eol+" sha256="+digest(raw),recovery,...(g?[g]:[]),
    ...lines.map(l=>l.field+(l.selector?"@"+l.selector:"")+"="+l.template),
    ["CONTAINER ID",...allRefs.map((_,i)=>"s"+(i+1))].join("\t"),
    ...(flat&&!allRefs.length?[data.join(" ")]:data)].join("\n")+"\n";
}
function inverse(doc){
  assert.ok(doc.endsWith("\n")&&Buffer.byteLength(doc)<=131072);
  const lines=doc.slice(0,-1).split("\n"),h=/^Docker v3 (LF|CRLF) sha256=([A-Za-z0-9_-]{43})$/.exec(lines.shift());
  assert.ok(h);assert.equal(lines.shift(),recovery);
  const at=lines.findIndex(l=>l==="CONTAINER ID"||l.startsWith("CONTAINER ID\t"));assert.ok(at>=0);
  const header=lines[at].split("\t"), extra=header.slice(1);
  assert.ok(extra.every((s,i)=>s==="s"+(i+1)));
  const data=extra.length?lines.slice(at+1).map(l=>l.split("\t")):lines.slice(at+1).flatMap(l=>l.split(" ")).map(id=>[id]);
  const n=data.length;assert.ok(n>0&&n<=256);
  assert.ok(data.every(row=>row.length===header.length&&/^[0-9a-f]{12}$/.test(row[0])));
  let fields=lines.slice(0,at);
  const g=fields[0]&&!/^[A-Z]+(?:@[^=]+)?=/.test(fields[0])?fields.shift():"";
  const parsed=fields.map(parseLine);assert.equal(guide(parsed),g);
  assert.ok(parsed.every(l=>l.field!=="ID"));
  const assignments=parsed.map(l=>{
    let sel=l.selector;
    if(sel.includes("-"))sel=indices(sel,n).join(",");
    const t=l.template.replace(/\{s(\d+)\}/g,(_,k)=>"{s"+(Number(k)+1)+"}")
      .replace(/\{r(%[1-9]\d*)?(:[1-9]\d*)?\}/g,(_,mod="",width="")=>"{-1*i+"+(n-1)+mod+width+"}");
    return l.field+(sel?"@"+sel:"")+"="+t;
  });
  const old=["Docker "+n+" rows "+h[1],oldGuide,"ID={s1}",...assignments,
    ["Data",...header.map((_,i)=>"s"+(i+1))].join("\t"),...data.map(r=>r.join("\t"))].join("\n")+"\n";
  const decoded=decodeStructuralDocker(old);assert.equal(digest(decoded.raw),h[2]);return decoded;
}
function choose(s,raw,tsv){
  let best;
  const trial=state=>{
    let winner;
    for(const flat of [false,true])for(const reverse of [false,true]){
      const doc=render(state,raw,flat,reverse),tokens=count(doc);
      if(winner&&(tokens>winner.tokens||(tokens===winner.tokens&&doc.length>=winner.doc.length)))continue;
      const decoded=inverse(doc);
      assert.equal(decoded.raw,raw);assert.equal(decoded.tsv,tsv);
      winner={state,doc,tokens};
    }
    return winner;
  };
  best=trial(s);
  for(let pass=0;pass<3;pass++){
    let changed=false;
    for(let i=0;i<best.state.lines.length;i++){
      const l=best.state.lines[i], ix=indices(l.selector,s.n);
      for(const c of new Set(refs(l.template))){
        const values=new Map();
        for(const k of ix){
          const val=s.data[k][c-1];
          if(/[{}\r\n\t]/.test(val)){values.clear();break}
          if(!values.has(val))values.set(val,[]);
          values.get(val).push(k);
        }
        if(!values.size||values.size>8)continue;
        const replace=[...values].map(([value,rows])=>({...l,selector:selector(rows,s.n),template:l.template.replaceAll("{s"+c+"}",value)}));
        const next={...best.state,lines:[...best.state.lines.slice(0,i),...replace,...best.state.lines.slice(i+1)]};
        const candidate=trial(next);
        if(candidate.tokens<best.tokens){best=candidate;changed=true;break}
      }
    }
    if(!changed)break;
  }
  assert.throws(()=>inverse(best.doc.replace(/sha256=([A-Za-z0-9_-])/,(_,c)=>"sha256="+(c==="A"?"B":"A"))));
  assert.throws(()=>inverse(best.doc.slice(0,-1)));
  assert.throws(()=>inverse(best.doc.replace("Docker v3","Docker v4")));
  return best;
}
const rows=[];
for(const label of readdirSync(root).sort()){
  for(const name of readdirSync(join(root,label)).filter(n=>n.endsWith(".v2-pilot.txt")).sort()){
    const dir=join(root,label), v2=readFileSync(join(dir,name),"utf8");
    const raw=readFileSync(join(dir,name.replace(".v2-pilot.txt",".native.stdout")),"utf8");
    const s=parseV2(v2);
    const tsv=raw.split(/\r?\n/).slice(0,-1).map((line,i,all)=>{
      const h=all[0],cols=["CONTAINER ID","IMAGE","COMMAND","CREATED","STATUS","PORTS","NAMES"], starts=cols.map(c=>h.indexOf(c));
      assert.ok(starts.every((x,j)=>x>=0&&(!j||x>starts[j-1])));
      return starts.map((p,j)=>line.slice(p,starts[j+1]??line.length).trimEnd()).join("\t");
    }).join(s.eol==="LF"?"\n":"\r\n")+(s.eol==="LF"?"\n":"\r\n");
    const result=choose(s,raw,tsv),nt=count(raw),v2t=count(v2),ids=s.data.map(r=>r[s.idSlot-1]);
    rows.push({label,name,nativeTokens:nt,v2Tokens:v2t,v3Tokens:result.tokens,
      v3ReductionPct:100*(1-result.tokens/nt),exactInverse:true,
      beatsV2:result.tokens<v2t,target70:result.tokens*10<=nt*3,
      standaloneIdTokens:count(ids.join("\n")),standaloneDigestTokens:count(digest(raw)),
      structuralFloor:result.tokens*5<=nt*3&&Buffer.byteLength(result.doc)<Buffer.byteLength(raw)});
    writeFileSync(join(dir,name.replace(".v2-pilot.txt",".v3-pilot.txt")),result.doc);
  }
}
assert.equal(rows.length,19);
writeFileSync(out,JSON.stringify({schema:"hugr-lean/docker-format-v3-pilot/1",researchOnly:true,
  providerCalls:0,standaloneCostsNotAdditive:true,rows},null,2)+"\n");
console.log(JSON.stringify(rows));
