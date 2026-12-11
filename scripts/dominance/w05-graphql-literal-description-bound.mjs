import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

// Diagnostic for one representation family, not a new format or a general
// information-theoretic lower bound. The evidence/output roots are local paths.
const args = {};
for (let i=2; i<process.argv.length; i+=2) {
  const key=process.argv[i], value=process.argv[i+1];
  if (!['--baseline-dir','--tokenizer-module','--output-dir'].includes(key) || !value || args[key]) throw Error('Expected --baseline-dir PATH --tokenizer-module FILE --output-dir PATH');
  args[key]=resolve(value);
}
if (Object.keys(args).length!==3) throw Error('Expected --baseline-dir PATH --tokenizer-module FILE --output-dir PATH');
const baselineRoot=args['--baseline-dir'], target=args['--output-dir'], tokenizerModule=args['--tokenizer-module'];
const {getEncoding}=await import(pathToFileURL(tokenizerModule));
const enc=getEncoding('o200k_base');
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const count=text=>enc.encode(text,[],[]).length;
const packagePath=resolve(dirname(tokenizerModule),'../package.json');
const vocabularyPath=resolve(dirname(tokenizerModule),'ranks/o200k_base.js');
const packageBytes=readFileSync(packagePath), packageMetadata=JSON.parse(packageBytes);
if (packageMetadata.name!=='js-tiktoken'||packageMetadata.version!=='1.0.21') throw Error('Unexpected tokenizer package; requalify its identity');

const tokens=[...enc.textMap.values()].map(bytes=>Buffer.from(bytes));
// Any non-ASCII token is impossible inside these ASCII literal contents, but
// its ASCII prefix/suffix may cross the literal boundary and is still allowed.
const full=new Set(), prefixes=new Set(), suffixes=new Set();
let maxLength=0;
for (const bytes of tokens) {
  const text=bytes.toString('latin1');
  maxLength=Math.max(maxLength,text.length);
  if ([...bytes].every(b=>b<128)) full.add(text);
  for (let k=1;k<=text.length;k++) {
    const prefix=text.slice(0,k), suffix=text.slice(-k);
    if ([...prefix].every(c=>c.charCodeAt(0)<128)) prefixes.add(prefix);
    if ([...suffix].every(c=>c.charCodeAt(0)<128)) suffixes.add(suffix);
  }
}

// Optimistic minimum number of vocabulary tokens touching an exact substring.
// The first token may begin before the substring; the last may end after it.
// Ignore regex boundaries and BPE merge order, admitting extra segmentations.
// Therefore this result cannot exceed the actual number of touching tokens.
function coveringMinimum(text) {
  if (![...text].every(c=>c.charCodeAt(0)<128)) throw Error('ASCII assumption');
  if (text.length<=maxLength&&tokens.some(b=>b.toString('latin1').includes(text))) return 1;
  const dp=Array(text.length+1).fill(Infinity);dp[0]=0;
  for(let k=1;k<=Math.min(text.length,maxLength);k++) if(suffixes.has(text.slice(0,k))) dp[k]=1;
  for(let i=0;i<text.length;i++) {
    if(!Number.isFinite(dp[i])) continue;
    for(let k=1;k<=Math.min(maxLength,text.length-i);k++) {
      if(full.has(text.slice(i,i+k))) dp[i+k]=Math.min(dp[i+k],dp[i]+1);
    }
  }
  let result=dp[text.length];
  for(let i=Math.max(0,text.length-maxLength);i<text.length;i++) {
    if(prefixes.has(text.slice(i))) result=Math.min(result,dp[i]+1);
  }
  if(!Number.isFinite(result)) throw Error('Uncovered substring');
  return result;
}
const internalBound=text=>Math.max(0,coveringMinimum(text)-2);

// Prove that distinct required literal strings cannot share physical bytes in
// any ordering: no duplicates, containment or suffix/prefix overlap is allowed.
function assertNoOverlap(strings,label) {
  if(new Set(strings).size!==strings.length) throw Error(label+': duplicate');
  for(let i=0;i<strings.length;i++) for(let j=0;j<strings.length;j++) {
    if(i===j) continue;const a=strings[i],b=strings[j];
    if(a.includes(b)) throw Error(label+': containment');
    for(let k=1;k<Math.min(a.length,b.length);k++) if(a.slice(-k)===b.slice(0,k)) throw Error(label+': suffix/prefix overlap');
  }
}
function occurrence(text,substring) {
  const start=text.indexOf(substring);
  if(start<0||text.indexOf(substring,start+1)>=0) throw Error('Literal not present exactly once');
  return {start,end:start+substring.length};
}

