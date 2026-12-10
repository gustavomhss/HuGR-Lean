import assert from "node:assert/strict";
import {isDeepStrictEqual} from "node:util";
import {parseJson} from "../../dist/core/structured-json.js";
export function normalize(g,doc){
 assert.equal(typeof doc,"string");assert.ok(doc.length<=65536);
 const ast=g.parse(doc,{maxTokens:4096,noLocation:true});
 assert.equal(ast.definitions.length,1);
 assert.equal(ast.definitions[0].kind,"OperationDefinition");
 return {ast,canonical:g.print(ast)};
}
export function grade(g,schema,key,raw){
 const miss={correct:0,questions:7,allCorrect:false,wrongKeys:["documents[0]","documents[1]",...Object.keys(key.facts)],state:"INVALID_JSON"};
 if(typeof raw!=="string"||raw.length>262144||!parseJson(raw))return miss;
 const a=JSON.parse(raw);
 if(!a||Array.isArray(a)||typeof a!=="object"||!isDeepStrictEqual(Object.keys(a).sort(),["documents","facts"]))return {...miss,state:"ANSWER_KEYS"};
 if(!Array.isArray(a.documents)||a.documents.length!==2||!a.facts||typeof a.facts!=="object"||Array.isArray(a.facts)
   ||!isDeepStrictEqual(Object.keys(a.facts).sort(),Object.keys(key.facts).sort()))return {...miss,state:"ANSWER_SHAPE"};
 const wrongKeys=[];
 for(let i=0;i<2;i++){
  let n;
  try{n=normalize(g,a.documents[i]);}catch{wrongKeys.push("documents["+i+"]");continue;}
  // The third GraphQL.js validate argument is rules, not options. Internal
  // validator failures must fail the benchmark, not masquerade as wrong answers.
  if(g.validate(schema,n.ast,undefined,{maxErrors:10}).length||n.canonical!==key.documents[i])wrongKeys.push("documents["+i+"]");
 }
 for(const f of Object.keys(key.facts))if(!isDeepStrictEqual(a.facts[f],key.facts[f]))wrongKeys.push(f);
 return {correct:7-wrongKeys.length,questions:7,allCorrect:wrongKeys.length===0,wrongKeys,state:"GRADED"};
}
