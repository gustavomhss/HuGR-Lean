// Research presentation only. The installed product reader rejects all six new candidates.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';

assert.equal(process.argv.length,5,'Usage: node ports-display.mjs source-artifact installed-dist new-out-dir');
const [source,dist,out]=process.argv.slice(2).map(p=>path.resolve(p));
assert(out!==source);
for(const protectedRoot of [path.join(source,'frozen'),path.join(source,'explicit-display'),dist])
 assert(out!==protectedRoot&&!out.startsWith(protectedRoot+path.sep),'out-dir must stay outside retained inputs and installed dist');
const sha=b=>createHash('sha256').update(b).digest('hex'),read=name=>fs.readFile(path.join(source,name));
const candidateHashes={
 'a14':'05c8c4cb9847cf90064566f6d117e1bb2a3489da8083bab0507160714cced269',
 'new-2':'5adc3bf0ebaa5eaacf39ce3cfbff1d95c67c47388b80f1b9df6beb3fb0d7baf1',
 'holdout-2':'cce3d8a47b52fff7bbc88592b8256749873d88f3dbfd556b2400c5452cd04235',
 'holdout-3':'de679c3ebbad0419e3ab60bdb8d097a36e9d854be6cb25959a2aa1d9050adca6',
 'holdout-4':'25046ee71b1c7f4a22c984b4b8c4251a7f690581847d38995d0e27ceff197639',
 'holdout-5':'1c6c53c786eb1bdaea10c13db1777b4abb5b2c61bdff68439caacb2851aa3e7c'};
const prepBytes=await read('frozen/prepared-views/views.json'),prep=JSON.parse(prepBytes);
const sourceBytes=await read('explicit-display/views.json'),prior=JSON.parse(sourceBytes);
assert.equal(sha(prepBytes),'b146874edaf786ea3c6916efaf694e0b31eb4d2f45ca9aa28fe70d6e1a260481');
assert.equal(sha(sourceBytes),'c7e08935f479012d88b534fb7af1c8648fa6a819401df266eea74a5f08f50d24');
assert.equal(sha(await read('frozen/pack/hugr-lean-0.8.0.tgz')),prep.reportedPackageSHA256);
for(const [file,digest]of Object.entries(prep.installedModuleSHA256))assert.equal(sha(await fs.readFile(path.join(dist,file))),digest,file);
assert.equal(sha(await fs.readFile(path.join(dist,'../package.json'))),prep.installedPackage.manifestSHA256);
const tokenizerFile=path.join(dist,'cli/structural-tokenizer-assets/tokenizer.cjs');
assert.equal(sha(await fs.readFile(tokenizerFile)),prep.tokenizerSHA256);
const tokenizer=createRequire(import.meta.url)(tokenizerFile).open(),count=text=>tokenizer.encode(text,[],[]).length;
const {readDockerOperationalView,verifyDockerOperationalView}=await import(pathToFileURL(path.join(dist,'profiles/structural/docker-operational-read.js')).href);
async function hashes(dir,prefix=''){
 const result={};
 for(const entry of(await fs.readdir(dir,{withFileTypes:true})).sort((a,b)=>a.name<b.name?-1:a.name>b.name?1:0)){
  assert(!entry.isSymbolicLink());const file=path.join(dir,entry.name),name=prefix+entry.name;
  if(entry.isDirectory())Object.assign(result,await hashes(file,name+'/'));
  else{assert(entry.isFile());result[name]=sha(await fs.readFile(file));}
 }
 return result;
}
async function inputHashes(){
 const result={};for(const folder of ['frozen','explicit-display'])Object.assign(result,await hashes(path.join(source,folder),folder+'/'));
 return result;
}
const sourceInputSHA256=await inputHashes();assert.equal(Object.keys(sourceInputSHA256).length,92);
const sourceInputSetSHA256=sha(JSON.stringify(Object.entries(sourceInputSHA256).sort(([a],[b])=>a<b?-1:a>b?1:0)));
assert.equal(sourceInputSetSHA256,'74a317761d76e1a371da808bc1aaf334f8025aa50807dd3e5a8612e6a30959f1');
function cells(native){
 assert(native.endsWith('\n')&&!native.includes('\r'));
 const lines=native.slice(0,-1).split('\n'),header=lines.shift();
 const starts=['CONTAINER ID','IMAGE','COMMAND','CREATED','STATUS','PORTS','NAMES'].map(label=>header.indexOf(label));
 assert(starts.every((n,i)=>n>=0&&(!i||n>starts[i-1])));
 const rows=lines.map(line=>starts.map((n,i)=>line.slice(n,starts[i+1]).trimEnd()));
 assert(rows.length&&rows.every(row=>row.length===7));return rows;
}
function state(status){
 if(['Created','Dead','Removal In Progress'].includes(status))return status;
 const ended=/^(Exited|Restarting) \((-?\d+)\) .+ ago$/.exec(status);
 if(ended)return ended[1]+' ('+ended[2]+')';
 const up=/^Up .+?( \((?:Paused|healthy|unhealthy|health: starting)\))?$/.exec(status);assert(up);
 return 'Up'+(up[1]??'');
}
await fs.mkdir(out,{recursive:false});
const result={complete:false,scope:'Research-only Name|State|Ports display; the installed product reader rejects every new candidate. No product admission, producer execution, inference, new raw publication or recovery invocation.',
 policy:'One fixed literal Name|State|Ports candidate per snapshot. Research selection requires independent literal-cell equality, smaller bytes and complete-view >=70percent token reduction; otherwise retain prior explicit selection. Product-reader rejection is recorded and is not an admission claim.',
 sourceArtifact:16574453986,sourceCommit:'45d13c72a8a61bf8dbb50815d72c9d7f12c7c15d',sourceRun:'48885772557',
 sourceZIP_SHA256:'761f0fad7670fa6a1311eb53db09c12f3a5db7131ba91ddb8cfe17495380231b',
 sourcePreparedManifestSHA256:sha(prepBytes),sourceDisplayManifestSHA256:sha(sourceBytes),sourceInputSetSHA256,sourceInputSHA256,
 sourceStudy:{planSHA256:'e923da7ac63445f43520f15d5b8310252f12e3965d7cfb434ae4d57c5f91907c',resultSHA256:'b2606775b1b049c61b0bf3cf13d781309afe14caebde9b18e5e981c10c625b97',candidates:18,productEligibleCandidates:0},
 installedDist:dist,installedModuleSHA256:prep.installedModuleSHA256,tokenizerSHA256:prep.tokenizerSHA256,productAdmission:false,
 recoveryEvidence:'Existing recovered.stdout bytes are reused and compared with native; no store/recovery function runs.',records:{}};