const reportBytes=readFileSync(join(baselineRoot,'report.json'));
if(sha(reportBytes)!=='b988e876551cd9cea3d271f7ee979fbd7499952ad93ef479622da64e58d178bf') throw Error('Unexpected frozen baseline report');
const baseline=JSON.parse(reportBytes);
if(baseline.candidate!=='0da699a448bb08c6b4030ee9b938e5435b5b6f10'||baseline.installationProof.baselineCommit!=='2a0d1b6648cd1f349827177f2febccacbfe6e104') throw Error('Unexpected frozen experiment or control');
const receipts=baseline.sampleAudit.filter(x=>x.corpus==='holdout'&&x.eligible);
if(receipts.length!==128) throw Error('Frozen holdout sample count');
const validation=receipts.map(x=>{
  const bytes=readFileSync(join(baselineRoot,x.viewPath));
  return {identity:x.identity,scenario:x.scenario,round:x.round,hashMatched:sha(bytes)===x.viewSha,expected:x.effectiveTokens,actual:count(bytes.toString('utf8'))};
});
if(validation.some(x=>!x.hashMatched||x.expected!==x.actual)) throw Error('Baseline mismatch');

const cases=[];
for(const id of ['library','telemetry','finance']) {
  const sourceSample=receipts.find(x=>x.identity==='holdout/'+id+'-compact'&&x.scenario==='growing-store'&&x.round===0);
  if(!sourceSample?.accepted||!/^growing-store\/views\/0-\d+\.txt$/.test(sourceSample.viewPath)) throw Error('Expected retained compact source recall witness');
  const relativePath=sourceSample.viewPath.replace('/views/','/recalls/').replace(/\.txt$/,'.bin');
  const bytes=readFileSync(join(baselineRoot,relativePath)),data=JSON.parse(bytes);
  const sourceAudit=baseline.sourceCaseAudit.find(x=>x.identity==='holdout/'+id+'-compact');
  if(!sourceAudit?.accepted||sha(bytes)!==sourceAudit.sourceSha||bytes.length!==sourceAudit.sourceBytes||sha(bytes)!==sourceSample.recalledSha||sha(bytes)!==sourceSample.sourceSha||bytes.length!==sourceSample.sourceBytes) throw Error('Actual CLI recall differs from frozen source sample or sourceCaseAudit');
  const descriptions=[];
  function walk(value,path='') {
    if(!value||typeof value!=='object') return;
    if(Array.isArray(value)) {value.forEach((x,i)=>walk(x,`${path}[${i}]`));return;}
    for(const[key,item]of Object.entries(value)) {
      if(key==='description'&&item!==null) descriptions.push({path:path+'.'+key,text:item,literalContent:JSON.stringify(item).slice(1,-1)});
      walk(item,path+'.'+key);
    }
  }
  walk(data);
  const strings=descriptions.map(x=>x.literalContent);
  assertNoOverlap(strings,id);
  const measured=descriptions.map(x=>({...x,coveringTokens:coveringMinimum(x.literalContent),whollyInternalTokenLowerBound:internalBound(x.literalContent)}));
  const samples=receipts.filter(x=>x.accepted&&x.identity.startsWith('holdout/'+id+'-'));
  if(samples.length!==32) throw Error('Frozen accepted domain count');
  const literalWitnesses=samples.map(x=>{
    const view=readFileSync(join(baselineRoot,x.viewPath),'utf8');
    const footerStart=view.lastIndexOf('# original');
    const body=view.slice(0,footerStart),footer=view.slice(footerStart);
    if(sha(Buffer.from(body))!==x.bodySha||x.bodySha!==sourceAudit.bodySha) throw Error('Frozen body mismatch');
    if(sha(Buffer.from(footer))!==x.footerSha) throw Error('Frozen footer mismatch');
    const spans=strings.map(s=>occurrence(body,s));
    const ordered=[...spans].sort((a,b)=>a.start-b.start);
    if(ordered.some((x,i)=>i>0&&x.start<ordered[i-1].end)||ordered.some(x=>x.end>footerStart)) throw Error('Literal span overlap');
    assertNoOverlap([...strings,footer],x.identity+' footer');
    return {identity:x.identity,scenario:x.scenario,round:x.round,viewPath:x.viewPath,viewSha256:x.viewSha,
      bodySha256:x.bodySha,footerSha256:x.footerSha,allDescriptionsPresentExactlyOnce:true,allLiteralSpansDisjoint:true,descriptionSpans:spans,
      footerTokens:count(footer),footerWhollyInternalTokenLowerBound:internalBound(footer)};
  });
  cases.push({id,sourcePath:relativePath,sourceSha256:sha(bytes),sourceBytes:bytes.length,frozenSourceCaseAuditMatched:true,
    sourceBasis:'Retained actual CLI recall; source producer capture archive not required',sourceSample:{identity:sourceSample.identity,scenario:sourceSample.scenario,round:sourceSample.round,viewPath:sourceSample.viewPath,recallId:sourceSample.recallId,recalledSha256:sourceSample.recalledSha},
    descriptionCount:descriptions.length,decodedDescriptionBytes:Buffer.byteLength(descriptions.map(x=>x.text).join('')),
    canonicalLiteralContentBytes:Buffer.byteLength(strings.join('')),escapedDescriptionCount:descriptions.filter(x=>x.text!==x.literalContent).length,
    plainDecodedDescriptionTokens:count(descriptions.map(x=>x.text).join(' ')),
    plainCanonicalLiteralContentTokens:count(strings.join(' ')),
    literalDescriptionInternalTokenLowerBound:measured.reduce((sum,x)=>sum+x.whollyInternalTokenLowerBound,0),
    descriptions:measured,literalWitnesses});
}
const descriptionBound=cases.reduce((sum,x)=>sum+x.literalDescriptionInternalTokenLowerBound,0);
const literalCohortBounds=baseline.cohorts.filter(x=>x.corpus==='holdout').map(x=>{
  const samples=cases.flatMap(c=>c.literalWitnesses).filter(f=>f.scenario===x.scenario&&f.round===x.round&&f.identity.endsWith('-'+x.layout));
  if(samples.length!==3) throw Error('Footer cohort count');
  const footerBound=samples.reduce((sum,f)=>sum+f.footerWhollyInternalTokenLowerBound,0);
  const budget=x.layout==='compact'?1677:2737;
  return {scenario:x.scenario,round:x.round,layout:x.layout,descriptionBound,footerBound,combinedLowerBound:descriptionBound+footerBound,admittedBudget:budget,exceedsBudget:descriptionBound+footerBound>budget};
});
const actualVocabulary=JSON.stringify([...enc.textMap.entries()].sort((a,b)=>a[0]-b[0]).map(([rank,bytes])=>[rank,Buffer.from(bytes).toString('hex')]));
const output={
  schema:'holdout/canonical-literal-description-family-bound/2',diagnosticOnly:true,frozenAdmissionChanged:false,externalModelCalls:0,
  inputLayout:{baselineDirectory:'CLI --baseline-dir, original rolling artifact paired/baseline',sourcePathsRelativeTo:'baseline directory',sourceInputs:'retained CLI recall .bin files'},nodeVersion:process.version,diagnosticSourceSha256:sha(readFileSync(fileURLToPath(import.meta.url))),
  tokenizer:{package:packageMetadata.name,version:packageMetadata.version,encoding:'o200k_base',specialTokenOptions:[[],[]],vocabularyTokens:tokens.length,
    actualVocabularySha256:sha(Buffer.from(actualVocabulary)),packageJsonSha256:sha(packageBytes),moduleSha256:sha(readFileSync(tokenizerModule)),vocabularyModuleSha256:sha(readFileSync(vocabularyPath)),
    ciComparison:'All128 retained baseline holdout view hashes and token counts reproduced. This is not the original @dqbd/tiktoken package.'},
  baselineReportSha256:sha(reportBytes),frozenControlCommit:baseline.installationProof.baselineCommit,validation,cases,literalCohortBounds,
  totalLiteralDescriptionInternalTokenLowerBound:descriptionBound,totalPlainCanonicalLiteralContentTokens:cases.reduce((sum,x)=>sum+x.plainCanonicalLiteralContentTokens,0),
  compactThreeAdmittedBudget:1677,prettyThreeAdmittedBudget:2737,
  proof:'For each exact canonical JSON/GraphQL description literal content actually present in all32 accepted domain views, compute the minimum vocabulary-token cover while ignoring BPE merge/regex restrictions and allowing arbitrary token portions outside its boundaries. Subtract both possible boundary tokens. Every real tokenization must contain at least this many tokens wholly inside the literal. No literal contains or overlaps another, and all actual footer strings are also disjoint, so their internal-token bounds add. The same canonical contents and frozen footer bytes in any new surrounding layout therefore cannot consume fewer tokens than this bound.',
  scope:'Only layouts preserving each complete existing canonical JSON/GraphQL description literal content. The bound omits all names, types, relations, defaults, order, labels and structural syntax. The combined bound additionally preserves each actual recovery footer. It is a bound on this representation family and these outputs, not production or model-utility qualification.',
  exclusions:'Not an impossibility proof for arbitrary encodings, rewritten escape styles, phrase reuse, dictionary references, templates, cross-output state, compression or executable decoders. No candidate format is supplied or qualified.'
};
const fullReportBytes=Buffer.from(JSON.stringify(output,null,2)+'\n');
writeFileSync(join(target,'literal-description-bound.json'),fullReportBytes);
const budgets=['compact','pretty'].map(layout=>{
  const xs=baseline.sourceCaseAudit.filter(x=>x.identity.startsWith('holdout/')&&x.eligible&&x.layout===layout);
  const nativeTokens=xs.reduce((sum,x)=>sum+x.nativeTokens,0),refusedTokens=xs.filter(x=>!x.accepted).reduce((sum,x)=>sum+x.nativeTokens,0);
  const wholeOutputBudget=Math.floor(nativeTokens*3/10),admittedBudget=wholeOutputBudget-refusedTokens;
  if(xs.length!==4||xs.filter(x=>!x.accepted).length!==1||admittedBudget!==(layout==='compact'?1677:2737)) throw Error('Frozen budget identity');
  return {layout,nativeTokens,refusedTokens,wholeOutputBudget,admittedBudget,rule:'after * 10 <= before * 3; unchanged laboratory refusal retained'};
});
const summary={schema:'holdout/canonical-literal-description-family-bound-summary/1',diagnosticOnly:true,frozenAdmissionChanged:false,externalModelCalls:0,
  diagnosticSourceSha256:output.diagnosticSourceSha256,nodeVersion:output.nodeVersion,
  sourceArtifact:{artifactId:16558959132,runId:48854328412,baselineDirectory:'paired/baseline',baselineReportSha256:output.baselineReportSha256,frozenControlCommit:output.frozenControlCommit},
  tokenizer:output.tokenizer,
  verification:{fullViewHashesMatched:validation.length,fullViewTokenCountsMatched:validation.length,acceptedBodiesAndFootersMatched:cases.reduce((sum,x)=>sum+x.literalWitnesses.length,0),
    sourceRecallFilesMatched:cases.length,canonicalLiteralOccurrencesVerified:cases.reduce((sum,x)=>sum+x.descriptionCount*x.literalWitnesses.length,0),
    literalAndFooterDisjointnessVerified:true,cohortDecisions:literalCohortBounds.length},
  cases:cases.map(({id,sourcePath,sourceSha256,sourceBytes,sourceBasis,sourceSample,descriptionCount,escapedDescriptionCount,decodedDescriptionBytes,canonicalLiteralContentBytes,plainCanonicalLiteralContentTokens,literalDescriptionInternalTokenLowerBound})=>
    ({id,sourcePath,sourceSha256,sourceBytes,sourceBasis,sourceSample,descriptionCount,escapedDescriptionCount,decodedDescriptionBytes,canonicalLiteralContentBytes,plainCanonicalLiteralContentTokens,literalDescriptionInternalTokenLowerBound})),
  budgets,descriptionBound,cohortResults:literalCohortBounds,
  allLiteralAndFrozenFooterBoundsExceedBudgets:literalCohortBounds.every(x=>x.exceedsBudget),
  fullIntermediateReport:{filename:'literal-description-bound.json',bytes:fullReportBytes.length,sha256:sha(fullReportBytes),persistedInRepository:false},
  proof:output.proof,scope:output.scope,exclusions:output.exclusions,
  reproduction:{command:'node '+basename(fileURLToPath(import.meta.url))+' --baseline-dir <rolling-artifact>/paired/baseline --tokenizer-module <js-tiktoken-1.0.21>/dist/index.js --output-dir <existing-output-directory>',inputs:'One original rolling artifact 16558959132 and the pinned tokenizer package; no separate holdout capture archive required.'}
};
const summaryBytes=Buffer.from(JSON.stringify(summary,null,2)+'\n');
if(summaryBytes.length>30000) throw Error('Compact summary unexpectedly large');
writeFileSync(join(target,'literal-description-bound-summary.json'),summaryBytes);
console.log(JSON.stringify({validationViews:validation.length,allMatched:true,cases:cases.map(({id,descriptionCount,escapedDescriptionCount,literalDescriptionInternalTokenLowerBound,plainCanonicalLiteralContentTokens})=>({id,descriptionCount,escapedDescriptionCount,literalDescriptionInternalTokenLowerBound,plainCanonicalLiteralContentTokens})),descriptionBound,
  cohorts:['compact','pretty'].map(layout=>{const xs=literalCohortBounds.filter(x=>x.layout===layout);return {layout,count:xs.length,minCombinedBound:Math.min(...xs.map(x=>x.combinedLowerBound)),maxCombinedBound:Math.max(...xs.map(x=>x.combinedLowerBound)),budget:xs[0].admittedBudget};}),allLiteralAndFrozenFooterBoundsFail:literalCohortBounds.every(x=>x.exceedsBudget),reportSha256:sha(fullReportBytes),summaryBytes:summaryBytes.length,summarySha256:sha(summaryBytes),scriptSha256:output.diagnosticSourceSha256},null,2));
