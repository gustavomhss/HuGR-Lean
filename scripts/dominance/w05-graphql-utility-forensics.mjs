// Audit immutable V2 grades without regrading, model calls or operation execution.
import assert from "node:assert/strict";
import {isDeepStrictEqual} from "node:util";
import {createHash} from "node:crypto";
import {createRequire} from "node:module";
import {readFileSync,writeFileSync,mkdirSync} from "node:fs";
import {join,resolve} from "node:path";
import {grade,normalize} from "./w05-graphql-utility-v2-grade.mjs";
const [packetArg,keyArg,evidenceArg,rawArg,gradedArg,outArg,depsArg]=process.argv.slice(2);
assert.ok(depsArg);const [packet,keyDir,evidence,raw,graded,out,deps]=[packetArg,keyArg,evidenceArg,rawArg,gradedArg,outArg,depsArg].map(x=>resolve(x));
mkdirSync(out,{recursive:true});
const g=createRequire(join(deps,"package.json"))("graphql");assert.equal(g.version,"16.11.0");
const PIN="18c570da4506ab654956cbd7a1ea7403681874bb",TRIAL="w05-graphql-sdl-intent-v2";
const sha=b=>createHash("sha256").update(b).digest("hex");
const read=p=>JSON.parse(readFileSync(p,"utf8"));
const manifest=read(join(packet,"manifest.json")),key=read(join(keyDir,"answer-key.json")),ev=read(join(raw,"evaluation.json")),pre=read(join(raw,"preflight.json")),report=read(join(graded,"report.json"));
assert.equal(ev.candidate,PIN);assert.equal(report.candidate,PIN);assert.equal(report.disposition,"FIRST_SCREEN_HOLD");
assert.equal(ev.trial,TRIAL);assert.equal(key.trial,TRIAL);assert.equal(manifest.trial,TRIAL);
assert.equal(report.submitted,16);assert.equal(report.answers,16);assert.equal(report.knownCostUsd,0);assert.equal(report.unknownCostRequests,0);
assert.equal(ev.manifestSha,sha(readFileSync(join(packet,"manifest.json"))));assert.equal(pre.manifestSha,ev.manifestSha);
const M=new Map(manifest.tasks.map(t=>[t.task_id,t])),K=new Map(key.tasks.map(t=>[t.task_id,t])),R=new Map(ev.records.map(t=>[t.id,t])),P=new Map(pre.tasks.map(t=>[t.id,t])),G=new Map(report.results.map(t=>[t.id,t]));
for(const m of [M,K,R,P,G]){assert.equal(m.size,16);assert.deepEqual([...m.keys()].sort(),[...M.keys()].sort());}
function diff(a,b,path="",out=[]){
 if(isDeepStrictEqual(a,b))return out;
 if(a!==null&&b!==null&&typeof a==="object"&&typeof b==="object"&&Array.isArray(a)===Array.isArray(b)){
  const ks=new Set([...Object.keys(a),...Object.keys(b)]);
  for(const k of ks)diff(a[k],b[k],path+"/"+k,out);
 }else out.push({path,expected:a??null,actual:b??null,expectedType:typeof a,actualType:typeof b});
 return out;
}
const misses=[],sums={original:{correct:0,total:0,tasks:0},candidate:{correct:0,total:0,tasks:0}};
for(const [id,k] of K){
 const m=M.get(id),r=R.get(id),pf=P.get(id),gr=G.get(id);
 const bytes=readFileSync(join(packet,m.file));assert.equal(sha(bytes),m.prompt_sha256);assert.equal(m.prompt_sha256,r.promptSha);assert.equal(r.promptSha,pf.promptSha);assert.equal(r.bodySha,pf.bodySha);
 const q=JSON.parse(bytes);assert.equal(q.task_id,id);assert.equal(sha(q.stdout),k.visibleSha);
 const native=readFileSync(join(evidence,"captures",k.pair+".stdout"),"utf8");
 assert.equal(sha(native),k.sourceSha);
 const view=readFileSync(join(evidence,"views",k.pair+".sdl"),"utf8");
 assert.equal(q.stdout,k.arm==="original"?native:view);
 const schema=g.buildClientSchema(JSON.parse(native).data);
 const body=readFileSync(join(raw,"provider",id+".body")),answer=readFileSync(join(raw,"responses",id+".json"));
 assert.equal(sha(body),r.responseSha);assert.equal(sha(answer),r.answerSha);assert.equal(r.finishReason,"stop");assert.equal(r.state,"ANSWER_RECEIVED");
 const provider=JSON.parse(body);assert.deepEqual(provider.usage,r.usage);assert.deepEqual(r.usage,gr.usage);assert.equal(provider.choices[0].message.content,answer.toString("utf8"));
 const got=grade(g,schema,k,answer.toString("utf8"));
 assert.deepEqual([got.correct,got.questions,got.allCorrect,got.wrongKeys],[gr.correct,gr.questions,gr.allCorrect,gr.wrongKeys]);
 const s=sums[k.arm];s.correct+=got.correct;s.total+=r.usage.total_tokens;s.tasks+=Number(got.allCorrect);
 if(got.allCorrect)continue;
 const response=JSON.parse(answer);
 for(const f of got.wrongKeys){
  assert.match(f,/^documents\[[01]\]$/u);
  const i=Number(f[10]),expected=k.documents[i],actual=response.documents[i];
  const exp=normalize(g,expected);let norm=null,validationErrors=[],parseError=null;
  try{norm=normalize(g,actual);}catch(e){parseError=String(e);}
  if(norm)validationErrors=g.validate(schema,norm.ast).map(e=>e.message);
  const differences=norm?diff(exp.ast,norm.ast):[];
  const record={id,pair:k.pair,arm:k.arm,question:f,intent:q.questions[i],expected,actual,canonicalActual:norm?.canonical??null,validationErrors,parseError,differences};
  misses.push(record);
  console.log("EXACT_MISS "+JSON.stringify(record));
 }
}
assert.deepEqual(sums,{original:{correct:56,total:119392,tasks:8},candidate:{correct:55,total:41884,tasks:7}});
assert.equal(misses.length,1);assert.equal(misses[0].pair,"library-compact");assert.equal(misses[0].arm,"candidate");assert.equal(misses[0].question,"documents[0]");
writeFileSync(join(out,"forensics.json"),JSON.stringify({sourceCandidate:PIN,sourceRun:48646928583,disposition:"FIRST_SCREEN_HOLD_RETAINED",sums,misses,modelCalls:0},null,2)+"\n");
console.log("FORENSICS "+JSON.stringify({receipts:16,strictGradesReproduced:16,misses:misses.length,modelCalls:0,disposition:"FIRST_SCREEN_HOLD_RETAINED"}));
