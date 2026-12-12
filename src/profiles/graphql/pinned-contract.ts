import type {Diagnostic} from "./types.js";
// Research-only immutable policy for the unchanged compact-v1 fact codec.
// Hashes validate complete standard facts; they never replace inline facts.
import {verifiedCompactProjection} from "./compact-render.js";

export const PINNED_STANDARD_PROVENANCE = Object.freeze({
  producer: "graphql@16.11.0",
  querySha256: "5734100704c67c9132dcb506b454d99a042aed6b6b77faffa0b8e44d06d1a663",
  referenceDepth: 9,
  sourceCandidate: "0ba3f3db632083509cd222715d55f68fb2a81fc1",
  sourceReportSha256: "6f296c3e8309a86eea7cc7966b934e30d41def3ad02e2143cd8a1ba0bd98f8d1"
});

// Canonicalization sorts object keys only; list order and every value remain
// significant. These constants are re-derived independently by the CI oracle.
export const PINNED_STANDARD_MANIFEST = Object.freeze({
  types: Object.freeze({
    __Schema: "6db4255535745398660f7c1c3f2ab4653265f525f39a3b3d50388c8f094ff502",
    __Type: "30f528e85df3f10f7e1b09cf263f5e113a3e95d58aa0b3759cb579a674b61893",
    __TypeKind: "c76266d1f0619546d7cd1380932128de596dd91c78dc5b70269a837e3a3ca414",
    __Field: "b31baddb1ca0e4bf91c5e2b33ca609763b4cf22b8316159ae7aa2688048fe8c3",
    __InputValue: "8dc8ea68629818569f41aa411bf2aecd5fc6d5a7120c957c9cfd3f95def2df59",
    __EnumValue: "367f21a2fcaac002e497a766a55e31a437516c0f4409c36f773875211a8f79e0",
    __Directive: "705c75502682a3f50451c8bdfd3396d08170222ef9188a1de998c8415662895d",
    __DirectiveLocation: "f435037e5b1ae14138869aeed59bc5af264e8665ad9feab5708839d0ff099dc0",
    String: "31f994833b5046e002bfe5b7bf4e2969b5fcc763b91d4f782b19cd44cfb83c51",
    Boolean: "af15fe4283a3ac7d25ec381956c7049886ddba89ced3246bbeca45cb2a26be7e",
    Int: "0e69f822abcd09a1c577df2d117df3ce49dcd961a4b79e9df51d8e8f7aeefcea",
    Float: "b654d4b674c14d8c4744cfb723228e2515ed9cf60dd6b21866bdfe87614ecc86",
    ID: "12bec05edacbbbfc986b366cda63685feaa048a29f9aa2ee9b69830b11bc2b55"
  }),
  directives: Object.freeze({
    include: "29c8524740a20fbb630812eee3b330f967f54bf0475502e6e6c852038976f4c2",
    skip: "cc88db8f97a648bf8d4ef4600a63b8151487fd869b06a75968f67bf21220f909",
    deprecated: "ecfad484eabcc23f3ce665d204412197e2adff3bb9839e58e98d0bfbea20f472",
    specifiedBy: "1cef39c25c35bef459cdee945f125115d9e5b92067cf3db72ff240a30fa0da9d",
    oneOf: "db6aca8cb1335593b51070a3230f40b2924e3d7e8bd9d68e01e9516ad3ad853a"
  })
});

// Callers cannot supply or mutate the standard policy. The frozen wrapper
// still proves query identity, semantic admission and complete fact equality.
// This is not installed native activation or a general GraphQL validator.
export function verifiedPinnedCompactProjection(source: string, query: unknown, diagnostic?: Diagnostic): string | undefined {
  return verifiedCompactProjection(source, query, PINNED_STANDARD_MANIFEST, diagnostic);
}
