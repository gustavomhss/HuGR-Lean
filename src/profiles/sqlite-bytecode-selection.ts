// Internal, unregistered selection policy. Frozen MIT donor:
// scripts/dominance/w05-sqlite-counter-policy.mjs at c897ca5bdf3eefb9ef98e25723bcb91e88716fab.
// Selection cost only, never a measured model-token count or a token bound.
import { encodeSqliteBytecode } from "./sqlite-bytecode.js";

export function sqliteBytecodeSelectionCost(s: string): number {
 let cost=0,prior="",run=0;
 function flush(): void {if(run){cost+=Math.ceil(run/(prior==="d"?3:prior==="w"?4:2));run=0;}}
 for(const c of s){
  const code=c.codePointAt(0)!;
  if(code>127){flush();prior="";cost++;continue;}
  const k=code>=48&&code<=57?"d":(code>=65&&code<=90)||(code>=97&&code<=122)||c==="_"?"w":
    c===" "||c==="\t"||c==="\r"||c==="\n"?"s":"p";
  if(k!==prior){flush();prior=k;}run++;
 }
 flush();return cost;
}

/** Pure candidate; callers must independently qualify the native observation.
 *  The codec checks byte improvement, exact inverse and its bounded grammar.
 *  No model call, tokenizer dependency, process admission, I/O or registration.
 */
export function selectSqliteBytecode(source: string, format: string): string | undefined {
  return encodeSqliteBytecode(source, format, sqliteBytecodeSelectionCost);
}
