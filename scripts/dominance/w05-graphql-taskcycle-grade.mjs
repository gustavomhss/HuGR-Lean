// Offline only: evaluate bounded read-only documents on three synthetic worlds.
// No schema discovery, external operations, mutation, subscription or network.
import {isDeepStrictEqual} from "node:util";
import {parseJson} from "../../dist/core/structured-json.js";
export function inspectDocument(g,schema,task,text,reference){
 if(typeof text!=="string"||text.length>16384)return {state:"DOCUMENT_SIZE"};
 let ast;
 try{ast=g.parse(text,{maxTokens:2048,noLocation:true});}catch{return {state:"DOCUMENT_SYNTAX"};}
 if(ast.definitions.length!==1)return {state:"DOCUMENT_SHAPE"};
 const op=ast.definitions[0],ref=reference.definitions[0];
 if(op.kind!=="OperationDefinition"||op.operation!=="query"||op.name?.value!==task.name||op.directives.length)return {state:"OPERATION_CONTRACT"};
 const variables=xs=>xs.map(v=>({name:v.variable.name.value,type:g.print(v.type),defaultValue:v.defaultValue??null,directives:v.directives}));
 const sort=xs=>xs.sort((a,b)=>a.name.localeCompare(b.name));
 if(!isDeepStrictEqual(sort(variables(op.variableDefinitions??[])),sort(variables(ref.variableDefinitions??[]))))return {state:"VARIABLE_CONTRACT"};
 let allowed=true,nodes=0;
 g.visit(ast,{enter(node){
  if(++nodes>4096)allowed=false;
  if(node.kind==="Field"&&(node.alias||node.directives.length||(node.name.value.startsWith("__")&&node.name.value!=="__typename")))allowed=false;
  if(node.kind==="InlineFragment"&&node.directives.length)allowed=false;
  if(node.kind==="FragmentSpread"||node.kind==="FragmentDefinition"||node.kind==="Directive")allowed=false;
 }});
 if(!allowed)return {state:"DOCUMENT_SCOPE"};
 const errors=g.validate(schema,ast,undefined,{maxErrors:10});
 if(errors.length)return {state:"SCHEMA_VALIDATION"};
 return {state:"VALID",ast};
}
export function executeWorlds(g,schema,domain,task,ast){
 // All resolvers are locally authored and deterministic; each world gets a
 // fresh root object. No untrusted operation ever reaches an external API.
 return task.variables.map((variableValues,index)=>{
  const r=g.executeSync({schema,document:ast,rootValue:domain.root(index),variableValues});
  if(r.errors?.length)return {errors:true};
  return JSON.parse(JSON.stringify({data:r.data}));
 });
}
export function grade(g,schema,domain,task,key,answer){
 const failed=(state)=>({state,correct:false,worldsPassed:0});
 if(typeof answer!=="string"||answer.length>65536||!parseJson(answer))return failed("ANSWER_JSON");
 const o=JSON.parse(answer);
 if(!o||Array.isArray(o)||typeof o!=="object"||!isDeepStrictEqual(Object.keys(o),["document"]))return failed("ANSWER_SHAPE");
 const ref=g.parse(task.document,{noLocation:true}),n=inspectDocument(g,schema,task,o.document,ref);
 if(n.state!=="VALID")return failed(n.state);
 const actual=executeWorlds(g,schema,domain,task,n.ast);
 const worldsPassed=actual.reduce((sum,r,i)=>sum+Number(!r.errors&&isDeepStrictEqual(r,key.expected[i])),0);
 return {state:worldsPassed===key.expected.length?"PASS":"RESULT_MISMATCH",correct:worldsPassed===key.expected.length,worldsPassed};
}
// A retry receives the same neutral failure class and the full original
// schema on both arms; never reveal expected AST, outputs or private worlds.
export function repairPrompt(first,source,answer,result){
 if(result.correct)throw Error("no repair for accepted response");
 if(typeof source!=="string"||typeof answer!=="string"||answer.length>65536)throw Error("bounded repair only");
 const messages={
  ANSWER_JSON:"The answer did not meet the required strict JSON format.",
  ANSWER_SHAPE:"The answer did not contain exactly the requested document property.",
  DOCUMENT_SIZE:"The operation exceeded the allowed document bounds.",
  DOCUMENT_SYNTAX:"The operation could not be parsed.",
  DOCUMENT_SHAPE:"The operation was not a single query document.",
  OPERATION_CONTRACT:"The operation name or read-only query contract did not match.",
  VARIABLE_CONTRACT:"The required variables or their types did not match.",
  DOCUMENT_SCOPE:"The operation used constructs outside the requested scope.",
  SCHEMA_VALIDATION:"The operation did not validate against the schema.",
  RESULT_MISMATCH:"The operation did not produce the requested result shape and values on the local fixture."
 };
 const diagnostic=messages[result.state];if(!diagnostic)throw Error("unknown repair state");
 return {...first,stdout:source,previous_answer:answer,diagnostic,
  instruction:first.instruction+" This is the single permitted repair attempt. Use the full original schema and your previous answer. Return a complete replacement answer, not a patch."};
}
