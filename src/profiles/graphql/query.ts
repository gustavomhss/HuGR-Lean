// Query identity is safe to load before native descriptor admission.
import {createHash} from "node:crypto";

// The closed producer contract is the exact archived full query; a shallow
// response alone cannot prove which query was executed. Bind projection to
// exact query bytes, not a user-supplied guess at the selection depth.
export const FROZEN_QUERY_SHA="5734100704c67c9132dcb506b454d99a042aed6b6b77faffa0b8e44d06d1a663";
export const FROZEN_REFERENCE_DEPTH=9;
export function isFrozenQuery(query: unknown): query is string {
 return typeof query==="string"&&query.length<=65536&&query.isWellFormed()
  &&createHash("sha256").update(query,"utf8").digest("hex")===FROZEN_QUERY_SHA;
}
