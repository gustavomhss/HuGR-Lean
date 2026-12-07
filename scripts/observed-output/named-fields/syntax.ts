/**
 * Experimental offline format, never a production or native-admission contract.
 *
 * Envelope (these four keys, in this order):
 *   {"format":"lean-named-fields/1","rule":RULE,"arrays":[path,...],"data":document}
 * RULE is the exact NAMED_FIELDS_RULE string below, included in measured output.
 * Each unique, pairwise-disjoint path addresses an original array. A path uses
 * decoded object names or canonical nonnegative integer array positions. Only
 * those locations in data are encoded; all other user data stays literal.
 *
 * An encoded array is {"segments":[segment,...]}. A segment is exactly either:
 *   {"literal":[one or more unchanged original items]}
 *   {"fields":schema,"common":object,"records":[object,object,...]}
 * Segments and records concatenate in original order, with no regrouping.
 *
 * A schema is an ordered list. A string token is the original key lexeme of a
 * leaf. [key,schema] describes a nonempty object. Arrays and empty objects are
 * leaves: their full literal values remain opaque, as do JSON-looking strings.
 * The key token itself retains its original escapes; it is not a quoted string
 * containing another quoted key. Groups have identical complete lexical schemas.
 *
 * Common has at least one literal leaf shared by every record. Each leaf occurs
 * exactly once: in common OR in every record. Common/record objects use schema
 * key order, have no extra keys or empty structural objects, and cannot override
 * each other. Every record contains all remaining leaves, including explicit
 * null/empty values. Missing fields are never encoded as null or empty sentinels.
 * Reconstruction unions the named fields in schema order. No definition contains
 * encoded syntax or a reference to another record; there are no reference chains.
 *
 * Whitespace outside JSON tokens may change. Scalar/key lexemes, member/array
 * order, occurrence multiplicity, types and field presence must reconstruct.
 */
export const NAMED_FIELDS_FORMAT = "lean-named-fields/1";
export const NAMED_FIELDS_RULE = "Each record combines common with its named fields recursively. fields gives original key order; concatenate segments in order. Literal items stay unchanged.";
export const NAMED_FIELDS_MAX_INPUT_BYTES = 16 * 1024 * 1024;

/** Parsed metadata types only; encoder emission preserves source key lexemes. */
export type NamedFieldsPath = readonly (string | number)[];
export type NamedFieldsSchema = readonly (string | readonly [string, NamedFieldsSchema])[];
