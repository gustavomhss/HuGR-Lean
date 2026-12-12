// Offline literal-field proposal. Research grammar; no native product admission.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {pathToFileURL, fileURLToPath} from 'node:url';
import {verifyReadableView} from './structural-readable-read.mjs';

assert.equal(process.argv.length,5,'Usage: node structural-readable-display.mjs prepared-dir installed-dist new-out-dir');
const [prepared,dist,out]=process.argv.slice(2).map(p=>path.resolve(p));
assert(out!==prepared&&!out.startsWith(prepared+path.sep));
const sha=b=>createHash('sha256').update(b).digest('hex');
const preparedBytes=await fs.readFile(path.join(prepared,'views.json'));
assert.equal(sha(preparedBytes),'b146874edaf786ea3c6916efaf694e0b31eb4d2f45ca9aa28fe70d6e1a260481');
const source=JSON.parse(preparedBytes);assert.equal(source.complete,true);
assert.deepEqual(Object.keys(source.records),['a14','new-2','holdout-2','holdout-3','holdout-4','holdout-5']);
const load=file=>import(pathToFileURL(path.join(dist,file)).href);
const [{verifyDockerOperationalView},{decodeBoundDocker}]=await Promise.all([load('profiles/structural/docker-operational-read.js'),load('profiles/structural/docker-bound-decode.js')]);
for(const [file,expected]of Object.entries(source.installedModuleSHA256))assert.equal(sha(await fs.readFile(path.join(dist,file))),expected,file);
assert.equal(sha(await fs.readFile(path.join(dist,'../package.json'))),source.installedPackage.manifestSHA256);
const tokenFile=path.join(dist,'cli/structural-tokenizer-assets/tokenizer.cjs');
assert.equal(sha(await fs.readFile(tokenFile)),source.tokenizerSHA256);
assert.equal(sha(await fs.readFile(path.join(prepared,'../pack/hugr-lean-0.8.0.tgz'))),source.reportedPackageSHA256);
const tokenizer=createRequire(import.meta.url)(tokenFile).open(),count=s=>tokenizer.encode(s,[],[]).length;
const strictRaw={
 a14:{id:'6f46d6f6d84672c40dc763bc14efdcf3',sha256:'f5485d060c315a5ef01bc4799241908ab2ac78954e120ccdd9017ec17d5ed4b6'},
 'holdout-5':{id:'d666a47048f5b324ab778f1ad56637d7',sha256:'c74855b887f419e84cf78109ad94bc96eb6e656008e9f07540adfd5efdb96275'}
};
async function hashes(dir,prefix=''){
 const out={};
 for(const entry of(await fs.readdir(dir,{withFileTypes:true})).sort((a,b)=>a.name<b.name?-1:a.name>b.name?1:0)){
  assert(!entry.isSymbolicLink());const f=path.join(dir,entry.name),key=prefix+entry.name;
  if(entry.isDirectory())Object.assign(out,await hashes(f,key+'/'));
  else{assert(entry.isFile());out[key]=sha(await fs.readFile(f));}
 }
 return out;
}
const sourceHashes=async()=>({...await hashes(path.join(prepared,'../pack'),'pack/'),...await hashes(prepared,'prepared-views/')});
const before=await sourceHashes();assert.equal(Object.keys(before).length,28);
assert.equal(sha(JSON.stringify(Object.entries(before).sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:0))),'cb06156ca71e78deef761775ed0216256cbd6ccd72ac325a0f9714318316e2e2');
const labels=['CONTAINER ID','IMAGE','COMMAND','CREATED','STATUS','PORTS','NAMES'];
const fields=['State (no elapsed)','Image','Command','Created','Ports'];
function nativeRows(raw){
 assert(raw.endsWith('\n')&&!raw.includes('\r')&&Buffer.byteLength(raw)<=131072);
 const lines=raw.slice(0,-1).split('\n'),head=lines.shift(),starts=labels.map(x=>head.indexOf(x));
 assert(starts.every((n,i)=>n>=0&&(!i||n>starts[i-1])));
 const rows=lines.map(l=>starts.map((n,i)=>l.slice(n,starts[i+1]).trimEnd()));
 assert(rows.length>0&&rows.length<=256&&rows.every(r=>r.every(v=>/^[\x20-\x7e]*$/.test(v)&&v.length<=2048)));
 assert(rows.every(r=>/^[a-f0-9]{12}$/.test(r[0])&&/^[A-Za-z0-9][A-Za-z0-9_.-]*$/.test(r[6])));
 assert.equal(new Set(rows.map(r=>r[6])).size,rows.length);return rows;
}
function state(s){
 if(['Created','Dead','Removal In Progress'].includes(s))return s;
 const ended=/^(Exited|Restarting) \((-?\d+)\) .+ ago$/.exec(s);
 if(ended)return ended[1]+' ('+ended[2]+')';
 const up=/^Up .+?( \((?:Paused|healthy|unhealthy|health: starting)\))?$/.exec(s);
 assert(up,'Unsupported native state');return 'Up'+(up[1]??'');
}
function commonPrefix(names){
 let p=names[0];for(const name of names)while(!name.startsWith(p))p=p.slice(0,-1);
 return p.slice(0,p.lastIndexOf('-')+1);
}
function references(names){
 const out=[];
 for(let i=0;i<names.length;){
  let j=i+1;const first=names[i];
  if(/^\d{1,9}$/.test(first)){
   let step;
   while(j<names.length&&/^\d{1,9}$/.test(names[j])){
    const difference=Number(names[j])-Number(names[j-1]);
    if((step===undefined&&Math.abs(difference)!==1)||(step!==undefined&&difference!==step))break;
    const width=first.length>1&&first.startsWith('0')?first.length:0;
    if(names[j]!==String(Number(names[j])).padStart(width,'0'))break;
    step=difference;j++;
   }
  }
  if(j-i>=3)out.push(names[i]+'..'+names[j-1]);else out.push(...names.slice(i,j));
  i=j;
 }
 return out.join(',');
}
function display(command,rows,id){
 const names=rows.map(r=>r[6]),prefix=commonPrefix(names),suffixes=names.map(n=>n.slice(prefix.length));
 assert(suffixes.every(s=>/^[A-Za-z0-9][A-Za-z0-9_.-]*$/.test(s)&&!s.includes('..')));
 const values=rows.map(r=>[state(r[4]),r[1],r[2],r[3],r[5]||'(none)']);
 assert(rows.every(r=>r[5]!=='(none)'));
 let text=command+' partial fields ('+rows.length+' rows)\n';
 if(prefix)text+='Name prefix='+JSON.stringify(prefix)+'; suffix ranges inclusive\n';
 for(let i=0;i<fields.length;i++){
  const groups=new Map();
  for(const [j,v]of values.entries()){
   if(!groups.has(v[i]))groups.set(v[i],[]);groups.get(v[i]).push(suffixes[j]);
  }
  if(groups.size===1&&(i>0||values.some(v=>v.some((value,k)=>value!==values[0][k]))))text+=fields[i]+' (all): '+values[0][i]+'\n';
  else{ text+=fields[i]+':\n';for(const[value,refs]of groups)text+=value+': '+(prefix?references(refs):refs.join(','))+'\n'; }
 }
 text+='[full output: hugr-lean recall '+id+']\n';
 assert(Buffer.byteLength(text)<=131072);return text;
}
await fs.mkdir(out,{recursive:false});
const result={complete:false,
 scope:'Offline proposal on retained native snapshots. A research-only independent reader verifies literal fields; installed product admission remains false. Full-original recovery replays retained raw text and existing historical IDs; no TTL/liveness claim.',
 policy:'For every snapshot, group each of State(no elapsed), Image, Command, Created and Ports by exact literal value and list names directly. Factor only a shared name prefix and contiguous inclusive numeric suffix ranges. Select the candidate only if independently verified, smaller in bytes and at least70percent smaller in full-view tokens; otherwise retain the qualified current view.',
 grammar:'literal-field-groups-v1',
 sourceArtifact:16578977898,sourcePreparedManifestSHA256:sha(preparedBytes),
 sourcePackageSHA256:source.reportedPackageSHA256,sourceInputSHA256:before,
 installedDist:source.installedDist,installedModuleSHA256:source.installedModuleSHA256,tokenizerSHA256:source.tokenizerSHA256,
 preparerSHA256:sha(await fs.readFile(fileURLToPath(import.meta.url))),
 independentReaderSHA256:sha(await fs.readFile(new URL('./structural-readable-read.mjs',import.meta.url))),
 historicalStrictRawRecords:strictRaw,
 actualRawRecordPaths:{},records:{}};
