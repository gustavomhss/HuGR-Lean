// Offline probe: installed row grammar, every state explicit, existing raw IDs only.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';

assert.equal(process.argv.length,5,'Usage: node explicit-state-display.mjs source-artifact installed-dist new-out-dir');
const [source,dist,out]=process.argv.slice(2).map(p=>path.resolve(p));
assert(out!==source&&!out.startsWith(source+path.sep));
const sha=b=>createHash('sha256').update(b).digest('hex');
const read=p=>fs.readFile(path.join(source,p));
const sourceBytes=await read('research-display/views.json'),prior=JSON.parse(sourceBytes);
const prepBytes=await read('prepared-views/views.json'),prep=JSON.parse(prepBytes);
assert.equal(sha(sourceBytes),'0a65860a8cadf229f1639a426d9d010f7c564057b13e41137cc44fbb05403cb4');
assert.equal(sha(prepBytes),prior.sourcePreparedManifestSHA256);
assert.equal(prior.complete,true);assert.equal(prior.localCompactTokens,1618);
assert.equal(sha(await read('pack/hugr-lean-0.8.0.tgz')),prep.reportedPackageSHA256);
for(const [file,digest]of Object.entries(prep.installedModuleSHA256))assert.equal(sha(await fs.readFile(path.join(dist,file))),digest,file);
assert.equal(sha(await fs.readFile(path.join(dist,'../package.json'))),prep.installedPackage.manifestSHA256);
const tokenFile=path.join(dist,'cli/structural-tokenizer-assets/tokenizer.cjs');
assert.equal(sha(await fs.readFile(tokenFile)),prep.tokenizerSHA256);
const tokenizer=createRequire(import.meta.url)(tokenFile).open();
const count=s=>tokenizer.encode(s,[],[]).length;
const load=file=>import(pathToFileURL(path.join(dist,file)).href);
const [{dockerStateSummary},{attachDockerRecall},{readDockerOperationalView,verifyDockerOperationalView}]=await Promise.all([
 load('profiles/structural/docker-state-summary.js'),load('profiles/structural/docker-operational-encode.js'),load('profiles/structural/docker-operational-read.js')]);
