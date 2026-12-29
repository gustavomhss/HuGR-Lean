import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync,mkdirSync,mkdtempSync,realpathSync,readdirSync,rmSync} from 'node:fs';
import {join,dirname} from 'node:path';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
const dir=dirname(fileURLToPath(import.meta.url)), manifestBytes=readFileSync(join(dir,'manifest.json'));
const sha=b=>createHash('sha256').update(b).digest('hex');
assert.equal(sha(manifestBytes),'102e03f34e022b0512bb46badb1b85a493b144f748514b1084da0503f74ab323');
const manifest=JSON.parse(manifestBytes), index=Number(process.argv[2]);
assert(manifest.cases.length===8&&Number.isInteger(index)&&index>=0&&index<8&&process.argv.length===3);
const c=manifest.cases[index];
assert(/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(c.repo)&&/^\d+$/.test(c.run_id)&&c.attempt===1);
const out=process.env.SANITIZED_OUT;assert(out);
const d=join(process.env.RUNNER_TEMP,'gh-native-bench-tools');
const gh=realpathSync(join(d,'gh/bin/gh')),rtk=realpathSync(join(d,'rtk/rtk')),node=process.execPath;
const lean=join(d,'installed/node_modules/hugr-lean/dist/cli');
const work=mkdtempSync(join(process.env.RUNNER_TEMP,'gh-native-case-')),empty=Buffer.alloc(0);
const encoding=createRequire(import.meta.url)(join(d,'tokenizer/tiktoken.cjs')).get_encoding('o200k_base');
const tokenMemo=new Map();
const record={schema:1,case:c,manifest_sha256:sha(manifestBytes),candidate:process.env.GITHUB_SHA,run:process.env.GITHUB_RUN_ID,run_attempt:process.env.GITHUB_RUN_ATTEMPT,node_version:process.version,tools:manifest.download_pins,external_model_calls:0,status:'started',arms:{},rubric:null};
const historical=JSON.parse(readFileSync(join(dir,'diagnosis-capture-gold.json'),'utf8'))[index];
assert(historical && [1,3,5].includes(index));
const captured=join(work,'sealed-input');mkdirSync(captured,{mode:0o700});
function save(name,b) {
 assert(/^(?:raw|lean|lean-recall|rtk_native|rtk_file_log)\.(?:stdout|stderr)$/.test(name));
 writeFileSync(join(captured,name),b,{mode:0o600,flag:'wx'});
}
function seal() {
 const a=record.arms;
 assert(record.metadata.identity_verified && a.lean.native_args_match && a.lean.input_matched && a.lean.recall.byte_exact);
 assert(a.rtk_native.native_args_match && a.rtk_native.initial_equals_raw && a.rtk_native.raw_stderr_equal);
 assert(a.rtk_file_log.source_file_reread.byte_exact);
 assert(['raw','lean','rtk_native','rtk_file_log'].every(k=>a[k].stderr.bytes===0));
 assert.equal(a.raw.stdout.sha256,historical.raw);
 assert(a.lean.stdout.bytes > 0 && a.lean.stdout.bytes < a.raw.stdout.bytes && a.lean.receipt_count===1);
 record.rtk_file_initial_matches_historical=(a.rtk_file_log.stdout.sha256===historical.rtk_file_log);
 // Receipt IDs may differ with tool state. Same raw + real verified recall is mandatory.
 record.lean_initial_matches_historical=(a.lean.stdout.sha256===historical.lean);
 const names=['raw.stdout','raw.stderr','lean.stdout','lean.stderr','lean-recall.stdout','rtk_native.stdout','rtk_native.stderr','rtk_file_log.stdout','rtk_file_log.stderr'];
 assert.deepEqual(readdirSync(captured).sort(),names.slice().sort());
 const archive=join(work,'views.tgz'),sealed=join(dirname(out),'views.cms');
 mkdirSync(dirname(out),{recursive:true,mode:0o700});
 const tar=spawnSync('/usr/bin/tar',['-czf',archive,'-C',captured,...names],{env:{PATH:'/usr/bin:/bin'},stdio:['ignore','ignore','pipe']});
 assert(tar.status===0);
 const enc=spawnSync('/usr/bin/openssl',['cms','-encrypt','-binary','-outform','DER','-aes-256-gcm','-in',archive,'-out',sealed,join(dir,'diagnosis-recipient.crt')],{env:{PATH:'/usr/bin:/bin'},stdio:['ignore','ignore','pipe']});
 assert(enc.status===0);record.sealed_size=readFileSync(sealed).length;record.sealed_sha256=sha(readFileSync(sealed));assert(record.sealed_size>0);
}
let stage='metadata',ok=false;
const ghToken=process.env.GH_TOKEN;assert(typeof ghToken==='string'&&ghToken.length>0);
delete process.env.GH_TOKEN; delete process.env.GITHUB_TOKEN;
const args=['run','view',c.run_id,'-R',c.repo,'--log','--attempt','1'];
const closeExtra='for f in /proc/$$/fd/[0-9]*; do\n n=$'+'{f##*/}\n case "$n" in 0|1|2) continue ;; esac\n [ -e "$f" ] && exec {n}>&-\ndone\n';
function env(key,auth) {
 const home=join(work,key);mkdirSync(home,{mode:0o700});
 return {HOME:home,XDG_CONFIG_HOME:join(home,'config'),XDG_DATA_HOME:join(home,'data'),XDG_CACHE_HOME:join(home,'cache'),XDG_STATE_HOME:join(home,'state'),
 PATH:[dirname(gh),dirname(rtk),dirname(node),'/usr/bin','/bin'].join(':'),SHELL:'/bin/bash',HUGR_LEAN_REAL_SHELL:'/bin/bash',TERM:'dumb',LANG:'C.UTF-8',LC_ALL:'C.UTF-8',GH_PROMPT_DISABLED:'1',GH_PAGER:'cat',NO_COLOR:'1',RTK_TELEMETRY_DISABLED:'1',...(auth?{GH_TOKEN:ghToken}:{})};
}
function run(executable,argv,e) {
 const start=process.hrtime.bigint();
 const r=spawnSync(executable,argv,{cwd:work,env:e,stdio:['ignore','pipe','pipe'],maxBuffer:64*1024*1024,timeout:180000});
 return {stdout:r.stdout||empty,stderr:r.stderr||empty,exit:r.status,signal:r.signal||null,error:r.error?.code||null,elapsed_ms:Math.round(Number(process.hrtime.bigint()-start)/1e6)};
}
function traced(tag,executable,argv,e) {
 const trace=join(work,'trace-'+tag);
 const r=run('/bin/bash',['-c',closeExtra+'exec "$@"','lean-fixture','strace','-qq','-ff','-s','4096','-e','trace=execve','-o',trace,executable,...argv],e);
 let seen=[];
 for(const f of readdirSync(work).filter(x=>x.startsWith('trace-'+tag+'.'))) {
  for(const line of readFileSync(join(work,f),'utf8').split('\n')){
   const m=/^execve\("([^"]+)", (\[[^\]]*\]), .*?\)\s+= 0$/.exec(line);
   if(m&&m[1]===gh){try{seen.push(JSON.parse(m[2]))}catch{}}
  }
 }
 r.native_executions=seen.length;r.native_args_match=seen.length===1&&JSON.stringify(seen[0].slice(1))===JSON.stringify(args);
 return r;
}
function tokens(b){let h=sha(b);if(!tokenMemo.has(h))tokenMemo.set(h,encoding.encode(b.toString('utf8'),[],[]).length);return tokenMemo.get(h);}
function size(b){return {bytes:b.length,sha256:sha(b),token_proxy:tokens(b),utf8_exact:Buffer.from(b.toString('utf8')).equals(b)};}
function status(r){return r.error?'spawn-'+r.error:r.signal?'signal-'+r.signal:r.exit===0?'exit-zero':'nonzero-exit';}
function meas(r){return {status:status(r),exit:r.exit,signal:r.signal,error:r.error,elapsed_ms:r.elapsed_ms,stdout:size(r.stdout),stderr:size(r.stderr),native_executions:r.native_executions??null,native_args_match:r.native_args_match??null};}
const ansi=/\x1b\[[0-?]*[ -/]*[@-~]|\x1b\][^\x07]*(?:\x07|\x1b\\)/gu;
const clean=s=>s.replace(ansi,'').replaceAll('\r','').replace(/[ \t]+/gu,' ').trim();
const kinds=['error_annotation','warning_annotation','diagnostic_regex'];let markers,rawStderr=empty;
function rubric(raw){
 const sets=Object.fromEntries(kinds.map(k=>[k,new Set()]));
 const unknownJobs=new Set();
 const tally={lines:0,unparsed:0,unknown_step_lines:0,too_short:0,overlong:0,eligible_lines:Object.fromEntries(kinds.map(k=>[k,0]))};
 for(const line of raw.toString('utf8').split('\n')){
  if(!line.trim())continue;
  tally.lines++;const tab=line.split('\t');if(tab.length<3){tally.unparsed++;continue}
  if(tab[1]==='UNKNOWN STEP'){tally.unknown_step_lines++;unknownJobs.add(tab[0])}
  let t=clean(tab.slice(2).join('\t')).replace(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z\s*/u,'');
  let k;
  if(/##\[error\]/iu.test(t)){k='error_annotation';t=t.replace(/^.*?##\[error\]/iu,'')}
  else if(/##\[warning\]/iu.test(t)){k='warning_annotation';t=t.replace(/^.*?##\[warning\]/iu,'')}
  else if(/\b(?:error|errors|fail|failed|failure|failures|fatal|panic|traceback|assertion|exception|segfault|segmentation fault|timed out|timeout|exit code [1-9]\d*)\b/iu.test(t))k='diagnostic_regex';
  if(!k)continue;tally.eligible_lines[k]++;
  t=clean(t);if(t.length<8){tally.too_short++;continue}if(t.length>500){tally.overlong++;continue}sets[k].add(t);
 }
 const unique=Object.fromEntries(kinds.map(k=>[k,sets[k].size]));
 markers=Object.fromEntries(kinds.map(k=>[k,[...sets[k]].map(t=>[sha(Buffer.from(t)),t]).sort((a,b)=>a[0].localeCompare(b[0])||a[1].localeCompare(b[1])).slice(0,250).map(x=>x[1])]));
 const hashes=kinds.flatMap(k=>markers[k].map(t=>k+':'+sha(Buffer.from(t))));
 return {...tally,unknown_step_job_count:unknownJobs.size,zip_fallback_observable:false,unique,selected:Object.fromEntries(kinds.map(k=>[k,markers[k].length])),marker_manifest_sha256:sha(Buffer.from(hashes.join('\n')))};
}
function vis(...b){const s=b.map(x=>clean(x.toString('utf8'))).join('\n');return Object.fromEntries(kinds.map(k=>[k,{matched:markers[k].filter(x=>s.includes(x)).length,total:markers[k].length}]));}
function total(r){return {bytes:r.stdout.length+r.stderr.length,token_proxy_components:tokens(r.stdout)+tokens(r.stderr)};}
function add(a,b){const x=total(a),y=total(b);return {bytes:x.bytes+y.bytes,token_proxy_components:x.token_proxy_components+y.token_proxy_components};}
function candidates(r,tool){
 const v=r.stdout.toString('utf8')+'\n'+r.stderr.toString('utf8');
 return tool==='lean'?[...new Set([...v.matchAll(/\[full output: hugr-lean recall (gh-actions:[a-f0-9]{32})\]/gu)].map(m=>m[1]))]:[...new Set([...v.matchAll(/\brtk recall(?:\s+--full)?\s+([a-fA-F0-9]{8,64})\b/gu)].map(m=>m[1]))];
}
function recallArm(r,tool,e,original,a){
 const ids=candidates(r,tool).filter(id=>!candidates({stdout:original,stderr:empty},tool).includes(id));
 a.receipt_count=ids.length;a.receipt_present=ids.length===1;
 if(ids.length!==1)return;
 const id=ids[0],safe={...e};delete safe.GH_TOKEN;
 if(tool==='rtk'){
  const delta=run(rtk,['recall',id],safe);a.delta={...meas(delta),visibility:vis(r.stdout,r.stderr,delta.stdout,delta.stderr),initial_plus_delta:add(r,delta)};
 }
 const f=tool==='lean'?run(node,[join(lean,'index.js'),'recall',id],safe):run(rtk,['recall',id,'--full'],safe);
 if(tool==='lean' && status(f)==='exit-zero' && f.stdout.equals(original) && f.stderr.length===0)save('lean-recall.stdout',f.stdout);
 a.recall={...meas(f),byte_exact:status(f)==='exit-zero'&&f.stdout.equals(original)&&f.stderr.length===0,visibility:vis(r.stdout,r.stderr,f.stdout,f.stderr),initial_plus_full:add(r,f)};
}
function evalArm(name,r,tool,e,original,fileMode=false){
 if(status(r)==='exit-zero') { save(name+'.stdout',r.stdout);save(name+'.stderr',r.stderr); }
 const a={...meas(r),initial_total:total(r),visibility:vis(r.stdout,r.stderr),initial_equals_raw:r.stdout.equals(original),receipt_count:0,receipt_present:false,recall:null,delta:null};
 record.arms[name]=a;
 if(status(r)==='exit-zero')recallArm(r,tool,e,original,a);
 a.native_original_exact=a.status==='exit-zero'&&(a.initial_equals_raw||a.recall?.byte_exact===true);
 a.raw_stderr_equal=r.stderr.equals(rawStderr);
 a.input_matched=fileMode||(a.native_args_match===true&&a.native_original_exact&&(a.initial_equals_raw?a.raw_stderr_equal:rawStderr.length===0));
 a.activation=a.status!=='exit-zero'?'error':a.initial_equals_raw?'identity':a.recall?.byte_exact===true?'changed-exact-native-recovery':'changed-unverified-native-recovery';
 if(fileMode){const rr=run('/bin/cat',[join(work,'raw.log')],e);
  a.source_file_reread={...meas(rr),byte_exact:status(rr)==='exit-zero'&&rr.stdout.equals(original)&&rr.stderr.length===0,initial_plus_reread:add(r,rr),visibility:vis(r.stdout,r.stderr,rr.stdout,rr.stderr)};
 }
}
function oneArm(name,fn){stage=name;try{fn()}catch(e){record.arms[name]={...(record.arms[name]||{}),harness_failure:{type:e?.name||'Error'},status:'harness-failed'}}}
try{
 const meta=run(gh,['api','--method','GET','repos/'+c.repo+'/actions/runs/'+c.run_id+'/attempts/1'],env('metadata',true));
 record.metadata={status:status(meta),exit:meta.exit,error:meta.error,sha256:sha(meta.stdout)};
 if(status(meta)!=='exit-zero'){record.status='metadata-unavailable';throw Error('meta')}
 const m=JSON.parse(meta.stdout.toString('utf8'));
 assert.equal(String(m.id),c.run_id);assert.equal(m.run_attempt,1);assert.equal(m.status,'completed');assert.equal(m.conclusion,c.conclusion);assert.equal(m.head_sha,c.head_sha);assert.equal(m.workflow_id,c.workflow_id);assert.equal(m.event,c.event);
 record.metadata.identity_verified=true;
 stage='raw';const raw=traced('raw',gh,args,env('raw',true));record.arms.raw=meas(raw);
 if(status(raw)!=='exit-zero'||raw.native_args_match!==true||raw.stdout.length===0){record.status='raw-not-paired';throw Error('raw')}
 const original=raw.stdout;rawStderr=raw.stderr;
 record.historical_raw_match=(sha(original)===historical.raw);
 if(!record.historical_raw_match){record.status='raw-sha-mismatch';throw Error('raw')}
 save('raw.stdout',original);save('raw.stderr',raw.stderr);writeFileSync(join(work,'raw.log'),original,{mode:0o600});
 record.rubric=rubric(original);record.arms.raw.visibility=vis(original,raw.stderr);record.arms.raw.initial_total=total(raw);record.arms.raw.initial_equals_raw=true;record.arms.raw.input_matched=true;record.arms.raw.native_original_exact=true;
 assert(kinds.every(k=>record.arms.raw.visibility[k].matched===record.arms.raw.visibility[k].total));
 oneArm('lean',()=>{const e=env('lean',true);evalArm('lean',traced('lean',node,[join(lean,'shell.js'),'-c','gh '+args.join(' ')],e),'lean',e,original)});
 oneArm('rtk_native',()=>{const e=env('rtk-native',true);evalArm('rtk_native',traced('rtk-native',rtk,['gh',...args],e),'rtk',e,original)});
 oneArm('rtk_file_log',()=>{const e=env('rtk-file',false);evalArm('rtk_file_log',run(rtk,['log',join(work,'raw.log')],e),'rtk',e,original,true)});
 stage='seal';seal();record.status='all-arms-sealed';ok=true;
}catch(e){record.failure={stage,type:e?.name||'Error'};if(record.status==='started')record.status='harness-failed'}
finally{
 encoding.free();rmSync(work,{recursive:true,force:true});
 mkdirSync(dirname(out),{recursive:true});writeFileSync(out,JSON.stringify(record,null,2)+'\n');
 console.log('NATIVE_GH_CASE '+JSON.stringify(record));
}
if(!ok)process.exitCode=2;
