#!/usr/bin/env node
// Research renderer: this grammar is not admitted by the production reader.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';

assert.equal(process.argv.length,5,'usage: node structural-operations-display.mjs prepared-dir tokenizer.cjs out-dir');
const [prepared,tokenizer,out]=process.argv.slice(2).map(p=>path.resolve(p));
assert(!fs.existsSync(out),'out-dir must be new');
assert(!out.startsWith(prepared+path.sep),'out-dir must be outside prepared-dir');
const sha=x=>crypto.createHash('sha256').update(x).digest('hex');
const manifestBytes=fs.readFileSync(path.join(prepared,'views.json'));
const source=JSON.parse(manifestBytes);
assert.equal(source.complete,true);
const tokenizerSHA256=sha(fs.readFileSync(tokenizer));
assert.equal(tokenizerSHA256,source.tokenizerSHA256);
const encoder=createRequire(import.meta.url)(tokenizer).open();
const count=text=>encoder.encode(text,[],[]).length;
const HEAD=['CONTAINER ID','IMAGE','COMMAND','CREATED','STATUS','PORTS','NAMES'];
function inputHashes(dir,prefix=''){
 const result={};
 for(const entry of fs.readdirSync(dir,{withFileTypes:true}).sort((a,b)=>a.name<b.name?-1:a.name>b.name?1:0)){
  const name=prefix+entry.name,file=path.join(dir,entry.name);
  assert(!entry.isSymbolicLink(),'prepared inputs must be regular files/directories');
  if(entry.isDirectory())Object.assign(result,inputHashes(file,name+'/'));
  else{assert(entry.isFile());result[name]=sha(fs.readFileSync(file));}
 }
 return result;
}
const sourceInputSHA256=inputHashes(prepared);
function parseNative(raw){
 assert(raw.endsWith('\n'));
 const lines=raw.trimEnd().split(/\r?\n/),starts=HEAD.map(h=>lines[0].indexOf(h));
 assert(starts.every((p,i)=>p>=0&&(!i||p>starts[i-1])));
 const rows=lines.slice(1).map(line=>starts.map((p,i)=>line.slice(p,starts[i+1]).trimEnd()));
 assert(rows.length>0);assert.equal(new Set(rows.map(r=>r[6])).size,rows.length);
 assert(rows.every(r=>r[6]&&/^[A-Za-z0-9][A-Za-z0-9_.-]*$/.test(r[6])));
 return rows;
}
function state(status){
 if(['Created','Dead','Removal In Progress'].includes(status))return status;
 if(status.startsWith('Up '))return 'Up'+(status.match(/ \((?:Paused|healthy|unhealthy|health: starting)\)$/)?.[0]??'');
 const m=status.match(/^(Exited|Restarting) \(([^)]+)\) /);assert(m,'unsupported status: '+status);
 return m[1]+' ('+m[2]+')';
}
function stateCounts(states){
 const families=new Map();
 for(const value of states){
  const m=value.match(/^(Exited|Restarting) \(([^)]+)\)$/),family=m?m[1]:value;
  if(!families.has(family))families.set(family,{total:0,codes:new Map()});
  const item=families.get(family);item.total++;
  if(m)item.codes.set(m[2],(item.codes.get(m[2])??0)+1);
 }
 return [...families].map(([family,item])=>family+'='+item.total+(item.codes.size?' (codes '+[...item.codes.keys()].sort().map(code=>code+'='+item.codes.get(code)).join(', ')+')':'')).join('; ');
}
function nameLine(values){
 let prefix=values[0];
 for(const value of values)while(!value.startsWith(prefix))prefix=prefix.slice(0,-1);
 prefix=prefix.slice(0,Math.max(prefix.lastIndexOf('-'),prefix.lastIndexOf('_'))+1);
 const literal='Names (native order)='+values.join(', ')+'\n';
 const suffixes=values.map(value=>value.slice(prefix.length));
 const prefixed=prefix?'Name prefix='+prefix+'\nNames (native order)='+suffixes.join(', ')+'\n':literal;
 let selected=count(prefixed)<count(literal)?prefixed:literal;
 if(prefix&&suffixes.every(s=>/^\d+$/.test(s))){
  const nums=suffixes.map(Number),step=nums[1]-nums[0];
  if(nums.every(Number.isSafeInteger)&&Math.abs(step)===1&&nums.every((v,i)=>v===nums[0]+i*step)){
   const width=suffixes.some(s=>s.length>1&&s[0]==='0')?suffixes[0].length:0;
   if(suffixes.every((s,i)=>s===String(nums[i]).padStart(width,'0'))){
    const ranged='Names (native order)='+prefix+'['+suffixes[0]+'..'+suffixes.at(-1)+'] inclusive\n';
    if(count(ranged)<count(selected))selected=ranged;
   }
  }
 }
 return selected;
}
function fieldSection(label,values){
 const groups=new Map();values.forEach((value,i)=>{if(!groups.has(value))groups.set(value,[]);groups.get(value).push(i+1);});
 let def=values[0];for(const [value,positions]of groups)if(positions.length>groups.get(def).length)def=value;
 if(groups.size===1)return label+'='+JSON.stringify(def)+' (all rows)\n';
 let text=label+' default='+JSON.stringify(def)+'; rows:\n';
 for(const [value,positions]of groups)if(value!==def)text+=positions.join(',')+'='+JSON.stringify(value)+'\n';
 return text;
}
function render(rows,record){
 const states=rows.map(r=>state(r[4]));
 const header=record.command+' partial operations ('+rows.length+' rows, raw line=row+1; '+stateCounts(states)+')';
 assert.equal(record.view.split('\n')[0],header,'prepared header/counts differ');
 const footer=record.view.match(/\[full output: hugr-lean recall ([0-9a-f]+)\]\n$/)?.[0];
 assert(footer);assert.equal(footer,'[full output: hugr-lean recall '+record.rawId+']\n');
 return header+'\n'+nameLine(rows.map(r=>r[6]))+fieldSection('State(no times)',states)+fieldSection('Image',rows.map(r=>r[1]))+fieldSection('Ports',rows.map(r=>r[5]))+footer;
}
function decodeRelations(text){
 // Parse the emitted text, rather than reusing encoder groups or selections.
 const lines=text.trimEnd().split('\n');
 const head=lines.shift().match(/^(docker ps(?: -a| --all)?) partial operations \((\d+) rows, raw line=row\+1; (.+)\)$/);assert(head);
 const total=Number(head[2]),footer=lines.pop();assert(/^\[full output: hugr-lean recall [0-9a-f]+\]$/.test(footer));
 let prefix='';if(lines[0].startsWith('Name prefix='))prefix=lines.shift().slice(12);
 const nameText=lines.shift().match(/^Names \(native order\)=(.+)$/)?.[1];assert(nameText);
 const range=nameText.match(/^(.*)\[(\d+)\.\.(\d+)\] inclusive$/);
 let names;
 if(range){
  assert.equal(prefix,'');const first=Number(range[2]),last=Number(range[3]),step=last>=first?1:-1;
  assert.equal(Math.abs(last-first)+1,total);
  const width=[range[2],range[3]].some(s=>s.length>1&&s[0]==='0')?range[2].length:0;
  names=Array.from({length:total},(_,i)=>range[1]+String(first+i*step).padStart(width,'0'));
 }else names=nameText.split(', ').map(name=>prefix+name);
 assert.equal(names.length,total);assert.equal(new Set(names).size,total);
 const columns=new Map();let current,seen;
 for(const line of lines){
  const header=line.match(/^(State\(no times\)|Image|Ports)( default)?=(.*?)(; rows:| \(all rows\))$/);
  if(header){
   current=header[1];assert(!columns.has(current));const value=JSON.parse(header[3]);assert.equal(typeof value,'string');
   assert.equal(Boolean(header[2]),header[4]==='; rows:');columns.set(current,Array(total).fill(value));seen=new Set();continue;
  }
  const assignment=line.match(/^(\d+(?:,\d+)*)=(.*)$/);assert(assignment&&current);
  const value=JSON.parse(assignment[2]);assert.equal(typeof value,'string');
  for(const position of assignment[1].split(',').map(Number)){
   assert(position>=1&&position<=total&&!seen.has(position));seen.add(position);columns.get(current)[position-1]=value;
  }
 }
 assert.deepEqual([...columns.keys()],['State(no times)','Image','Ports']);
 const rows=names.map((name,i)=>[name,columns.get('State(no times)')[i],columns.get('Image')[i],columns.get('Ports')[i]]);
 assert.equal(stateCounts(rows.map(r=>r[1])),head[3]);
 return {rows,footer:footer+'\n'};
}
const records={};
assert.equal(Object.keys(source.records).length,6,'this research replay retains all six snapshots');
for(const [key,record]of Object.entries(source.records)){
 assert(/^[A-Za-z0-9_-]+$/.test(key));
 const caseDir=path.join(prepared,'cases',key),nativeBytes=fs.readFileSync(path.join(caseDir,'native.stdout'));
 const originalBytes=fs.readFileSync(path.join(caseDir,'compact.stdout')),recovered=fs.readFileSync(path.join(caseDir,'recovered.stdout'));
 assert.equal(sha(nativeBytes),record.nativeHash);assert.equal(sha(originalBytes),record.viewHash);
 assert.equal(sha(recovered),record.recoveredHash);assert(nativeBytes.equals(recovered));
 const native=nativeBytes.toString('utf8'),original=originalBytes.toString('utf8');
 assert.equal(original,record.view);assert.equal(count(native),record.originalTokens);assert.equal(count(original),record.selectedTokens);
 assert(['strict','operations','roster'].includes(record.kind));
 const rows=parseNative(native),view=record.kind==='operations'?render(rows,record):original;
 let validatedFields;
 if(record.kind==='operations'){
  const decoded=decodeRelations(view);assert.deepEqual(decoded.rows,rows.map(r=>[r[6],state(r[4]),r[1],r[5]]));
  assert(original.endsWith(decoded.footer));validatedFields=['NAMES','STATUS without elapsed time','IMAGE','PORTS'];
 }else assert.equal(view,original);
 const selectedTokens=count(view);assert(selectedTokens*10<=record.originalTokens*3,'complete view fails 70% floor: '+key);
 assert(Buffer.byteLength(view)<nativeBytes.length,'complete view must be smaller in bytes: '+key);
 records[key]={view,viewHash:sha(view),sourceViewHash:record.viewHash,nativeHash:record.nativeHash,kind:record.kind,originalTokens:record.originalTokens,selectedTokens,changed:view!==original,rows:rows.length,rawId:record.rawId,validatedFields,sourceRecoverySHA256:sha(recovered)};
}
assert.deepEqual(inputHashes(prepared),sourceInputSHA256,'prepared inputs changed while rendering');
fs.mkdirSync(out,{recursive:true});
for(const [key,record]of Object.entries(records)){
 const dir=path.join(out,'cases',key);fs.mkdirSync(dir,{recursive:true});fs.writeFileSync(path.join(dir,'compact.stdout'),record.view);
}
const result={scope:'Research display only; no production reader admission, new persistence or model calls. Only operations bodies transformed; all input files retained.',sourcePreparedManifestSHA256:sha(manifestBytes),sourcePlanSHA256:source.planSHA256,sourcePackageSHA256:source.reportedPackageSHA256,tokenizerSHA256,records,localNativeTokens:Object.values(records).reduce((n,r)=>n+r.originalTokens,0),localCompactTokens:Object.values(records).reduce((n,r)=>n+r.selectedTokens,0),sourceInputSHA256,sourceInputFilesUnchanged:true};
fs.writeFileSync(path.join(out,'views.json'),JSON.stringify(result,null,2)+'\n');
assert.deepEqual(inputHashes(prepared),sourceInputSHA256,'prepared inputs changed after rendering');
console.log(JSON.stringify({output:out,sourceInputFiles:Object.keys(sourceInputSHA256).length,changed:Object.values(records).filter(r=>r.changed).length,localNativeTokens:result.localNativeTokens,localCompactTokens:result.localCompactTokens}));
