// Measure the COMPLETE candidate view and independently exercise the installed
// recovery CLI. The old bare-format benchmark remains an immutable comparison.
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import { spawnSync } from "node:child_process";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { corpus } from "./showcase-structural-corpus.mjs";
const [input, tokenRoot, dist, out] = process.argv.slice(2);
assert.ok(input && tokenRoot && dist && out);
const { selectStructuralDocument, decodeStructuralDocument } = await import(pathToFileURL(resolve(dist,"profiles/structural/document.js")).href);
const sha = s => createHash("sha256").update(s).digest("hex");
const read = n => new TextDecoder("utf-8",{fatal:true,ignoreBOM:true}).decode(readFileSync(join(input,n)));
const require = createRequire(join(resolve(tokenRoot),"package.json"));
const enc = require("@dqbd/tiktoken").get_encoding("o200k_base");
const count = s => enc.encode(s,[],[]).length;
const frozen = new Map(corpus(process.cwd()).map(c=>[c.name,c]));
const receipt = JSON.parse(read("receipt.json"));
assert.equal(receipt.results.length,16);
const cli = resolve(dist,"cli/index.js");
const run = (input,args=["recover","structural"]) => spawnSync(process.execPath,[cli,...args],{input:Buffer.isBuffer(input)?input:Buffer.from(input,"utf8"),timeout:10000,maxBuffer:1024*1024});
const reject = (input,args) => {
  const p=run(input,args);
  assert.ifError(p.error); assert.notEqual(p.status,0); assert.equal(p.stdout.length,0); assert.ok(p.stderr.length);
};
const rows=[];
try {
  for(const row of receipt.results){
    const original = frozen.get(row.name.replace(/-valid-duration$/,""));
    assert.ok(original);
    const raw = read(row.name+".native.txt");
    assert.equal(sha(raw),row.nativeSha256);
    const o = {source:"shell", command:original.command, output:raw, termination:{kind:"exited",code:0}, completeness:"complete", presentation:"unknown"};
    const view=selectStructuralDocument(o,count);
    assert.deepEqual(view,selectStructuralDocument(o,count));
    if(view){
      assert.equal(row.admitted,true);
      assert.equal(decodeStructuralDocument(view.text),raw);
      assert.equal(view.originalTokens,count(raw));
      assert.equal(view.viewTokens,count(view.text));
      assert.ok(BigInt(view.viewTokens)*5n<=BigInt(view.originalTokens)*3n);
      assert.ok(Buffer.byteLength(view.text)<Buffer.byteLength(raw));
      const recovered=run(view.text);
      assert.ifError(recovered.error);assert.equal(recovered.status,0,recovered.stderr.toString());assert.equal(recovered.stderr.length,0);
      assert.deepEqual(recovered.stdout,Buffer.from(raw));
      const digestMutation=view.text.replace(/sha256=([a-f0-9])/,(_,c)=>"sha256="+(c==="0"?"1":"0"));
      for(const bad of [view.text.slice(0,-1),digestMutation,view.text.replace("structural v1","structural v2"),
        view.text.replace(/(docker-ps|turbo) sha256=/,(_,p)=>(p==="turbo"?"docker-ps":"turbo")+" sha256="),
        view.text.replace("Recover:","Restore:")]){
        assert.notEqual(bad,view.text);assert.equal(decodeStructuralDocument(bad),undefined);reject(bad);
      }
      reject(Buffer.concat([Buffer.from(view.text),Buffer.from([0xff])]));
      reject(view.text,["recover","structural","extra"]);
      // Even structurally valid edits must fail the original digest.
      const validEdit = view.text.replace(/(sha256=[a-f0-9]{64}\nRecover:[^\n]+\n[\s\S]*?)([a-f0-9]{12})/,(_,p,s)=>p+(s[0]==="0"?"1":"0")+s.slice(1));
      if(validEdit!==view.text){assert.equal(decodeStructuralDocument(validEdit),undefined);reject(validEdit);}
      writeFileSync(join(input,row.name+".document.txt"),view.text);
    }
    for(const change of [{termination:{kind:"exited",code:1}},{termination:{kind:"unknown"}},{completeness:"truncated"},
      {presentation:"terminal-rendered"},{source:"other"},{command:"echo unsupported"}]) assert.equal(selectStructuralDocument({...o,...change},count),undefined);
    rows.push({name:row.name,family:row.family,kind:row.kind,priorAdmitted:row.admitted,admitted:!!view,
      nativeSha256:sha(raw),documentSha256:view?sha(view.text):null,nativeTokens:count(raw),visibleTokens:count(view?.text??raw),
      reductionPct:100*(1-count(view?.text??raw)/count(raw)),nativeBytes:Buffer.byteLength(raw),visibleBytes:Buffer.byteLength(view?.text??raw)});
  }
  reject("x".repeat(131073));
  assert.ok(rows.some(r=>r.family==="docker"&&r.admitted)&&rows.some(r=>r.family==="turbo"&&r.admitted));
  const summary={schema:"hugr-lean/structural-document/1",tokenizer:"o200k_base",rows,admitted:rows.filter(r=>r.admitted).length,
    recovery:"byte-exact CLI and mutation refusal",productionActivation:false,modelRequests:0};
  writeFileSync(out,JSON.stringify(summary,null,2)+"\n");
  console.log(JSON.stringify({admitted:summary.admitted,rows:rows.map(({name,nativeTokens,visibleTokens,reductionPct,admitted})=>({name,nativeTokens,visibleTokens,reductionPct,admitted}))}));
}finally{enc.free();}
