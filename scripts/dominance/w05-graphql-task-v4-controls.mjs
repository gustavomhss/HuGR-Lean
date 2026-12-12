// Offline fixture/grader checks and isolated, source-preserving grader mutants.
// No provider, producer request, installed run or timing measurement.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {createRequire} from "node:module";
import {readFileSync,writeFileSync,mkdirSync} from "node:fs";
import {join,resolve} from "node:path";
import {createTaskV4Fixtures} from "./w05-graphql-task-v4-fixtures.mjs";
import {extractDocument,inspectDocument,executeWorlds,grade,repairPrompt} from "./w05-graphql-task-v4-grade.mjs";
import {verifiedNumericCompactProjection} from "./w05-graphql-numeric-projection.mjs";
import {inverseCompact} from "./w05-graphql-compact-render.mjs";

const args=process.argv.slice(2);assert.equal(args.length,2);
const [deps,out]=args.map(x=>resolve(x)),g=createRequire(join(deps,"package.json"))("graphql");
const sha=x=>createHash("sha256").update(x).digest("hex"),controls=[],errors=[],mutations=[];
const files=["fixtures","grade","controls"].map(stem=>new URL("./w05-graphql-task-v4-"+stem+".mjs",import.meta.url));
const snapshot=()=>Object.fromEntries(files.map(url=>[url.pathname.split("/").at(-1),sha(readFileSync(url))]));
const before=snapshot(),{query,cases}=createTaskV4Fixtures(g),prepared=[];
mkdirSync(out,{recursive:true});
function check(label,fn){try{fn();controls.push({label,passed:true});}catch(error){controls.push({label,passed:false});errors.push({label,error:String(error)});}}
const mutateArgument={
 "transit-departures":'"elsewhere"',"transit-stop":'"elsewhere"',
 "coursework-queue":'{course:"elsewhere",states:[APPROVED]}',"coursework-learner":'{id:"elsewhere"}',
 "energy-trend":'"elsewhere"',"energy-meter":'"elsewhere"',
 "observatory-batches":'{night:"elsewhere"}',"observatory-target":'"elsewhere"'
};
function wrongArgument(ast,id){
 const copy=structuredClone(ast),op=copy.definitions.find(d=>d.kind==="OperationDefinition"),field=op.selectionSet.selections[0];
 // Keep the caller variables used in a harmless extra result, so this witness
 // fails semantic grading rather than GraphQL's unused-variable validation.
 op.selectionSet.selections.push({...structuredClone(field),alias:{kind:"Name",value:"callerCheck"}});
 field.arguments[0].value=g.parseValue(mutateArgument[id]);return g.print(copy);
}
for(const row of cases){
 const {task,schema,fixture}=row,ast=g.parse(task.document),expected=executeWorlds(g,schema,fixture,task,ast),key={expected};
 assert.equal(expected.length,3);assert.ok(expected.every(r=>r.data&&!r.errors));assert.equal(new Set(expected.map(x=>JSON.stringify(x))).size,3,row.id);
 const evaluate=answer=>grade(g,schema,fixture,task,key,answer);
 check(row.id+"/current numeric facts",()=>{
  let refusal=null;const body=verifiedNumericCompactProjection(row.source,query,r=>{refusal=r;});
  assert.equal(typeof body,"string",String(refusal));assert.deepEqual(inverseCompact(body),JSON.parse(row.source));
 });
 check(row.id+"/reference",()=>assert.equal(evaluate(task.document).correct,true));
 check(row.id+"/equivalent order and named fragment",()=>{
  const reordered=g.visit(ast,{SelectionSet:{leave(node){return {...node,selections:[...node.selections].reverse()};}}});
  const op=reordered.definitions[0],fragment={kind:"FragmentDefinition",name:{kind:"Name",value:"ScreenFields"},typeCondition:{kind:"NamedType",name:{kind:"Name",value:schema.getQueryType().name}},directives:[],selectionSet:op.selectionSet};
  const changed={...reordered,definitions:[{...op,name:{kind:"Name",value:"CallerChosenName"},selectionSet:{kind:"SelectionSet",selections:[{kind:"FragmentSpread",name:fragment.name,directives:[]}]}},fragment]};
  assert.equal(evaluate(g.print(changed)).correct,true);
 });
 let removed=0;
 const omitted=g.print(g.visit(ast,{Field(node){if(node.name.value===task.omit){removed++;return null;}}}));
 assert.ok(removed>0);assert.deepEqual(g.validate(schema,g.parse(omitted)),[]);
 check(row.id+"/missing required application data",()=>{const result=evaluate(omitted);assert.equal(result.correct,false);assert.equal(result.state,"RESULT_MISMATCH");});
 const wrong=wrongArgument(ast,row.id);assert.deepEqual(g.validate(schema,g.parse(wrong)),[]);
 check(row.id+"/wrong argument despite valid schema",()=>{const result=evaluate(wrong);assert.equal(result.correct,false);assert.equal(result.state,"RESULT_MISMATCH");});
 prepared.push({...row,ast,key,omitted,wrong,evaluate});
}
const first=prepared[0],last=prepared.at(-1),energy=prepared.find(r=>r.id==="energy-trend");
check("ordinary fenced response with explanation",()=>assert.equal(first.evaluate("Here is the query.\n```graphql\n"+first.task.document+"\n```\nThe caller can use its existing variables.").correct,true));
check("optional JSON document response",()=>assert.equal(first.evaluate(JSON.stringify({document:first.task.document,explanation:"Uses the caller contract."})).correct,true));
check("extra valid fields do not break the application",()=>{
 const ast=structuredClone(first.ast);ast.definitions[0].selectionSet.selections.push({kind:"Field",name:{kind:"Name",value:"__typename"},arguments:[],directives:[]});
 assert.equal(first.evaluate(g.print(ast)).correct,true);
});
check("application-only scope rejects otherwise valid schema discovery",()=>{
 const ast=structuredClone(first.ast),extra=g.parse("{ __schema { queryType { name } } }").definitions[0].selectionSet.selections[0];
 ast.definitions[0].selectionSet.selections.push(extra);assert.deepEqual(g.validate(first.schema,ast),[]);
 assert.equal(first.evaluate(g.print(ast)).state,"DOCUMENT_SCOPE");
});
check("application-only scope also covers aliased discovery in named fragments",()=>{
 const ast=structuredClone(first.ast),extra=g.parse('fragment Discovery on TransitRead { info:__type(name:"TransitRead") { name } }').definitions[0];
 ast.definitions.push(extra);ast.definitions[0].selectionSet.selections.push({kind:"FragmentSpread",name:extra.name,directives:[]});
 assert.deepEqual(g.validate(first.schema,ast),[]);assert.equal(first.evaluate(g.print(ast)).state,"DOCUMENT_SCOPE");
});
check("wrong caller variable is rejected",()=>{
 const name=first.task.variableNames[0],ast=g.visit(first.ast,{Variable(node){return node.name.value===name?{...node,name:{kind:"Name",value:"otherCallerVariable"}}:undefined;}});
 assert.equal(first.evaluate(g.print(ast)).state,"VARIABLE_CONTRACT");
});
check("parser diagnostic is useful and public",()=>{
 const result=first.evaluate(first.task.document.slice(0,-1));assert.equal(result.state,"DOCUMENT_SYNTAX");assert.match(result.diagnostic,/Syntax Error/u);
 assert.deepEqual(Object.keys(result).sort(),["state","diagnostic","correct","worldsPassed","worlds"].sort());
});
check("schema diagnostic is useful and bounded",()=>{
 const result=first.evaluate(first.task.document.replace("bicycleSpaces","unknownScreenField"));assert.equal(result.state,"SCHEMA_VALIDATION");
 assert.match(result.diagnostic,/Cannot query field/u);assert.ok(result.diagnostic.length<=600);assert.ok(!Object.hasOwn(result,"ast"));
});
check("multiple answer alternatives are not silently selected",()=>assert.equal(extractDocument("```graphql\n"+first.task.document+"\n```\n```graphql\n"+last.task.document+"\n```").state,"ANSWER_AMBIGUOUS"));
check("duplicate JSON document members are not silently selected",()=>assert.equal(first.evaluate('{"document":'+JSON.stringify(first.task.document)+',"document":'+JSON.stringify(first.omitted)+'}').correct,false));
check("read-only contract rejects mutations",()=>assert.equal(first.evaluate(first.task.document.replace(/^query /u,"mutation ")).state,"READ_ONLY_QUERY"));
for(const [id,type]of [["transit-departures","FerryDeparture"],["observatory-batches","CalibrationFrame"]])check(id+"/unresolved runtime member",()=>{
 const row=prepared.find(r=>r.id===id),bad=g.print(g.visit(row.ast,{InlineFragment(node){if(node.typeCondition.name.value===type)return null;}}));
 assert.deepEqual(g.validate(row.schema,g.parse(bad)),[]);assert.equal(row.evaluate(bad).state,"RESULT_MISMATCH");
});
check("omitted versus empty input defaults remain distinct",()=>{
 const changed=g.visit(energy.ast,{VariableDefinition(node){return node.variable.name.value==="options"?{...node,defaultValue:g.parseValue("{}")} : undefined;}});
 assert.equal(energy.evaluate(g.print(changed)).state,"RESULT_MISMATCH");
 const samples=energy.key.expected.map(r=>r.data.chart.appliedSamples);assert.deepEqual(samples,[2,3,1]);
 assert.deepEqual(energy.key.expected[0].data.chart.appliedBands,[{min:0.25,max:125.5}]);
});
check("repair retains the view and does not inject an original schema",()=>{
 const prompt={instruction:"Write the query for the caller.",context:first.task.context,questions:[first.task.intent],stdout:"CURRENT_COMPACT_VIEW",stderr:"",exit_code:0};
 const result=first.evaluate(first.task.document.slice(0,-1)),repair=repairPrompt(prompt,first.task.document.slice(0,-1),result);
 assert.equal(repair.stdout,prompt.stdout);assert.equal(repair.context,prompt.context);assert.deepEqual(repair.questions,prompt.questions);
 assert.equal(repair.diagnostic,result.diagnostic);assert.ok(!JSON.stringify(repair).includes(first.source));
 assert.throws(()=>repairPrompt(prompt,first.task.document,first.evaluate(first.task.document)));
});
check("schema validators cannot turn internal faults into model mistakes",()=>{
 const broken={...g,validate(){throw Error("INTERNAL_VALIDATOR_FAULT");}};
 assert.throws(()=>inspectDocument(broken,first.schema,first.task,first.task.document),/INTERNAL_VALIDATOR_FAULT/u);
});

