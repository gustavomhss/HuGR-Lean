import type {Diagnostic} from "./types.js";
// Research-only extension: canonical numeric custom-scalar defaults are exact
// fixed points of the pinned client-schema printer. Server coercion is unknown.
import {guardedProjection} from "./numeric-guard.js";
import {compactFromDirect,verifyCompactView} from "./compact-render.js";
import {PINNED_STANDARD_MANIFEST} from "./pinned-contract.js";

// The caller cannot replace the immutable standard policy. Query identity,
// full source facts and every other semantic guard remain unchanged.
export function verifiedNumericCompactProjection(source: string,query: unknown,diagnostic?: Diagnostic): string | undefined {
 try{
  const direct=guardedProjection(source,query,PINNED_STANDARD_MANIFEST,diagnostic);
  if(direct===undefined)return undefined;
  const body=compactFromDirect(direct);
  if(!verifyCompactView(source,body)){diagnostic?.("COMPACT_PROOF");return undefined;}
  return body;
 }catch(e){diagnostic?.(String((e as {message?: unknown}).message??e).slice(0,180));return undefined;}
}
