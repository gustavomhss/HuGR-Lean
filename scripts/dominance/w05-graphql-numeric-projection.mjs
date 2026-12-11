// Research-only extension: canonical numeric custom-scalar defaults are exact
// fixed points of the pinned client-schema printer. Server coercion is unknown.
import {guardedProjection} from "./w05-graphql-numeric-guard.mjs";
import {compactFromDirect,verifyCompactView} from "./w05-graphql-compact-render.mjs";
import {PINNED_STANDARD_MANIFEST} from "./w05-graphql-pinned-contract.mjs";

// The caller cannot replace the immutable standard policy. Query identity,
// full source facts and every other semantic guard remain unchanged.
export function verifiedNumericCompactProjection(source,query,diagnostic){
 try{
  const direct=guardedProjection(source,query,PINNED_STANDARD_MANIFEST,diagnostic);
  if(direct===undefined)return undefined;
  const body=compactFromDirect(direct);
  if(!verifyCompactView(source,body)){diagnostic?.("COMPACT_PROOF");return undefined;}
  return body;
 }catch(e){diagnostic?.(String(e.message??e).slice(0,180));return undefined;}
}
