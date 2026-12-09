import assert from "node:assert/strict";
import { test } from "node:test";
import { encodeSqliteBytecode, decodeSqliteBytecode } from "../src/profiles/sqlite-bytecode.js";

const count = (s: string): number => Buffer.byteLength(s, "utf8");
const json = "[" + Array.from({length:160}, (_,i)=>JSON.stringify({
  addr:i, opcode:i%5?"Column":"Next", p1:i%10,p2:i+7,p3:0,
  p4:i%4===0?'quoted "value", 雪\nnext':null,p5:0,comment:null
})).join(",\n")+"]\n";
const csv="addr,opcode,p1,p2,p3,p4,p5,comment\r\n"+Array.from({length:160},(_,i)=>
  i+","+(i%5?"Column":"Next")+","+(i%10)+","+(i+7)+',0,"quoted ""value"", 雪",0,__NULL__\r\n').join("");

function view(source: string, format: "json"|"csv"): string {
  const result=encodeSqliteBytecode(source,format,count);assert.ok(result);
  return result;
}
test("pure B2 JSON: exact operand lexemes and deterministic bytes",()=>{
  const packed=view(json,"json");assert.match(packed,/^# SQLite bytecode B2 /u);
  assert.equal(decodeSqliteBytecode(packed),json);
  assert.equal(encodeSqliteBytecode(json,"json",count),packed);
});
test("pure B3 CSV: CRLF, quoting and original row order",()=>{
  const packed=view(csv,"csv");assert.match(packed,/^# SQLite bytecode B3 /u);
  assert.equal(decodeSqliteBytecode(packed),csv);
  assert.equal(encodeSqliteBytecode(csv,"csv",count),packed);
});
test("large integer lexemes remain exact",()=>{
  const big="["+Array.from({length:80},(_,i)=>'{"addr":'+i+',"opcode":"Column","p1":'+
    String(9007199254740993n+BigInt(i)*3n)+',"p2":0,"p3":0,"p4":null,"p5":0,"comment":null}').join(",\n")+"]\n";
  assert.equal(decodeSqliteBytecode(view(big,"json")),big);
});
test("unknown, malformed and incomplete source stays native",()=>{
  for(const bad of [json.slice(0,-3),json.replace('"addr":1,','"addr":99,'),
    json.replace('"p5":0','"p5":0,"p5":1'),json.replace('"p5":0','"other":0'),
    json.replaceAll(',"p1":',', "p1":'),json.replace('"Next"','"bad opcode"')])
    assert.equal(encodeSqliteBytecode(bad,"json",count),undefined);
  assert.equal(encodeSqliteBytecode(csv.replace('""value""','"value"'),"csv",count),undefined);
  assert.equal(encodeSqliteBytecode(csv.slice(0,-2),"csv",count),undefined);
  assert.equal(encodeSqliteBytecode(csv,"json",count),undefined);
  assert.equal(encodeSqliteBytecode(csv,"text",count),undefined);
});
test("counter errors and input bounds refuse without replacement",()=>{
  for(const counter of [()=>NaN,()=>0,()=>Infinity,()=>-1,()=>{throw Error("counter");}])
    assert.equal(encodeSqliteBytecode(json,"json",counter),undefined);
  assert.equal(encodeSqliteBytecode(" ".repeat(1024*1024+1),"json",count),undefined);
  const tooMany="addr,opcode,p1,p2,p3,p4,p5,comment\n"+
    Array.from({length:513},(_,i)=>i+",Next,0,0,0,__NULL__,0,__NULL__\n").join("");
  assert.equal(encodeSqliteBytecode(tooMany,"csv",count),undefined);
});
test("invalid digest, header, layout, group order, mask and truncated view reject",()=>{
  const packed=view(csv,"csv"),lines=packed.slice(0,-1).split("\n");
  const mutate=(change:(copy: string[])=>void)=>{
    const copy=[...lines];change(copy);const invalid=copy.join("\n")+"\n";
    assert.notEqual(invalid,packed);assert.equal(decodeSqliteBytecode(invalid),undefined);
  };
  mutate(c=>{c[0]=c[0]!.replace(/[a-f0-9]{64}/u,"0".repeat(64));});
  mutate(c=>{c[0]=c[0]!.replace("bytecode B3","bytecode B2");});
  mutate(c=>{c[2]=c[2]!.replace(/^\[\d+,/u,"[999,");});
  mutate(c=>{const v=JSON.parse(c[2]!);v[2]="z".repeat(v[1])+v[2].slice(v[1]);c[2]=JSON.stringify(v);});
  mutate(c=>{const g=JSON.parse(c[3]!);g[1]=64;c[3]=JSON.stringify(g);});
  assert.equal(decodeSqliteBytecode(packed.slice(0,-1)),undefined);
});