// Two isolated grading mutants must fail the exact preservation witness. No
// candidate file is rewritten, and both control/mutant use identical imports.
const gradeURL=new URL("./w05-graphql-task-v4-grade.mjs",import.meta.url),source=readFileSync(gradeURL,"utf8");
const relocate=text=>text.replace('from "../../dist/core/structured-json.js"','from '+JSON.stringify(new URL("../../dist/core/structured-json.js",gradeURL).href));
for(const probe of [
 {name:"allow-missing-required-key",needle:"Object.hasOwn(actual,key)&&containsRequired(expected[key],actual[key])",replacement:"(!Object.hasOwn(actual,key)||containsRequired(expected[key],actual[key]))",row:first,answer:first.omitted,message:"missing required application data must fail"},
 {name:"ignore-required-scalar-values",needle:"return isDeepStrictEqual(expected,actual);",replacement:"return true;",row:last,answer:last.wrong,message:"wrong application values must fail"}
]){
 assert.equal(source.split(probe.needle).length,2);
 const changed=source.replace(probe.needle,probe.replacement),versions=[];
 for(const [name,text]of [["control",source],["mutant",changed]]){
  const relocated=relocate(text),loaded=await import("data:text/javascript;base64,"+Buffer.from(relocated).toString("base64"));
  let caught=null;
  try{assert.equal(loaded.grade(g,probe.row.schema,probe.row.fixture,probe.row.task,probe.row.key,probe.answer).correct,false,probe.message);}catch(error){caught=error;}
  if(name==="control")assert.equal(caught,null);
  else{assert.equal(caught?.code,"ERR_ASSERTION");assert.ok(caught.message.includes(probe.message));}
  versions.push({name,sourceSha256:sha(text),loadedSourceSha256:sha(relocated),witnessPassed:caught===null,expectedAssertionObserved:name==="mutant"});
 }
 mutations.push({name:probe.name,expectedFailure:"ERR_ASSERTION: "+probe.message,versions,mutationRejected:true});
}
const after=snapshot();assert.deepEqual(after,before);
const report={candidate:process.env.GITHUB_SHA??null,protocol:"W05_TASK_V4_OFFLINE",disposition:errors.length?"V4_OFFLINE_HOLD":"V4_OFFLINE_CONTROLS_PASS",
 cases:cases.map(({index,id,domain,layout,source})=>({index,id,domain,layout,sourceBytes:Buffer.byteLength(source),sourceSha256:sha(source)})),
 worldsPerTask:3,referenceExecutions:24,controls,mutations,errors,sourceHashesBefore:before,sourceHashesAfter:after,candidateSourcesPreserved:true,
 providerCalls:0,producerRequests:0,nativeRuns:0,productionQualified:false};
writeFileSync(join(out,"report.json"),JSON.stringify(report,null,2)+"\n");
console.log("V4_OFFLINE "+JSON.stringify({disposition:report.disposition,cases:cases.length,controls:controls.length,mutations:mutations.length,errors,providerCalls:0}));
if(errors.length)process.exitCode=1;