for(const[key,record]of Object.entries(source.records)){
 const dir=path.join(prepared,'cases',key),nativeBytes=await fs.readFile(path.join(dir,'native.stdout')),
       currentBytes=await fs.readFile(path.join(dir,'compact.stdout')),recovered=await fs.readFile(path.join(dir,'recovered.stdout'));
 assert.equal(sha(nativeBytes),record.nativeHash);assert.equal(sha(currentBytes),record.viewHash);assert(nativeBytes.equals(recovered));
 const native=new TextDecoder('utf-8',{fatal:true}).decode(nativeBytes),current=currentBytes.toString('utf8'),rows=nativeRows(native);
 assert.equal(count(native),record.originalTokens);assert.equal(count(current),record.selectedTokens);
 const id=record.rawId??strictRaw[key]?.id;assert(/^[a-f0-9]{32}$/.test(id));
 const relative=record.rawId?'prepared-views/stores/'+key+'/raw/'+id+'.json':'research-display/stores/'+key+'/raw/'+id+'.json';
 const rawBytes=await fs.readFile(path.join(prepared,'..',relative)),raw=JSON.parse(rawBytes);
 if(strictRaw[key])assert.equal(sha(rawBytes),strictRaw[key].sha256);
 assert.equal(raw.id,id);assert.equal(raw.format,'hugr-lean/raw/2');assert(Buffer.from(raw.text).equals(nativeBytes));
 result.actualRawRecordPaths[key]={path:relative,sha256:sha(rawBytes),id};
 const view=display(record.command,rows,id),observation={source:'shell',command:record.command,output:native,completeness:'complete',presentation:'unknown',termination:{kind:'exited',code:0}};
 assert(verifyReadableView(view,observation,id),key+' independent readable verification');
 const installedAccepted=verifyDockerOperationalView(view,observation,id);assert.equal(installedAccepted,false);
 assert.equal(decodeBoundDocker(view),undefined,key+' research grammar is not an installed strict view');
 const tokens=count(view),floorPass=BigInt(tokens)*10n<=BigInt(record.originalTokens)*3n,smallerBytes=Buffer.byteLength(view)<nativeBytes.length;
 const selected=floorPass&&smallerBytes,selectedView=selected?view:current;
 if(record.kind==='strict')assert.equal(decodeBoundDocker(current)?.raw,native,key+' retained strict verification');
 else assert(verifyDockerOperationalView(current,observation,record.rawId),key+' retained installed verification');
 assert(BigInt(count(selectedView))*10n<=BigInt(record.originalTokens)*3n);
 const caseOut=path.join(out,'cases',key),candidateOut=path.join(out,'candidates',key);
 await fs.mkdir(caseOut,{recursive:true});await fs.mkdir(candidateOut,{recursive:true});
 await Promise.all([fs.writeFile(path.join(caseOut,'native.stdout'),nativeBytes),fs.writeFile(path.join(caseOut,'compact.stdout'),selectedView),fs.writeFile(path.join(caseOut,'recovered.stdout'),recovered),fs.writeFile(path.join(candidateOut,'literal-fields.stdout'),view)]);
 result.records[key]={command:record.command,rows:rows.length,nativeHash:record.nativeHash,recoveredHash:sha(recovered),
   sourceKind:record.kind,sourceViewHash:record.viewHash,kind:selected?'readable-fields':record.kind,
   view:selectedView,viewHash:sha(selectedView),originalTokens:record.originalTokens,currentTokens:record.selectedTokens,selectedTokens:count(selectedView),
   selection:selected?'literal-field-groups':'unchanged-qualified-current',changed:selectedView!==current,rawId:selected?id:record.rawId,
   candidateRawId:id,sourceRawSHA256:sha(rawBytes),reusedRecoveryBytesVerified:true,recoveryReplayOnly:true,
   selectedReader:selected?'independent-research':'qualified-installed',productAdmission:false,
   fieldAvailability:selected?{NAMES:'encoded',IMAGE:'literal',COMMAND:'literal',CREATED:'literal',STATUS_state:'literal',STATUS_elapsed:'missing',PORTS:'literal',CONTAINER_ID:'missing'}:record.kind==='roster'?{NAMES:'literal',IMAGE:'missing',COMMAND:'missing',CREATED:'missing',STATUS_state:'literal',STATUS_elapsed:'missing',PORTS:'missing',CONTAINER_ID:'missing'}:record.kind==='operations'?{NAMES:'encoded',IMAGE:'encoded',COMMAND:'missing',CREATED:'missing',STATUS_state:'encoded',STATUS_elapsed:'missing',PORTS:'encoded',CONTAINER_ID:'missing'}:{NAMES:'encoded',IMAGE:'encoded',COMMAND:'encoded',CREATED:'encoded',STATUS_state:'encoded',STATUS_elapsed:'encoded',PORTS:'encoded',CONTAINER_ID:'literal'},
   visibleFields:selected?['Names','State(no elapsed)','Image','Command','Created','Ports']:record.kind==='strict'?['CONTAINER ID','IMAGE','COMMAND','CREATED','STATUS','PORTS','NAMES']:record.kind==='operations'?['Names','State(no times)','Image','Ports']:['Names','State(no times)'],
   omittedFields:selected?['CONTAINER ID','STATUS elapsed']:record.kind==='strict'?[]:record.kind==='operations'?['CONTAINER ID','COMMAND','CREATED','STATUS elapsed']:['CONTAINER ID','IMAGE','COMMAND','CREATED','PORTS','STATUS elapsed'],
   candidate:{view,viewHash:sha(view),tokens,bytes:Buffer.byteLength(view),ceiling:Math.floor(record.originalTokens*3/10),floorPass,smallerBytes,selected,independentReaderVerified:true,installedReaderAccepted:installedAccepted}};
 console.log(JSON.stringify({key,native:record.originalTokens,current:record.selectedTokens,candidate:tokens,ceiling:Math.floor(record.originalTokens*3/10),selected:count(selectedView),selection:result.records[key].selection}));
}
assert.deepEqual(await sourceHashes(),before);
for(const record of Object.values(result.actualRawRecordPaths))assert.equal(sha(await fs.readFile(path.join(prepared,'..',record.path))),record.sha256);
const values=Object.values(result.records);result.complete=true;result.sourceInputFilesUnchanged=true;
result.localNativeTokens=values.reduce((n,r)=>n+r.originalTokens,0);result.localCurrentTokens=values.reduce((n,r)=>n+r.currentTokens,0);result.localCompactTokens=values.reduce((n,r)=>n+r.selectedTokens,0);
result.counters={snapshots:6,candidates:6,independentReadersAccepted:6,selectedCandidates:values.filter(r=>r.candidate.selected).length,changedViews:values.filter(r=>r.changed).length,reusedRecoveryComparisons:6,sourceFiles:28,historicalExtraRawFiles:2,newRawPublications:0,recoveryFunctionsInvoked:0,modelCalls:0};
await fs.writeFile(path.join(out,'views.json'),JSON.stringify(result,null,2)+'\n');
console.log(JSON.stringify({complete:true,native:result.localNativeTokens,current:result.localCurrentTokens,selected:result.localCompactTokens,counters:result.counters}));
