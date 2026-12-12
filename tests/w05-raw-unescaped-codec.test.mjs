// Correctness only for the additive research codec. No storage integration,
// provider request or performance measurement is part of this test module.
import assert from "node:assert/strict";
import {test} from "node:test";
import {encodeUnescapedRecord,scanUnescapedRecord,decodeUnescapedRecord} from "../scripts/dominance/w05-raw-unescaped-codec.mjs";

const ID="0123456789abcdef0123456789abcdef",OTHER="f".repeat(32);
const MAGIC=Buffer.from("HUGR-LEAN/RAW/3\n","ascii"),PREFIX=20;
const FORMAT2="hugr-lean/raw/2",FORMAT3="hugr-lean/raw/3";
const fields={id:ID,createdAt:1700000000000,expiresAt:1700604800000};
const encode=text=>encodeUnescapedRecord({...fields,text});
function split(bytes){
  const size=bytes.readUInt32BE(16);
  return {header:JSON.parse(bytes.subarray(PREFIX,PREFIX+size).toString("utf8")),payload:bytes.subarray(PREFIX+size)};
}
function frame(header,payload=Buffer.alloc(0)){
  const bytes=Buffer.isBuffer(header)?header:Buffer.from(typeof header==="string"?header:JSON.stringify(header));
  const size=Buffer.alloc(4);size.writeUInt32BE(bytes.length);
  return Buffer.concat([MAGIC,size,bytes,payload]);
}
function unchanged(bytes,fn){const before=Buffer.from(bytes);try{return fn();}finally{assert.deepEqual(bytes,before);}}
function rejects(bytes,expectedId=ID,error){
  for(const reader of [scanUnescapedRecord,decodeUnescapedRecord])unchanged(bytes,()=>assert.throws(()=>reader(bytes,expectedId),error));
}

test("raw/3 wire format is exactly the frozen bounded header and unescaped payload",()=>{
  const text='quotes " and slash \\ plus\r\n\0',bytes=encode(text),parts=split(bytes);
  assert.deepEqual(bytes.subarray(0,16),MAGIC);
  assert.deepEqual(parts.header,{format:FORMAT3,...fields,payloadBytes:Buffer.byteLength(text,"utf8")});
  assert.deepEqual(parts.payload,Buffer.from(text,"utf8"));
  assert.equal(bytes.readUInt32BE(16),Buffer.byteLength(JSON.stringify(parts.header)));
  assert.ok(bytes.readUInt32BE(16)<=512);
  assert.equal(bytes.length,PREFIX+bytes.readUInt32BE(16)+parts.payload.length);
  assert.deepEqual(scanUnescapedRecord(bytes,ID),{format:FORMAT3,...fields,bytes:bytes.length});
});

test("valid text boundaries preserve exact strings, including payload BOM and controls",()=>{
  const cases=["","plain ASCII","\0","\r\n\n\r",'"\\/\b\f\t',
    String.fromCharCode(...Array.from({length:32},(_,i)=>i)),
    "\ufeff","\ufeff\ufeffstart\ufeffend","é e\u0301 中 🔥",
    "\u007f\u0080\u07ff\u0800\ud7ff\ue000\uffff\u{10000}\u{10ffff}",
    "\u2028\u2029",'literal \\uD800 and \\n',"end 🔥".repeat(16384)];
  for(const text of cases){
    const input=Object.freeze({...fields,text}),bytes=encodeUnescapedRecord(input);
    unchanged(bytes,()=>{
      const metadata=scanUnescapedRecord(bytes,ID),record=decodeUnescapedRecord(bytes,ID);
      assert.equal(metadata.format,FORMAT3);assert.equal(metadata.bytes,bytes.length);
      assert.deepEqual(record,{...metadata,text});assert.deepEqual(input,{...fields,text});
      assert.deepEqual(split(bytes).payload,Buffer.from(text,"utf8"));
    });
  }
});

test("safe timestamp endpoints include zero and the maximum safe deadline",()=>{
  for(const times of [{createdAt:0,expiresAt:1},{createdAt:Number.MAX_SAFE_INTEGER-1,expiresAt:Number.MAX_SAFE_INTEGER}]){
    const bytes=encodeUnescapedRecord({id:ID,...times,text:"boundary"});
    assert.deepEqual(decodeUnescapedRecord(bytes,ID),{format:FORMAT3,id:ID,...times,bytes:bytes.length,text:"boundary"});
  }
});

