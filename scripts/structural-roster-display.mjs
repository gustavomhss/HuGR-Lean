// Offline policy probe using only the qualified installed package and frozen prepared observations.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';

assert.equal(process.argv.length,5,'Usage: node structural-roster-display.mjs prepared-dir installed-dist new-out-dir');
const [prepared,dist,out]=process.argv.slice(2).map(p=>path.resolve(p));
const pack=path.join(path.dirname(prepared),'pack');
const sha=value=>createHash('sha256').update(value).digest('hex');
const sourceBytes=await fs.readFile(path.join(prepared,'views.json'));
const source=JSON.parse(sourceBytes);assert.equal(source.complete,true);
assert.equal(Object.keys(source.records).length,6);
assert(!out.startsWith(prepared+path.sep));
assert(!out.startsWith(pack+path.sep));
assert.equal(source.installedPackage.name,'hugr-lean');
assert.equal(sha(await fs.readFile(path.join(pack,'hugr-lean-'+source.installedPackage.version+'.tgz'))),source.reportedPackageSHA256);
for(const [file,digest]of Object.entries(source.installedModuleSHA256))assert.equal(sha(await fs.readFile(path.join(dist,file))),digest,file);
const tokenizerFile=path.join(dist,'cli/structural-tokenizer-assets/tokenizer.cjs');
assert.equal(sha(await fs.readFile(tokenizerFile)),source.tokenizerSHA256);
const tokenizer=createRequire(import.meta.url)(tokenizerFile).open();
const count=text=>tokenizer.encode(text,[],[]).length;
const module=async file=>import(pathToFileURL(path.join(dist,file)).href);
const [{buildDockerOperationalBodies,attachDockerRecall},{readDockerOperationalView,verifyDockerOperationalView},{RawStore},{recoverBoundDocker}]=await Promise.all([
 module('profiles/structural/docker-operational-encode.js'),module('profiles/structural/docker-operational-read.js'),module('raw/index.js'),module('cli/structural-bound-docker.js')]);
