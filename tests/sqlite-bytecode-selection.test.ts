import assert from "node:assert/strict";
import { test } from "node:test";
import { decodeSqliteBytecode, encodeSqliteBytecode } from "../src/profiles/sqlite-bytecode.js";
import { selectSqliteBytecode, sqliteBytecodeSelectionCost as cost } from "../src/profiles/sqlite-bytecode-selection.js";

test("fixed selection-cost classes, Unicode and run boundaries",()=>{
  for(const [input,expected] of [
    ["",0],["1234567",3],["abcd_",2],["A12, xyz",5],["雪😀",2],
    ["123abc456",3],["abc_1234",3],["\r\n\t ",2],[",;!?",2],
    ["ab雪cd",3],["12😀34",3],["a b",3],["-1.25",4]
  ] as const) assert.equal(cost(input),expected,input);
});
const rows=Array.from({length:160},(_,i)=>({addr:i,opcode:i%5?"Column":"Next",
  p1:i%10,p2:i+7,p3:0,p4:i%4===0?'quoted "value", 雪\nnext':null,p5:0,comment:null}));
const json="["+rows.map(r=>JSON.stringify(r)).join(",\n")+"]\n";
const csv="addr,opcode,p1,p2,p3,p4,p5,comment\r\n"+rows.map(r=>
  r.addr+","+r.opcode+","+r.p1+","+r.p2+',0,"quoted ""value"", 雪",0,__NULL__\r\n').join("");
for(const [format,source] of [["json",json],["csv",csv]] as const){
  test("fixed "+format+" selection matches explicit cost and restores exact bytes",()=>{
    const view=selectSqliteBytecode(source,format);assert.ok(view);
    assert.equal(view,encodeSqliteBytecode(source,format,cost));
    assert.equal(selectSqliteBytecode(source,format),view);
    assert.equal(decodeSqliteBytecode(view),source);
    assert.ok(Buffer.byteLength(view)<Buffer.byteLength(source));
    assert.ok(cost(view)<cost(source));
  });
}
test("selection does not extend codec admission",()=>{
  assert.equal(selectSqliteBytecode(json,"text"),undefined);
  assert.equal(selectSqliteBytecode(csv,"json"),undefined);
  assert.equal(selectSqliteBytecode(csv.slice(0,-1),"csv"),undefined);
  assert.equal(selectSqliteBytecode(json.replace('"addr":1,','"addr":999,'),"json"),undefined);
  assert.equal(selectSqliteBytecode(" ".repeat(1024*1024+1),"json"),undefined);
});