test("every lone-surrogate class writes the exact legacy serialization",()=>{
  for(const text of ["\ud800","\udbff","\udc00","\udfff","prefix\ud800suffix","\ud800\ud800\udc00","\udc00\ud800","\ufeff\udfff\0🔥"]){
    const bytes=encode(text),expected=Buffer.from(JSON.stringify({format:FORMAT2,...fields,text}),"utf8");
    assert.deepEqual(bytes,expected);
    unchanged(bytes,()=>{
      assert.deepEqual(scanUnescapedRecord(bytes,ID),{format:FORMAT2,...fields,bytes:bytes.length});
      assert.equal(decodeUnescapedRecord(bytes,ID).text,text);
    });
  }
  assert.equal(scanUnescapedRecord(encode("\ud800\udc00"),ID).format,FORMAT3,"a valid pair must not take the legacy fallback");
});

test("raw/2 accepts original noncanonical JSON and duplicate-member semantics without rewriting",()=>{
  const examples=[
    JSON.stringify({text:"reordered",expiresAt:2,id:ID,format:FORMAT2,createdAt:0},null,2),
    '\ufeff \n{"format":"hugr-lean/raw/2","id":"'+ID+'","createdAt":0e0,"expiresAt":2.0,"t\\u0065xt":"\\uFEFF\\ud800"}\n',
    '{"format":"hugr-lean/raw/2","id":"'+OTHER+'","id":"'+ID+'","createdAt":99,"createdAt":0,"expiresAt":2,"text":"first","text":"last"}',
    '{"format":"hugr-lean/raw/2","id":"'+ID+'","createdAt":-0,"expiresAt":2,"text":"negative zero metadata"}'
  ];
  for(const encoded of examples){
    const bytes=Buffer.from(encoded),parsed=JSON.parse(encoded.replace(/^\ufeff/u,""));
    unchanged(bytes,()=>{
      const expected={format:FORMAT2,id:ID,createdAt:parsed.createdAt,expiresAt:parsed.expiresAt,bytes:bytes.length};
      assert.deepEqual(scanUnescapedRecord(bytes,ID),expected);
      assert.deepEqual(decodeUnescapedRecord(bytes,ID),{...expected,text:parsed.text});
    });
  }
});

test("raw/2 still rejects malformed UTF-8, JSON, IDs, schema and deadlines",()=>{
  rejects(Buffer.from([0xff]),ID,TypeError);
  rejects(Buffer.from('{"format":'),ID,SyntaxError);
  const good={format:FORMAT2,...fields,text:"keep"};
  for(const changed of [null,[],{...good,format:"hugr-lean/raw/1"},{...good,id:OTHER},{...good,text:null},
    {...good,createdAt:-1},{...good,createdAt:0.5},{...good,expiresAt:fields.createdAt},
    {...good,expiresAt:Number.MAX_SAFE_INTEGER+1},{...good,extra:true}]){
    rejects(Buffer.from(JSON.stringify(changed)),ID,{message:"Invalid raw record"});
  }
});

test("raw/3 rejects every truncation and both extra-byte and declared-length mismatches",()=>{
  const bytes=encode("boundaries 🔥\0");
  for(let n=0;n<bytes.length;n++)rejects(Buffer.from(bytes.subarray(0,n)));
  rejects(Buffer.concat([bytes,Buffer.from("x")]),ID,{message:"Raw/3 payload length mismatch"});
  const {header,payload}=split(bytes);
  for(const payloadBytes of [0,payload.length-1,payload.length+1,Number.MAX_SAFE_INTEGER]){
    rejects(frame({...header,payloadBytes},payload),ID,{message:"Raw/3 payload length mismatch"});
  }
});

test("raw/3 bounds header length before decoding it",()=>{
  for(const declared of [0,513,0xffffffff]){
    const bytes=encode("length");bytes.writeUInt32BE(declared,16);
    rejects(bytes,ID,{name:"RangeError",message:"Raw/3 header length is invalid"});
  }
  rejects(frame(Buffer.alloc(512,0x20)),ID,SyntaxError);
  const bytes=encode("header UTF-8"),size=bytes.readUInt32BE(16);bytes[PREFIX+size-2]=0xff;
  rejects(bytes,ID,TypeError);
});

test("corrupt or unknown frame magic never becomes a valid legacy record",()=>{
  for(const offset of [0,7,14,15]){
    const bytes=encode("format marker");bytes[offset]^=1;rejects(bytes);
  }
  rejects(Buffer.concat([Buffer.from("\ufeff"),encode("unexpected outer BOM")]));
});

