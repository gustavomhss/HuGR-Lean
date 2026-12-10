// Tokenize exact native and visible text from the independent Docker observer.
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
const [folder,tokenRoot]=process.argv.slice(2);
const receipt=JSON.parse(readFileSync(join(folder,"receipt.json"),"utf8"));
const req=createRequire(join(resolve(tokenRoot),"package.json"));
const enc=req("@dqbd/tiktoken").get_encoding("o200k_base");
const count=b=>enc.encode(new TextDecoder("utf-8",{fatal:true,ignoreBOM:true}).decode(b),[],[]).length;
const sha=b=>createHash("sha256").update(b).digest("hex");
try{
  const rows=receipt.rows.map(row=>{
    const raw=readFileSync(join(folder,row.nativeFile)),visible=readFileSync(join(folder,row.visibleFile));
    assert.equal(sha(raw),row.nativeStdoutSHA256);assert.equal(sha(visible),row.visibleSHA256);
    const before=count(raw),after=count(visible);
    if(row.structuralAdmitted){assert.equal(row.exactRecovery,true);assert.ok(after*5<=before*3);}
    if(row.control)assert.deepEqual(raw,visible);
    return {name:row.name,containers:row.containers??null,structuralAdmitted:row.structuralAdmitted,control:!!row.control,
      nativeTokens:before,visibleTokens:after,reductionPct:100*(1-after/before),nativeBytes:raw.length,visibleBytes:visible.length};
  });
  const summary={schema:"hugr-lean/structural-docker-scale-metrics/1",tokenizer:"o200k_base",rows,
    admitted:rows.filter(r=>r.structuralAdmitted).length};
  writeFileSync(join(folder,"metrics.json"),JSON.stringify(summary,null,2)+"\n");
  console.log(JSON.stringify(summary));
}finally{enc.free();}