async function hashes(dir,prefix=''){
 const result={};
 for(const entry of(await fs.readdir(dir,{withFileTypes:true})).sort((a,b)=>a.name.localeCompare(b.name))){
  assert(!entry.isSymbolicLink());const file=path.join(dir,entry.name),name=prefix+entry.name;
  if(entry.isDirectory())Object.assign(result,await hashes(file,name+'/'));
  else{assert(entry.isFile());result[name]=sha(await fs.readFile(file));}
 }
 return result;
}
const sourceInputSHA256={};
for(const folder of ['pack','prepared-views','research-display'])Object.assign(sourceInputSHA256,await hashes(path.join(source,folder),folder+'/'));
assert.equal(Object.keys(sourceInputSHA256).length,67);
function cells(raw){
 assert(raw.endsWith('\n')&&!raw.includes('\r'));
 const lines=raw.slice(0,-1).split('\n'),header=lines.shift();
 const labels=['CONTAINER ID','IMAGE','COMMAND','CREATED','STATUS','PORTS','NAMES'];
 const starts=labels.map(label=>header.indexOf(label));
 assert(starts.every((n,i)=>n>=0&&(!i||n>starts[i-1])));
 const rows=lines.map(line=>starts.map((n,i)=>line.slice(n,starts[i+1]).trimEnd()));
 assert(rows.length>0&&rows.every(row=>row.length===7&&row.every(value=>!/[\t\r\n]/.test(value))));
 return {labels,rows};
}
function state(status){
 if(['Created','Dead','Removal In Progress'].includes(status))return status;
 const ended=/^(Exited|Restarting) \((-?\d+)\) .+ ago$/.exec(status);
 if(ended)return ended[1]+' ('+ended[2]+')';
 const up=/^Up .+?( \((?:Paused|healthy|unhealthy|health: starting)\))?$/.exec(status);
 assert(up,'Unsupported native status');return 'Up'+(up[1]??'');
}
await fs.mkdir(out,{recursive:false});
const result={complete:false,scope:'Offline explicit-state roster presentation using already accepted row grammar and existing raw IDs; no product change, inference, native execution, new raw publication or recovery-function invocation.',policy:'One explicit Name|State candidate per snapshot, with canonical global counts and actual existing footer. Select it if verified, smaller in bytes and at least70percent smaller in complete-view tokens; otherwise retain the previous selection.',sourceArtifact:16569045550,sourceDisplayManifestSHA256:sha(sourceBytes),sourcePreparedManifestSHA256:sha(prepBytes),sourceInputSHA256,installedDist:dist,installedModuleSHA256:prep.installedModuleSHA256,tokenizerSHA256:prep.tokenizerSHA256,recoveryEvidence:'Reused recovered.stdout and existing raw JSON text are compared byte-for-byte with the frozen original; no store/recovery function runs.',records:{}};
for(const [key,record]of Object.entries(prior.records)){
 assert(/^[a-z0-9-]+$/.test(key));
 const nativeBytes=await read('research-display/cases/'+key+'/native.stdout');
 const previous=await read('research-display/cases/'+key+'/compact.stdout');
 const recovered=await read('research-display/cases/'+key+'/recovered.stdout');
 assert.equal(sha(nativeBytes),record.nativeHash);assert.equal(sha(previous),record.viewHash);
 assert(nativeBytes.equals(recovered));assert.equal(sha(recovered),record.recoveredHash);
 const native=new TextDecoder('utf-8',{fatal:true}).decode(nativeBytes);
 assert.equal(count(native),record.originalTokens);assert.equal(count(previous.toString('utf8')),record.selectedTokens);
 const id=record.candidateRawId;assert(/^[a-f0-9]{32}$/.test(id));
 const rawPath='research-display/stores/'+key+'/raw/'+id+'.json';
 const rawBytes=await read(rawPath),rawRecord=JSON.parse(rawBytes);
 assert.equal(rawRecord.format,'hugr-lean/raw/2');assert.equal(rawRecord.id,id);
 assert.equal(rawRecord.text,native);assert(Buffer.from(rawRecord.text).equals(nativeBytes));
 const {labels,rows}=cells(native),pairs=rows.map(row=>[row[6],state(row[4])]);
 assert.equal(rows.length,record.rows);assert.equal(new Set(pairs.map(([name])=>name)).size,rows.length);
 assert(pairs.every(([name,s])=>/^[A-Za-z0-9][A-Za-z0-9_.-]*$/.test(name)&&!s.includes('|')));
 const summary=dockerStateSummary([labels,...rows].map(row=>row.join('\t')).join('\n')+'\n');assert(summary);
 const counts={};for(const [,s]of pairs)counts[s]=(counts[s]??0)+1;
 assert.deepEqual(counts,record.stateCounts);
 const body=[record.command+' partial roster (raw line=row+1)','Name|State',...pairs.map(pair=>pair.join('|'))].join('\n')+'\n';
 const candidate=summary+attachDockerRecall(body,id);
 const parsed=readDockerOperationalView(candidate),observation={source:'shell',command:record.command,output:native,completeness:'complete',presentation:'unknown',termination:{kind:'exited',code:0}};
 assert(parsed&&parsed.tier==='roster'&&parsed.id===id&&parsed.n===rows.length);
 assert(verifyDockerOperationalView(candidate,observation,id));
 assert.deepEqual(parsed.fields.get('Names').map((name,i)=>[name,parsed.fields.get('State(no times)')[i]]),pairs);
 assert(candidate.split('\n').slice(3,-2).every(line=>line.split('|').length===2));
 const candidateTokens=count(candidate),candidateBytes=Buffer.byteLength(candidate);
 const floorPass=BigInt(candidateTokens)*10n<=BigInt(record.originalTokens)*3n;
 const smallerBytes=candidateBytes<nativeBytes.length,selected=floorPass&&smallerBytes;
 const view=selected?candidate:previous.toString('utf8');
 assert(BigInt(count(view))*10n<=BigInt(record.originalTokens)*3n);
 const caseDir=path.join(out,'cases',key),candidateDir=path.join(out,'candidates',key);
 await fs.mkdir(caseDir,{recursive:true});await fs.mkdir(candidateDir,{recursive:true});
 await Promise.all([fs.writeFile(path.join(caseDir,'native.stdout'),nativeBytes),fs.writeFile(path.join(caseDir,'compact.stdout'),view),fs.writeFile(path.join(caseDir,'recovered.stdout'),recovered),fs.writeFile(path.join(candidateDir,'explicit-state.stdout'),candidate)]);
 result.records[key]={command:record.command,rows:rows.length,nativeHash:record.nativeHash,recoveredHash:sha(recovered),sourceKind:record.kind,sourceViewHash:record.viewHash,kind:selected?'roster':record.kind,view,viewHash:sha(view),originalTokens:record.originalTokens,currentTokens:record.selectedTokens,selectedTokens:count(view),changed:view!==previous.toString('utf8'),selection:selected?'explicit-state-roster':'unchanged-current',candidateRawId:id,rawId:selected?id:record.rawId,stateCounts:counts,reusedRecoveryBytesVerified:true,rawRecordSHA256:sha(rawBytes),candidate:{view:candidate,viewHash:sha(candidate),tokens:candidateTokens,bytes:candidateBytes,ceiling:Math.floor(record.originalTokens*3/10),floorPass,smallerBytes,installedReaderAccepted:true,allStatesExplicit:true,selected}};
 console.log(JSON.stringify({key,native:record.originalTokens,current:record.selectedTokens,candidate:candidateTokens,ceiling:Math.floor(record.originalTokens*3/10),selected:count(view),floorPass,selection:result.records[key].selection}));
}
const after={};for(const folder of ['pack','prepared-views','research-display'])Object.assign(after,await hashes(path.join(source,folder),folder+'/'));
assert.deepEqual(after,sourceInputSHA256);
const values=Object.values(result.records);result.complete=true;result.sourceInputFilesUnchanged=true;
result.localNativeTokens=values.reduce((n,r)=>n+r.originalTokens,0);result.localCurrentTokens=values.reduce((n,r)=>n+r.currentTokens,0);result.localCandidateTokens=values.reduce((n,r)=>n+r.candidate.tokens,0);result.localCompactTokens=values.reduce((n,r)=>n+r.selectedTokens,0);
result.counters={observations:values.length,candidates:values.length,installedReaderAccepted:values.length,eligibleCandidates:values.filter(r=>r.candidate.selected).length,changedSelections:values.filter(r=>r.changed).length,reusedRecoveryByteComparisons:values.length,sourceInputFiles:67,newRawPublications:0,recoveryFunctionsInvoked:0,inferenceCalls:0};
await fs.writeFile(path.join(out,'views.json'),JSON.stringify(result,null,2)+'\n');
console.log(JSON.stringify({complete:true,native:result.localNativeTokens,current:result.localCurrentTokens,candidates:result.localCandidateTokens,selected:result.localCompactTokens,counters:result.counters}));
