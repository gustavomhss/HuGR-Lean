// Bounded semantic grading for a caller's task, not a preferred query spelling.
// Only parser/schema errors are exposed in repair diagnostics; private worlds,
// reference operations and expected values stay in the offline evaluator.
import {isDeepStrictEqual} from "node:util";
import {parseJson} from "../../dist/core/structured-json.js";
const MAX_ANSWER=65536,MAX_DOCUMENT=16384;
const bounded=text=>String(text).slice(0,600);
const failure=(state,diagnostic)=>({state,diagnostic:bounded(diagnostic)});

export function extractDocument(answer){
 if(typeof answer!=="string"||answer.length>MAX_ANSWER)return failure("ANSWER_SIZE","Return one reasonably sized GraphQL query document.");
 let text=answer.trim();
 if(!text)return failure("ANSWER_EMPTY","The answer was empty. Return the query document.");
 const fences=[...text.matchAll(/```([^\r\n`]*)\r?\n([\s\S]*?)```/gu)];
 if(fences.length>1)return failure("ANSWER_AMBIGUOUS","Return one query document rather than several alternative code blocks.");
 if(fences.length===1){
  if(!["","graphql","gql","json"].includes(fences[0][1].trim().toLowerCase()))return failure("ANSWER_FORMAT","Use a GraphQL code block, plain GraphQL, or JSON with a document string.");
  text=fences[0][2].trim();
 }else if(text.includes("```"))return failure("ANSWER_FORMAT","The code block is incomplete. Return the complete query document.");
 if(parseJson(text)){
  const value=JSON.parse(text);
  if(!value||Array.isArray(value)||typeof value!=="object"||typeof value.document!=="string")return failure("ANSWER_JSON","A JSON answer needs a document string containing the query.");
  text=value.document.trim();
 }
 if(!text||text.length>MAX_DOCUMENT)return failure("DOCUMENT_SIZE","Return a single query document within the 16,384-character bound.");
 return {state:"DOCUMENT",document:text,diagnostic:null};
}

export function inspectDocument(g,schema,task,text){
 if(typeof text!=="string"||text.length>MAX_DOCUMENT)return failure("DOCUMENT_SIZE","Return a single query document within the 16,384-character bound.");
 let ast;
 try{ast=g.parse(text,{maxTokens:4096});}catch(e){return failure("DOCUMENT_SYNTAX",e.message);}
 const operations=ast.definitions.filter(d=>d.kind==="OperationDefinition");
 if(operations.length!==1||operations[0].operation!=="query"||ast.definitions.some(d=>!["OperationDefinition","FragmentDefinition"].includes(d.kind)))
  return failure("READ_ONLY_QUERY","The caller needs one read-only query. Named fragments may accompany that query.");
 const op=operations[0];
 if(task.operationName!==undefined&&op.name?.value!==task.operationName)return failure("OPERATION_CONTRACT","The caller uses operationName "+JSON.stringify(task.operationName)+"; retain that operation name.");
 const names=(op.variableDefinitions??[]).map(v=>v.variable.name.value).sort();
 if(!isDeepStrictEqual(names,[...task.variableNames].sort()))return failure("VARIABLE_CONTRACT","Use the caller's variables: "+task.variableNames.map(n=>"$"+n).join(", ")+".");
 let discovery=false;
 g.visit(ast,{Field(node){if(node.name.value==="__schema"||node.name.value==="__type")discovery=true;}});
 if(discovery)return failure("DOCUMENT_SCOPE","Use application fields only; schema discovery with __schema or __type is outside this task. Runtime __typename is allowed.");
 // Internal validator exceptions deliberately propagate; they are evaluator
 // failures and must never be reported as a wrong model answer.
 const errors=g.validate(schema,ast,undefined,{maxErrors:5});
 if(errors.length)return failure("SCHEMA_VALIDATION",errors.slice(0,3).map(e=>e.message).join("\n"));
 return {state:"VALID",ast,diagnostic:null};
}

export function executeWorlds(g,schema,fixture,task,ast){
 return task.variables.map((variableValues,index)=>{
  const result=g.executeSync({schema,document:ast,rootValue:fixture.root(index),variableValues});
  if(result.errors?.length)return {errors:true};
  return JSON.parse(JSON.stringify({data:result.data}));
 });
}

// An application ignores additional valid response fields. Required keys,
// values, nulls, array lengths, item order and nested group boundaries matter.
export function containsRequired(expected,actual){
 if(expected===null||typeof expected!=="object")return isDeepStrictEqual(expected,actual);
 if(Array.isArray(expected))return Array.isArray(actual)&&expected.length===actual.length&&expected.every((value,index)=>containsRequired(value,actual[index]));
 return actual!==null&&typeof actual==="object"&&!Array.isArray(actual)&&Object.keys(expected).every(key=>Object.hasOwn(actual,key)&&containsRequired(expected[key],actual[key]));
}

export function grade(g,schema,fixture,task,key,answer){
 if(!Array.isArray(key.expected)||key.expected.length<3||key.expected.length!==task.variables.length)throw Error("V4 key needs every private world");
 const fail=(result)=>({...result,correct:false,worldsPassed:0,worlds:key.expected.length});
 const document=extractDocument(answer);if(document.state!=="DOCUMENT")return fail(document);
 const inspected=inspectDocument(g,schema,task,document.document);if(inspected.state!=="VALID")return fail(inspected);
 const actual=executeWorlds(g,schema,fixture,task,inspected.ast);
 const worldsPassed=actual.reduce((count,result,index)=>count+Number(!result.errors&&containsRequired(key.expected[index],result)),0);
 const correct=worldsPassed===key.expected.length;
 return {state:correct?"PASS":actual.some(r=>r.errors)?"VARIABLE_EXECUTION":"RESULT_MISMATCH",correct,worldsPassed,worlds:key.expected.length,
  diagnostic:correct?null:actual.some(r=>r.errors)?"The query did not execute with the caller's supported variable inputs. Check variable types and server default handling.":"The query did not supply the data required by the screen for all supported inputs. Check requested fields, arguments, runtime-type branches and collection structure."};
}

export function repairPrompt(first,answer,result){
 if(result.correct)throw Error("no repair for an accepted answer");
 if(!first||typeof first.stdout!=="string"||typeof first.instruction!=="string"||typeof answer!=="string"||answer.length>MAX_ANSWER)throw Error("invalid V4 repair input");
 if(typeof result.diagnostic!=="string"||result.diagnostic.length>600)throw Error("invalid public V4 diagnostic");
 return {...first,previous_answer:answer,diagnostic:result.diagnostic,
  instruction:first.instruction+" Correct the query using the existing schema report and this diagnostic. Return the complete query. The original schema is optional and should be requested only if you need it."};
}
