import assert from "node:assert/strict";
import { test } from "node:test";
import { summarize } from "../src/core/summarize.js";
function report(rows:string[], start=1, suffix="") {
  return "<path>/repo/雪.ts</path>\n<type>file</type>\n<content>\n"+rows.map((r,i)=>`${start+i}: ${r}`).join("\n")+ `\n(End of file - total ${start+rows.length-1} lines)\n</content>`+suffix;
}
for (const [rows,suffix,cap] of [
  [["⚙".repeat(3000)], "", 120],
  [["z".repeat(6000),"tiny"], "", 400],
  [["one","two","three"], "\n<system-reminder>"+"required ".repeat(1500)+"</system-reminder>", 600],
  [["one","two"], "", 0],
] as const) test("unsatisfiable whole-row cap "+cap,()=> {
  const original=report([...rows],1,suffix);
  const result=summarize({tool:"read",output:original},{readCapBytes:cap});
  assert.equal(result.status,"unchanged");
  assert.equal(result.outputBytes,Buffer.byteLength(original));
});
for(const start of [1, 99_999_997, Number.MAX_SAFE_INTEGER-200]) for(const keep of [true,false]) test(`unicode cap ${start} retain numbers ${keep}`,()=>{
  const rows=Array.from({length:100},(_,i)=>`const u${i} = "${"🧭é".repeat(9)}";`);
  const suffix="\n<system-reminder>Keep this exact.</system-reminder>";
  const original=report(rows,start,suffix), cap=890;
  const r=summarize({tool:"read",output:original},{readCapBytes:cap,readLineNumbers:keep});
  assert.equal(r.status,"summarized");
  if(r.status!=="summarized") return;
  assert.ok(Buffer.byteLength(r.replacement)<=cap);
  assert.ok(r.replacement.endsWith(suffix));
  const footer=/Showing lines (\d+)-(\d+)\. Use offset=(\d+) to continue/.exec(r.replacement);
  assert.ok(footer); assert.equal(Number(footer[1]),start); assert.equal(Number(footer[3]),Number(footer[2])+1);
  const count=Number(footer[2])-start+1; assert.ok(count>0&&count<rows.length);
  for (const line of rows.slice(0,count)) assert.ok(r.replacement.includes(line));
  assert.ok(!r.replacement.includes(rows[count]!));
  assert.ok(!r.replacement.includes("\ufffd"));
});
for(const start of [0,Number.MAX_SAFE_INTEGER]) test(`refuse invalid line interval ${start}`,()=>{
  const r=summarize({tool:"read",output:report(["one","two","three"],start)},{readCapBytes:100});
  assert.equal(r.status,"unchanged");
});
