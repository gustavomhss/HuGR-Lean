// Research-only phrase grammar for exact description literals. No source facts,
// semantic admission, native route, storage or producer operation is changed.
import assert from "node:assert/strict";

const MAX_BYTES=1048576,MAX_DESCRIPTIONS=4096,MAX_CANDIDATES=50000,MAX_RULES=16;
const SYMBOLS=[..."αβγδεζηθικλμνξοπρστυφχψω"];
const HEADER="# Description dictionary v1: listed symbols inside quoted strings expand to their definitions; definitions may use earlier symbols. Other bytes are literal.\n";
const START="# DICTIONARY SCHEMA\n";
const QUOTED=/"(?:[^"\\\u0000-\u001f]|\\(?:["\\/bfnrt]|u[0-9A-Fa-f]{4}))*"/gu;
const bound=text=>{assert.equal(typeof text,"string");assert.ok(text.isWellFormed()&&Buffer.byteLength(text)<=MAX_BYTES);return text;};
const compare=(a,b)=>a<b?-1:a>b?1:0;

function rewrite(body,ranges,values) {
 let out="",previous=0;
 for(let i=0;i<ranges.length;i++){
  out+=body.slice(previous,ranges[i].start)+JSON.stringify(values[i]);previous=ranges[i].end;
 }
 return bound(out+body.slice(previous));
}
function render(body,ranges,values,rules) {
 if(!rules.length)return body;
 return bound(HEADER+rules.map(x=>"# "+x.symbol+"="+JSON.stringify(x.phrase)+"\n").join("")+START+rewrite(body,ranges,values));
}

export function decodeDescriptionDictionary(encoded) {
 bound(encoded);if(!encoded.startsWith(HEADER))return encoded;
 const at=encoded.indexOf(START,HEADER.length);assert.ok(at>=HEADER.length,"Missing dictionary boundary");
 const lines=encoded.slice(HEADER.length,at).split("\n").filter(Boolean);assert.ok(lines.length>0&&lines.length<=MAX_RULES);
 const raw=lines.map(line=>{
  const match=/^# (.)=(.*)$/u.exec(line);assert.ok(match&&SYMBOLS.includes(match[1]),"Invalid dictionary entry");
  return {symbol:match[1],phrase:bound(JSON.parse(match[2]))};
 });
 assert.equal(new Set(raw.map(x=>x.symbol)).size,raw.length,"Duplicate dictionary symbol");
 const expanded=[];
 for(let i=0;i<raw.length;i++){
  let phrase=raw[i].phrase;
  for(const later of raw.slice(i))assert.ok(!phrase.includes(later.symbol),"Forward or cyclic dictionary reference");
  for(const earlier of expanded)phrase=bound(phrase.replaceAll(earlier.symbol,earlier.phrase));
  expanded.push({symbol:raw[i].symbol,phrase});
 }
 const body=encoded.slice(at+START.length);let previous=0,out="";
 for(const match of body.matchAll(QUOTED)){
  const outside=body.slice(previous,match.index);
  for(const entry of expanded)assert.ok(!outside.includes(entry.symbol),"Reference outside quoted string");
  out+=outside;let literal=match[0];
  if(expanded.some(x=>literal.includes(x.symbol))){
   let value=JSON.parse(literal);
   for(const entry of expanded)value=bound(value.replaceAll(entry.symbol,entry.phrase));
   literal=JSON.stringify(value);
  }
  out=bound(out+literal);previous=match.index+match[0].length;
 }
 const tail=body.slice(previous);for(const entry of expanded)assert.ok(!tail.includes(entry.symbol),"Reference outside quoted string");
 return bound(out+tail);
}

function candidates(values) {
 const frequencies=new Map();
 for(const value of values){
  const parts=[...value.matchAll(/\s+|[A-Za-z_]+|\d+|[^A-Za-z_\d\s]/gu)];
  for(let begin=0;begin<parts.length;begin++)for(let length=2;length<=24&&begin+length<=parts.length;length++){
   const last=parts[begin+length-1],phrase=value.slice(parts[begin].index,last.index+last[0].length);
   if(phrase.length>160)break;
   if(phrase.length<8||!/[A-Za-z]/u.test(phrase))continue;
   frequencies.set(phrase,(frequencies.get(phrase)??0)+1);
   assert.ok(frequencies.size<=MAX_CANDIDATES,"Phrase candidate bound exceeded");
  }
 }
 return [...frequencies].filter(([,uses])=>uses>=2).map(([phrase,uses])=>({phrase,uses}));
}

// Positions identify canonical JSON strings already independently bound to the
// original description facts. The grammar itself knows no GraphQL names/cases.
export function encodeDescriptionDictionary(body,descriptionRanges,countTokens) {
 bound(body);assert.equal(typeof countTokens,"function");assert.ok(Array.isArray(descriptionRanges)&&descriptionRanges.length<=MAX_DESCRIPTIONS);
 const ranges=descriptionRanges.map(x=>({start:x.start,end:x.end})).sort((a,b)=>a.start-b.start);
 let previous=0;
 const original=ranges.map(x=>{
  assert.ok(Number.isSafeInteger(x.start)&&Number.isSafeInteger(x.end)&&x.start>=previous&&x.end>x.start&&x.end<=body.length);previous=x.end;
  const literal=body.slice(x.start,x.end),value=bound(JSON.parse(literal));assert.equal(JSON.stringify(value),literal,"Description literal must be canonical");return value;
 });
 const available=SYMBOLS.filter(x=>!body.includes(x));
 const tokenCache=new Map(),tokens=text=>{
  if(!tokenCache.has(text)){const n=countTokens(text);assert.ok(Number.isSafeInteger(n)&&n>=0);tokenCache.set(text,n);}
  return tokenCache.get(text);
 };
 let values=[...original],rules=[],encoded=body,current=tokens(body);const steps=[];
 for(let iteration=0;iteration<Math.min(MAX_RULES,available.length);iteration++){
  const symbol=available[iteration];
  const ranked=candidates(values).map(x=>({...x,estimate:(tokens(x.phrase)-tokens(symbol))*x.uses-tokens("# "+symbol+"="+JSON.stringify(x.phrase)+"\n")}))
   .filter(x=>x.estimate>0).sort((a,b)=>b.estimate-a.estimate||b.phrase.length-a.phrase.length||compare(a.phrase,b.phrase));
  let best;
  // Ranking limits work; actual complete rendered-body token counts decide
  // every accepted step, including the legend and all dictionary definitions.
  for(const option of ranked.slice(0,96)){
   const nextValues=values.map(x=>x.replaceAll(option.phrase,symbol));
   const uses=values.reduce((sum,x)=>sum+x.split(option.phrase).length-1,0);if(uses<2)continue;
   const nextRules=[...rules,{symbol,phrase:option.phrase,uses}],candidate=render(body,ranges,nextValues,nextRules),cost=tokens(candidate);
   if(cost<current&&(!best||cost<best.cost||(cost===best.cost&&compare(option.phrase,best.phrase)<0)))best={...option,uses,values:nextValues,rules:nextRules,body:candidate,cost};
  }
  if(!best)break;
  steps.push({symbol,phrase:best.phrase,uses:best.uses,beforeTokens:current,afterTokens:best.cost,considered:Math.min(96,ranked.length)});
  ({values,rules,body:encoded,cost:current}=best);
 }
 assert.equal(decodeDescriptionDictionary(encoded),body,"Exact full-body inverse");
 return {body:encoded,rules,steps,originalTokens:tokens(body),encodedTokens:current,changed:rules.length>0,
  scope:"Data-derived description phrases only; no learned or external dictionary; model utility unknown"};
}
