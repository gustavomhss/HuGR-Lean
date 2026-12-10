// Tokenize exact native and visible text from the independent Docker observer.
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
const [folder,tokenRoot,mode]=process.argv.slice(2);
assert.ok(mode===undefined||mode==="--hybrid");
const hybrid=mode==="--hybrid";
const receipt=JSON.parse(readFileSync(join(folder,"receipt.json"),"utf8"));
assert.equal(!!receipt.hybrid,hybrid);
const req=createRequire(join(resolve(tokenRoot),"package.json"));
const enc=req("@dqbd/tiktoken").get_encoding("o200k_base");
const count=b=>enc.encode(new TextDecoder("utf-8",{fatal:true,ignoreBOM:true}).decode(b),[],[]).length;
const sha=b=>createHash("sha256").update(b).digest("hex");
try{
  const rows=receipt.rows.map(row=>{
    const raw=readFileSync(join(folder,row.nativeFile)),visible=readFileSync(join(folder,row.visibleFile));
    assert.equal(sha(raw),row.nativeStdoutSHA256);assert.equal(sha(visible),row.visibleSHA256);
    const before=count(raw),after=count(visible);
    if(row.structuralAdmitted){assert.equal(row.exactRecovery,true);assert.ok(hybrid?after*10<=before*3:after*5<=before*3);}
    if(row.control||(hybrid&&!row.structuralAdmitted))assert.deepEqual(raw,visible);
    return {name:row.name,containers:row.containers??null,structuralAdmitted:row.structuralAdmitted,control:!!row.control,
      nativeTokens:before,visibleTokens:after,reductionPct:100*(1-after/before),nativeBytes:raw.length,visibleBytes:visible.length};
  });
  const summary={schema:"hugr-lean/structural-docker-scale-metrics/1",tokenizer:"o200k_base",rows,
    admitted:rows.filter(r=>r.structuralAdmitted).length};
  // Persist measured refusals even when the non-vacuity gate fails.
  writeFileSync(join(folder,"metrics.json"),JSON.stringify({...summary,hybrid},null,2)+"\n");
  console.log(JSON.stringify(summary));
  if(hybrid)assert.ok(summary.admitted>0,"hybrid route must actually admit at least one real observation");
}finally{enc.free();}
