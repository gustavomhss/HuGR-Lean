// Research-only V4 input/oracle boundary. GraphQL and tokenization stay outside
// runtime. The original admission oracle is executed only after its source pin.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {createRequire} from "node:module";
import {readFileSync} from "node:fs";
import {join} from "node:path";
import {isDeepStrictEqual} from "node:util";
import {parseJson} from "../../dist/core/structured-json.js";
import {LABEL,START,MID,END} from "./w05-graphql-direct-render.mjs";
import {expandCompact,verifyCompactView} from "./w05-graphql-compact-render.mjs";
import {verifiedNumericCompactProjection} from "./w05-graphql-numeric-projection.mjs";
import {isFrozenQuery} from "./w05-graphql-inverse.mjs";
import {createTaskV4Fixtures} from "./w05-graphql-task-v4-fixtures.mjs";

export const sha=value=>createHash("sha256").update(value).digest("hex");
export function exact(bytes){
 const text=new TextDecoder("utf-8",{fatal:true,ignoreBOM:true}).decode(bytes);
 assert.ok(Buffer.from(text).equals(bytes));return text;
}
export function loadTaskV4Inputs(deps){
 const require=createRequire(join(deps,"package.json")),g=require("graphql");
 assert.equal(g.version,"16.11.0");
 assert.equal(JSON.parse(readFileSync(join(deps,"node_modules/@dqbd/tiktoken/package.json"),"utf8")).version,"1.0.22");
 const enc=require("@dqbd/tiktoken").get_encoding("o200k_base"),tokens=text=>enc.encode(text,[],[]).length;
 try{
  const {query,cases}=createTaskV4Fixtures(g);
  assert.equal(sha(query),"5734100704c67c9132dcb506b454d99a042aed6b6b77faffa0b8e44d06d1a663");assert.ok(isFrozenQuery(query));
  assert.equal(cases.length,8);assert.equal(new Set(cases.map(c=>c.id)).size,8);
  assert.equal(new Set(cases.map(c=>c.domain)).size,4);
  for(const layout of ["compact","pretty"])assert.equal(cases.filter(c=>c.layout===layout).length,4);
  const frozen=exact(readFileSync(new URL("./w05-graphql-admission-study.mjs",import.meta.url)));
  const helper=frozen.slice(frozen.indexOf("const standardNames="),frozen.indexOf("// Measure a prototype"));
  assert.equal(sha(helper),"ef50b31aaff7d3d21122dfcda5e08a34f63f6ba47eca588551d61e50fa67584c");
  const {validateSource,validateDisplay}=new Function("g","query","assert","isDeepStrictEqual","parseJson","LABEL","START","MID","END",
   helper+"\nreturn {validateSource,validateDisplay};")(g,query,assert,isDeepStrictEqual,parseJson,LABEL,START,MID,END);
  const prepared=cases.map((c,index)=>{
   assert.equal(c.index,index);assert.match(c.id,/^[a-z][a-z0-9-]+$/u);assert.equal(typeof c.source,"string");
   assert.equal(typeof c.task.context,"string");assert.ok(c.task.context.length>0);
   assert.equal(typeof c.task.intent,"string");assert.ok(c.task.intent.length>0);
   const bytes=Buffer.from(c.source);assert.equal(exact(bytes),c.source);
   const sourceOracle=validateSource(c.source);assert.equal(sourceOracle.accepted,true,c.id+": source oracle");
   let refusal=null;const body=verifiedNumericCompactProjection(c.source,query,r=>{refusal=r;});
   assert.equal(refusal,null,c.id);assert.equal(typeof body,"string",c.id+": unsupported new fixture");assert.ok(verifyCompactView(c.source,body));
   const displayOracle=validateDisplay(expandCompact(body),JSON.parse(c.source));
   assert.equal(displayOracle.accepted,true,c.id+": display oracle");
   return {...c,bytes,body,sourceSha256:sha(bytes),sourceBytes:bytes.length,nativeTokens:tokens(c.source),
    bodySha256:sha(body),bodyTokens:tokens(body),sourceOracle,displayOracle};
  });
  return {g,query,cases:prepared,tokens,close:()=>enc.free(),oracle:{graphql:"16.11.0",tokenizer:"@dqbd/tiktoken@1.0.22",encoding:"o200k_base",
   helperSha256:sha(helper),unchangedSourceAndDisplayOracle:true,scope:"Exact source/display reintrospection and compact inverse; private task execution is separate."}};
 }catch(error){enc.free();throw error;}
}