test("raw/3 validates expected ID, complete header schema and safe ordered timestamps",()=>{
  const {header,payload}=split(encode("metadata"));
  rejects(frame({...header,id:OTHER},payload),ID,{message:"Raw/3 identifier mismatch"});
  const changes=[{format:FORMAT2},{format:"unknown"},{id:"A".repeat(32)},{id:ID+"\n"},{id:"../escape"},
    {createdAt:-1},{createdAt:0.5},{createdAt:"0"},{createdAt:Number.MAX_SAFE_INTEGER+1},
    {expiresAt:header.createdAt},{expiresAt:header.createdAt-1},{expiresAt:true},
    {expiresAt:header.expiresAt+0.5},{expiresAt:Number.MAX_SAFE_INTEGER+1},
    {payloadBytes:-1},{payloadBytes:0.5},{payloadBytes:"8"},{payloadBytes:null},{extra:true}];
  for(const change of changes)rejects(frame({...header,...change},payload),ID,{message:"Invalid raw/3 header"});
  for(const omitted of Object.keys(header)){
    const copy={...header};delete copy[omitted];rejects(frame(copy,payload),ID,{message:"Invalid raw/3 header"});
  }
  for(const value of [null,[],true,0,"text"])rejects(frame(JSON.stringify(value),payload),ID,{message:"Invalid raw/3 header"});
});

test("raw/3 rejects ambiguous or noncanonical metadata even when JSON.parse accepts it",()=>{
  const {header,payload}=split(encode("canonical")),canonical=JSON.stringify(header);
  const variants=[" "+canonical,canonical+"\n",JSON.stringify({...header},null,2),
    JSON.stringify({id:header.id,format:header.format,createdAt:header.createdAt,expiresAt:header.expiresAt,payloadBytes:header.payloadBytes}),
    canonical.replace('"id"','"\\u0069d"'),canonical.replace('"createdAt":1700000000000','"createdAt":1.7e12'),
    canonical.replace('"id":','"id":"'+OTHER+'","id":'),
    canonical.replace('"payloadBytes":','"payloadBytes":999,"payloadBytes":')];
  for(const encoded of variants)rejects(frame(encoded,payload),ID,{message:"Noncanonical raw/3 header"});
  rejects(frame("\ufeff"+canonical,payload),ID,SyntaxError);
});

test("full payload UTF-8 validation rejects early, middle and late invalid sequences",()=>{
  const invalid=[Buffer.from([0xff]),Buffer.from([0x80]),Buffer.from([0xc0,0xaf]),Buffer.from([0xe2,0x82]),
    Buffer.from([0xed,0xa0,0x80]),Buffer.from([0xf0,0x80,0x80,0x80]),Buffer.from([0xf4,0x90,0x80,0x80])];
  const {header}=split(encode("")),padding=Buffer.alloc(65537,0x61);
  for(const bytes of invalid)for(const [left,right] of [[Buffer.alloc(0),padding],[padding,padding],[padding,Buffer.alloc(0)]]){
    const payload=Buffer.concat([left,bytes,right]);
    rejects(frame({...header,payloadBytes:payload.length},payload),ID,{name:"TypeError",message:"Invalid raw/3 payload UTF-8"});
  }
});

test("a later read validates changed input bytes again; metadata owns no payload proof",()=>{
  const bytes=encode("fresh validation"),first=scanUnescapedRecord(bytes,ID);
  assert.deepEqual(Object.keys(first),["format","id","createdAt","expiresAt","bytes"]);
  bytes[bytes.length-1]=0xff;
  rejects(bytes,ID,{name:"TypeError",message:"Invalid raw/3 payload UTF-8"});
  assert.deepEqual(first,{format:FORMAT3,...fields,bytes:bytes.length});
});

test("invalid encoder and reader inputs reject without altering caller data",()=>{
  for(const record of [null,[],"text",{...fields,text:4},{...fields,id:OTHER+"\n",text:"x"},
    {...fields,createdAt:-1,text:"x"},{...fields,expiresAt:fields.createdAt,text:"x"}]){
    assert.throws(()=>encodeUnescapedRecord(record),TypeError);
  }
  for(const reader of [scanUnescapedRecord,decodeUnescapedRecord]){
    for(const id of [undefined,null,"",OTHER+"\n","../escape",32])assert.throws(()=>reader(encode("x"),id),TypeError);
    assert.throws(()=>reader(new Uint8Array([1]),ID),TypeError);
  }
});
