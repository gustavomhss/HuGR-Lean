import test from "node:test";
import assert from "node:assert/strict";
import {encodeDescriptionDictionary,decodeDescriptionDictionary} from "../scripts/dominance/w05-graphql-description-dictionary.mjs";

const HEADER="# Description dictionary v1: listed symbols inside quoted strings expand to their definitions; definitions may use earlier symbols. Other bytes are literal.\n";
const START="# DICTIONARY SCHEMA\n";
function fixture(values){let body="schema{query:Root}\n",ranges=[];for(const[i,value]of values.entries()){const literal=JSON.stringify(value),start=body.length;body+=literal+` type T${i}{field(arg:String="untouched"):String}\n`;ranges.push({start,end:start+literal.length});}return {body,ranges};}

test("generic dictionary preserves full body, escaped descriptions, ordering and untouched defaults",()=>{
 const values=Array.from({length:18},(_,i)=>`A deliberately repeated description fragment for the independent generic fixture. Item ${i}: "quoted", newline\n and café.`);
 const {body,ranges}=fixture(values),first=encodeDescriptionDictionary(body,ranges,s=>s.length),second=encodeDescriptionDictionary(body,ranges,s=>s.length);
 assert.ok(first.changed);assert.deepEqual(first,second);assert.equal(decodeDescriptionDictionary(first.body),body);assert.ok(first.body.includes('arg:String="untouched"'));
});
test("the encoder avoids symbols already literal in the original body",()=>{
 const values=Array.from({length:18},(_,i)=>`α literal. A long repeated explanatory phrase which occurs in every independent item. ${i}`);
 const {body,ranges}=fixture(values),encoded=encodeDescriptionDictionary(body,ranges,s=>s.length);
 assert.ok(encoded.changed);assert.ok(encoded.rules.every(x=>x.symbol!=="α"));assert.equal(decodeDescriptionDictionary(encoded.body),body);
});
test("independent packet decodes earlier definitions, escaped quotes and exact Unicode",()=>{
 const packet=HEADER+'# α="a quoted \\"word\\" "\n'.replaceAll('\\\\"','\\"')+'# β="αphrase"\n'+START+'"β" type X{field:String}\n';
 assert.equal(decodeDescriptionDictionary(packet),'"a quoted \\"word\\" phrase" type X{field:String}\n'.replaceAll('\\\\"','\\"'));
});
test("duplicate, forward, cyclic and unquoted references are rejected",()=>{
 for(const definitions of ['# α="x"\n# α="y"\n','# α="β"\n# β="x"\n','# α="α"\n'])assert.throws(()=>decodeDescriptionDictionary(HEADER+definitions+START+'"α"'));
 assert.throws(()=>decodeDescriptionDictionary(HEADER+'# α="text"\n'+START+'α type X{}'));
});
test("expanded output has a finite bound even when the packet is smaller",()=>{
 const packet=HEADER+'# α='+JSON.stringify('x'.repeat(600000))+'\n'+START+'"αα"';
 assert.throws(()=>decodeDescriptionDictionary(packet));
});
test("ambiguous or noncanonical input ranges fail rather than reinterpret source bytes",()=>{
 const f=fixture(["some text"]);
 assert.throws(()=>encodeDescriptionDictionary(f.body,[f.ranges[0],f.ranges[0]],s=>s.length));
 assert.throws(()=>encodeDescriptionDictionary('"\\u0061"',[{start:0,end:8}],s=>s.length));
});
test("unprofitable descriptions preserve the original body without adding a legend",()=>{
 const f=fixture(["Short."]),result=encodeDescriptionDictionary(f.body,f.ranges,s=>s.length);
 assert.equal(result.changed,false);assert.equal(result.body,f.body);assert.deepEqual(result.rules,[]);
});