for(const [key,expectedHash]of Object.entries(candidateHashes)){
 const record=prior.records[key],nativeBytes=await read('explicit-display/cases/'+key+'/native.stdout');
 const previous=await read('explicit-display/cases/'+key+'/compact.stdout'),recovered=await read('explicit-display/cases/'+key+'/recovered.stdout');
 const retained=await read('explicit-display/candidates/'+key+'/explicit-state.stdout');
 assert.equal(sha(nativeBytes),record.nativeHash);assert.equal(sha(previous),record.viewHash);
 assert.equal(sha(retained),record.candidate.viewHash);assert(nativeBytes.equals(recovered));assert.equal(sha(recovered),record.recoveredHash);
 const native=nativeBytes.toString('utf8'),rows=cells(native),triples=rows.map(row=>[row[6],state(row[4]),row[5]]);
 assert.equal(rows.length,record.rows);assert.equal(new Set(triples.map(row=>row[0])).size,rows.length);
 assert(triples.every(row=>row.every(value=>!/[|\r\n]/.test(value))));
 assert.equal(count(native),record.originalTokens);assert.equal(count(previous.toString('utf8')),record.selectedTokens);
 const retainedText=retained.toString('utf8'),prefix=retainedText.slice(0,retainedText.indexOf('\n')+1);
 const footer=retainedText.match(/\[full output: hugr-lean recall ([a-f0-9]{32})\]\n$/)?.[0];
 assert(prefix.startsWith('State counts: '));assert.equal(footer,'[full output: hugr-lean recall '+record.candidateRawId+']\n');
 const counts={};for(const [,value]of triples)counts[value]=(counts[value]??0)+1;assert.deepEqual(counts,record.stateCounts);
 const body=[record.command+' partial roster (raw line=row+1)','Name|State|Ports',...triples.map(row=>row.join('|'))].join('\n')+'\n';
 const candidate=prefix+body+footer;assert.equal(sha(candidate),expectedHash);
 const lines=candidate.slice(0,-1).split('\n');assert.deepEqual(lines.slice(3,-1).map(line=>line.split('|')),triples);
 assert.equal(lines[0]+'\n',prefix);assert.equal(lines.at(-1)+'\n',footer);
 const observation={source:'shell',command:record.command,output:native,completeness:'complete',presentation:'unknown',termination:{kind:'exited',code:0}};
 assert.equal(readDockerOperationalView(candidate),undefined);assert.equal(verifyDockerOperationalView(candidate,observation,record.candidateRawId),false);
 const candidateTokens=count(candidate),candidateBytes=Buffer.byteLength(candidate);
 const floorPass=candidateTokens*10<=record.originalTokens*3,smallerBytes=candidateBytes<nativeBytes.length,chosen=floorPass&&smallerBytes;
 const view=chosen?candidate:previous.toString('utf8');assert(count(view)*10<=record.originalTokens*3);assert(Buffer.byteLength(view)<nativeBytes.length);
 const caseDir=path.join(out,'cases',key),candidateDir=path.join(out,'candidates',key);await fs.mkdir(caseDir,{recursive:true});await fs.mkdir(candidateDir,{recursive:true});
 await Promise.all([fs.writeFile(path.join(caseDir,'native.stdout'),nativeBytes),fs.writeFile(path.join(caseDir,'compact.stdout'),view),fs.writeFile(path.join(caseDir,'recovered.stdout'),recovered),fs.writeFile(path.join(candidateDir,'state-ports.stdout'),candidate)]);
 result.records[key]={command:record.command,rows:rows.length,nativeHash:record.nativeHash,recoveredHash:sha(recovered),sourceKind:record.kind,sourceViewHash:record.viewHash,
  kind:chosen?'roster':record.kind,view,viewHash:sha(view),originalTokens:record.originalTokens,sourceTokens:record.selectedTokens,selectedTokens:count(view),changed:view!==previous.toString('utf8'),
  selection:chosen?'research-literal-state-ports':'unchanged-explicit',candidateRawId:record.candidateRawId,rawId:chosen?record.candidateRawId:record.rawId,stateCounts:counts,reusedRecoveryBytesVerified:true,
  candidate:{view:candidate,viewHash:sha(candidate),tokens:candidateTokens,bytes:candidateBytes,ceiling:Math.floor(record.originalTokens*3/10),floorPass,smallerBytes,selectedForResearch:chosen,
   installedReaderAccepted:false,installedReaderVerified:false,productAdmission:false,
   researchLiteralVerification:{passed:true,fields:['NAMES','STATUS without elapsed time','PORTS'],rows:rows.length,cells:rows.length*3,blankPorts:triples.filter(row=>row[2]==='').length,
    rowOrderPreserved:true,allStatesExplicit:true,countsPrefixByteIdentical:true,actualFooterByteIdentical:true}}};
 console.log(JSON.stringify({key,native:record.originalTokens,previous:record.selectedTokens,candidate:candidateTokens,selected:count(view),floorPass,installedReaderAccepted:false,selection:result.records[key].selection}));
}
assert.deepEqual(await inputHashes(),sourceInputSHA256);
const values=Object.values(result.records);assert.equal(values.reduce((n,r)=>n+r.rows,0),205);
result.complete=true;result.sourceInputFilesUnchanged=true;result.localNativeTokens=values.reduce((n,r)=>n+r.originalTokens,0);
result.localSourceTokens=values.reduce((n,r)=>n+r.sourceTokens,0);result.localCandidateTokens=values.reduce((n,r)=>n+r.candidate.tokens,0);result.localCompactTokens=values.reduce((n,r)=>n+r.selectedTokens,0);
assert.equal(result.localNativeTokens,8610);assert.equal(result.localSourceTokens,1837);assert.equal(result.localCandidateTokens,2605);assert.equal(result.localCompactTokens,2230);
result.counters={observations:6,rows:205,candidates:6,researchLiteralVerifiedCandidates:6,installedReaderAcceptedCandidates:0,installedReaderRejectedCandidates:6,
 selectedResearchCandidates:values.filter(r=>r.changed).length,reusedRecoveryByteComparisons:6,sourceInputFiles:92,newRawPublications:0,recoveryFunctionsInvoked:0,inferenceCalls:0};
assert.equal(result.counters.selectedResearchCandidates,2);
await fs.writeFile(path.join(out,'views.json'),JSON.stringify(result,null,2)+'\n');
console.log(JSON.stringify({complete:true,localCompactTokens:result.localCompactTokens,productAdmission:false,counters:result.counters}));