async function inputHashes(dir,prefix=''){
 const hashes={};
 for(const item of (await fs.readdir(dir,{withFileTypes:true})).sort((a,b)=>a.name<b.name?-1:a.name>b.name?1:0)){
  assert(!item.isSymbolicLink());const file=path.join(dir,item.name),name=prefix+item.name;
  if(item.isDirectory())Object.assign(hashes,await inputHashes(file,name+'/'));
  else{assert(item.isFile());hashes[name]=sha(await fs.readFile(file));}
 }
 return hashes;
}
const frozenInputHashes=async()=>({...await inputHashes(prepared,'prepared-views/'),...await inputHashes(pack,'pack/')});
const sourceInputSHA256=await frozenInputHashes();
await fs.mkdir(out,{recursive:false});
const result={complete:false,scope:'Offline alternative presentation policy using installed roster encoder/reader and real RawStore. This intentionally changes selected tier; no production change, model call, producer execution or new codec.',policy:'Among installed row-oriented roster plus global summary and contiguous blocks with one block per exact state, prefer the eligible complete view with fewest tokens. Require exact recovery, installed verification, smaller bytes and at least 70% token reduction; otherwise retain the current selected view.',sourcePreparedManifestSHA256:sha(sourceBytes),sourcePlanSHA256:source.planSHA256,sourcePackageSHA256:source.reportedPackageSHA256,installedDist:dist,installedModuleSHA256:source.installedModuleSHA256,tokenizerSHA256:source.tokenizerSHA256,records:{},sourceInputSHA256};
const checkpoint=()=>fs.writeFile(path.join(out,'views.json'),JSON.stringify(result,null,2)+'\n');
await checkpoint();
async function copyPrivate(sourceFile,targetFile){
 const bytes=await fs.readFile(sourceFile);await fs.mkdir(path.dirname(targetFile),{recursive:true,mode:0o700});
 await fs.chmod(path.dirname(targetFile),0o700);await fs.writeFile(targetFile,bytes,{mode:0o600});await fs.chmod(targetFile,0o600);
 assert.equal(sha(await fs.readFile(targetFile)),sha(bytes));return sha(bytes);
}
function nativePairs(raw){
 const lines=raw.trimEnd().split(/\r?\n/),head=lines.shift();
 const starts=['CONTAINER ID','IMAGE','COMMAND','CREATED','STATUS','PORTS','NAMES'].map(label=>head.indexOf(label));
 assert(starts.every((n,i)=>n>=0&&(!i||n>starts[i-1])));
 return lines.map(line=>{
  const cells=starts.map((n,i)=>line.slice(n,starts[i+1]).trimEnd()),status=cells[4];let state=status;
  if(status.startsWith('Up ')){const qualifier=['Paused','healthy','unhealthy','health: starting'].find(q=>status.endsWith(' ('+q+')'));state='Up'+(qualifier?' ('+qualifier+')':'');}
  else if(status.startsWith('Exited (')||status.startsWith('Restarting ('))state=status.slice(0,status.indexOf(')')+1);
  return [cells[6],state];
 });
}
for(const [key,record]of Object.entries(source.records)){
 assert(/^[a-z0-9-]+$/.test(key));
 const nativeBytes=await fs.readFile(path.join(prepared,'cases',key,'native.stdout'));
 const originalBytes=await fs.readFile(path.join(prepared,'cases',key,'compact.stdout'));
 const priorRecovery=await fs.readFile(path.join(prepared,'cases',key,'recovered.stdout'));
 assert.equal(sha(nativeBytes),record.nativeHash);assert.equal(sha(originalBytes),record.viewHash);assert(nativeBytes.equals(priorRecovery));
 const native=new TextDecoder('utf-8',{fatal:true}).decode(nativeBytes),original=originalBytes.toString('utf8');assert.equal(original,record.view);
 assert.equal(count(native),record.originalTokens);assert.equal(count(original),record.selectedTokens);
 const observation={source:'shell',command:record.command,output:native,completeness:'complete',presentation:'unknown',termination:{kind:'exited',code:0}};
 const rawDir=path.join(out,'stores',key,'raw'),store=new RawStore({directory:rawDir});
 let id=record.rawId,rawPublications=0,reusedRecordSHA256,retainedBoundRecordSHA256;
 const boundDir=path.join(out,'stores',key,'bound');
 if(record.kind==='strict'){
  const file=path.join('view-bound-v1',record.viewHash+'.json');
  retainedBoundRecordSHA256=await copyPrivate(path.join(prepared,'stores',key,'bound',file),path.join(boundDir,file));
  assert.equal(await recoverBoundDocker(original,boundDir),native,key+' retained strict readback');
 }
 if(id){
  assert.equal(readDockerOperationalView(original)?.id,id);
  reusedRecordSHA256=await copyPrivate(path.join(prepared,'stores',key,'raw',id+'.json'),path.join(rawDir,id+'.json'));
 }else{
  assert.equal(record.kind,'strict');assert.equal(++rawPublications,1);id=await store.put(native);
 }
 assert.equal(await store.get(id),native,key+' actual raw readback');
 assert.deepEqual((await store.list()).map(entry=>entry.id),[id]);
 const bodies=buildDockerOperationalBodies(observation,count);assert(bodies);
 const row=bodies.find(body=>body.tier==='roster'&&/^Name\|State(?: \(default Up\))?$/.test(body.body.split('\n')[1]));
 const block=bodies.find(body=>body.tier==='roster'&&body.readable===true);assert(row&&row.summary&&block);
 const rowView=row.summary+attachDockerRecall(row.body,id),blockView=attachDockerRecall(block.body,id);
 const pairs=nativePairs(native),blockStates=[];
 for(const [,state]of pairs)if(state!==blockStates.at(-1))blockStates.push(state);
 const blocksGiveGlobalCounts=new Set(blockStates).size===blockStates.length;
 const stateCounts={};for(const [,state]of pairs)stateCounts[state]=(stateCounts[state]??0)+1;
 const casesDir=path.join(out,'cases',key),candidatesDir=path.join(out,'candidates',key);
 await fs.mkdir(casesDir,{recursive:true});await fs.mkdir(candidatesDir,{recursive:true});
 const candidates={};
 for(const [name,view,globalCounts]of [['rows-with-summary',rowView,true],['blocks',blockView,blocksGiveGlobalCounts]]){
  const parsed=readDockerOperationalView(view);assert(parsed&&parsed.tier==='roster'&&parsed.id===id&&parsed.n===pairs.length);
  assert(verifyDockerOperationalView(view,observation,id));
  assert.deepEqual(parsed.fields.get('Names').map((name,i)=>[name,parsed.fields.get('State(no times)')[i]]),pairs);
  assert.equal(await store.get(parsed.id),native);
  const tokens=count(view),bytes=Buffer.byteLength(view),floorPass=BigInt(tokens)*10n<=BigInt(record.originalTokens)*3n,smallerBytes=bytes<nativeBytes.length;
  candidates[name]={view,tokens,bytes,viewHash:sha(view),globalCounts,installedReaderAccepted:true,exactRecovery:true,floorPass,smallerBytes,eligible:globalCounts&&floorPass&&smallerBytes};
  await fs.writeFile(path.join(candidatesDir,name+'.stdout'),view);
 }
 const eligible=Object.entries(candidates).filter(([,candidate])=>candidate.eligible).sort((a,b)=>a[1].tokens-b[1].tokens||a[1].bytes-b[1].bytes);
 const selected=eligible[0],view=selected?selected[1].view:original,selectedKind=selected?'roster':record.kind;
 let recovered;
 if(selectedKind==='strict'){
  recovered=await recoverBoundDocker(view,boundDir);
 }else{
  const parsed=readDockerOperationalView(view);assert(parsed&&parsed.id===(selected?id:record.rawId));
  assert(verifyDockerOperationalView(view,observation,parsed.id));recovered=await store.get(parsed.id);
 }
 assert.equal(recovered,native);assert(Buffer.from(recovered).equals(nativeBytes));
 assert(BigInt(count(view))*10n<=BigInt(record.originalTokens)*3n);assert(Buffer.byteLength(view)<nativeBytes.length);
 await Promise.all([fs.writeFile(path.join(casesDir,'native.stdout'),nativeBytes),fs.writeFile(path.join(casesDir,'compact.stdout'),view),fs.writeFile(path.join(casesDir,'recovered.stdout'),recovered)]);
 result.records[key]={view,viewHash:sha(view),nativeHash:record.nativeHash,recoveredHash:sha(recovered),recoveryHash:sha(recovered),sourceViewHash:record.viewHash,sourceKind:record.kind,kind:selectedKind,selection:selected?.[0]??'unchanged-current',selectedReason:selected?'qualified-literal-roster-with-global-counts':'no-qualified-literal-roster-retained-current',command:record.command,rows:pairs.length,stateCounts,originalTokens:record.originalTokens,currentTokens:record.selectedTokens,selectedTokens:count(view),changed:view!==original,tierChanged:selectedKind!==record.kind,candidateRawId:id,rawId:selectedKind==='strict'?null:id,rawPublications,reusedRecordSHA256,retainedBoundRecordSHA256,exactRecovery:true,blocksGiveGlobalCounts,candidates};
 await checkpoint();
 console.log(JSON.stringify({key,sourceKind:record.kind,kind:selectedKind,rowTokens:candidates['rows-with-summary'].tokens,blockTokens:candidates.blocks.tokens,blocksGiveGlobalCounts,selectedTokens:count(view),selection:selected?.[0]??'unchanged-current',rawPublications}));
}
assert.deepEqual(await frozenInputHashes(),sourceInputSHA256);
result.complete=true;result.sourceInputFilesUnchanged=true;
result.localNativeTokens=Object.values(result.records).reduce((n,r)=>n+r.originalTokens,0);
result.localCurrentTokens=Object.values(result.records).reduce((n,r)=>n+r.currentTokens,0);
result.localCompactTokens=Object.values(result.records).reduce((n,r)=>n+r.selectedTokens,0);
result.exactRecoveries=Object.values(result.records).filter(r=>r.exactRecovery).length;
result.rawPublications=Object.values(result.records).reduce((n,r)=>n+r.rawPublications,0);
result.tierChanges=Object.values(result.records).filter(r=>r.tierChanged).length;
result.counters={observations:Object.keys(result.records).length,candidatesVerified:Object.values(result.records).reduce((n,r)=>n+Object.keys(r.candidates).length,0),candidateExactRecoveries:Object.values(result.records).reduce((n,r)=>n+Object.values(r.candidates).filter(c=>c.exactRecovery).length,0),selectedExactRecoveries:result.exactRecoveries,rawPublications:result.rawPublications,reusedRawRecords:Object.values(result.records).filter(r=>r.reusedRecordSHA256).length,retainedStrictBindings:Object.values(result.records).filter(r=>r.retainedBoundRecordSHA256).length,changedViews:Object.values(result.records).filter(r=>r.changed).length,tierChanges:result.tierChanges,sourceInputFiles:Object.keys(sourceInputSHA256).length};
await checkpoint();assert.deepEqual(await frozenInputHashes(),sourceInputSHA256);
console.log(JSON.stringify({complete:true,native:result.localNativeTokens,current:result.localCurrentTokens,selected:result.localCompactTokens,counters:result.counters}));
