// Record cold end-to-end installed CLI process cost independently of the
// reference tokenizer and its large parent heap. No model calls or new gate.
import assert from "node:assert/strict";
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { spawnSync } from "node:child_process";
import { performance } from "node:perf_hooks";
import { corpus } from "./showcase-structural-corpus.mjs";
const [evidence,dist,out]=process.argv.slice(2);
assert.ok(evidence&&dist&&out);
const rows=JSON.parse(readFileSync(join(evidence,"document-receipt.json"),"utf8")).rows.filter(r=>r.admitted);
const originals=new Map(corpus(process.cwd()).map(c=>[c.name,c]));
const temp=mkdtempSync(join(tmpdir(),"lean-installed-cost-"));
const results=[];
try{
  for(const row of rows){
    const c=originals.get(row.name.replace(/-valid-duration$/,""));assert.ok(c);
    const native=readFileSync(join(evidence,row.name+".native.txt")),view=readFileSync(join(evidence,row.name+".document.txt"));
    const samples=[];
    for(let i=0;i<3;i++){
      const receipt=join(temp,"time.txt"),t=performance.now();
      const r=spawnSync("/usr/bin/time",["-f","%M","-o",receipt,process.execPath,resolve(dist,"cli/index.js"),"filter","--command",c.command,"--complete","--exit-code","0"],
        {input:native,timeout:10000,maxBuffer:1024*1024});
      assert.ifError(r.error);assert.equal(r.status,0,r.stderr.toString());assert.equal(r.stderr.length,0);
      assert.deepEqual(r.stdout,view);
      const peakRssKiB=Number(readFileSync(receipt,"utf8").trim());
      assert.ok(Number.isSafeInteger(peakRssKiB)&&peakRssKiB>0);
      samples.push({wallMs:performance.now()-t,peakRssKiB});
    }
    results.push({case:row.name,samples});
  }
  const summary={schema:"hugr-lean/structural-installed-cost/1",scope:"cold installed CLI process including worker; GNU time peak RSS",results,modelRequests:0};
  writeFileSync(out,JSON.stringify(summary,null,2)+"\n");console.log(JSON.stringify(summary));
}finally{rmSync(temp,{recursive:true,force:true});}
